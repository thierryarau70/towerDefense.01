// Mede se os avisos de ataque aparecem: node scripts/sinais.mjs <mapas|todos> <qualidades> [fotos]
// Para cada aviso, compara a tela com e sem ele ao longo da borda. Precisa de `npx nuxt generate`.
//  dE  = mediana da maior diferença de cor (Lab) perto da borda; CR = mediana do contraste claro/escuro dentro da borda.
import { createRequire } from 'node:module'
import { serve } from './serve.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const MAPS = ['esmeralda', 'gelida', 'cinzas', 'deserto', 'pantano', 'lua', 'celestial', 'abismo']
const [, , maps = 'todos', quals = 'baixa,media', shots] = process.argv
const s = await serve('.output/public', 0)
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' })).newPage()
p.setDefaultTimeout(90000)
p.on('pageerror', e => console.log('ERRO', e.message))
await p.goto(`http://localhost:${s.address().port}/?debug=1`)
await p.waitForFunction(() => window.__EB?.store.screen.value === 'menu')
await p.addStyleTag({ content: 'main > *:not(canvas){display:none!important}' })
let worst = 999
for (const map of maps === 'todos' ? MAPS : maps.split(',')) for (const q of quals.split(',')) for (const [sky, time] of [['dia', 20], ['noite', 200]]) {
  const r = await p.evaluate(async ({ map, q, time }) => {
    const e = __EB.engine
    const proto = Object.getPrototypeOf(e.scene)
    window.__R ??= proto.render
    proto.render = () => {}
    __set({ quality: q, landscape: false, weather: false })
    await __EB.store.start('guerreiro', map)
    e.pause('medida')
    const w = e.world
    const c = e.scene
    Object.assign(w, { time, eventT: 1e9 })
    w.hero.setPos(0, 34)
    c.camera.zoomGoal = 34
    const gl = c.renderer
    const real = gl.render.bind(gl)
    gl.render = () => {}
    for (let i = 0; i < 50; i++) { w.step(1 / 30); __R.call(c, 1, 1 / 30); w.events.length = 0 }
    gl.render = real
    w.telegraphs.length = 0
    const grab = () => {
      __R.call(c, 1, 0)
      const k = gl.domElement
      const o = Object.assign(document.createElement('canvas'), { width: 960, height: 540 })
      const g = o.getContext('2d', { willReadFrequently: true })
      g.drawImage(k, 0, 0, 960, 540)
      return g.getImageData(0, 0, 960, 540).data
    }
    grab()
    const off = grab()
    const fx = ['fogo', 'gelo', 'raio', 'terra', 'sombra']
    const at = fx.map((effect, i) => {
      const t = { id: 9e6 + i, rev: 1, shape: 'circulo', x: -14 + i * 7, z: 33 + (i % 2) * 5, rot: 0, r: 3, len: 0, inner: 0, angle: 0, t: 60, total: 100, effect, dmg: 0, owner: null, aiming: false }
      w.telegraphs.push(t)
      return t
    })
    const on = grab()
    const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    const lum = (d, k) => 0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2])
    const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
    const lab = (d, k) => {
      const [r, g, b] = [lin(d[k]), lin(d[k + 1]), lin(d[k + 2])]
      const X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505); const Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b); const Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)
      return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]
    }
    const med = a => a.sort((x, y) => x - y)[a.length >> 1]
    const out = {}
    for (const t of at) {
      const dE = []
      const cr = []
      for (let a = 0; a < 6.28; a += 0.1) {
        const x = t.x + Math.cos(a) * 2.85
        const z = t.z + Math.sin(a) * 2.85
        const v = c.camera.cam.position.clone().set(x, Math.max(w.map.height(x, z), -0.56) + 0.1, z).project(c.camera.cam)
        const px = Math.round((v.x + 1) * 480)
        const py = Math.round((1 - v.y) * 270)
        if (px < 6 || py < 6 || px > 953 || py > 533) continue
        let m = 0
        let hi = 0
        let lo = 9
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
          const k = ((py + j) * 960 + px + i) * 4
          const A = lab(on, k)
          const B = lab(off, k)
          m = Math.max(m, Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]))
          const l = lum(on, k)
          hi = Math.max(hi, l)
          lo = Math.min(lo, l)
        }
        dE.push(m)
        cr.push((hi + 0.05) / (lo + 0.05))
      }
      out[t.effect] = [Math.round(med(dE)), +med(cr).toFixed(1)]
    }
    return out
  }, { map, q, time })
  worst = Math.min(worst, ...Object.values(r).map(v => v[0]))
  console.log(`${map.padEnd(10)} ${q.padEnd(6)} ${sky.padEnd(6)}`, Object.entries(r).map(([k, v]) => `${k} dE ${v[0]} CR ${v[1]}`).join(' | '))
  if (shots) await p.screenshot({ path: `${shots}/sinais-${map}-${q}-${sky}.png` })
  await p.evaluate(() => __EB.store.toMenu())
}
console.log('menor dE:', worst)
await b.close()
s.close()
process.exit(0)
