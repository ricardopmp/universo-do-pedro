import initSqlJs from 'sql.js/dist/sql-wasm-inline.js'
import { decodeBackup } from './readBackup.js'
self.onmessage = async ({ data }) => {
  try {
    const SQL = await initSqlJs()
    self.postMessage({ result: decodeBackup(new Uint8Array(data), SQL) })
  } catch (e) {
    self.postMessage({ error: e.message || 'Não consegui ler o backup.' })
  }
}
