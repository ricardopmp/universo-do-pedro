import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
import { openSqlite } from '../server/sqlite.js'
import { api } from '../server/api.js'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'

const dir = mkdtempSync(join(tmpdir(), 'pedro-package-'))
const testPath = join(dir, 'pedro.sqlite')
const store = openSqlite(testPath)
const domain = 'https://festa.test'
const call = (route, options = {}) =>
  worker.fetch(new Request(new URL(route, domain), options), { DB: store.db })
try {
  const response = await call('/')
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.equal(await (await call('/admin')).text(), html)
  assert.equal(await (await call('/previa')).text(), html)
  assert.equal((await call('/server/guest-list.js')).status, 404)
  for (const path of ['/api/event', '/api/board', '/pedro.sqlite', '/Backups', '/api/media/test']) {
    assert.ok([401, 404].includes((await call(path)).status), path)
  }
  const found = new Set()
  const chunks = new Map()
  const visit = async (link) => {
    if (found.has(link)) return
    found.add(link)
    const response = await call(link)
    assert.equal(response.status, 200, link)
    const bytes = await response.arrayBuffer()
    assert.ok(bytes.byteLength > 50)
    if (!link.match(/\.(js|css)$/)) return
    const text = new TextDecoder().decode(bytes)
    chunks.set(link, text)
    if (link.includes('import.worker-')) {
      assert.match(response.headers.get('content-security-policy'), /wasm-unsafe-eval/)
      return
    }
    await visitLinks(text)
  }
  async function visitLinks(s) {
    for (const found of s.matchAll(/(?:\/?assets\/|\.\/)([\w.-]+\.(?:js|css|webp|woff2|svg))\b/g))
      await visit('/assets/' + found[1])
  }
  await visitLinks(html)
  assert.ok([...found].some((n) => n.includes('Admin-') && n.endsWith('.css')))
  assert.ok([...found].some((n) => n.includes('pedro-')))
  assert.ok([...found].some((n) => n.includes('import.worker-')))
  const password = crypto.randomUUID()
  const headers = { 'content-type': 'application/json', origin: domain }
  const initialize = {
    method: 'POST',
    headers: { ...headers, 'oai-authenticated-user-id': 'teste-local' },
    body: JSON.stringify({ setup: true, password }),
  }
  const denied = await call('/api/access', initialize)
  assert.equal(denied.status, 403)
  const dev = await api(new Request(domain + '/api/access', initialize), store.db, true)
  assert.equal(dev.status, 200)
  const login = await call('/api/access', {
    method: 'POST',
    headers,
    body: JSON.stringify({ setup: false, password }),
  })
  assert.equal(login.status, 200)
  assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Strict;.*Secure/)
  const cookie = login.headers.get('set-cookie').split(';')[0]
  const board = await (await call('/api/board', { headers: { cookie } })).json()
  assert.deepEqual(board.guests, [])
  assert.equal(board.tasks.length, 4)
  assert.deepEqual(board.history, [])
  const after = await call('/api/import', {
    method: 'POST',
    headers: { ...headers, cookie },
    body: JSON.stringify({
      selected: { tasks: board.tasks },
      password,
      confirmed: true,
      revision: board.revision,
    }),
  })
  assert.equal(after.status, 200)
  const code = [...chunks].find(([s]) => s.includes('import.worker-'))[1]
  const workerEnv = {
    console,
    TextEncoder,
    TextDecoder,
    URL,
    setTimeout,
    clearTimeout,
    crypto,
    atob,
    btoa,
    performance,
    location: { href: domain + '/assets/reader.js' },
    importScripts() {},
    WorkerGlobalScope: class {},
  }
  workerEnv.self = workerEnv
  let reply
  workerEnv.postMessage = (v) => {
    reply = v
  }
  vm.runInNewContext(code, workerEnv, { timeout: 8000 })
  const payload = new TextEncoder().encode(
    JSON.stringify({
      format: 'universo-pedro/painel-v1',
      data: { guests: [], tasks: board.tasks, settings: board.settings, suppliers: [], messages: [] },
    }),
  )
  await workerEnv.onmessage({ data: payload.buffer })
  assert.ok(reply.result, reply.error)
  assert.equal(reply.result.data.tasks.length, 4)
  const bytes = readFileSync(testPath)
  reply = undefined
  await workerEnv.onmessage({
    data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  })
  assert.ok(reply.result, reply.error)
  assert.equal(reply.result.data.tasks.length, 4)
  assert.deepEqual(Object.keys(reply.result.data).sort(), [
    'guests',
    'messages',
    'settings',
    'suppliers',
    'tasks',
  ])
  console.log(
    'Worker, arquivos do navegador, leitor compilado, bloqueio de visitantes, sessão e importação verificados.',
    found.size,
    'arquivos.',
  )
} finally {
  store.close()
  rmSync(dir, { recursive: true, force: true })
}
