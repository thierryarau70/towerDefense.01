/**
 * Gera retratos, texturas da interface, ícones do PWA e telas de abertura a partir dos modelos do jogo.
 * `node scripts/build-images.mjs retratos` refaz só os retratos.
 * Requer Playwright com Chromium disponível na máquina (não é dependência do projeto).
 */
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'
const { chromium } = createRequire(import.meta.url)('playwright')
const root = new URL('..', import.meta.url).pathname
const pub = join(root, 'public')
for (const d of ['img/retratos', 'img/texturas', 'icons', 'splash']) mkdirSync(join(pub, d), { recursive: true })
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { port: 5198, hmr: false, ws: false }, cacheDir: join(root, 'node_modules/.vite-gallery') })
await server.listen()
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
page.on('pageerror', e => console.error(e.message))
await page.goto('http://localhost:5198/tests/visual/retratos.html')
await page.waitForFunction('window.ready')
const ids = await page.evaluate('window.ids')
// `retratos <filtro>` refaz só os arquivos cujo nome casa com o filtro
const only = process.argv[2] === 'retratos' && process.argv[3] ? new RegExp(process.argv[3]) : null
const save = (f, u) => { if (u && (!only || only.test(f))) writeFileSync(join(pub, f), Buffer.from(u.split(',')[1], 'base64')) }
const shot = async (k, i, t, s, f, w) => only && !only.test(i) && !only.test(`${i}-${t}`) ? {} : page.evaluate(([k, i, t, s, f, w]) => window.shot(k, i, t, s, f, w), [k, i, t, s, f, w ?? s])
for (const c of ['guerreiro', 'arqueiro', 'mago', 'paladino']) {
  save(`img/retratos/heroi-${c}.webp`, (await shot('heroi', c, 1, 192, 'busto')).u)
  for (const t of [0, 2, 4]) save(`img/retratos/heroi-${c}-${t}.webp`, (await shot('heroi', c, t, 520, 'corpo', 420)).u)
}
for (const i of ids.specs) {
  save(`img/retratos/caminho-${i}.webp`, (await shot('caminho', i, 2, 360, 'corpo', 300)).u)
  save(`img/retratos/caminho-${i}-b.webp`, (await shot('caminho', i, 2, 192, 'busto')).u)
}
for (const i of [...ids.troops, ...ids.enemies]) save(`img/retratos/${i}.webp`, (await shot('unidade', i, 0, 200, 'busto')).u)
for (const i of ids.bosses) save(`img/retratos/${i}.webp`, (await shot('unidade', i, 0, 200, 'busto')).u)
for (const i of ids.buildings) save(`img/retratos/${i}.webp`, (await shot('construcao', i, i === 'castelo' ? 1 : 2, 200, 'corpo')).u)
for (const t of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) save(`img/retratos/castelo-${t}.webp`, (await shot('construcao', 'castelo', t, 256, 'corpo')).u)
save('img/castelo-real.webp', (await shot('construcao', 'castelo', 10, 640, 'corpo')).u)
if (process.argv[2] === 'retratos') process.exit(0)
const castle = (await shot('construcao', 'castelo', 5, 1024, 'corpo')).png
const knight = (await shot('heroi', 'guerreiro', 2, 1024, 'corpo')).png

