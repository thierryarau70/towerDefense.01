import { describe, expect, it } from 'vitest'
import { World } from '../../app/game/core/World'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { BALANCE } from '../../app/game/data/balance'
import { FOREVER } from '../../app/game/data/eras'
import { BONDS, CURSES, GOALS, RELICS, relicText, type CurseId, type GoalId, type RelicId } from '../../app/game/data/journey'
import { MODE_IDS } from '../../app/game/data/modes'
import { UPGRADE_MAP } from '../../app/game/data/upgrades'
import { answer, choicesOf } from '../../app/game/systems/ChoiceSystem'
import { addBoon, answerJourney, cardBond, curseFoe, dropRelic, focusOf, journeyAsk, journeyBoss, journeyChoices, journeyHud, skipGoal, type Ask } from '../../app/game/systems/JourneySystem'
import { newFoe } from '../../app/game/systems/ModeSystem'
import { earlyBonus, startWave } from '../../app/game/systems/WaveSystem'
import { startWorldEvent } from '../../app/game/systems/WorldEventSystem'
import { makeWorld } from '../helpers/bot'

const J = BALANCE.journey
const sec = (w: World, s: number) => { for (let i = 0; i < s * 30 && !w.over; i++) w.step() }
/** mundo calmo: sem escolha inicial, sem eventos do acaso */
const calm = (o = {}) => { const w = makeWorld(o); w.journey.fresh = false; w.eventT = 1e9; w.journey.nextGoal = 1e9; return w }
const give = (w: World, ...ids: RelicId[]) => { for (const id of ids) w.journey.relics.push({ id, from: 'teste', w: 0, n: 0 }); w.recalc() }
const table = (w: World, a: Partial<Ask>) => { w.journey.ask = { k: 'reliquias', w: w.wave.n, from: 'teste', opts: [], ...a } }
/** vence a wave atual sem lutar */
function clear(w: World) {
  if (w.wave.phase === 'prep') startWave(w)
  w.wave.cursor = w.wave.plan.spawns.length
  // os acampamentos ficam: limpá-los daria equipamento
  w.enemies = w.enemies.filter(e => e.camp)
  w.step()
}
const wire = (w: World) => JSON.parse(JSON.stringify(serialize(w)))

describe('relíquias', () => {
  it('toda relíquia diz o ganho e o custo ou limite, tirados dos números', () => {
    expect(new Set(RELICS.map(r => r.id)).size).toBe(Object.keys(J.relics).length)
    for (const r of RELICS) {
      const t = relicText(r)
      expect(t.good, r.id).toMatch(/[+]\d/)
      expect(t.bad.length, r.id).toBeGreaterThan(5)
      expect(t.good + t.bad).not.toMatch(/undefined|NaN/)
    }
    expect(relicText(RELICS.find(r => r.id === 'manopla')!)).toEqual({ good: '+18% de dano', bad: '−10% de dano do exército' })
  })
  it('pegar soma, largar devolve os atributos de antes', () => {
    const w = calm()
    const d = w.hero.stats.dmg
    give(w, 'manopla')
    expect(w.mods.dmgPct).toBe(18)
    expect(w.mods.armyDmgPct).toBe(-10)
    expect(w.hero.stats.dmg).toBeGreaterThan(d)
    expect(dropRelic(w, 'manopla')).toBeNull()
    expect(w.hero.stats.dmg).toBe(d)
    expect(dropRelic(w, 'manopla')).toMatch(/não carrega/)
  })
  it('a condição liga e desliga sozinha durante a batalha', () => {
    const w = calm()
    give(w, 'lente')
    w.hero.setPos(0, 12)
    sec(w, 1)
    expect(w.mods.towerDmgPct).toBe(18)
    w.hero.setPos(70, 0)
    sec(w, 1)
    expect(w.mods.towerDmgPct ?? 0).toBe(0)
  })
  it('o que cresce para no teto', () => {
    const w = calm()
    give(w, 'livro')
    for (let i = 0; i < 12; i++) clear(w)
    expect(w.journey.relics[0]!.n).toBe(10)
    expect(w.mods.goldPct).toBe(20)
  })
  it('com a carga cheia pede a troca antes, e voltar não muda nada', () => {
    const w = calm()
    give(w, 'manopla', 'olho', 'moeda', 'elmo')
    table(w, { opts: ['r:casca', 'passar'] })
    expect(answerJourney(w, 'r:casca')).toBeNull()
    expect(journeyAsk(w)!.name).toBe('Carga cheia')
    expect(answerJourney(w, 'voltar')).toBeNull()
    expect(w.journey.relics).toHaveLength(4)
    answerJourney(w, 'r:casca')
    expect(answerJourney(w, 'largar:olho')).toBeNull()
    expect(w.journey.relics.map(r => r.id)).toEqual(['manopla', 'moeda', 'elmo', 'casca'])
    expect(w.journey.ask).toBeNull()
  })
  it('sem exército ou sem obras, nada ligado a eles é oferecido', () => {
    const w = calm({ mode: 'solo' })
    for (let i = 0; i < 30; i++) {
      w.wave.n = i
      journeyBoss(w, 'brakk')
      w.journey.relics = []
    }
    for (const id of w.journey.seen) expect(['estandarte', 'trombeta', 'juramento', 'caldeirao', 'lente', 'brasa', 'martelo', 'manopla', 'coroa', 'sino']).not.toContain(id)
    expect(w.journey.seen.length).toBeGreaterThan(5)
    expect(focusOf(w)).not.toContain('tropas')
  })
})

