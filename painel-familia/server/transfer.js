import { z } from 'zod'
import { digest } from '../shared/password.js'
import {
  selectedRecords,
  asRows,
  fromStorage,
  sections,
  records,
  take,
  checkSize,
} from '../shared/transfer.js'
import { Problem } from './problem.js'

const history = 'SELECT id,recorded FROM import_history ORDER BY recorded DESC,rowid DESC LIMIT 3'
const changed = () =>
  new Problem(
    409,
    'Alguém alterou o painel. Feche esta comparação, atualize os dados e confira novamente antes de importar.',
  )
const oldId = z.strictObject({ id: z.uuid() })
export const transferInput = z.strictObject({
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(10).max(128),
  selected: selectedRecords,
  confirmed: z.literal(true),
})

export async function readBoard(db) {
  const all = await db.batch([
    ...sections.map((t) => db.prepare('SELECT * FROM ' + t + ' ORDER BY rowid')),
    db.prepare(history),
  ])
  const board = {}
  for (const [i, table] of sections.entries()) {
    const rows = all[i].results.map((row) => fromStorage(table, row))
    if (table === 'settings' && rows.length !== 1)
      throw new Problem(409, 'Confira a configuração da festa antes de continuar.')
    board[table] = table === 'settings' ? rows[0] : rows
  }
  const revision = await digest(JSON.stringify(board))
  return { ...board, revision, history: all.at(-1).results }
}

export async function priorCopy(db, input) {
  const { id } = oldId.parse(input)
  const copy = await db.prepare('SELECT payload FROM import_history WHERE id=?').bind(id).first()
  if (!copy) throw new Problem(404, 'Esta cópia já saiu do histórico. Atualize o painel.')
  return records.parse(JSON.parse(copy.payload))
}

export async function importData(db, input, session) {
  const current = await readBoard(db)
  if (current.revision !== input.revision) throw changed()
  const before = records.parse(take(current))
  const next = { ...before, ...input.selected }
  try {
    checkSize(before)
    checkSize(next)
  } catch (e) {
    throw new Problem(413, e.message)
  }
  const id = crypto.randomUUID(),
    now = Date.now()
  const guards = [],
    params = []
  // IDs, versões e datas são conferidos novamente DENTRO da transação.
  // A ordenação é a mesma de readBoard. Uma gravação concorrente invalida o lote.
  for (const table of sections) {
    guards.push(
      '(SELECT json_group_array(json_array(id,version,updated)) FROM (SELECT id,version,updated FROM ' +
        table +
        ' ORDER BY rowid))=?',
    )
    params.push(JSON.stringify(asRows(current, table).map((r) => [r.id, r.version, r.updated])))
  }
  guards.push('EXISTS(SELECT 1 FROM sessions WHERE digest=? AND expires>?)')
  const queries = [
    db
      .prepare('INSERT INTO import_history(id,recorded,payload) SELECT ?,?,? WHERE ' + guards.join(' AND '))
      .bind(id, now, JSON.stringify(before), ...params, session, now),
  ]
  // O marcador é gerado no servidor, tem chave única e só existe se a captura teve êxito.
  const captured = 'EXISTS(SELECT 1 FROM import_history WHERE id=?)'
  for (const table of sections) {
    if (!Object.hasOwn(input.selected, table)) continue
    const oldVersions = new Map(asRows(current, table).map((r) => [r.id, r.version]))
    const rows = asRows(next, table).map((r) => ({
      ...r,
      version: Math.max(now, (oldVersions.get(r.id) || 0) + 1),
    }))
    queries.push(db.prepare('DELETE FROM ' + table + ' WHERE ' + captured).bind(id))
    if (!rows.length) continue
    // Campos obtidos exclusivamente dos esquemas validados. Valores são parâmetros.
    const keys = Object.keys(rows[0])
    const fields = keys.map((k) => '"' + k + '"').join(',')
    const values = keys.map((k) => "json_extract(value,'$." + k + "')").join(',')
    queries.push(
      db
        .prepare(
          'INSERT INTO ' +
            table +
            ' (' +
            fields +
            ') SELECT ' +
            values +
            ' FROM json_each(?) WHERE ' +
            captured +
            ' ORDER BY key',
        )
        .bind(JSON.stringify(rows), id),
    )
  }
  queries.push(
    db
      .prepare(
        'DELETE FROM import_history WHERE ' +
          captured +
          ' AND id NOT IN (SELECT id FROM import_history ORDER BY recorded DESC,rowid DESC LIMIT 3)',
      )
      .bind(id),
  )
  const [result] = await db.batch(queries)
  if (result.meta.changes !== 1) throw changed()
  return { ok: true, backup: id }
}
