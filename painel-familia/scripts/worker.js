import fs from 'node:fs'
import { extname, sep } from 'node:path'
import { build } from 'esbuild'
const types = {
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
}
const files = {}
for (const name of fs.readdirSync('dist/client', { recursive: true })) {
  const type = types[extname(name)]
  if (type)
    files['/' + name.split(sep).join('/')] = [type, fs.readFileSync('dist/client/' + name).toString('base64')]
}
if (!files['/index.html']) throw new Error('Entrada ausente')
await build({
  entryPoints: ['server/worker.js'],
  outfile: 'dist/server/index.js',
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  platform: 'browser',
  define: { FILES: JSON.stringify(files) },
})
fs.mkdirSync('dist/.openai', { recursive: true })
if (fs.existsSync('.openai/hosting.json')) fs.cpSync('.openai/hosting.json', 'dist/.openai/hosting.json')
fs.cpSync('drizzle', 'dist/.openai/drizzle', { recursive: true })
fs.rmSync('dist/client', { recursive: true })
