import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { Unit } from '../../app/game/entities/Unit'
import { barLife, barsFor, bossSeconds } from '../../app/game/entities/Boss'
import { damage, heal, kill } from '../../app/game/systems/CombatSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { chooseCard, openCards, rerollCards } from '../../app/game/systems/ProgressionSystem'
import { UPGRADES } from '../../app/game/data/upgrades'
import { makeWorld } from '../helpers/bot'
import { before } from '../helpers/chefe'

/** `power`: dano do herói, em vidas de um chefe comum por segundo */
function duel(power: number, wave = 52, o = {}) {
  const w = makeWorld({ cls: 'arqueiro', mode: 'solo', seed: 3, ...o })
  w.eventT = 1e9
  w.wave.n = wave
  w.wave.phase = 'combate'
  w.wave.plan.spawns = []
  Object.assign(w.hero.stats, { interval: 1, crit: 0 })
  w.hero.stats.dmg = 1
  const probe = spawnFoe(w, 'mordrak', 30, 30, true)
  w.hero.stats.dmg = bossSeconds(probe, w.hero.stats) * power
  w.enemies.length = 0
  const u = spawnFoe(w, 'mordrak', 30, 30, true)
  return { w, u, s: u.boss! }
}
const blow = (w: ReturnType<typeof makeWorld>, u: Unit, v = 1e12) => damage(w, u, v, { type: 'fisico', hero: true, pure: true, from: w.hero })

describe('barras de vida dos chefes', () => {
  it('crescem com a força do herói, até o teto de cada tipo', () => {
    expect([35, 20, 10, 5, 2.5, 1.2, 0.01].map(s => barsFor('chefe', s))).toEqual([1, 2, 3, 4, 5, 6, 6])
    expect([barsFor('mini', 0.01), barsFor('lenda', 0.01)]).toEqual([3, 6])
  })
  it('a medida é a mesma para qualquer chefe da mesma horda', () => {
    const { w, u } = duel(0.1)
    const k = bossSeconds(u, w.hero.stats)
    expect(k).toBeCloseTo(10, 1)
    for (const id of ['corvo', 'darius', 'ignarys'] as const) expect(bossSeconds(spawnFoe(w, id, 40, 30, true), w.hero.stats)).toBeCloseTo(k, 1)
  })
  it('com equipamento comum todo chefe segue com uma barra', () => {
    for (const [n, c] of [[10, 'guerreiro'], [10, 'arqueiro'], [10, 'mago'], [10, 'paladino'], [30, 'guerreiro'], [50, 'guerreiro']] as const) {
      const w = before(n, c)
      expect(spawnFoe(w, 'mordrak', 30, 30, true).boss!.bars, `${c} ${n}`).toBe(1)
    }
  })
  it('nem um golpe absurdo passa do teto: cada barra dura vários segundos', () => {
    const { w, u, s } = duel(40)
    expect(s.bars).toBe(6)
    const first = blow(w, u)
    expect(first).toBeLessThan(barLife(u) * 0.25)
    let t = 0
    let down = 0
    for (; t < 30 * 300 && u.alive; t++) { if (s.mode === 'quebrado') down++; w.hero.hp = w.hero.maxHp = 1e9; w.castle.hp = w.castle.maxHp = 1e9; for (let k = 0; k < 4; k++) blow(w, u); w.step() }
    expect(t / 30).toBeGreaterThan(40)
    expect(t / 30).toBeLessThan(110)
    // mesmo assim ele luta a maior parte do tempo
    expect(down / t).toBeLessThan(0.35)
  })
  it('herói comum: a luta é a de sempre', () => {
    const { u, s } = duel(0)
    expect([s.bars, s.bar]).toEqual([1, 1])
    expect(barLife(u)).toBe(u.maxHp)
  })
  it('modos de regra fixa ficam em uma barra', () => {
    expect(duel(0.1, 52, { mode: 'blitz' }).s.bars).toBe(1)
  })
  it('cada barra é uma vida inteira e a postura continua a mesma', () => {
    const { u, s } = duel(0.1001)
    expect(s.bars).toBe(3)
    expect(u.hp).toBe(u.maxHp)
    expect(barLife(u) * 3).toBeCloseTo(u.maxHp)
    const one = duel(0)
    expect(s.poiseMax).toBe(one.s.poiseMax)
    expect(s.poiseMax).toBeLessThan(barLife(u))
  })
  it('nenhum golpe atravessa uma barra, e a luta passa por todas', () => {
    const { w, u, s } = duel(0.1001)
    const seen = [s.bar]
    for (let i = 0; i < 30 * 200 && u.alive; i++) {
      const was = s.bar
      blow(w, u)
      w.hero.hp = w.hero.maxHp = 1e9
      w.castle.hp = w.castle.maxHp = 1e9
      w.step()
      if (u.alive) expect(was - s.bar).toBeLessThanOrEqual(1)
      if (s.bar !== seen.at(-1)) seen.push(s.bar)
    }
    expect(u.alive).toBe(false)
    expect(seen).toEqual([3, 2, 1])
  })
  it('a cura não devolve barra perdida', () => {
    const { w, u, s } = duel(0.1001)
    u.hp = barLife(u) * 1.9
    w.step()
    expect(s.bar).toBe(2)
    heal(w, u, 1e12)
    expect(u.hp).toBeCloseTo(barLife(u) * 2)
  })
  it('salvar no meio guarda as barras; partida antiga continua com uma', () => {
    const { w, u } = duel(0.1001)
    u.hp = barLife(u) * 1.4
    w.step()
    const snap = JSON.parse(JSON.stringify(serialize(w)))
    const b = deserialize(snap).enemies.find(e => e.boss)!
    expect([b.boss!.bars, b.boss!.bar, Math.round(b.maxHp)]).toEqual([3, 2, Math.round(u.maxHp)])
    const q = snap.enemies.find((e: { bs?: object }) => e.bs)
    delete q.bs.bn
    delete q.bs.bk
    expect(deserialize(snap).enemies.find(e => e.boss)!.boss!.bars).toBe(1)
  })
})