describe('sinergias', () => {
  it('apontam para relíquias e cartas que existem', () => {
    for (const b of BONDS) if ('card' in b.with) expect(UPGRADE_MAP[b.with.card]?.name).toBe(b.with.name)
  })
  it('ligam com a conta à vista, avisam uma vez e desligam ao largar', () => {
    const w = calm()
    give(w, 'olho')
    expect(cardBond(w, 'olho')).toBe('Conta 1 de 3 para Frio de Âmbar, de Olho de Âmbar')
    w.cards.olho = 2
    w.recalc()
    expect(w.mods.critDmg ?? 0).toBe(0)
    expect(cardBond(w, 'olho')).toMatch(/^Ativa/)
    expect(journeyHud(w).relics[0]!.bonds[0]).toMatchObject({ on: false, text: '3 cartas de Crítico (2 de 3): +25% de dano crítico' })
    w.events.length = 0
    w.cards.olho = 3
    w.recalc()
    w.recalc()
    expect(w.mods.critDmg).toBe(25)
    expect(w.events.filter(e => e.t === 'notice' && e.text.startsWith('Sinergia'))).toHaveLength(1)
    const n = w.stats.synergies
    dropRelic(w, 'olho')
    expect(w.mods.critDmg ?? 0).toBe(0)
    // não conta para as conquistas da conta
    expect(w.stats.synergies).toBe(n)
  })
})

