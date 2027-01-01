/**
 * Passa retratos, cartas ilustradas e texturas da interface para a paleta em pixel art (RAMPS em app/game/graphics/pixel.ts).
 * Rode depois de `build-images.mjs` ou `build-artes.mjs`. Imagem já convertida é reconhecida pelo tamanho e fica como está.
 * Requer Playwright com Chromium disponível na máquina (não é dependência do projeto).
 */
import { createRequire } from 'node:module'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'
const { chromium } = createRequire(import.meta.url)('playwright')
const root = new URL('..', import.meta.url).pathname
const img = join(root, 'public/img')
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, cacheDir: join(root, 'node_modules/.vite-gallery') })
const { RAMPS, nearest } = await server.ssrLoadModule('/app/game/graphics/pixel.ts')
await server.close()
const browser = await chromium.launch()
const page = await browser.newPage()
await page.evaluate(`window.RAMPS = ${JSON.stringify(RAMPS)}; window.pick = (${nearest.toString()})(RAMPS.flat())`)

/** lado em pixels de arte; `up` amplia de volta para quem aparece no tamanho natural */
const JOBS = [
  ['retratos', f => (/^heroi-\w+-\d|^caminho-[^-]+\.|^caminho-.*(?<!-b)\.webp$/.test(f) ? { w: 140 } : /^castelo-/.test(f) ? { w: 112 } : { w: 72 })],
  ['artes', () => ({ w: 200 })],
]
let n = 0
const run = async (file, { w, up = 1, flat = false }) => {
  const u = `data:image/webp;base64,${readFileSync(file).toString('base64')}`
  const r = await page.evaluate(async ([u, w, up, flat]) => {
    const im = new Image()
    im.src = u
    await im.decode()
    const W = w
    const H = Math.round((im.height / im.width) * w)
    if (im.width === W * up) return null
    const cv = (a, b) => Object.assign(document.createElement('canvas'), { width: a, height: b })
    // redução em degraus: cada pixel de arte é a média da área que ele cobre
    let src = im
    let [sw, sh] = [im.width, im.height]
    while (sw / 2 > W) { const c = cv(sw >> 1, sh >> 1); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); src = c; sw = c.width; sh = c.height }
    const c = cv(W, H)
    const g = c.getContext('2d', { willReadFrequently: true })
    g.imageSmoothingQuality = 'high'
    g.drawImage(src, 0, 0, W, H)
    const d = g.getImageData(0, 0, W, H)
    const p = d.data
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
    const solid = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) solid[i] = p[i * 4 + 3] > 120 ? 1 : 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x
      const k = i * 4
      if (!solid[i]) {
        // contorno escuro de um pixel em volta da figura
        const near = (x && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || (y && solid[i - W]) || (y < H - 1 && solid[i + W])
        p[k] = 10; p[k + 1] = 7; p[k + 2] = 18; p[k + 3] = near ? 255 : 0
        continue
      }
      let v = [p[k] / 255, p[k + 1] / 255, p[k + 2] / 255]
      const l = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11
      const s = Math.max(0, 1 - l / 0.42)
      v = [v[0] * (1 - s * 0.1), v[1] * (1 - s * 0.16), v[2] * (1 + s * 0.16) + s * 0.03].map(a => Math.min(1, Math.max(0, (a - 0.5) * 1.1 + (flat ? 0.5 : 0.49) + ((B[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 0.035)))
      const q = window.pick(v[0], v[1], v[2])
      p[k] = q[0]; p[k + 1] = q[1]; p[k + 2] = q[2]; p[k + 3] = 255
    }
    g.putImageData(d, 0, 0)
    if (up === 1) return c.toDataURL('image/webp', 1)
    const o = cv(W * up, H * up)
    const go = o.getContext('2d')
    go.imageSmoothingEnabled = false
    go.drawImage(c, 0, 0, o.width, o.height)
    return o.toDataURL('image/webp', 1)
  }, [u, w, up, flat])
  if (r) { writeFileSync(file, Buffer.from(r.split(',')[1], 'base64')); n++ }
}
for (const [dir, rule] of JOBS) for (const f of readdirSync(join(img, dir))) if (f.endsWith('.webp')) await run(join(img, dir, f), rule(f))
await run(join(img, 'castelo-real.webp'), { w: 176 })

/* texturas da interface, desenhadas ponto a ponto: cada ponto vale 3 pixels de tela */
const tex = await page.evaluate(() => {
  let s = 11
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const make = (w, h, f) => {
    const c = Object.assign(document.createElement('canvas'), { width: w * 3, height: h * 3 })
    const g = c.getContext('2d')
    f((x, y, a, b, k) => { g.fillStyle = k; g.fillRect((((x % w) + w) % w) * 3, (((y % h) + h) % h) * 3, a * 3, b * 3) })
    return c.toDataURL('image/webp', 1)
  }
  return {
    // tábuas velhas: junta escura, fio de luz em cima, veios curtos e pregos
    madeira: make(160, 72, (r) => {
      for (let p = 0; p < 4; p++) {
        const y = p * 18
        r(0, y, 160, 18, ['#33201f', '#2c1b20', '#37232a', '#2f1d1d'][p])
        for (let i = 0; i < 46; i++) { const l = 4 + Math.floor(rnd() * 16); const x = Math.floor(rnd() * (160 - l)); r(x, y + 2 + Math.floor(rnd() * 14), l, 1, rnd() < 0.55 ? '#231419' : '#4d3026') }
        r(0, y, 160, 1, '#4d3026')
        r(0, y + 17, 160, 1, '#0e0913')
        const j = Math.floor(rnd() * 130) + 10
        r(j, y, 1, 18, '#0e0913')
        for (const q of [j - 4, j + 4]) { r(q, y + 4, 2, 2, '#7b7686'); r(q, y + 12, 2, 2, '#7b7686'); r(q, y + 5, 2, 1, '#1b1826'); r(q, y + 13, 2, 1, '#1b1826') }
      }
    }),
    // ferro batido: chapa fria com marcas de martelo
    metal: make(128, 128, (r) => {
      r(0, 0, 128, 128, '#221e2f')
      for (let i = 0; i < 260; i++) { const x = Math.floor(rnd() * 124); const y = Math.floor(rnd() * 126); const l = 2 + Math.floor(rnd() * 4); r(x, y, l, 1, '#2f2b3f'); r(x, y + 1, l, 1, '#181423') }
    }),
    // pergaminho: manchas chapadas e fibras, claro o bastante para texto escuro
    pergaminho: make(128, 128, (r) => {
      r(0, 0, 128, 128, '#dcc08c')
      for (let i = 0; i < 90; i++) { const x = Math.floor(rnd() * 100); const y = Math.floor(rnd() * 120); const l = 6 + Math.floor(rnd() * 20); for (let j = 0; j < 3; j++) r(x + Math.floor(rnd() * 4), y + j, l - j * 2, 1, '#d6b882') }
      for (let i = 0; i < 120; i++) r(Math.floor(rnd() * 122), Math.floor(rnd() * 127), 1 + Math.floor(rnd() * 4), 1, rnd() < 0.5 ? '#e6cf9e' : '#c9a86f')
    }),
  }
})
for (const k in tex) writeFileSync(join(img, `texturas/${k}.webp`), Buffer.from(tex[k].split(',')[1], 'base64'))
console.log(`${n} imagens convertidas`)
await browser.close()
