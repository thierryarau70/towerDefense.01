/**
 * Joga cada modo com o jogador automático e mostra como terminou.
 * uso: node scripts/modos.mjs <modos> <dificuldades> <sementes> [limite em s de jogo]
 * ex.: node scripts/modos.mjs campanha:1,campanha:2,blitz veterano,inferno 3
 * São simulações com um jogador automático simples: servem para comparar, não para prever pessoas.
 */
import { createServer } from 'vite'
const [modes = 'blitz', diffs = 'veterano', seeds = '2', limit = '2400'] = process.argv.slice(2)
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { poiOptions, usePoi } = await vite.ssrLoadModule('/app/game/systems/PoiSystem.ts')
const { Bot, makeWorld } = await vite.ssrLoadModule('/tests/helpers/bot.ts')
const { CHAPTERS, dailyOf } = await vite.ssrLoadModule('/app/game/data/modes.ts')
const { MAPS } = await vite.ssrLoadModule('/app/game/data/maps.ts')
const { goalList } = await vite.ssrLoadModule('/app/game/systems/ModeSystem.ts')
for (const m of modes.split(',')) for (const diff of diffs.split(',')) for (let s = 1; s <= +seeds; s++) {
  const [mode, n] = m.split(':')
  const o = { mode, diff, seed: s * 101 }
  if (mode === 'campanha') Object.assign(o, { chapter: +n, map: CHAPTERS[+n - 1].map })
  if (mode === 'diario') { const d = dailyOf(20800 + s, Object.keys(MAPS)); Object.assign(o, d) }
  const w = makeWorld({ cls: ['guerreiro', 'arqueiro', 'mago', 'paladino'][(s - 1) % 4], ...o })
  const b = new Bot(w)
  // o jogador automático não explora: entre as waves ele visita um lugar pedido pelo objetivo (a viagem é instantânea)
  const want = w.rules.chapter?.goals.flatMap(g => g.pois ?? []) ?? []
  let last = 0
  while (!w.over && w.time < +limit) {
    b.step()
    if (!want.length || w.wave.n === last || w.wave.phase !== 'prep' || w.wave.timer > 6) continue
    last = w.wave.n
    const p = w.map.pois.find(q => want.includes(q.kind) && !w.pois.find(z => z.id === q.id).claimed)
    if (!p) continue
    for (const e of w.enemies) if (e.camp === p.id) { e.alive = false }
    w.wave.campT = 0
    w.step()
    w.hero.mana = Math.max(w.hero.mana, 40)
    const o = poiOptions(w, p)[0]
    if (o) usePoi(w, p, o.id)
  }
  console.log([m.padEnd(13), diff.padEnd(11), w.hero.cls.padEnd(9), w.over ? (w.won ? 'VENCEU ' : 'PERDEU ') : 'SEGUE  ', `wave ${w.wave.n}`, `${Math.round(w.stats.time / 60)} min`, w.cause ?? '', `quedas ${w.hero.deaths}`, `castelo ${w.castle.level}`, `heroi ${w.hero.level}`, goalList(w).map(g => `${g.now}/${g.need}`).join(' ')].join(' | '))
}
await vite.close()