describe('início e encruzilhada', () => {
  it('a vantagem inicial aparece uma vez; sem resposta vale a bolsa', () => {
    const w = makeWorld()
    w.eventT = 1e9
    sec(w, 1)
    expect(w.journey.ask?.k).toBe('inicio')
    expect(journeyChoices(w).map(c => c.label).slice(1)).toEqual(['Foco de combate', 'Escolta', 'Bolsa de viagem'])
    const g = w.res.gold
    startWave(w)
    expect(w.res.gold).toBe(g + J.start.gold)
    expect(w.journey.ask).toBeNull()
    clear(w)
    sec(w, 1)
    expect(w.journey.ask?.k).not.toBe('inicio')
  })
  it('durante o tutorial a escolha espera', () => {
    const w = makeWorld()
    w.hold = true
    sec(w, 2)
    expect(w.journey.ask).toBeNull()
    w.hold = false
    sec(w, 1)
    expect(w.journey.ask?.k).toBe('inicio')
  })
  it('o foco inicial dura até o fim', () => {
    const w = makeWorld()
    sec(w, 1)
    answerJourney(w, 'foco')
    expect(w.mods.dmgPct).toBe(J.start.dmg)
    for (let i = 0; i < 6; i++) clear(w)
    expect(w.mods.dmgPct).toBe(J.start.dmg)
    expect(journeyHud(w).boons[0]!.left).toBe(0)
  })
  it('surge a cada três waves, só entre elas, e seguir em frente não muda nada', () => {
    const w = calm()
    for (let i = 1; i <= 4; i++) {
      clear(w)
      sec(w, 1)
      expect(w.journey.ask?.k, `wave ${i}`).toBe(i === 3 ? 'destino' : undefined)
      if (i !== 3) continue
      expect(w.journey.ask!.opts).toHaveLength(4)
      expect(w.journey.ask!.opts.at(-1)).toBe('seguir')
      const s = JSON.stringify([w.res, w.cards, w.era.boons, w.journey.curse])
      answerJourney(w, 'seguir')
      expect(JSON.stringify([w.res, w.cards, w.era.boons, w.journey.curse])).toBe(s)
    }
  })
  it('dá tempo de ler sem render bônus a mais por antecipar', () => {
    const w = calm()
    for (let i = 0; i < 3; i++) clear(w)
    expect(w.wave.timer).toBeGreaterThanOrEqual(BALANCE.journey.pause)
    expect(earlyBonus(w)).toBeLessThanOrEqual(Math.floor(BALANCE.waves.earlySeconds * BALANCE.waves.earlyBonusPerSecond(w.level + 1)))
    sec(w, 1)
    startWave(w)
    expect(w.journey.ask).toBeNull()
  })
  it('a mesma semente dá as mesmas ofertas, e a batalha não muda por causa delas', () => {
    const run = (seed: number) => { const w = makeWorld({ seed }); const out: string[][] = []; for (let i = 0; i < 12; i++) { clear(w); w.eventT = 1e9; sec(w, 1); if (w.journey.ask) out.push(w.journey.ask.opts) } return out }
    expect(run(7)).toEqual(run(7))
    expect(run(7)).not.toEqual(run(8))
    expect(run(7).length).toBeGreaterThan(3)
  })
  it('fica fora dos modos com roteiro', () => {
    for (const mode of MODE_IDS) {
      const w = makeWorld({ mode })
      sec(w, 1)
      expect(!!w.journey.ask, mode).toBe(['sobrevivencia', 'hardcore', 'comandante', 'solo'].includes(mode))
    }
  })
  it('o combate de elite põe inimigos na próxima wave e paga quando ela acaba', () => {
    const w = calm()
    clear(w)
    const n = w.wave.plan.spawns.length
    table(w, { k: 'destino', opts: ['elite', 'seguir'] })
    expect(answerJourney(w, 'elite')).toBeNull()
    expect(w.wave.plan.spawns.length).toBe(n + J.elite.base)
    expect(w.wave.plan.total).toBe(w.wave.plan.spawns.length)
    expect(Object.values(w.wave.plan.counts).reduce((a, b) => a + b!, 0)).toBe(w.wave.plan.total)
    clear(w)
    sec(w, 1)
    expect(w.journey.ask).toMatchObject({ k: 'reliquias', from: 'Combate de elite' })
    expect(w.journey.ask!.opts.filter(o => o.startsWith('r:'))).toHaveLength(3)
  })
  it('recompensa sem resposta espera a próxima pausa, com as mesmas opções', () => {
    const w = calm()
    clear(w)
    table(w, { opts: ['r:casca', 'r:olho', 'passar'] })
    startWave(w)
    expect(w.journey.ask).toBeNull()
    clear(w)
    sec(w, 1)
    expect(w.journey.ask!.opts).toEqual(['r:casca', 'r:olho', 'passar'])
    const g = w.res.gold
    answerJourney(w, 'passar')
    expect(w.res.gold).toBeGreaterThan(g)
    expect(w.journey.relics).toHaveLength(0)
  })
  it('bênção cobra, dura o prometido e termina', () => {
    const w = calm()
    clear(w)
    table(w, { k: 'destino', opts: ['santuario:heroi', 'seguir'] })
    w.res.gold = 0
    expect(answerJourney(w, 'santuario:heroi')).toBe('Recursos insuficientes')
    expect(w.journey.ask).not.toBeNull()
    w.res.gold = 1000
    const cost = journeyChoices(w)[0]!.cost!.gold!
    expect(answerJourney(w, 'santuario:heroi')).toBeNull()
    expect(w.res.gold).toBe(1000 - cost)
    for (let i = 0; i < J.shrine.waves; i++) { expect(w.mods.dmgPct).toBe(J.shrine.pct); expect(journeyHud(w).boons[0]!.left).toBe(J.shrine.waves - i); clear(w) }
    expect(w.mods.dmgPct ?? 0).toBe(0)
  })
})

