import { z } from 'zod'
import {
  schemas,
  fresh,
  initial,
  freshTasks,
  conflict,
  access,
  batch,
  editing,
  removal,
  noteData,
} from '../shared/model.js'
import { initialGuests } from './guest-list.js'
import { digest, derive, equal } from '../shared/password.js'
import { Problem } from './problem.js'
import { readBoard, priorCopy, importData, transferInput } from './transfer.js'
import { MAX_BODY } from '../shared/transfer.js'
function json(value, status = 200, cookie) {
  const headers = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return Response.json(value, { status, headers })
}
const ok = { ok: true }
// Sessões anteriores à abertura da tela de login não dão acesso ao novo painel.
const sessionDigest = (token) => digest('familia-2:' + token)
const quote = (k) => '"' + k + '"'
const bindValue = (v) => (typeof v === 'boolean' ? Number(v) : v)
// Os nomes de tabelas e colunas vêm apenas dos esquemas. Todos os valores são parâmetros.
// json_each mantém o cadastro inicial inteiro em uma transação pequena.
function insertMany(db, table, rows) {
  const input = rows.map((row) => ({ ...schemas[table].parse(row), updated: Date.now(), version: 1 }))
  const keys = Object.keys(input[0])
  const fields = keys.map(quote).join(',')
  const extracts = keys.map((k) => "json_extract(value, '$." + k + "')").join(',')
  return db
    .prepare('INSERT INTO ' + table + ' (' + fields + ') SELECT ' + extracts + ' FROM json_each(?)')
    .bind(JSON.stringify(input))
}
async function limit(db, kind, ip, max, ms) {
  const now = Date.now(),
    slot = Math.floor(now / ms)
  const key = await digest(kind + ip + slot)
  const r = await db.batch([
    db.prepare('DELETE FROM limits WHERE expires<=?').bind(now),
    db
      .prepare(
        'INSERT INTO limits(bucket,attempts,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts',
      )
      .bind(key, (slot + 1) * ms),
  ])
  if (r[1].results[0]?.attempts > max)
    throw new Problem(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.')
}
async function handle(request, db, dev) {
  const url = new URL(request.url),
    path = url.pathname.slice(5),
    get = request.method === 'GET'
  const h = request.headers,
    setupAllowed = dev === true
  const cookie = (token) =>
    'pedro_parent=' +
    token +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    (token ? 43200 : 0) +
    (dev ? '' : '; Secure')
  const ip = h.get('cf-connecting-ip') || 'local'
  let body = {}
  if (!get) {
    if (request.method !== 'POST') throw new Problem(405, 'Método inválido.')
    if (
      h.get('content-type')?.split(';')[0] !== 'application/json' ||
      h.get('sec-fetch-site') === 'cross-site' ||
      (!dev && h.get('origin') !== url.origin)
    )
      throw new Problem(403, 'Origem inválida.')
    const max = path === 'import' ? MAX_BODY : 95000
    if (Number(h.get('content-length')) > max) throw new Problem(413, 'Envio grande demais.')
    const reader = request.body?.getReader()
    if (!reader) throw new Problem(400, 'Envio vazio.')
    const decoder = new TextDecoder()
    let raw = '',
      bytes = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > max) {
        await reader.cancel()
        throw new Problem(413, 'Envio grande demais.')
      }
      raw += decoder.decode(value, { stream: true })
    }
    raw += decoder.decode()
    try {
      body = JSON.parse(raw)
    } catch {
      throw new Problem(400, 'Envio inválido.')
    }
  }
  if (!get && path === 'access') {
    const { password, setup } = access.parse(body)
    if (setup && !setupAllowed) throw new Problem(403, 'O cadastro inicial está fechado.')
    await limit(db, 'senha', ip, 10, 600000)
    const parent = await db.prepare('SELECT salt,verifier FROM parents WHERE id=1').first()
    if (setup && (!setupAllowed || parent)) throw new Problem(403, 'O cadastro inicial está fechado.')
    const salt = parent?.salt || crypto.randomUUID(),
      verifier = await derive(password, salt)
    if (!setup && (!parent || !equal(verifier, parent.verifier))) throw new Problem(401, 'Senha incorreta.')
    const token = crypto.randomUUID() + crypto.randomUUID()
    const writes = [
      db.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()),
      db
        .prepare('INSERT INTO sessions(digest,expires) VALUES (?,?)')
        .bind(await sessionDigest(token), Date.now() + 43200000),
    ]
    if (setup) {
      const guests = initialGuests()
      writes.unshift(
        db
          .prepare('INSERT INTO parents(id,salt,verifier,created) VALUES(1,?,?,?)')
          .bind(salt, verifier, Date.now()),
        insertMany(db, 'settings', [initial]),
        insertMany(db, 'tasks', freshTasks()),
      )
      if (guests.length) writes.push(insertMany(db, 'guests', guests))
    }
    await db.batch(writes)
    return json(ok, 200, cookie(token))
  }
  const value = h.get('cookie')?.match(/(?:^|;\s*)pedro_parent=([a-f0-9-]{72})(?:;|$)/)?.[1]
  const hash = value ? await sessionDigest(value) : ''
  if (!get && path === 'logout') {
    if (hash) await db.prepare('DELETE FROM sessions WHERE digest=?').bind(hash).run()
    return json(ok, 200, cookie(''))
  }
  const logged = Boolean(
    hash &&
    (await db.prepare('SELECT 1 FROM sessions WHERE digest=? AND expires>?').bind(hash, Date.now()).first()),
  )
  if (get && path === 'session') {
    const setup = !(await db.prepare('SELECT 1 FROM parents WHERE id=1').first())
    return json({ logged, setup, allowed: !setup || setupAllowed })
  }
  if (!logged) throw new Problem(401, 'Entre novamente.')
  if (get && path === 'event')
    return json(schemas.settings.parse((await db.prepare('SELECT * FROM settings').first()) || initial))
  if (!get && path === 'message') {
    const data = noteData.parse(body)
    await limit(db, 'recado', ip, 25, 300000)
    await insertMany(db, 'messages', [{ ...fresh(), ...data }]).run()
    return json(ok, 201)
  }
  if (get && path === 'board') return json(await readBoard(db))
  if (!get && path === 'previous') return json(await priorCopy(db, body))
  if (!get && path === 'import') {
    await limit(db, 'senha', ip, 10, 600000)
    const input = transferInput.parse(body)
    const parent = await db.prepare('SELECT salt,verifier FROM parents WHERE id=1').first()
    if (!parent || !equal(await derive(input.password, parent.salt), parent.verifier))
      throw new Problem(403, 'Confira a senha da família usada no painel online.')
    return json(await importData(db, input, hash))
  }
  if (!get && path === 'save') {
    const { table, value } = editing.parse(body)
    const row = schemas[table].parse(value)
    if (!row.version) await insertMany(db, table, [row]).run()
    else {
      const { version, id, ...fields } = row
      const keys = Object.keys(fields)
        .map((k) => quote(k) + '=?')
        .join(',')
      const r = await db
        .prepare('UPDATE ' + table + ' SET ' + keys + ',updated=?,version=version+1 WHERE id=? AND version=?')
        .bind(...Object.values(fields).map(bindValue), Date.now(), id, version)
        .run()
      if (!r.meta.changes) throw new Problem(409, conflict)
    }
    return json(ok)
  }
  if (!get && path === 'addMany') {
    await insertMany(db, 'guests', batch.parse(body)).run()
    return json(ok, 201)
  }
  if (!get && path === 'delete') {
    const { table, id, version } = removal.parse(body)
    const r = await db
      .prepare('DELETE FROM ' + table + ' WHERE id=? AND version=?')
      .bind(id, version)
      .run()
    if (!r.meta.changes) throw new Problem(409, conflict)
    return json(ok)
  }
  throw new Problem(404, 'Página não encontrada.')
}
export async function api(request, db, dev = false) {
  try {
    return await handle(request, db, dev)
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.code)
    if (e instanceof z.ZodError)
      return json(
        {
          error: e.issues[0].code === 'custom' ? e.issues[0].message : 'Confira as informações preenchidas.',
        },
        400,
      )
    console.error('Falha de persistência', e.name)
    return json({ error: 'Não foi possível consultar ou salvar os dados. Tente novamente.' }, 500)
  }
}
