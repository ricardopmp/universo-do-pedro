import { api } from './api.js'
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname
    if (path.startsWith('/api/')) return api(request, env.DB)
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    const key = ['/', '/admin', '/admin/', '/previa', '/previa/'].includes(path) ? '/index.html' : path
    if (!Object.hasOwn(FILES, key)) return new Response('Página não encontrada.', { status: 404 })
    const [type, data] = FILES[key]
    const headers = {
      'Content-Type': type,
      'Cache-Control': type.startsWith('text/html') ? 'no-cache' : 'public,max-age=2592000,immutable',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; worker-src 'self'",
    }
    if (key.startsWith('/assets/import.worker-') && key.endsWith('.js')) {
      headers['Content-Security-Policy'] =
        "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'"
    }
    if (request.method === 'HEAD') return new Response(null, { headers })
    const bin = atob(data),
      bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Response(bytes, { headers })
  },
}
