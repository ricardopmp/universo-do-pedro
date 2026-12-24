import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import initSqlJs from 'sql.js/dist/sql-wasm-inline.js'
import { api } from '../server/api.js'
import { openSqlite } from '../server/sqlite.js'
import { fresh, totals, newGuest, finance } from '../shared/model.js'
import { take, transferName } from '../shared/transfer.js'
import { decodeBackup } from '../src/readBackup.js'
import { convidadosFicticios } from './fixtures/convidados.js'

const origin = 'https://teste.example'
async function env(t) {
  const dir = mkdtempSync(join(tmpdir(), 'pedro-data-'))
  const path = join(dir, 'pedro.sqlite')
  const store = openSqlite(path),
    { db } = store,
    password = crypto.randomUUID()
  t.after(() => {
    store.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const session = await api(
    new Request(origin + '/api/access', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ password, setup: true }),
    }),
    db,
    true,
  )
  assert.equal(session.status, 200)
  const cookie = session.headers.get('set-cookie').split(';')[0]
  async function call(route, body, extra = {}, dbHandle = db) {
    const req = new Request(origin + '/api/' + route, {
      method: body === undefined ? 'GET' : 'POST',
      body: JSON.stringify(body),
      headers: { cookie, origin, 'content-type': 'application/json', ...extra },
    })
    return api(req, dbHandle)
  }
  async function read() {
    const r = await call('board')
    assert.equal(r.status, 200)
    return r.json()
  }
  return { db, password, call, read, path }
}

test('Acesso online exige senha já cadastrada, fecha a inicialização e rejeita outras origens', async (t) => {
  const { call, password } = await env(t)
  for (const [route, body] of [
    ['board'],
    ['event'],
    ['import', {}],
    ['previous', {}],
    ['save', {}],
    ['message', {}],
  ]) {
    const r = await call(route, body, { cookie: '' })
    assert.equal(r.status, 401)
    assert.match(r.headers.get('cache-control'), /no-store/)
  }
  assert.equal(
    (await call('access', { password, setup: true }, { 'oai-authenticated-user-id': 'test' })).status,
    403,
  )
  assert.equal(
    (await call('access', { password, setup: false }, { origin: 'https://fora.example' })).status,
    403,
  )
  const r = await call('access', { password, setup: false }, { cookie: '' })
  assert.equal(r.status, 200)
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict;.*Secure/)
  await call('logout', {})
  assert.equal((await call('board')).status, 401)
})