/* ---- texturas ---- */
const tex = await page.evaluate(() => {
  const make = (w, h, f, q = 0.8) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    f(c.getContext('2d'), w, h)
    return c.toDataURL('image/webp', q)
  }
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const wood = make(512, 384, (g, w, h) => {
    for (let p = 0; p < 4; p++) {
      const y0 = p * 96
      const b = 30 + rnd() * 9
      g.fillStyle = `rgb(${b * 1.5},${b},${b * 0.66})`
      g.fillRect(0, y0, w, 96)
      for (let i = 0; i < 70; i++) {
        const y = y0 + rnd() * 96
        g.strokeStyle = rnd() > 0.55 ? `rgba(12,7,3,${0.1 + rnd() * 0.25})` : `rgba(170,115,66,${0.03 + rnd() * 0.08})`
        g.lineWidth = 0.5 + rnd() * 1.6
        g.beginPath()
        const a = rnd() * 3
        const k = 1 + Math.floor(rnd() * 3)
        for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * k) * a)
        g.stroke()
      }
      g.fillStyle = 'rgba(0,0,0,.6)'
      g.fillRect(0, y0 + 93, w, 3)
      g.fillStyle = 'rgba(255,205,145,.07)'
      g.fillRect(0, y0, w, 2)
      const n = 60 + rnd() * 390
      for (const x of [n, n + 14]) { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(x, y0 + 48, 3.4, 0, 7); g.fill(); g.fillStyle = 'rgba(190,160,110,.35)'; g.beginPath(); g.arc(x - 0.8, y0 + 47, 1.7, 0, 7); g.fill() }
    }
  })
  const blot = (g, w, h, n, colors, r0, r1) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w
      const y = rnd() * h
      const r = r0 + rnd() * r1
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        const c = colors[i % colors.length]
        q.addColorStop(0, c)
        q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'))
        g.fillStyle = q
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
      }
    }
  }
  const paper = make(384, 384, (g, w, h) => {
    g.fillStyle = '#e2cf9f'
    g.fillRect(0, 0, w, h)
    blot(g, w, h, 60, ['rgba(150,105,50,0.10)', 'rgba(255,246,214,0.22)', 'rgba(120,80,40,0.07)'], 20, 80)
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${rnd() > 0.5 ? '110,75,35' : '255,248,220'},${0.05 + rnd() * 0.12})`; g.lineWidth = 0.7; const x = rnd() * w; const y = rnd() * h; const a = rnd() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke() }
  })
  const metal = make(256, 256, (g, w, h) => {
    g.fillStyle = '#33363c'
    g.fillRect(0, 0, w, h)
    blot(g, w, h, 40, ['rgba(0,0,0,0.16)', 'rgba(170,180,200,0.07)'], 10, 40)
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '0,0,0' : '200,210,225'},${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 9, 1) }
  })
  return { wood, paper, metal }
})
save('img/texturas/madeira.webp', tex.wood)
save('img/texturas/pergaminho.webp', tex.paper)
save('img/texturas/metal.webp', tex.metal)

/* ---- ícones e aberturas ---- */
const bg = 'radial-gradient(circle at 50% 38%, #2f5a45 0%, #1b3429 45%, #101512 100%)'
const art = (px, pad, ring) => `<div style="width:${px}px;height:${px}px;background:${bg};position:relative;overflow:hidden">
<div style="position:absolute;inset:0;background:conic-gradient(from 8deg at 50% 46%, rgba(255,214,120,.16) 0 8deg, transparent 8deg 22deg, rgba(255,214,120,.12) 22deg 30deg, transparent 30deg 45deg, rgba(255,214,120,.16) 45deg 53deg, transparent 53deg 75deg, rgba(255,214,120,.12) 75deg 82deg, transparent 82deg 110deg, transparent 250deg, rgba(255,214,120,.12) 250deg 258deg, transparent 258deg 285deg, rgba(255,214,120,.16) 285deg 294deg, transparent 294deg 316deg, rgba(255,214,120,.12) 316deg 325deg, transparent 325deg)"></div>
<img src="${castle}" style="position:absolute;left:${50 - pad / 2}%;top:${46 - pad / 2}%;width:${pad}%;filter:drop-shadow(0 ${px * 0.02}px ${px * 0.03}px rgba(0,0,0,.7))">
${ring ? `<div style="position:absolute;inset:${px * 0.028}px;border:${px * 0.022}px solid #d9ae4e;border-radius:${px * 0.15}px;box-shadow:inset 0 0 0 ${px * 0.006}px #5e4216,0 0 0 ${px * 0.006}px #5e4216"></div>` : ''}</div>`
const p2 = await browser.newPage()
const render = async (html, w, h, file, jpg) => {
  await p2.setViewportSize({ width: w, height: h })
  await p2.setContent(`<style>*{margin:0;box-sizing:border-box}</style>${html}`)
  await p2.waitForFunction(() => [...document.images].every(i => i.complete))
  await p2.screenshot({ path: join(pub, file), ...(jpg ? { type: 'jpeg', quality: 82 } : {}) })
}
await render(art(512, 88, true), 512, 512, 'icons/icon-512.png')
await render(art(192, 88, true), 192, 192, 'icons/icon-192.png')
await render(art(512, 68, false), 512, 512, 'icons/maskable-512.png')
await render(art(192, 68, false), 192, 192, 'icons/maskable-192.png')
await render(art(180, 82, false), 180, 180, 'icons/apple-touch-icon.png')
await render(art(48, 96, false), 48, 48, 'icons/favicon-48.png')
const font = `@import url('data:text/css,');@font-face{font-family:Cinzel;font-weight:900;src:url(data:font/woff2;base64,${(await import('node:fs')).readFileSync(join(root, 'node_modules/@fontsource/cinzel/files/cinzel-latin-900-normal.woff2')).toString('base64')})}`
const splash = (w, h) => { const m = Math.min(w, h); return `<style>${font}</style><div style="width:${w}px;height:${h}px;background:${bg};display:flex;flex-direction:column;align-items:center;justify-content:center"><img src="${castle}" style="width:${m * 0.52}px;filter:drop-shadow(0 ${m * 0.02}px ${m * 0.03}px rgba(0,0,0,.7))"><div style="font:900 ${m * 0.085}px Cinzel;letter-spacing:.04em;color:#ecc868;text-shadow:0 ${m * 0.005}px 0 #5e3f12,0 ${m * 0.012}px ${m * 0.02}px #000">ETERNAL BASTION</div></div>` }
/* [largura, altura, densidade] em pontos: iPhones e iPads em circulação */
const dev = [[440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [390, 844, 3], [428, 926, 3], [414, 896, 3], [414, 896, 2], [375, 812, 3], [375, 667, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1194, 2], [1024, 1366, 2]]
for (const [w, h, d] of dev) for (const [a, b] of [[w, h], [h, w]]) await render(splash(a * d, b * d), a * d, b * d, `splash/${a * d}x${b * d}.jpg`, true)
writeFileSync(join(root, 'app/utils/splash.ts'), `// Gerado por scripts/build-images.mjs: [largura, altura, densidade] em pontos.\nexport const SPLASH: [number, number, number][] = ${JSON.stringify(dev)}\n`)
await browser.close()
await server.close()
void knight
console.log('imagens geradas')
process.exit(0)
