// Um herói muito forte contra um chefe no modo solo, com e sem o perigo por barra de vida.
// node scripts/perigo.mjs <wave> <dano> <golpes por s> <vida> <armadura> [chefes] [dificuldade] [mapa]
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const L = f => s.ssrLoadModule(f)
const { makeWorld } = await L('/tests/helpers/bot.ts'); const { spawnFoe } = await L('/app/game/systems/WaveSystem.ts'); const { drive } = await L('/tests/helpers/chefe.ts'); const { BALANCE } = await L('/app/game/data/balance.ts')
const [n, dmg, aps, hp, arm, bosses = 'mordrak,darius,galdor', diff = 'inferno', map = 'abismo'] = process.argv.slice(2)
const P = { ...BALANCE.boss.peril }
const OLD = { bite: [0.0433, 0.0867, 0.13, 0.13, 0.13], burst: 99, cards: 0, shield: 1, steal: 0, pace: 0, windup: 0, hunt: [] }
for (const cls of ['guerreiro', 'arqueiro']) for (const how of ['passivo', 'ativo']) for (const on of [false, true]) {
  Object.assign(BALANCE.boss.peril, on ? P : OLD)
  const row = []
  for (const [i, id] of bosses.split(',').entries()) {
    const w = makeWorld({ cls, mode: 'solo', seed: i + 1, diff, map }); const rc = w.recalc.bind(w)
    w.recalc = () => { rc(); const h = w.hero, r = h.hp / h.maxHp; h.maxHp = +hp; h.hp = Math.min(1, r) * +hp; h.armor = +arm; Object.assign(h.stats, { dmg: +dmg, armor: +arm, interval: 1 / +aps, crit: 0.9, critDmg: 5.25, lifesteal: 0.4, regen: 71, cdr: 0.6, skill: 3.26, mana: 1915, speed: 12 }) }
    w.cards.escudo = 3
    w.hero.level = 60; w.recalc(); w.eventT = 1e9; w.wave.n = +n; w.wave.phase = 'combate'; w.wave.plan.spawns = []; w.hero.hp = w.hero.maxHp; w.hero.setPos(20, 20)
    const u = spawnFoe(w, id, 30, 30, true); let took = 0, low = 1, falls = 0, up = true; const t0 = w.time
    w.probe = (a, v) => { if (a.kind === 'hero') took += v }
    while (u.alive && w.time - t0 < 200 && !w.over) { w.castle.hp = w.castle.maxHp = 1e9; w.pendingLevels = 0; drive(w, u, how); w.step(); w.events.length = 0; const h = w.hero; if (h.alive) low = Math.min(low, h.hp / h.maxHp); if (up && !h.alive) falls++; up = h.alive }
    row.push(`${id} ${u.boss.bars} barras ${(w.time - t0).toFixed(0)} s, perdeu ${(took / +hp).toFixed(1)} vidas, menor ${Math.round(low * 100)}%, quedas ${falls}`)
  }
  console.log(cls.padEnd(10), how.padEnd(8), on ? 'agora' : 'antes', '|', row.join(' | '))
}
await s.close()
