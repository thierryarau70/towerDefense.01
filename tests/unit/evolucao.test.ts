import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../app/game/data/balance'
import { BUILDINGS } from '../../app/game/data/buildings'
import { upgradeCost } from '../../app/game/entities/Building'
import { maxLevelFor, upgradeBuilding, validatePlacement, placeBuilding } from '../../app/game/systems/ConstructionSystem'
import { recruit } from '../../app/game/systems/RecruitSystem'
import { makeItem, sellMany, sellValue } from '../../app/game/systems/LootSystem'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { makeWorld } from '../helpers/bot'

const steps = (w: ReturnType<typeof makeWorld>, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const rich = (w: ReturnType<typeof makeWorld>) => { w.res = { gold: 1e6, wood: 1e6, stone: 1e6, crystals: 1e4 } }

const place = (w: ReturnType<typeof makeWorld>, id: 'quartel') => {
  for (let z = 44; z < 110; z++) for (let x = 40; x < 110; x++) if (!validatePlacement(w, id, x, z, 0)) return placeBuilding(w, id, x, z, 0)
  throw new Error('sem lugar')
}

describe('níveis altos', () => {
  it('castelo passa por dez nomes diferentes e cada nível abre mais vagas', () => {
    const w = makeWorld()
    const names = new Set([w.buildingName(w.castle)])
    for (let l = 1; l < 12; l++) {
      rich(w)
      const pop = BALANCE.castle.pop(w.castle.level)
      expect(upgradeBuilding(w, w.castle.id)).toBeNull()
      expect(BALANCE.castle.pop(w.castle.level)).toBeGreaterThan(pop)
      names.add(w.buildingName(w.castle))
      steps(w, 2)
    }
    expect(names.size).toBe(10)
    expect(w.buildings.filter(b => b.ring && b.type === 'muralha').every(b => b.level === 10)).toBe(true)
    expect(w.buildings.filter(b => b.ring && b.type === 'torre_arqueiros').every(b => b.level === 5)).toBe(true)
  })
  it('quartel vai até o nível 15, com preço que ainda dá para pagar, e abre três vagas por nível', () => {
    const w = makeWorld()
    w.castle.level = 13
    rich(w)
    expect(place(w, 'quartel')).toBeNull()
    const q = w.buildings.find(b => b.type === 'quartel')!
    steps(w, 8)
    const before = w.popMax
    while (q.level < maxLevelFor(w, q)) { rich(w); q.buildT = 0; expect(upgradeBuilding(w, q.id)).toBeNull() }
    steps(w, 8)
    expect(q.level).toBe(15)
    expect(BUILDINGS.quartel.maxLevel).toBe(15)
    expect(w.popMax - before).toBe(42)
    for (let l = 6; l < 15; l++) expect(upgradeCost('quartel', l).gold! / upgradeCost('quartel', l - 1).gold!).toBeLessThan(1.7)
    expect(upgradeCost('quartel', 14).gold!).toBeLessThan(16000)
  })
  it('exército de 120 cabe no limite, sobrevive ao salvar e a simulação segue leve', () => {
    const w = makeWorld()
    w.castle.level = 50
    w.recalc()
    expect(w.popMax).toBe(120)
    for (let i = 0; i < 130; i++) { rich(w); recruit(w, 'recruta') }
    expect(w.popUsed).toBe(120)
    steps(w, 1)
    const t = performance.now()
    steps(w, 5)
    expect((performance.now() - t) / 150).toBeLessThan(12)
    expect(deserialize(serialize(w)).soldiers.length).toBe(w.soldiers.length)
  })
})

describe('venda em lote', () => {
  it('vende só o que foi pedido, paga a soma e não mexe no que está equipado', () => {
    const w = makeWorld()
    const items = Array.from({ length: 8 }, () => makeItem(w.rng, 10, 'raro', 'anel'))
    const worn = items.pop()!
    w.equipped.arma = worn
    w.bag = items
    const gold = w.res.gold
    const some = items.slice(0, 3)
    const v = some.reduce((t, i) => t + sellValue(i), 0)
    expect(sellMany(w, [...some.map(i => i.uid), worn.uid, 'nada'])).toBe(v)
    expect(w.res.gold).toBeGreaterThanOrEqual(gold + v)
    expect(w.bag.length).toBe(4)
    expect(w.equipped.arma).toBe(worn)
    sellMany(w, w.bag.map(i => i.uid))
    expect(w.bag.length).toBe(0)
  })
})
