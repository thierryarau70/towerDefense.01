// Simulação acelerada de balanceamento: node scripts/balance.mjs [seeds] [wave alvo]
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { Bot, makeWorld } = await s.ssrLoadModule('/tests/helpers/bot.ts')
const only = process.argv[2] ? process.argv[2].split(',') : ['guerreiro', 'arqueiro', 'mago', 'paladino']
const target = Number(process.argv[3] ?? 40)
const seeds = (process.argv[4] ?? '11').split(',').map(Number)
const verbose = process.argv.includes('-v')
for (const cls of only) for (const seed of seeds) for (const active of [true, false]) {
  const w = makeWorld({ cls, seed }); const b = new Bot(w, active); const log = []; let last = -1, mx = 0
  const t0 = performance.now()
  while (!w.over && w.wave.n < target && w.time < 9000) {
    const q = performance.now(); b.step(); mx = Math.max(mx, performance.now() - q)
    if (w.wave.n !== last) { last = w.wave.n; if (last % 5 === 0 || last < 4) log.push(`  w${last} t${w.time | 0} L${w.hero.level} hp${w.hero.maxHp} mortes${w.hero.deaths} tropa${w.soldiers.length}/${w.popUsed}/${w.popMax} C${w.castle.level}:${(100 * w.castle.hp / w.castle.maxHp) | 0}% ouro${w.res.gold | 0} mad${w.res.wood | 0} ped${w.res.stone | 0} cri${w.res.crystals | 0} constr${w.buildings.length} itens${w.stats.items}`) }
    w.events.length = 0
  }
  console.log(cls, 'seed', seed, active ? 'ATIVO' : 'PARADO', '→ wave', w.wave.n, w.over ? 'derrota' : 'vivo', `t=${w.time | 0}s`, 'ms/passo', ((performance.now() - t0) / (w.time * 30)).toFixed(3), 'máx', mx.toFixed(1), 'abates', w.stats.kills)
  if (verbose) console.log(log.join('\n'))
}
await s.close()