describe('desafios', () => {
  const take = (w: World, id: CurseId) => { table(w, { k: 'destino', opts: [`desafio:${id}`, 'seguir'] }); return answerJourney(w, `desafio:${id}`) }
  it('mostram custo, prêmio e duração juntos, e acabam no prazo com o prêmio', () => {
    for (const id of Object.keys(CURSES) as CurseId[]) {
      const w = calm()
      clear(w)
      table(w, { k: 'destino', opts: [`desafio:${id}`, 'seguir'] })
      const c = journeyChoices(w)[0]!
      expect(c.bad && c.text && c.dur, id).toBeTruthy()
      const was = { lv: w.pendingLevels, cr: w.res.crystals, it: w.stats.items }
      expect(answerJourney(w, `desafio:${id}`)).toBeNull()
      const n = J.curse[id].waves
      for (let i = 0; i < n; i++) { expect(w.journey.curse?.id, id).toBe(id); clear(w) }
      expect(w.journey.curse).toBeNull()
      const p = CURSES[id].prize
      const got = p === 'reliquia' ? w.journey.due.some(a => a.k === 'reliquias') : p === 'carta' ? w.pendingLevels > was.lv : p === 'cristais' ? w.res.crystals > was.cr : w.stats.items > was.it
      expect(got, id).toBe(true)
      for (const k of ['goldPct', 'hpPct', 'dmgPct'] as const) expect(w.mods[k] ?? 0, id).toBe(0)
    }
  })
  it('pesam em inimigos comuns e nunca em chefes', () => {
    const w = calm()
    const foe = () => newFoe(w, 'orc', 10)
    const boss = () => newFoe(w, 'galdor', 10, true)
    const a = [foe().maxHp, foe().dmg, boss().maxHp, boss().dmg]
    take(w, 'casco')
    expect(foe().maxHp / a[0]!).toBeCloseTo(1.3, 1)
    w.journey.curse = { id: 'sede', until: 9, k: 1 }
    expect(foe().dmg / a[1]!).toBeCloseTo(1.25, 2)
    expect([boss().maxHp, boss().dmg]).toEqual(a.slice(2))
  })
  it('perdem força com a fúria no teto, e o texto acompanha', () => {
    const w = calm()
    w.wave.n = 20
    w.fury.n = BALANCE.fury.max
    take(w, 'sede')
    expect(curseFoe(w).dmg).toBeCloseTo(1.125, 3)
    expect(journeyHud(w).curse!.text).toContain('13%')
  })
  it('só há um por vez', () => {
    const w = calm()
    w.journey.curse = { id: 'sede', until: 99, k: 1 }
    for (let i = 0; i < 12; i++) { clear(w); sec(w, 1); for (const o of w.journey.ask?.opts ?? []) expect(o).not.toMatch(/^desafio/) }
  })
  it('o enxame aumenta a horda já anunciada e as seguintes', () => {
    const plain = calm()
    const w = calm()
    for (const q of [plain, w]) for (let i = 0; i < 6; i++) clear(q)
    const n = w.wave.plan.total
    take(w, 'enxame')
    expect(w.wave.plan.total / n).toBeCloseTo(1.25, 1)
    expect(w.wave.plan.total).toBe(w.wave.plan.spawns.length)
    clear(w)
    clear(plain)
    expect(w.wave.plan.total).toBeGreaterThan(plain.wave.plan.total)
  })
})

