// Uma horda comum contra um herói muito forte no modo solo, com e sem a horda à altura.
// node scripts/horda-forte.mjs <wave> <dano> <golpes por s> <vida> <armadura> [fúria] [dificuldade] [mapa]
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const L = f => s.ssrLoadModule(f)
const { makeWorld, Bot } = await L('/tests/helpers/bot.ts'); const { startWave } = await L('/app/game/systems/WaveSystem.ts'); const { planNext } = await L('/app/game/systems/ModeSystem.ts')
const { BALANCE } = await L('/app/game/data/balance.ts'); const { foeMatch } = await L('/app/game/systems/FurySystem.ts')
const [n, dmg, aps, hp, arm, fury = '0', diff = 'inferno', map = 'abismo'] = process.argv.slice(2)
const M = { ...BALANCE.match }
for (const on of [false, true]) for (const seed of [1, 2]) {
  Object.assign(BALANCE.match, on ? M : { max: 1, maxHit: 1 })
  const w = makeWorld({ cls: 'arqueiro', mode: 'solo', seed, diff, map }); const rc = w.recalc.bind(w)
  w.recalc = () => { rc(); const h = w.hero, r = h.hp / h.maxHp; h.maxHp = +hp; h.hp = Math.min(1, r) * +hp; h.armor = +arm; Object.assign(h.stats, { dmg: +dmg, armor: +arm, interval: 1 / +aps, crit: 0.9, critDmg: 5.25, lifesteal: 0.4, regen: 71, cdr: 0.6, skill: 3.26, mana: 1915, speed: 15.5 }) }
  w.hero.level = 60; w.recalc(); w.eventT = 1e9; w.wave.n = +n - 1; w.fury.n = +fury; w.wave.plan = planNext(w, +n); startWave(w); w.hero.hp = w.hero.maxHp
  const bot = new Bot(w); let hits = 0, big = 0, low = 1, took = 0; const t0 = w.time, k0 = w.stats.kills
  w.probe = (a, v) => { if (a.kind === 'enemy') { hits++; big += v / a.maxHp } else if (a.kind === 'hero') took += v }
  const m = foeMatch(w)
  for (let i = 0; i < 30 * 240 && w.wave.phase === 'combate' && !w.over; i++) { w.castle.hp = w.castle.maxHp = 1e9; w.pendingLevels = 0; bot.step(); w.step(); w.events.length = 0; if (w.hero.alive) low = Math.min(low, w.hero.hp / w.hero.maxHp) }
  const k = w.stats.kills - k0
  console.log(on ? 'à altura ' : 'sem medida', `semente ${seed} vida ×${m.hp.toFixed(1)} golpe ×${m.hit.toFixed(1)}:`, (w.time - t0).toFixed(0), 's,', k, 'abatidos,', (hits / Math.max(1, k)).toFixed(1), 'acertos por inimigo, dano sofrido', (took / +hp).toFixed(1), 'vidas, menor vida', Math.round(low * 100) + '%', w.over ? 'CAIU' : '')
}
await s.close()
