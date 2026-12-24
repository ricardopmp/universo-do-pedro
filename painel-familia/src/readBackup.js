// Executado exclusivamente no navegador. Só estas projeções saem do leitor.
// Em particular, não se consulta a tabela de credenciais ou de sessões.
import { fromStorage, sections, records, checkSize, transferName } from '../shared/transfer.js'
const projections = {
  guests: 'id,version,updated,ref,name,"group",review,adults,kids,stage,sent,note',
  tasks: 'id,version,updated,title,category,done',
  suppliers: 'id,version,updated,name,service,total,paid',
  messages: 'id,version,updated,name,message',
  settings:
    'id,version,updated,title,intro,date,time,deadline,venue,city,map,instructions,signature,pix,gift',
}
const invalid =
  'Não reconheci uma cópia completa do Universo do Pedro. Selecione o pedro.sqlite de Backups ou o JSON salvo pelo painel.'
export const fileCap = 32 * 1024 * 1024

export function decodeBackup(enc, SQL) {
  if (!enc.length || enc.byteLength > fileCap) throw new Error('Escolha um arquivo válido de até 32 MB.')
  let data,
    skipped = 0,
    attachments = 0
  if (new TextDecoder().decode(enc.subarray(0, 16)) === 'SQLite format 3\x00') {
    let db
    try {
      db = new SQL.Database(enc)
      db.run('PRAGMA trusted_schema=OFF')
      db.run('PRAGMA query_only=ON')
      const query = (sql) => {
        const stmt = db.prepare(sql),
          out = []
        try {
          while (stmt.step()) {
            if (out.length >= 5000) throw Error()
            out.push(stmt.getAsObject())
          }
          return out
        } finally {
          stmt.free()
        }
      }
      const tables = new Set(query("SELECT name FROM sqlite_schema WHERE type='table'").map((r) => r.name))
      if (!sections.every((k) => tables.has(k)) || !tables.has('parents')) throw Error()
      const checks = query('PRAGMA integrity_check(1)')
      if (
        checks.length !== 1 ||
        checks[0].integrity_check !== 'ok' ||
        query('PRAGMA foreign_key_check').length
      )
        throw Error()
      data = {}
      for (const k of sections) {
        const rows = query('SELECT ' + projections[k] + ' FROM ' + k + ' ORDER BY rowid').map((r) =>
          fromStorage(k, r),
        )
        if (k === 'settings' && rows.length !== 1) throw Error()
        data[k] = k === 'settings' ? rows[0] : rows
      }
      if (tables.has('attachments')) attachments = query('SELECT count(*) n FROM attachments')[0].n
      skipped = data.messages.filter((r) => !r.message?.trim()).length
      if (skipped && !attachments) throw Error()
      data.messages = data.messages.filter((r) => r.message?.trim())
    } catch {
      throw new Error(invalid)
    } finally {
      db?.close()
    }
  } else {
    try {
      const copy = JSON.parse(new TextDecoder().decode(enc))
      if (copy.format !== transferName) throw Error()
      data = copy.data
    } catch {
      throw new Error(invalid)
    }
  }
  const parsed = records.safeParse(data)
  if (!parsed.success)
    throw new Error(
      'O backup tem dados incompatíveis. Faça uma nova exportação com o programa local fechado.',
    )
  checkSize(parsed.data)
  return { data: parsed.data, skipped, attachments }
}