describe('mercador', () => {
  const stall = () => { const w = calm(); clear(w); table(w, { k: 'destino', opts: ['mercador', 'seguir'] }); answerJourney(w, 'mercador'); return w }
  it('vende uma vez cada coisa, cobra o preço mostrado e fica até ser dispensado', () => {
    const w = stall()
    w.res.gold = 5000
    const [c] = journeyChoices(w)
    expect(c!.id).toMatch(/^r:/)
    expect(answerJourney(w, c!.id)).toBeNull()
    expect(w.res.gold).toBe(5000 - c!.cost!.gold!)
    expect(w.journey.relics).toHaveLength(1)
    expect(answerJourney(w, c!.id)).toBe('Comprada')
    expect(w.res.gold).toBe(5000 - c!.cost!.gold!)
    expect(w.journey.ask?.k).toBe('banca')
    answerJourney(w, 'sair')
    expect(w.journey.ask).toBeNull()
  })
  it('recusa compra sem ouro, sem vaga, sem ferido ou que não está à venda', () => {
    const w = stall()
    w.journey.ask!.opts = ['r:olho', 'cura', 'tropas', 'sair']
    w.res.gold = 0
    expect(answerJourney(w, 'r:olho')).toBe('Recursos insuficientes')
    w.res.gold = 5000
    w.castle.hp = w.castle.maxHp
    w.hero.hp = w.hero.maxHp
    expect(answerJourney(w, 'cura')).toBe('Ninguém está ferido')
    while (w.popUsed < w.popMax) w.addSoldier('recruta', 0, 15)
    expect(answerJourney(w, 'tropas')).toMatch(/vagas/)
    expect(answerJourney(w, 'madeira')).toMatch(/nada a decidir/)
    expect(w.res.gold).toBe(5000)
  })
  it('carga cheia: a troca só cobra depois de escolher o que sai', () => {
    const w = stall()
    give(w, 'manopla', 'moeda', 'elmo', 'casca')
    w.journey.ask!.opts = ['r:olho', 'sair']
    w.res.gold = 5000
    answerJourney(w, 'r:olho')
    expect(w.res.gold).toBe(5000)
    answerJourney(w, 'largar:casca')
    expect(w.res.gold).toBeLessThan(5000)
    expect(w.journey.relics.map(r => r.id)).toEqual(['manopla', 'moeda', 'elmo', 'olho'])
  })
  it('o selo dá desconto', () => {
    const w = stall()
    w.journey.ask!.opts = ['r:olho', 'sair']
    const p = journeyChoices(w)[0]!.cost!.gold!
    give(w, 'selo')
    expect(journeyChoices(w)[0]!.cost!.gold).toBe(Math.round(p * (1 - J.selo)))
  })
})

describe('chefes', () => {
  it('o butim segue o rumo da partida, varia e não repete o apoio', () => {
    const w = calm()
    w.cards = { torres: 4, engenho: 3, pedreiros: 3 }
    w.recalc()
    w.wave.n = 5
    journeyBoss(w, 'brakk')
    const a = w.journey.due[0]!
    const foci = a.opts.filter(o => o.startsWith('r:')).map(o => RELICS.find(r => `r:${r.id}` === o)!.focus)
    expect(foci[0]).toBe('torres')
    expect(foci[1]).not.toBe('torres')
    expect(a.opts[2]).toBe('apoio:torres')
    w.wave.n = 10
    journeyBoss(w, 'mordrak')
    expect(w.journey.due[1]!.opts[2]).not.toBe('apoio:torres')
    expect(w.journey.due[1]!.opts.slice(0, 2)).not.toContain(a.opts[0])
  })
  it('todo apoio faz o que diz', () => {
    for (const f of ['heroi', 'tropas', 'torres', 'economia', 'defesa']) {
      const w = calm()
      w.castle.hp = 10
      w.soldiers.length = 0
      table(w, { k: 'butim', opts: [`apoio:${f}`, 'passar'] })
      expect(answerJourney(w, `apoio:${f}`), f).toBeNull()
      const ok = { heroi: w.mods.dmgPct === J.boss.hero, tropas: w.soldiers.length === J.boss.troops, torres: w.mods.towerDmgPct === J.boss.tower, economia: w.res.crystals >= J.boss.crystals, defesa: w.castle.hp > w.castle.maxHp * 0.49 }[f]
      expect(ok, f).toBe(true)
    }
  })
  it('chefes esquecidos viram ouro, não se perdem', () => {
    const w = calm()
    for (let i = 1; i <= 5; i++) { w.wave.n = i * 5; journeyBoss(w, 'brakk') }
    expect(w.journey.due).toHaveLength(J.stored)
    expect(w.events.filter(e => e.t === 'notice' && e.text.includes('trocada por ouro'))).toHaveLength(2)
  })
  it('na caçada o espólio continua só com cartas', () => {
    const w = calm({ mode: 'cacada' })
    journeyBoss(w, 'brakk')
    expect(w.journey.due).toHaveLength(0)
  })
})