describe('traços e espólio', () => {
  it('herói forte encontra traços antes da wave 100', () => {
    expect([0, 0.03, 0.06, 0.21].map(f => duel(f).s.mods.length)).toEqual([0, 0, 1, 2])
    expect(new Set(Array.from({ length: 12 }, (_, seed) => duel(0.06, 52, { seed: seed + 1 }).s.mods[0])).size).toBeGreaterThan(3)
  })
  const slay = (o = {}) => { const d = duel(0, 52, o); kill(d.w, d.u, { type: 'fisico', hero: true, from: d.w.hero }); return d.w }
  it('chefe vencido abre três cartas épicas ou melhores, sem gastar nível', () => {
    const w = slay()
    expect(w.spoils).toEqual(['mordrak'])
    w.pendingLevels = 2
    openCards(w)
    expect(w.spoil).toBe('mordrak')
    expect(w.cardChoices).toHaveLength(3)
    for (const c of w.cardChoices!) expect(['epico', 'lendario', 'mitico']).toContain(c.rarity)
    w.res.gold = 1e6
    expect(rerollCards(w)).toBe(true)
    for (const c of w.cardChoices!) expect(['epico', 'lendario', 'mitico']).toContain(c.rarity)
    expect(rerollCards(w)).toBe(false)
    chooseCard(w, w.cardChoices![0]!.id)
    expect([w.pendingLevels, w.spoil, w.spoils.length, w.cardChoices]).toEqual([2, null, 0, null])
    openCards(w)
    expect(w.spoil).toBe(null)
    chooseCard(w, w.cardChoices![0]!.id)
    expect(w.pendingLevels).toBe(1)
  })
  it('o espólio por escolher sobrevive ao salvamento, na fila ou na mesa', () => {
    const w = slay()
    const copy = () => deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(copy().spoils).toEqual(['mordrak'])
    openCards(w)
    const b = copy()
    expect([b.spoil, b.cardChoices!.map(c => c.id)]).toEqual(['mordrak', w.cardChoices!.map(c => c.id)])
  })
  it('sem cartas raras sobrando, a mesa completa com as outras', () => {
    const w = slay()
    for (const c of UPGRADES) if (c.rarity !== 'comum') w.cards[c.id] = c.max
    openCards(w)
    expect(w.cardChoices).toHaveLength(3)
  })
})
