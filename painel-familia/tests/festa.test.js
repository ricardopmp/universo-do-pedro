import test from 'node:test'
import assert from 'node:assert/strict'
import { api } from '../server/api.js'
import { openSqlite } from '../server/sqlite.js'
import { convidadosFicticios } from './fixtures/convidados.js'
import { totals, newGuest, schemas, finance, fresh, csv, initial, moment } from '../shared/model.js'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

function simulate(t, persist = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'party-'))
  const file = persist ? path.join(dir, 'test.sqlite') : ':memory:'
  let store = openSqlite(file),
    cookie = ''
  const password = crypto.randomUUID()
  t.after(() => {
    store.close()
    fs.rmSync(dir, { force: true, recursive: true })
  })
  async function call(route, body, role = 'parent') {
    const headers = new Headers({ 'Content-Type': 'application/json', Origin: 'https://example.test' })
    if (role === 'parent') headers.set('Cookie', cookie)
    if (role === 'owner') headers.set('oai-authenticated-user-id', 'test-owner')
    const r = await api(
      new Request('https://example.test/api/' + route, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        body: JSON.stringify(body),
      }),
      store.db,
      role === 'owner' && body?.setup === true,
    )
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
    return r
  }
  async function setup() {
    const r = await call('access', { password, setup: true }, 'owner')
    assert.equal(r.status, 200)
    assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict;/)
  }
  async function board() {
    const r = await call('board')
    assert.equal(r.status, 200)
    return r.json()
  }
  return {
    call,
    board,
    setup,
    password,
    reopen() {
      store.close()
      store = openSqlite(file)
    },
  }
}
test('Primeiro acesso sem dados pessoais e importação de lista com lacunas e homônimos', async (t) => {
  const { setup, call, board } = simulate(t)
  await setup()
  assert.deepEqual((await board()).guests, [])
  assert.equal((await call('addMany', convidadosFicticios())).status, 201)
  const g = (await board()).guests
  assert.equal(g.length, 94)
  assert.equal(new Set(g.map((x) => x.ref)).size, 94)
  assert.deepEqual(totals(g), {
    adults: 0,
    kids: 0,
    total: 0,
    yes: 0,
    no: 0,
    pending: 94,
    sent: 0,
    expectedA: 77,
    expectedK: 17,
  })
  for (const ref of ['A24', 'A25', 'C08', 'C16', 'C17']) assert.ok(!g.some((x) => x.ref === ref))
  assert.equal(g.filter((x) => x.name === 'Pessoa de teste repetida').length, 3)
  assert.ok(!g.some((x) => x.star || x.name.includes('*') || x.note.includes('*')))
  assert.equal(g.filter((x) => x.review).length, 13)
})
test('Convite não libera gestão nem cadastro inicial para visitantes', async (t) => {
  const { call, password, setup } = simulate(t)
  assert.equal((await call('access', { password, setup: true })).status, 403)
  await setup()
  assert.equal((await call('access', { password, setup: true }, 'owner')).status, 403)
  for (const route of ['board', 'save', 'delete', 'addMany'])
    assert.equal((await call(route, route === 'board' ? undefined : {}, 'visitor')).status, 401)
  assert.equal((await call('logout', {})).status, 200)
  assert.equal((await call('board')).status, 401)
  assert.equal((await call('access', { password: password + 'wrong', setup: false })).status, 401)
  assert.equal((await call('access', { password, setup: false })).status, 200)
  assert.equal((await call('board')).status, 200)
})
test('Adicionar adulto e criança, reabrir banco, confirmar, recusar, desmarcar e excluir', async (t) => {
  const { call, setup, board, reopen } = simulate(t, true)
  const save = (value) => call('save', { table: 'guests', value })
  await setup()
  assert.equal((await call('addMany', convidadosFicticios())).status, 201)
  assert.equal((await board()).guests.length, 94)
  for (const child of [false, true])
    assert.equal(
      (await save({ ...newGuest(child), name: child ? 'Menor fictício' : 'Pessoa de teste' })).status,
      200,
    )
  reopen()
  const g = (await board()).guests
  assert.equal(g.length, 96)
  assert.equal(totals(g).expectedA, 78)
  assert.equal(totals(g).expectedK, 18)
  const [a, k] = g.slice(-2)
  assert.equal((await save({ ...a, stage: 'yes', sent: true })).status, 200)
  assert.equal((await save({ ...k, stage: 'yes' })).status, 200)
  assert.equal((await save({ ...k, kids: 3 })).status, 409)
  reopen()
  const r = await board()
  assert.equal(totals(r.guests).adults, 1)
  assert.equal(totals(r.guests).kids, 1)
  assert.equal(totals(r.guests).total, 2)
  assert.equal(totals(r.guests).sent, 1)
  assert.equal((await save({ ...r.guests.at(-2), stage: 'no' })).status, 200)
  assert.equal((await save({ ...r.guests.at(-1), stage: 'pending' })).status, 200)
  assert.equal(totals((await board()).guests).no, 1)
  assert.equal(totals((await board()).guests).total, 0)
  for (const row of (await board()).guests.slice(-2))
    assert.equal((await call('delete', { table: 'guests', id: row.id, version: row.version })).status, 200)
  assert.equal((await board()).guests.length, 94)
})
test('Recados e configurações ficam restritos à sessão', async (t) => {
  const { setup, call, board } = simulate(t)
  assert.equal((await call('message', { name: 'Ana', message: 'Feliz aniversário!' }, 'visitor')).status, 401)
  await setup()
  assert.equal((await call('message', { name: 'Ana', message: 'Feliz aniversário!' })).status, 201)
  const b = await board()
  assert.equal(b.messages.length, 1)
  assert.equal(totals(b.guests).total, 0)
  assert.equal(moment(initial).toISOString(), '2027-01-16T18:00:00.000Z')
  assert.equal(schemas.settings.safeParse({ ...initial, deadline: '2027-01-20' }).success, false)
  assert.equal(schemas.settings.safeParse({ ...initial, map: 'javascript:void(0)' }).success, false)
  const settings = { ...b.settings, venue: 'Teste de local', time: '18:25', pix: 'Teste' }
  assert.equal((await call('save', { table: 'settings', value: settings })).status, 200)
  assert.equal((await call('event', undefined, 'visitor')).status, 401)
  const event = await (await call('event')).json()
  assert.deepEqual(Object.keys(event).sort(), Object.keys(initial).sort())
  assert.equal(event.venue, settings.venue)
  assert.equal(event.pix, settings.pix)
})
test('Checklist persiste e as contas rejeitam pagamento maior que o contrato', async (t) => {
  const { setup, call, board } = simulate(t)
  await setup()
  const tasks = (await board()).tasks
  assert.equal(tasks.length, 4)
  assert.equal((await call('save', { table: 'tasks', value: { ...tasks[0], done: true } })).status, 200)
  assert.equal((await board()).tasks[0].done, true)
  const supplier = {
    ...fresh(),
    name: 'Fornecedor de teste',
    service: 'Fotografia',
    total: 100099,
    paid: 50060,
  }
  assert.equal((await call('save', { table: 'suppliers', value: { ...supplier, paid: 100100 } })).status, 400)
  assert.equal((await call('save', { table: 'suppliers', value: supplier })).status, 200)
  assert.deepEqual(finance((await board()).suppliers), { total: 100099, paid: 50060, due: 50039 })
})
test('CSV do buffet filtra e escapa campos de texto sem divulgar observações', () => {
  const rows = [
    { ...newGuest(), name: '=Casa "A"; teste', stage: 'yes', note: 'privado', adults: 2, kids: 3 },
    { ...newGuest(), name: 'Pendente' },
    { ...newGuest(), name: 'Recusa', stage: 'no' },
  ]
  const b = csv(rows, true)
  assert.match(b, /'=Casa ""A""; teste/)
  assert.match(b, /"2";"3";"5"/)
  assert.doesNotMatch(b, /privado|Pendente|Recusa/)
  assert.match(csv(rows), /Pendente/)
  assert.doesNotMatch(csv(rows), /privado/)
})
