// Ritmo e perigo por tipo de wave, com o jogador automático.
// node scripts/ritmo.mjs guerreiro 1,2 24 [mapa]
// Uma linha por wave: tipo, duração, segundos sem combate (ninguém com alvo), menor vida do castelo, mortes do herói, inimigos devolvidos à estrada.
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { Bot, makeWorld } = await s.ssrLoadModule('/tests/helpers/bot.ts')
const [cls, seeds, max, map] = [process.argv[2], process.argv[3].split(',').map(Number), +process.argv[4], process.argv[5]]
const sum = {}
for (const seed of seeds) {
  const w = makeWorld({ cls, seed, ...(map && { map }) })
  const b = new Bot(w)
  let r = null
  const close = () => {
    if (!r) return
    const q = (sum[r.kind] ??= { n: 0, t: 0, idle: 0, low: 0, dead: 0 })
    q.n++; q.t += r.t; q.idle += r.idle; q.low += r.low; q.dead += r.dead
    console.log(`semente ${seed} wave ${r.n} ${r.kind} ${r.t.toFixed(0)}s parado ${r.idle.toFixed(0)}s castelo ${(r.low * 100).toFixed(0)}% heroi-caiu ${r.dead}`)
    r = null
  }
  let alive = true
  const end = Date.now() + 50000 / seeds.length
  while (!w.over && w.wave.n < max && Date.now() < end) {
    b.step()
    w.events.length = 0
    if (w.wave.phase !== 'combate') { close(); continue }
    if (!r) r = { n: w.wave.n, kind: w.wave.plan.kind ?? '-', t: 0, idle: 0, low: 1, dead: 0 }
    r.t += 1 / 30
    if (!w.enemies.some(e => e.alive && !e.camp && e.target) && !w.soldiers.some(u => u.alive && u.target)) r.idle += 1 / 30
    r.low = Math.min(r.low, w.castle.hp / w.castle.maxHp)
    if (alive && !w.hero.alive) r.dead++
    alive = w.hero.alive
  }
  const last = r && `${r.n} (${r.kind})`
  close()
  console.log(`semente ${seed}: ${w.over ? `derrota na wave ${last}` : `viva na ${w.wave.n}`}, presos devolvidos ${w.stats.unstuck ?? 0}`)
}
console.log('tipo | n | duração | parado | castelo mínimo | quedas do herói')
for (const [k, q] of Object.entries(sum)) console.log(`${k} | ${q.n} | ${(q.t / q.n).toFixed(0)} | ${(q.idle / q.n).toFixed(0)} | ${((q.low / q.n) * 100).toFixed(0)}% | ${(q.dead / q.n).toFixed(1)}`)
await s.close()
