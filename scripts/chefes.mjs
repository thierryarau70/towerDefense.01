// Mede a luta contra o chefe de uma wave sobre partidas fixas.
// node scripts/chefes.mjs [classes] [seeds] [waves] [--json arquivo]
//   node scripts/chefes.mjs guerreiro,arqueiro 1,2,3,4,5
// node scripts/chefes.mjs --gravar  refaz as partidas fixas (muda a base de comparação)
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const args = process.argv.slice(2)
if (args[0] === '--gravar') {
  const { Bot, makeWorld } = await s.ssrLoadModule('/tests/helpers/bot.ts')
  const { serialize } = await s.ssrLoadModule('/app/game/core/Serializer.ts')
  mkdirSync('tests/fixtures', { recursive: true })
  // wave 10 com os quatro heróis; os outros marcos só com o guerreiro
  const want = { guerreiro: [5, 10, 20, 30, 40, 50, 100], arqueiro: [10], mago: [10], paladino: [10] }
  for (const cls of args[1] ? args[1].split(',') : Object.keys(want)) {
    const w = makeWorld({ cls })
    const b = new Bot(w)
    for (const n of want[cls]) {
      while (!w.over && !(w.wave.n === n - 1 && w.wave.phase === 'prep')) {
        // daqui em diante o jogador automático não chega sozinho: partida assistida, só para comparar chefes
        if (n > 20) w.castle.hp = w.castle.maxHp
        b.step()
        w.events.length = 0
      }
      if (w.over) { console.log(cls, 'caiu na wave', w.wave.n); break }
      writeFileSync(`tests/fixtures/wave${n}-${cls}.json`, JSON.stringify({ ...serialize(w), savedAt: 0 }))
      console.log(cls, 'wave', n, 'nível', w.hero.level, 'vida', w.hero.maxHp, 'dano', w.hero.stats.dmg.toFixed(1), 'tropas', w.soldiers.length, 'torres', w.buildings.filter(x => x.def.attack).length, 'castelo', w.castle.level, 'chefe', w.wave.plan.boss ?? 'nenhum')
    }
  }
} else {
  const { before, fight } = await s.ssrLoadModule('/tests/helpers/chefe.ts')
  const pos = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--json')
  const classes = (pos[0] ?? 'guerreiro').split(',')
  const seeds = (pos[1] ?? '1,2,3,4,5').split(',').map(Number)
  const waves = (pos[2] ?? '10').split(',').map(Number)
  const all = []
  for (const n of waves) for (const cls of classes) for (const how of ['passivo', 'ativo']) {
    const rs = seeds.map(seed => fight(before(n, cls, seed), how, seed))
    all.push(...rs.map(r => ({ wave: n, classe: cls, ...r })))
    const m = f => { const v = rs.map(f).sort((a, b) => a - b); return v[v.length >> 1] }
    console.log(String(n).padEnd(4), cls.padEnd(10), how.padEnd(8), rs[0].chefe, `mortes ${rs.filter(r => r.morreu).length}/${rs.length}`, `derrotas ${rs.filter(r => r.derrota).length}`, '| mediana: luta', m(r => r.luta), 's, especiais', m(r => r.especiais), ', fase', m(r => r.fases), ', herói sofreu', m(r => r.danoHeroi), `(especial ${m(r => r.danoHeroiEspecial)})`, ', herói caiu', m(r => r.mortesHeroi), ', baixas', m(r => r.baixas), '/', m(r => r.tropas), ', tropas', m(r => r.danoTropas), ', castelo', m(r => r.danoCastelo), ', base', m(r => r.danoBase), ', origem h/t/s', [m(r => r.origem.heroi), m(r => r.origem.torres), m(r => r.origem.tropas)].join('/'))
  }
  const j = args.indexOf('--json')
  if (j > 0) writeFileSync(args[j + 1], JSON.stringify(all, null, 1))
}
await s.close()
