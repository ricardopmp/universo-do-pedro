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
import { derive, equal } from '../shared/password.js'
export const offline = import.meta.env.MODE === 'localonly'
export const hrefAdmin = offline ? '#admin' : '/admin',
  hrefHome = offline ? '#convite' : 'https://ricardopmp.github.io/universo-do-pedro/'
export const adminView = () => (offline ? location.hash === '#admin' : true)
const failure = (message, status = 400) => Object.assign(new Error(message), { status })
export async function request(path, body) {
  if (offline) return local(path, body)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), path === 'import' ? 45000 : 15000)
  let response
  try {
    response = await fetch('/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
  } catch {
    throw failure('Sem conexão. Verifique a internet e tente novamente.', 0)
  } finally {
    clearTimeout(timer)
  }
  const data = await response.json().catch(() => null)
  if (!data || !response.ok)
    throw failure(data?.error || 'Não foi possível concluir a solicitação.', response.status)
  return data
}
// O arquivo de demonstração usa somente dados do navegador. O site nunca desvia escritas para ele.
const key = 'universo.pedro.v1'
async function local(path, body) {
  const state = JSON.parse(localStorage.getItem(key) || 'null') || {
    board: { guests: [], messages: [], tasks: [], suppliers: [], settings: { ...initial, version: 1 } },
  }
  const logged = Boolean(state.password && Number(sessionStorage.getItem(key)) > Date.now()),
    b = state.board
  const save = (row) => ({ ...row, version: row.version + 1, updated: Date.now() })
  if (path === 'event') return b.settings
  if (path === 'session') return { logged, setup: !state.password, allowed: true }
  if (path === 'logout') {
    sessionStorage.removeItem(key)
    return { ok: true }
  }
  if (path === 'access') {
    const { password, setup } = access.parse(body),
      salt = state.salt || crypto.randomUUID()
    const verifier = await derive(password, salt)
    if (!state.password && setup) {
      state.password = verifier
      state.salt = salt
      b.tasks = freshTasks().map(save)
    } else if (!state.password || !equal(verifier, state.password)) throw failure('Senha incorreta.', 401)
    sessionStorage.setItem(key, String(Date.now() + 43200000))
  } else if (path === 'message') {
    b.messages.unshift(save({ ...fresh(), ...noteData.parse(body) }))
  } else {
    if (!logged) throw failure('Entre novamente.', 401)
    if (path === 'board') return b
    if (path === 'save') {
      const { value, table } = editing.parse(body)
      const row = schemas[table].parse(value)
      const rows = table === 'settings' ? [b.settings] : b[table]
      const index = rows.findIndex((r) => r.id === row.id)
      if ((rows[index]?.version || 0) !== row.version) throw failure(conflict, 409)
      if (table === 'settings') b.settings = save(row)
      else if (index === -1) rows.push(save(row))
      else rows[index] = save(row)
    } else if (path === 'addMany') b.guests.push(...batch.parse(body).map(save))
    else if (path === 'delete') {
      const { id, version, table } = removal.parse(body)
      const idx = b[table].findIndex((r) => r.id === id && r.version === version)
      if (idx === -1) throw failure(conflict, 409)
      b[table].splice(idx, 1)
    }
  }
  localStorage.setItem(key, JSON.stringify(state))
  return { ok: true }
}
export function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type })),
    link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
