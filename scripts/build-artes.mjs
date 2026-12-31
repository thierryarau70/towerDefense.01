/**
 * Pinta as ilustrações das habilidades (public/img/artes) a partir das cenas do jogo.
 * `node scripts/build-artes.mjs [filtro]`. Requer Playwright com Chromium, que não é dependência do projeto.
 */
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'
import { HEROES } from '../app/game/data/heroes.ts'
const { chromium } = createRequire(import.meta.url)('playwright')
const root = new URL('..', import.meta.url).pathname
const out = process.env.OUT ?? join(root, 'public/img/artes')
mkdirSync(out, { recursive: true })
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { port: 5197, hmr: false, ws: false }, cacheDir: join(root, 'node_modules/.vite-artes') })
await server.listen()
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const jobs = Object.values(HEROES).flatMap(h => [...h.skills.map(s => [h.id, s.id, s.slot, s.id]), [h.id, 'esquiva', null, `esquiva-${h.id}`]]).filter(j => !process.argv[2] || new RegExp(process.argv[2]).test(j[3]))
await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  page.on('pageerror', e => console.error(e.message))
  await page.goto('http://localhost:5197/tests/visual/artes.html')
  await page.waitForFunction('window.ready')
  for (let j; (j = jobs.shift());) {
    const u = await page.evaluate(([c, i, s]) => window.art(c, i, s), j).catch(e => console.error(j[3], e.message.slice(0, 400)))
    if (u) writeFileSync(join(out, `${j[3]}.webp`), Buffer.from(u.split(',')[1], 'base64'))
  }
}))
await browser.close()
await server.close()
console.log('artes pintadas')
process.exit(0)
