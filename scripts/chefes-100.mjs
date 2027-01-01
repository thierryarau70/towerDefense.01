/**
 * Chefes conforme o nível do herói, com e sem a escalada pós-100.
 * node scripts/chefes-100.mjs <classe> <níveis> <comum|forte> [chefes] [ativo|passivo] [estratégia] [sementes]
 * "comum" é a partida pronta do comparador (equipamento, cartas, tropas e torres da wave que costuma andar com aquele nível).
 * "forte" multiplica o herói para imitar quem tem legado e itens muito bons (proporção do jogador que relatou a wave 104).
 * SEM100=1 desliga a escalada, para comparar a mesma partida com e sem ela.
 * A horda fica de fora e o castelo não cai: mede só a luta. Jogador automático, não pessoas.
 */
import { createServer } from 'vite'
const [cls = 'guerreiro', levels = '80,99,100', who = 'comum', ids = 'corvo,darius,aetherion', how = 'ativo', kind = 'hibrida', seeds = '1'] = process.argv.slice(2)
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const L = f => s.ssrLoadModule(f)
const { prepared } = await L('/tests/helpers/estrategia.ts')
const { drive } = await L('/tests/helpers/chefe.ts')
const { spawnFoe } = await L('/app/game/systems/WaveSystem.ts')
const { BALANCE } = await L('/app/game/data/balance.ts')
if (process.env.SEM100 === '1') BALANCE.boss.late.from = 1e9
const income = { gold: 5, wood: 6, stone: 5.5, crystals: 4 }
/** a mesma relação entre wave e nível usada em estrategias.mjs, ao contrário */
const waveOf = lv => Math.max(10, Math.round(40 + (lv - 50) * 2))
for (const lv of levels.split(',').map(Number)) for (const seed of seeds.split(',').map(Number)) {
  const at = performance.now()
  const { w } = prepared(kind, waveOf(lv), { cls, seed, level: lv, income })
  const made = performance.now() - at
  if (who === 'forte') {
    const rc = w.recalc.bind(w)
    w.recalc = () => { rc(); const h = w.hero, r = h.hp / h.maxHp; h.stats.dmg *= 4; h.maxHp *= 2; h.hp = h.maxHp * Math.min(1, r) }
    w.recalc()
  }
  w.hold = true; w.eventT = 1e9; w.wave.n = waveOf(lv); w.wave.phase = 'combate'; w.wave.plan.spawns = []; w.wave.cursor = 0
  const h = w.hero
  const dps = (h.stats.dmg / h.stats.interval) * (1 + Math.min(1, h.stats.crit) * (h.stats.critDmg - 1))
  const out = []
  for (const id of ids.split(',')) {
    w.enemies.length = 0; w.telegraphs.length = 0; w.bag.length = 0
    h.alive = true; h.hp = h.maxHp; h.setPos(0, 30); h.level = lv
    for (const q of w.soldiers) q.hp = q.maxHp
    const men = w.soldiers.filter(q => q.alive).length
    const u = spawnFoe(w, id, 14, 42, true)
    const life = u.maxHp, hit = u.dmg, t0 = w.time, d0 = h.deaths
    let low = 1, took = 0, castle = 0, start = 0
    const by = { h: 0, x: 0 }
    w.probe = (a, v, src) => {
      if (a === h) took += v
      if (a === w.castle && src.from === u) castle += v
      if (a === u) { start ||= w.time; if (src.hero) by.h += v; else by.x += v }
    }
    while (u.alive && w.time - t0 < 400 && !w.over) {
      w.castle.hp = w.castle.maxHp; w.pendingLevels = 0; w.cardChoices = null; w.spoils.length = 0; h.xp = 0
      drive(w, u, how); w.step(); w.events.length = 0
      if (h.alive) low = Math.min(low, h.hp / h.maxHp)
    }
    w.probe = null
    out.push(`${id} ${u.boss.bars}b vida ${(life / 1e3).toFixed(0)}k golpe ${hit.toFixed(0)} ${u.alive ? '>' : ''}${(w.time - (start || t0)).toFixed(0)}s perdeu ${(took / h.maxHp).toFixed(1)}v menor ${Math.round(low * 100)}% quedas ${h.deaths - d0} castelo ${Math.round((castle / w.castle.maxHp) * 100)}% tropas ${men}→${w.soldiers.filter(q => q.alive).length} herói ${Math.round((by.h / (by.h + by.x || 1)) * 100)}%`)
  }
  console.log(`${cls} ${who} ${how} nv ${lv} wave ${waveOf(lv)} s${seed} dps ${(dps / 1e3).toFixed(1)}k vida ${Math.round(h.maxHp)} arm ${Math.round(h.armor)} (${(made / 1e3).toFixed(0)}s prep, ${((performance.now() - at) / 1e3).toFixed(0)}s)\n  ${out.join('\n  ')}`)
}
await s.close()
