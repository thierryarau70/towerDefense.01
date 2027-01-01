// Cronometra os chefes contra um herói muito forte no modo solo, sem cartas.
// node scripts/chefe-forte.mjs <classe> <wave> <fúria> [vezes o dano] [ativo|passivo]
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const L = f => s.ssrLoadModule(f)
const { makeWorld } = await L('/tests/helpers/bot.ts'); const { drive } = await L('/tests/helpers/chefe.ts')
const { spawnFoe } = await L('/app/game/systems/WaveSystem.ts'); const { BOSSES } = await L('/app/game/data/enemies.ts')
const [cls, n, fury, k = '1'] = process.argv.slice(2)
const med = v => v.sort((a, b) => a - b)[v.length >> 1]
for (const id of Object.keys(BOSSES).filter(b => b !== 'aetherion')) {
  let idle = 0, n30 = 0
  const T = [], big = [], dmg = [], ph = []; let hp = 0, bars = 1, low = 1, died = 0
  for (const seed of [1, 2, 3].slice(0, 2)) {
    const w = makeWorld({ cls, mode: 'solo', seed })
    const rc = w.recalc.bind(w)
    w.recalc = () => { rc(); const h = w.hero, r = h.hp / h.maxHp; h.maxHp = 7899; h.hp = Math.min(1, r) * 7899; h.armor = 430
      Object.assign(h.stats, { dmg: 1965 * +k, armor: 430, interval: 1 / 4.3, crit: 0.9, critDmg: 5.77, lifesteal: 0.4, regen: 33.9, cdr: 0.45, skill: 2.01, mana: 858, speed: 15.1 }) }
    w.recalc(); w.hero.hp = 7899; w.wave.n = +n; w.fury.n = +fury; w.wave.phase = 'combate'; w.wave.plan.spawns = []; w.wave.cursor = 0; w.eventT = 1e9
    // aqui só interessa a luta: o castelo desta simulação é de nível 1 e cairia antes
    w.castle.maxHp = w.castle.hp = 1e9
    const u = spawnFoe(w, id, w.hero.x + 18, w.hero.z + 18, true); hp = u.maxHp; bars = u.boss.bars
    let t0 = 0, m = 0, took = 0; const d0 = w.hero.deaths
    w.probe = (a, v, src) => { if (a === u) { if (!t0) t0 = w.time; m = Math.max(m, v) } if (a.kind === 'hero') took += v }
    for (let i = 0; i < 30 * 200 && u.alive && !w.over; i++) { w.pending = 0; drive(w, u, process.argv[6] ?? 'ativo'); w.castle.maxHp = w.castle.hp = 1e9; w.step(); n30++; if (u.boss.mode === 'quebrado') idle++; w.events.length = 0; low = Math.min(low, w.hero.hp / 7899) }
    T.push(u.alive ? 999 : w.time - t0); big.push(m / hp); dmg.push(took); ph.push(u.boss.phase); died += w.over || w.hero.deaths > d0
  }
  console.log(id.padEnd(10), BOSSES[id].tier.padEnd(6), 'barras', bars, 'vida', hp, 'luta', med(T).toFixed(1), 's; maior golpe', (med(big) * 100).toFixed(0) + '%', 'dano no herói', Math.round(med(dmg)), 'caído', Math.round(idle / n30 * 100) + '%', 'vida mínima', low.toFixed(2), 'caiu', died)
}
await s.close()
