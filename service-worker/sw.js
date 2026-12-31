/**
 * Service worker do jogo. Duas regras o mantêm simples:
 * 1. Com rede, a página vem sempre do servidor; a cópia guardada só entra quando a rede falha.
 *    Assim nenhum navegador fica preso em uma versão antiga.
 * 2. A instalação depende só do código e das fontes. Imagens e sons são guardados depois, um a um:
 *    um arquivo bloqueado (anúncios, proteção contra robôs) não impede a atualização.
 * Ele nunca recarrega a página. Quem decide isso é o menu do jogo.
 */
const FILES = self.__WB_MANIFEST
const isMedia = f => /\.(mp3|webp|png|jpe?g)$/.test(f.url)
const path = u => new URL(u, self.location.origin).pathname
const core = FILES.filter(f => !isMedia(f))
const media = new Map(FILES.filter(isMedia).map(f => [path(f.url), f.revision]))
const MEDIA = 'eb-midia'
const PREFIX = 'eb-nucleo-'
const CORE = PREFIX + hash(JSON.stringify(core))
const PATIENCE = 3500

function hash(s) {
  let h = 0x811C9DC5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}
const keyOf = p => `${p}?r=${media.get(p)}`
/** executa `f` para cada item, `n` por vez */
async function each(list, n, f) {
  const q = [...list]
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()) }))
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CORE)
  await each(core, 5, async (f) => {
    const p = path(f.url)
    // sem revisão, o nome já traz o conteúdo: a cópia de uma versão anterior serve
    const old = f.revision ? null : await caches.match(p)
    const r = old ?? await fetch(p, { cache: 'reload' })
    if (!r.ok) throw new Error(`${r.status} ${p}`)
    await c.put(p, r)
  })
  await self.skipWaiting()
})()))

self.addEventListener('activate', e => e.waitUntil((async () => {
  // a versão anterior fica guardada: uma partida aberta nela ainda pode pedir seus arquivos
  const names = (await caches.keys()).filter(n => n.startsWith(PREFIX) && n !== CORE)
  await Promise.all(names.slice(0, -1).map(n => caches.delete(n)))
})()))

let filling
/** Guarda imagens e sons para jogar sem rede. O que falhar fica para a próxima abertura. */
function fill() {
  return filling ??= (async () => {
    const c = await caches.open(MEDIA)
    const have = new Set((await c.keys()).map((r) => { const u = new URL(r.url); return u.pathname + u.search }))
    const want = new Set([...media.keys()].map(keyOf))
    let missed = 0
    await each([...media.keys()].filter(p => !have.has(keyOf(p))), 3, async (p) => {
      // o servidor começou a recusar: insistir só piora
      if (missed > 4) return
      try {
        const r = await caches.match(`${p}?__WB_REVISION__=${media.get(p)}`) ?? await fetch(p, { cache: 'no-cache' })
        if (r.ok) await c.put(keyOf(p), r)
        else missed++
      } catch { missed++ }
    })
    for (const k of have) if (!want.has(k)) await c.delete(k)
    // caches do service worker antigo
    if (!missed) for (const n of await caches.keys()) if (n.startsWith('workbox-') || n === 'aberturas') await caches.delete(n)
    return !missed
  })().finally(() => { filling = undefined })
}

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting()
  if (e.data?.type === 'GUARDAR') e.waitUntil(fill())
})

async function page(req) {
  const saved = await caches.open(CORE).then(c => c.match('/'))
  const net = fetch(req)
  if (!saved) return net
  const late = new Promise(r => setTimeout(r, PATIENCE))
  try {
    const r = await Promise.race([net, late])
    if (r && (r.ok || r.type === 'opaqueredirect')) return r
  } catch { /* sem rede */ }
  net.catch(() => {})
  return saved
}

async function mediaFile(req, p) {
  const c = await caches.open(MEDIA)
  const hit = await c.match(keyOf(p))
  if (hit) return hit
  try {
    const r = await fetch(req)
    if (r.status === 200) {
      const copy = r.clone()
      // guardar é um extra: sem espaço, o jogo segue pela rede
      c.put(keyOf(p), copy).catch(() => {})
    }
    if (r.ok) return r
    return await caches.match(p, { ignoreSearch: true }) ?? r
  } catch (err) {
    const old = await caches.match(p, { ignoreSearch: true })
    if (old) return old
    throw err
  }
}

self.addEventListener('fetch', (e) => {
  const { request: q } = e
  const u = new URL(q.url)
  if (q.method !== 'GET' || u.origin !== self.location.origin) return
  if (q.mode === 'navigate') return e.respondWith(page(q))
  // o jogo pergunta a versão do servidor com ?v=: a resposta não pode vir daqui
  if (u.searchParams.has('v') || u.searchParams.has('t') || u.pathname === '/sw.js') return
  if (media.has(u.pathname)) return e.respondWith(mediaFile(q, u.pathname))
  if (u.pathname.startsWith('/_nuxt/') || core.some(f => path(f.url) === u.pathname)) e.respondWith((async () => await caches.open(CORE).then(c => c.match(u.pathname)) ?? await caches.match(u.pathname) ?? fetch(q))())
})