describe('objetivos', () => {
  it('são sorteados dentro do possível, pagam uma vez e podem ser dispensados', () => {
    const w = calm()
    w.journey.nextGoal = 2
    clear(w)
    expect(w.journey.goal).toBeNull()
    clear(w)
    expect(w.journey.goal).not.toBeNull()
    w.journey.goal = { id: 'pares', base: w.stats.combos, until: 9 }
    startWave(w)
    const g = w.res.gold
    w.stats.combos += 3
    sec(w, 1)
    expect(w.journey.goal).toBeNull()
    expect(w.journey.goals).toBe(1)
    expect(w.res.gold).toBeGreaterThan(g)
    expect(skipGoal(w)).toMatch(/Não há/)
    w.journey.goal = { id: 'obras', base: 0, until: 9 }
    const r = JSON.stringify(w.res)
    expect(skipGoal(w)).toBeNull()
    expect(JSON.stringify(w.res)).toBe(r)
  })
  it('o prazo vence sem castigo', () => {
    const w = calm()
    w.journey.goal = { id: 'esquiva', base: 0, until: 1 }
    const m = w.morale
    clear(w)
    expect(w.journey.goal).toBeNull()
    expect(w.journey.goals).toBe(0)
    expect(w.morale).toBeGreaterThanOrEqual(m)
  })
  it('sem exército e sem obras não pede recrutas nem construções', () => {
    const w = calm({ mode: 'solo' })
    const got = new Set<GoalId>()
    for (let i = 0; i < 40; i++) { w.journey.goal = null; w.journey.nextGoal = 0; clear(w); if (w.journey.goal) got.add((w.journey.goal as { id: GoalId }).id) }
    expect(got.has('obras') || got.has('recrutas')).toBe(false)
    expect(got.size).toBeGreaterThan(3)
    expect(GOALS.length).toBeGreaterThan(got.size)
  })
})

