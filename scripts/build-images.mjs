/**
 * Gera retratos, ícones do PWA e telas de abertura a partir dos modelos do jogo. As texturas da interface saem de `build-pixel.mjs`.
 * `node scripts/build-images.mjs retratos` refaz só os retratos; `icones`, só os ícones e as aberturas.
 * Requer Playwright com Chromium disponível na máquina (não é dependência do projeto).
 */
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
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
if (process.argv[2] !== 'icones') {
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
}
if (process.argv[2] === 'retratos') process.exit(0)

/* ---- ícones e aberturas: o castelo já convertido por build-pixel.mjs sobre um crepúsculo em faixas ---- */
const castle = `data:image/webp;base64,${readFileSync(join(pub, 'img/castelo-real.webp')).toString('base64')}`
const bg = 'linear-gradient(#0a0712 0 12%, #140d22 12% 26%, #1f1538 26% 42%, #2f2050 42% 58%, #452c6e 58% 68%, #2f2050 68% 80%, #140d22 80%)'
const art = (px, pad, ring) => `<div style="width:${px}px;height:${px}px;background:${bg};position:relative;overflow:hidden">
<img src="${castle}" style="position:absolute;left:${50 - pad / 2}%;top:${46 - pad / 2}%;width:${pad}%;image-rendering:${px > 200 ? 'pixelated' : 'auto'}">
${ring ? `<div style="position:absolute;inset:${px * 0.028}px;border:${px * 0.022}px solid #b38a56;box-shadow:inset 0 0 0 ${px * 0.01}px #0a0712,0 0 0 ${px * 0.01}px #0a0712"></div>` : ''}</div>`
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
const font = `@import url('data:text/css,');@font-face{font-family:Jacquard;font-weight:400;src:url(data:font/woff2;base64,${readFileSync(join(root, 'node_modules/@fontsource/jacquard-24/files/jacquard-24-latin-400-normal.woff2')).toString('base64')})}`
const splash = (w, h) => { const m = Math.min(w, h); return `<style>${font}</style><div style="width:${w}px;height:${h}px;background:${bg};display:flex;flex-direction:column;align-items:center;justify-content:center"><img src="${castle}" style="width:${Math.max(1, Math.round((m * 0.52) / 176)) * 176}px;image-rendering:pixelated"><div style="font:400 ${m * 0.13}px Jacquard;color:#ffe690;text-shadow:0 ${m * 0.007}px 0 #8c5c30">Eternal Bastion</div></div>` }
/* [largura, altura, densidade] em pontos: iPhones e iPads em circulação */
const dev = [[440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [390, 844, 3], [428, 926, 3], [414, 896, 3], [414, 896, 2], [375, 812, 3], [375, 667, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1194, 2], [1024, 1366, 2]]
for (const [w, h, d] of dev) for (const [a, b] of [[w, h], [h, w]]) await render(splash(a * d, b * d), a * d, b * d, `splash/${a * d}x${b * d}.jpg`, true)
writeFileSync(join(root, 'app/utils/splash.ts'), `// Gerado por scripts/build-images.mjs: [largura, altura, densidade] em pontos.\nexport const SPLASH: [number, number, number][] = ${JSON.stringify(dev)}\n`)
await browser.close()
await server.close()
console.log('imagens geradas')
process.exit(0)