test('Leitura local de backup v1/v2 e passagem integral por API com restauração e senha preservada', async (t) => {
  const local = await env(t),
    online = await env(t)
  const saved = await local.read()
  const guests = convidadosFicticios()
  guests[0].stage = 'yes'
  guests[0].sent = true
  guests.at(-1).stage = 'yes'
  guests[2].name = 'Teste com acentos · Márcia'
  assert.equal((await local.call('addMany', guests)).status, 201)
  for (const [table, value] of [
    ['tasks', { ...saved.tasks[0], done: true }],
    ['suppliers', { ...fresh(), name: 'Loja teste', service: 'Doces', total: 50000, paid: 1525 }],
    ['settings', { ...saved.settings, venue: 'Endereço particular', pix: 'privado' }],
  ]) {
    assert.equal((await local.call('save', { table, value })).status, 200)
  }
  assert.equal(
    (await local.call('message', { name: 'Remetente de teste', message: 'Familiares' })).status,
    201,
  )
  const sql = await initSqlJs()
  const input = decodeBackup(fs.readFileSync(local.path), sql)
  const mirror = take(await local.read())
  assert.deepEqual(input.data, mirror)
  assert.doesNotMatch(JSON.stringify(input), /verifier|salt|password|sessions|digest/)
  const json = JSON.stringify({ format: transferName, data: input.data })
  assert.deepEqual(decodeBackup(new TextEncoder().encode(json)).data, mirror)
  assert.throws(() => decodeBackup(new TextEncoder().encode('abc')))
  assert.throws(() => decodeBackup(fs.readFileSync(local.path).subarray(0, 250), sql))
  local.db.prepare('CREATE TABLE attachments (id TEXT PRIMARY KEY)').run()
  local.db.prepare("INSERT INTO attachments VALUES('teste')").run()
  local.db
    .prepare("INSERT INTO messages(id,updated,version,name,message) VALUES(?,1,1,'Teste','')")
    .bind(crypto.randomUUID())
    .run()
  const v2 = decodeBackup(fs.readFileSync(local.path), sql)
  assert.deepEqual(v2.data, input.data)
  assert.equal(v2.skipped, 1)
  assert.equal(v2.attachments, 1)
  const { password, read, call } = online,
    before = await read()
  const job = { password, revision: before.revision, selected: input.data, confirmed: true }
  assert.equal((await call('import', { ...job, password: local.password })).status, 403)
  assert.equal((await call('import', { ...job, confirmed: false })).status, 400)
  assert.equal((await call('import', { ...job, selected: { ...job.selected, parents: [] } })).status, 400)
  assert.equal(
    (await call('import', { ...job, selected: { guests: [...input.data.guests, input.data.guests[0]] } }))
      .status,
    400,
  )
  assert.deepEqual(await read(), before)
  const result = await call('import', job)
  assert.equal(result.status, 200)
  const now = await read()
  assert.equal(now.guests.length, 94)
  assert.equal(totals(now.guests).total, 2)
  assert.equal(now.guests[2].name, guests[2].name)
  assert.equal(now.tasks[0].done, true)
  assert.equal(finance(now.suppliers).due, 48475)
  assert.equal(now.settings.venue, 'Endereço particular')
  assert.equal(now.messages[0].message, 'Familiares')
  assert.equal((await call('save', { table: 'tasks', value: before.tasks[0] })).status, 409)
  assert.equal((await call('import', job)).status, 409)
  const backup = await (await call('previous', { id: now.history[0].id })).json()
  assert.deepEqual(backup, take(before))
  assert.equal((await call('import', { ...job, revision: now.revision, selected: backup })).status, 200)
  const reverted = await read()
  assert.deepEqual(reverted.guests, before.guests)
  assert.deepEqual(reverted.suppliers, before.suppliers)
  assert.equal(reverted.settings.venue, before.settings.venue)
  assert.equal(reverted.history.length, 2)
  assert.equal((await call('access', { password, setup: false })).status, 200)
  assert.equal((await call('access', { password: local.password, setup: false })).status, 401)
})

test('Seleção parcial, edição concorrente durante o lote e retenção das três cópias', async (t) => {
  const { call, read, password, db } = await env(t)
  const before = await read()
  const selected = { guests: [{ ...newGuest(), name: 'Convidado local', version: 1, updated: 1 }] }
  const job = { password, revision: before.revision, selected, confirmed: true }
  const racing = {
    ...db,
    batch(q) {
      if (q.length === 4) db.prepare('UPDATE tasks SET version=version+1,done=1').run()
      return db.batch(q)
    },
  }
  assert.equal((await call('import', job, {}, racing)).status, 409)
  let now = await read()
  assert.equal(now.history.length, 0)
  assert.equal(now.guests.length, 0)
  assert.ok(now.tasks.every((r) => r.done))
  for (let i = 0; i < 4; i++) {
    assert.equal((await call('import', { ...job, revision: now.revision })).status, 200)
    now = await read()
  }
  assert.equal(now.history.length, 3)
  assert.equal(now.guests.length, 1)
  assert.deepEqual(now.settings, before.settings)
  assert.ok(now.tasks.every((r) => r.done))
})

test('Uma falha de gravação desfaz o lote completo, inclusive o ponto de restauração', async (t) => {
  const { db, call, read, password } = await env(t)
  const before = await read()
  db.prepare(
    "CREATE TRIGGER erro_teste BEFORE INSERT ON tasks BEGIN SELECT RAISE(ABORT,'erro simulado'); END",
  ).run()
  const r = await call('import', {
    revision: before.revision,
    password,
    confirmed: true,
    selected: { guests: [{ ...newGuest(), name: 'Exemplo', version: 1, updated: 1 }], tasks: before.tasks },
  })
  assert.equal(r.status, 500)
  assert.deepEqual(await read(), before)
})
