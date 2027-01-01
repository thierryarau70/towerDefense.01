/**
 * Compara cinco maneiras de jogar com o jogador automático.
 * node scripts/estrategias.mjs inteira <limite de wave> <sementes> [classes] [estratégias] [mapa]
 * node scripts/estrategias.mjs pronta <waves de início> <sementes> [classes] [estratégias] [mapa]
 * "inteira" joga desde a wave 1. "pronta" começa na wave pedida com o mesmo herói, equipamento e recursos, e segue até cair (no máximo 10 waves).
 * O jogador automático é simples: os números comparam as estratégias entre si, não preveem até onde uma pessoa chega.
 */
import { createServer } from 'vite'
const [how = 'inteira', arg = '40', seeds = '1,2', classes = 'guerreiro', kinds = 'heroi,exercito,economia,torres,hibrida', map] = process.argv.slice(2)
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { Strategist, prepared, specName } = await s.ssrLoadModule('/tests/helpers/estrategia.ts')
const { makeWorld } = await s.ssrLoadModule('/tests/helpers/bot.ts')
const { BALANCE } = await s.ssrLoadModule('/app/game/data/balance.ts')
const B = BALANCE.waves
// SEM100=1 desliga a escalada dos chefes a partir do nível 100 do herói
if (process.env.SEM100 === '1') BALANCE.boss.late.from = 1e9
// REGRA=antiga mede sem a formação cerrada, sem a guarnição e com a pausa de 20 s
if (process.env.REGRA === 'antiga') { BALANCE.formation.cut = BALANCE.formation.cross = 0; BALANCE.formation.cap = 1e9; BALANCE.watch.dmg = BALANCE.watch.hp = 0; BALANCE.drill.dmg = BALANCE.drill.hp = 0; BALANCE.hands.least = 1; BALANCE.hands.hold = BALANCE.hands.bare = 0; B.prep = () => 20 }
// medido na wave 40 de partidas inteiras: o que entrou dividido pela soma dos prêmios, cristais por wave com os chefes grandes. O ouro entra sem os bônus, que o próprio jogo soma. O nível do herói daí em diante é suposição.
const income = { gold: 5, wood: 6, stone: 5.5, crystals: 4 }
const level = w => Math.round(50 + (w - 40) * 0.5)
const pct = o => { const t = Object.values(o).reduce((a, b) => a + b, 0) || 1; return Object.entries(o).filter(e => e[1] / t >= 0.01).map(([k, v]) => `${k} ${Math.round((100 * v) / t)}%`).join(' ') }
for (const from of how === 'pronta' ? arg.split(',').map(Number) : [1]) for (const cls of classes.split(',')) for (const kind of kinds.split(',')) for (const seed of seeds.split(',').map(Number)) {
  const b = how === 'pronta' ? prepared(kind, from, { cls, seed, map, level: level(from), income }) : new Strategist(makeWorld({ cls, seed, ...(map && { map }) }), kind)
  const { w } = b
  const t0 = w.time
  const towers = () => w.buildings.filter(x => x.type.startsWith('torre_')).length
  const had = towers()
  const army = () => w.soldiers.filter(x => x.alive && !x.summoned).length
  const men = army()
  const d0 = { ...w.report.dealt }
  const at = performance.now()
  const end = how === 'pronta' ? from + +(process.env.MAIS ?? 9) : +arg
  while (!w.over && !(w.wave.n >= end && w.wave.phase === 'prep') && w.time - t0 < 12000 && performance.now() - at < 240000) { b.step(); w.events.length = 0 }
  const n = w.wave.n
  const dealt = Object.fromEntries(Object.entries(w.report.dealt).map(([k, v]) => [k, v - d0[k]]))
  const prize = Array.from({ length: n }, (_, i) => B.rewardGold(i + 1)).reduce((a, x) => a + x, 0)
  console.log([kind.padEnd(8), `${cls} ${specName(cls, w.spec)}`, `seed ${seed}`, `${how === 'pronta' ? `da ${from} ` : ''}até a wave ${n}${w.over ? '' : '+'}`, w.cause ?? 'de pé', `${Math.round((w.time - t0) / 60)} min`, `castelo ${w.castle.level} (${Math.round((100 * Math.max(0, w.castle.hp)) / w.castle.maxHp)}%)`, `herói ${w.hero.level}, quedas ${w.hero.deaths}`, `tropa ${men} → ${army()}, torres ${had} → ${towers()}`, `sobrou ${Math.round(w.res.gold)} de ouro`, `dano: ${pct(dealt)}`, ...(process.argv.includes('-v') ? [`ouro ${Math.round(w.report.got.gold)} = ${(w.report.got.gold / prize).toFixed(2)}x, madeira ${Math.round(w.report.got.wood)}, pedra ${Math.round(w.report.got.stone)}, cristais ${Math.round(w.report.got.crystals)}`, `gasto: ${pct(b.spent)}`] : [])].join(' | '))
}
await s.close()
