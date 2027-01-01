// Jornada da partida em simulação: node scripts/jornada.mjs <herói> <sementes> <wave alvo> [recusa,aceita,desafia]
// recusa: sempre a última alternativa; aceita: sorteia entre as possíveis; desafia: prefere elite e desafio
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { Bot, makeWorld } = await s.ssrLoadModule('/tests/helpers/bot.ts')
const { answerJourney, journeyChoices, journeyAsk } = await s.ssrLoadModule('/app/game/systems/JourneySystem.ts')
const { Rng } = await s.ssrLoadModule('/app/game/core/math.ts')
const { heroPower } = await s.ssrLoadModule('/app/game/systems/FurySystem.ts')
const [cls = 'guerreiro', seeds = '1,2,3', target = '30', pol = 'recusa,aceita,desafia'] = process.argv.slice(2)
for (const p of pol.split(',')) for (const seed of seeds.split(',').map(Number)) {
  const w = makeWorld({ cls, seed }); const b = new Bot(w); const r = new Rng(seed * 7 + 1); const t0 = performance.now(); let n = 0
  while (!w.over && w.wave.n < +target && w.time < 6000) {
    b.step(); w.events.length = 0
    if (!w.journey.ask || w.journey.ask.k === 'inicio' && p === 'recusa') continue
    const l = journeyAsk(w).list.filter(c => !c.off && !c.poor)
    const last = l.at(-1)
    const dare = l.find(c => c.id === 'elite' || c.id.startsWith('desafio')) ?? l.find(c => c.id.startsWith('r:'))
    const c = p === 'recusa' ? last : p === 'desafia' && dare ? dare : l[r.int(0, Math.max(0, l.length - 2))] ?? last
    answerJourney(w, c.id); n++
  }
  console.log(`${p.padEnd(8)} ${cls} semente ${seed}: wave ${w.wave.n} ${w.over ? 'derrota' : 'vivo'}, quedas ${w.hero.deaths}, força ${heroPower(w).toFixed(2)}, fúria ${w.fury.n}, castelo ${Math.round(100 * w.castle.hp / w.castle.maxHp)}%, ouro ganho ${Math.round(w.report.got.gold)}, escolhas ${n}, objetivos ${w.journey.goals}, relíquias ${w.journey.relics.map(q => q.id).join(' ') || '-'} (${((performance.now() - t0) / 1000).toFixed(0)} s)`)
}
await s.close()
