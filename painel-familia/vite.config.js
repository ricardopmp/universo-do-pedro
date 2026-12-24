import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { MAX_BODY } from './shared/transfer.js'
import { api } from './server/api.js'
import { openSqlite } from './server/sqlite.js'
function backend() {
  return {
    name: 'universo-api',
    apply: 'serve',
    configureServer(server) {
      const store = openSqlite('pedro.sqlite')
      server.httpServer?.on('close', store.close)
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        try {
          const chunks = []
          let bytes = 0
          for await (const chunk of req) {
            bytes += chunk.length
            if (bytes > MAX_BODY) {
              res.statusCode = 413
              res.end()
              return
            }
            chunks.push(chunk)
          }
          const request = new Request(new URL(req.url, 'http://localhost'), {
            method: req.method,
            headers: req.headers,
            body: chunks.length ? Buffer.concat(chunks).toString() : undefined,
          })
          const r = await api(request, store.db, true)
          res.statusCode = r.status
          r.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(await r.text())
        } catch (e) {
          next(e)
        }
      })
    },
  }
}
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind(), backend()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite*', '**/server/**'] } },
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    assetsInlineLimit: mode === 'localonly' ? 1500000 : 4096,
    rollupOptions: mode === 'localonly' ? { output: { inlineDynamicImports: true } } : undefined,
  },
}))