describe('decisões que duram até o fim', () => {
  const ask = (w: World, id: Parameters<typeof startWorldEvent>[1], o: string) => { w.event = null; startWorldEvent(w, id); return answer(w, o) }
  it('cobram, valem até o fim e avisam a duração', () => {
    const w = calm()
    w.res = { gold: 9000, wood: 0, stone: 0, crystals: 0 }
    for (const id of ['runas', 'mascara', 'capitao', 'credor', 'vidente'] as const) { const l = choicesOf(w, id); expect(l.at(-1)!.cost, id).toBeUndefined(); expect(l.slice(0, 2).some(c => c.dur), id).toBe(true) }
    ask(w, 'runas', 'guerra')
    expect(w.res.gold).toBeLessThan(9000)
    ask(w, 'credor', 'investir')
    ask(w, 'mascara', 'vestir')
    expect(w.mods).toMatchObject({ dmgPct: 6, goldPct: 12, xpPct: 20, towerDmgPct: -12 })
    for (let i = 0; i < 8; i++) clear(w)
    expect(w.mods).toMatchObject({ dmgPct: 6, goldPct: 12, xpPct: 20 })
    expect(w.era.boons.every(b => b.until === FOREVER)).toBe(true)
  })
  it('sacrificar o capitão tira um soldado e fortalece os outros; proteger não tira ninguém', () => {
    const w = calm()
    for (let i = 0; i < 4; i++) w.addSoldier('recruta', i, 15, 3)
    const n = w.soldiers.length
    ask(w, 'capitao', 'proteger')
    w.step()
    expect(w.soldiers.length).toBe(n)
    ask(w, 'capitao', 'deixar')
    w.step()
    expect(w.soldiers.length).toBe(n - 1)
    expect(w.mods.armyDmgPct).toBe(J.lasting.captain.army)
  })
  it('a aposta da vidente paga com o castelo inteiro e se perde se ele sangrar', () => {
    for (const hurt of [false, true]) {
      const w = calm()
      w.res.gold = 1000
      ask(w, 'vidente', 'apostar')
      const stake = w.journey.bet!.gold
      expect(w.res.gold).toBe(1000 - stake)
      startWave(w)
      if (hurt) w.castle.hp *= 0.8
      const g = w.report.got.gold
      clear(w)
      expect(w.journey.bet).toBeNull()
      expect(w.report.got.gold - g >= stake * J.lasting.seer.mul, String(hurt)).toBe(!hurt)
    }
  })
  it('o mesmo efeito não se acumula', () => {
    const w = calm()
    addBoon(w, 'foco', { dmgPct: 6 }, FOREVER)
    addBoon(w, 'foco', { dmgPct: 6 }, FOREVER)
    expect(w.mods.dmgPct).toBe(6)
  })
})

describe('salvamento', () => {
  it('ida e volta guarda tudo: carga, mesa, desafio, objetivo e aposta', () => {
    const w = calm()
    for (let i = 0; i < 3; i++) clear(w)
    give(w, 'olho', 'livro')
    w.cards.olho = 3
    w.journey.relics[1]!.n = 4
    w.journey.curse = { id: 'sede', until: 5, k: 0.8 }
    w.journey.goal = { id: 'pares', base: 1, until: 6 }
    w.journey.bet = { w: 4, gold: 100 }
    sec(w, 1)
    w.recalc()
    const q = deserialize(wire(w))
    expect(q.journey).toEqual(w.journey)
    expect(q.mods).toEqual(w.mods)
    expect(journeyAsk(q)!.list).toEqual(journeyAsk(w)!.list)
    expect(q.events).toHaveLength(0)
  })
  it('partida antiga abre sem escolha inicial e sem relíquias, e passa a ter encruzilhadas', () => {
    const w = calm()
    clear(w)
    const s = wire(w)
    delete s.journey
    const q = deserialize(s)
    q.eventT = 1e9
    sec(q, 1)
    expect(q.journey.ask).toBeNull()
    expect(q.journey.relics).toEqual([])
    clear(q)
    clear(q)
    sec(q, 1)
    expect(q.journey.ask?.k).toBe('destino')
  })
  it('conteúdo desconhecido no arquivo é descartado sem quebrar', () => {
    const w = calm()
    const s = wire(w)
    s.journey.relics = [{ id: 'sumiu', from: 'x', w: 1, n: 0 }, { id: 'olho', from: 'x', w: 1, n: 0 }, { id: 'olho', from: 'x', w: 1, n: 0 }]
    s.journey.ask = { k: 'reliquias', w: 1, from: 'x', opts: ['r:sumiu', 'r:casca', 'passar'] }
    s.journey.curse = { id: 'sumiu', until: 3, k: 1 }
    const q = deserialize(s)
    expect(q.journey.relics.map(r => r.id)).toEqual(['olho'])
    expect(journeyChoices(q).map(c => c.id)).toEqual(['r:casca', 'passar'])
    expect(q.journey.curse).toBeNull()
  })
  it('o campo novo pesa pouco no arquivo', () => {
    const w = calm()
    give(w, 'olho', 'livro', 'casca', 'elmo')
    for (let i = 1; i <= 3; i++) { w.wave.n = i * 5; journeyBoss(w, 'brakk') }
    w.journey.seen = RELICS.map(r => r.id)
    expect(JSON.stringify(w.journey).length).toBeLessThan(2500)
  })
})
