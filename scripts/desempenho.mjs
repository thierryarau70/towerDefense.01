// Mede o custo da simulação com 30×30, 60×60 e 120×120 unidades, castelo máximo e chefe, nos mapas de 200 e 300 m.
// node scripts/desempenho.mjs [passos]
// Mede só World.step neste computador. Quadros por segundo dependem do aparelho: use F3 dentro do jogo.
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { makeWorld } = await s.ssrLoadModule('/tests/helpers/bot.ts')
const { makeEnemy } = await s.ssrLoadModule('/app/game/entities/Enemy.ts')
const { makeBoss } = await s.ssrLoadModule('/app/game/entities/Boss.ts')
const steps = Number(process.argv[2] ?? 900)
const q = (v, k) => v[Math.min(v.length - 1, Math.floor(v.length * k))]
for (const n of [30, 60, 120]) {
  const w = makeWorld({ seed: 5 })
  w.castle.level = 10
  w.recalc()
  for (const k of ['soldiers']) w[k].length = 0
  const kinds = ['espadachim_ini', 'orc', 'arqueiro_ini', 'barbaro', 'lanceiro_ini', 'mago_ini']
  const mine = ['espadachim', 'lanceiro', 'arqueiro', 'mago']
  for (let i = 0; i < n; i++) {
    w.addSoldier(mine[i % 4], Math.cos(i) * (14 + i % 8), Math.sin(i) * (14 + i % 8), 5)
    const e = makeEnemy(kinds[i % 6], 30, 1, i % 9 === 0)
    e.setPos(Math.cos(i * 1.7) * (30 + i % 10), Math.sin(i * 1.7) * (30 + i % 10))
    w.enemies.push(e)
  }
  const b = makeBoss('ignarys', 50, 1)
  b.setPos(34, 0)
  w.enemies.push(b)
  w.wave.phase = 'combate'
  w.input.autoAttack = true
  const t = []
  for (let i = 0; i < steps; i++) {
    for (const u of w.soldiers) u.hp = u.maxHp = 1e7
    for (const u of w.enemies) u.hp = u.maxHp
    w.hero.hp = w.hero.maxHp
    w.castle.hp = w.castle.maxHp
    const a = performance.now()
    w.step()
    t.push(performance.now() - a)
    w.events.length = 0
  }
  t.sort((a, b) => a - b)
  console.log(`${n}×${n} + chefe`, `mediana ${q(t, 0.5).toFixed(2)} ms`, `p95 ${q(t, 0.95).toFixed(2)} ms`, `p99 ${q(t, 0.99).toFixed(2)} ms`, `pior ${t.at(-1).toFixed(1)} ms`, `| travadas >16 ms: ${t.filter(x => x > 16).length}/${steps}`, `| soldados ${w.soldiers.length}, inimigos ${w.enemies.length}`)
}
await s.close()
