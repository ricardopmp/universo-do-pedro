import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
export function openSqlite(file = ':memory:') {
  const conn = new DatabaseSync(file)
  conn.exec('CREATE TABLE IF NOT EXISTS _migrations(id TEXT PRIMARY KEY)')
  for (const file of fs
    .readdirSync('drizzle')
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    if (conn.prepare('SELECT 1 FROM _migrations WHERE id=?').get(file)) continue
    conn.exec('BEGIN')
    try {
      conn.exec(fs.readFileSync('drizzle/' + file, 'utf8'))
      conn.prepare('INSERT INTO _migrations VALUES(?)').run(file)
      conn.exec('COMMIT')
    } catch (e) {
      conn.exec('ROLLBACK')
      throw e
    }
  }
  class Statement {
    constructor(sql) {
      this.s = conn.prepare(sql)
      this.p = []
    }
    bind(...args) {
      this.p = args
      return this
    }
    first() {
      return this.s.get(...this.p) ?? null
    }
    run() {
      if (this.s.columns().length) return { results: this.s.all(...this.p), meta: { changes: 0 } }
      return { results: [], meta: this.s.run(...this.p) }
    }
  }
  return {
    db: {
      prepare: (sql) => new Statement(sql),
      batch: (queries) => {
        conn.exec('BEGIN')
        try {
          const results = queries.map((q) => q.run())
          conn.exec('COMMIT')
          return results
        } catch (e) {
          conn.exec('ROLLBACK')
          throw e
        }
      },
    },
    close: () => conn.close(),
  }
}
