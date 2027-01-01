import { describe, expect, it } from 'vitest'
import { capOf, EVO_CARDS, isSupreme, rankOf, SPEC_CARDS, SUPREME, UPGRADE_MAP, UPGRADES } from '../../app/game/data/upgrades'
import { autoPick, cardPool, chooseCard } from '../../app/game/systems/ProgressionSystem'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { makeWorld } from '../helpers/bot'

function pick(w: ReturnType<typeof makeWorld>, id: string, times = 1) {
  for (let i = 0; i < times; i++) {
    w.pendingLevels = 1
    w.cardChoices = [UPGRADE_MAP[id]!]
    chooseCard(w, id)
  }
}

describe('carta Aprimorada: dez cópias da mesma', () => {
  it('toda carta que acumula chega a 10; as de cópia única ficam como estavam', () => {
    for (const c of [...UPGRADES, ...SPEC_CARDS]) {
      expect(capOf(c), c.id).toBe(c.max === 1 ? 1 : Math.max(10, c.max))
      expect(isSupreme(c, 9), c.id).toBe(false)
      expect(isSupreme(c, 10), c.id).toBe(c.max > 1)
    }
    for (const c of EVO_CARDS) expect(isSupreme(c, 10)).toBe(false)
  })
  it('até o limite antigo nada muda', () => {
    for (const c of UPGRADES) for (let n = 1; n <= Math.min(9, c.max); n++) expect(rankOf(c, n), c.id).toBe(n)
  })
  it('a décima cópia dá metade a mais de efeito e o bônus fixo; as do meio valem 1%', () => {
    const w = makeWorld({ cls: 'guerreiro' })
    w.recalc()
    const base = w.mods.dmgPct ?? 0
    pick(w, 'forca', 8)
    expect(w.mods.dmgPct! - base).toBe(120)
    pick(w, 'forca')
    expect(w.mods.dmgPct! - base).toBe(121)
    pick(w, 'forca')
    expect(w.mods.dmgPct! - base).toBe(180 + 2 + SUPREME.mods.dmgPct)
    expect(w.mods.hpPct).toBeGreaterThanOrEqual(7)
  })
  it('o efeito sobe de nível e o que a carta cobra não aumenta', () => {
    const w = makeWorld({ cls: 'guerreiro' })
    pick(w, 'laminas', 9)
    expect(w.effect('blades')).toBe(3)
    pick(w, 'laminas')
    expect(w.effect('blades')).toBe(5)
    const a = makeWorld({ cls: 'guerreiro' })
    a.recalc()
    const move = a.mods.movePct ?? 0
    pick(a, 'montanha', 10)
    expect(a.mods.movePct! - move).toBe(-18)
  })
  it('sai da mesa depois da décima, e a escolha automática prefere completar', () => {
    const w = makeWorld({ cls: 'guerreiro' })
    pick(w, 'forca', 9)
    expect(cardPool(w).some(c => c.id === 'forca')).toBe(true)
    expect(autoPick(w, [UPGRADE_MAP.avatar!, UPGRADE_MAP.forca!])!.id).toBe('forca')
    pick(w, 'forca')
    expect(cardPool(w).some(c => c.id === 'forca')).toBe(false)
  })
  it('recompensa imediata: nada entre o limite e a décima, em dobro na décima', () => {
    const w = makeWorld({ cls: 'guerreiro' })
    w.cards.comitiva = 8
    const n = w.soldiers.length
    pick(w, 'comitiva')
    expect(w.soldiers.length - n).toBe(3)
    pick(w, 'comitiva')
    expect(w.soldiers.length - n).toBe(9)
    const g = makeWorld({ cls: 'guerreiro' })
    g.cards.bolsa = 9
    const gold = g.res.gold
    pick(g, 'bolsa')
    expect(g.res.gold - gold).toBeGreaterThanOrEqual(2 * (45 + g.level * 14))
  })
  it('vale ao reabrir a partida salva', () => {
    const w = makeWorld({ cls: 'guerreiro' })
    pick(w, 'laminas', 10)
    const b = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(b.effect('blades')).toBe(5)
    expect(b.mods.dmgPct).toBe(w.mods.dmgPct)
  })
  it('com tudo Aprimorado, nenhum multiplicador fica negativo ou inválido', () => {
    for (const cls of ['guerreiro', 'arqueiro', 'mago', 'paladino'] as const) {
      const w = makeWorld({ cls })
      for (const c of UPGRADES) if (!c.classes || c.classes.includes(cls)) w.cards[c.id] = capOf(c)
      w.recalc()
      const h = w.hero
      for (const v of Object.values(h.stats)) expect(Number.isFinite(v) && v >= 0, cls).toBe(true)
      expect(h.maxHp).toBeGreaterThan(0)
      for (let i = 0; i < 600; i++) w.step(1 / 30)
      expect(Number.isFinite(h.hp)).toBe(true)
    }
  })
})
