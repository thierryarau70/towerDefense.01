import { describe, expect, it } from 'vitest'
import { capOf, EVO_CARDS, MASTERY, SPEC_CARDS, UPGRADES } from '../../app/game/data/upgrades'
import { chooseCard, openCards, rerollCards } from '../../app/game/systems/ProgressionSystem'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { makeWorld } from '../helpers/bot'

/** partida com todas as cartas no máximo e todos os ramos de evolução escolhidos */
function full(mode: 'solo' | 'sobrevivencia' = 'solo') {
  const w = makeWorld({ cls: 'arqueiro', mode })
  for (const c of [...UPGRADES, ...SPEC_CARDS]) w.cards[c.id] = capOf(c)
  for (const e of EVO_CARDS) if (!EVO_CARDS.some(o => o.evo === e.evo && w.cards[o.id])) w.cards[e.id] = 1
  w.recalc()
  return w
}

describe('sem cartas para oferecer', () => {
  it('a escolha não abre vazia: os níveis viram Maestria', () => {
    for (const mode of ['solo', 'sobrevivencia'] as const) {
      const w = full(mode)
      const { maxHp } = w.hero
      const { dmg } = w.hero.stats
      w.pendingLevels = 3
      openCards(w)
      expect(w.cardChoices).toBeNull()
      expect(w.pendingLevels).toBe(0)
      expect(w.cards[MASTERY.id]).toBe(3)
      expect(w.hero.maxHp).toBeGreaterThan(maxHp)
      expect(w.hero.stats.dmg).toBeGreaterThan(dmg)
    }
  })
  it('faltando uma carta, ela aparece sozinha e ainda pode ser escolhida', () => {
    const w = full()
    delete w.cards.forca
    w.pendingLevels = 1
    openCards(w)
    expect(w.cardChoices!.map(c => c.id)).toEqual(['forca'])
    chooseCard(w, 'forca')
    expect(w.cardChoices).toBeNull()
  })
  it('trocar a evolução sem outras cartas não esvazia a mesa nem cobra', () => {
    const w = full()
    for (const e of EVO_CARDS) if (e.evo === 'flamejante') delete w.cards[e.id]
    w.pendingLevels = 1
    openCards(w)
    const gold = w.res.gold
    expect(rerollCards(w)).toBe(false)
    expect(w.cardChoices).toHaveLength(3)
    expect(w.res.gold).toBe(gold)
  })
  it('a partida salva no meio do travamento volta a andar, e a Maestria é salva', () => {
    const w = full()
    w.pendingLevels = 2
    w.cardChoices = []
    const b = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    openCards(b)
    expect(b.cardChoices).toBeNull()
    expect(b.cards[MASTERY.id]).toBe(2)
    expect(deserialize(JSON.parse(JSON.stringify(serialize(b)))).cards[MASTERY.id]).toBe(2)
  })
})
