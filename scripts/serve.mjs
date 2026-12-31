/** Servidor estático mínimo para conferir a versão gerada (.output/public). */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { pathToFileURL } from 'node:url'
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' }
export function serve(root, port) {
  const s = createServer(async (q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))
    const f = join(root, p === '/' ? 'index.html' : p)
    try {
      const b = await readFile(f)
      r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(b)
    } catch { r.writeHead(404).end('Não encontrado') }
  })
  return new Promise(ok => s.listen(port, () => ok(s)))
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4173)
  await serve(new URL('../.output/public', import.meta.url).pathname, port)
  console.log(`Eternal Bastion em http://localhost:${port}`)
}
