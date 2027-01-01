import { describe, expect, it } from 'vitest'
import { Rng } from '../../app/game/core/math'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { Building } from '../../app/game/entities/Building'
import type { Item, SlotKind } from '../../app/game/data/equipment'
import { heartItem } from '../../app/game/data/materials'
import { RUNES, SOCKETS, type RuneId } from '../../app/game/data/runes'
import type { Rarity } from '../../app/game/data/types'
import { carveRune, crownItem, dismantle, fuseFodder, fuseItem, gearDelta, pullRune, refineItem, reforgeItem, setRune } from '../../app/game/systems/ForgeSystem'
import { giveItem, makeItem, sellItem, sellMany } from '../../app/game/systems/LootSystem'
import { makeWorld } from '../helpers/bot'

const rng = new Rng(3)
function shop(level = 6) {
  const w = makeWorld({ seed: 4 })
  const b = new Building('ferreiro', 85, 75, 0)
  b.level = level
  w.addBuilding(b)
  b.buildT = 0
  w.res = { gold: 1e6, wood: 1e6, stone: 1e6, crystals: 1e4 }
  w.mats = { po: 500, insignia: 50, coroa: 2 }
  w.wave.n = 30
  w.equipped = {}
  w.bag = []
  w.recalc()
  return w
}
const put = (w: World, rarity: Rarity, kind: SlotKind = 'arma', ilvl = 10) => { const i = makeItem(rng, ilvl, rarity, kind); delete i.set; w.bag.push(i); return i }

describe('proteção e destino dos itens', () => {
  it('item travado não sai por nenhuma venda, desmonte ou fusão', () => {
    const w = shop()
    const a = put(w, 'raro')
    a.lock = true
    const main = put(w, 'raro')
    put(w, 'raro')
    expect(sellItem(w, a.uid)).toBe(false)
    sellMany(w, [a.uid])
    dismantle(w, [a.uid])
    expect(w.bag).toContain(a)
    expect(fuseFodder(w, main)).not.toContain(a)
    expect(fuseItem(w, main.uid)).toMatch(/Faltam/)
  })
  it('desmontar rende pó e devolve as runas', () => {
    const w = shop()
    const a = put(w, 'epico')
    a.runes = ['olho']
    const po = w.mats.po!
    expect(dismantle(w, [a.uid])).toBe(8)
    expect([w.mats.po! - po, w.runes.olho, w.bag.length]).toEqual([8, 1, 0])
  })
  it('venda automática respeita o limite escolhido, o espaço vazio e as peças únicas', () => {
    const w = shop()
    w.autoSell = 2
    giveItem(w, makeItem(rng, 5, 'comum', 'arma'), 'Teste')
    expect(w.equipped.arma?.from).toBe('Teste, wave 30')
    const gold = w.res.gold
    giveItem(w, makeItem(rng, 5, 'incomum', 'arma'), 'Teste')
    expect(w.bag.length).toBe(0)
    expect(w.res.gold).toBeGreaterThan(gold)
    giveItem(w, makeItem(rng, 5, 'raro', 'arma'), 'Teste')
    w.autoSell = 9
    w.equipped.colar = makeItem(rng, 5, 'comum', 'colar')
    giveItem(w, heartItem('c', 30), 'Ignarys')
    expect(w.bag.map(i => i.rarity)).toEqual(['raro', 'mitico'])
  })
})

describe('serviços da forja', () => {
  it('cada serviço pede o nível certo do Ferreiro', () => {
    const w = shop(1)
    const a = put(w, 'raro')
    expect(carveRune(w, 'vida')).toMatch(/nível 2/)
    expect(refineItem(w, a.uid)).toMatch(/nível 3/)
    expect(reforgeItem(w, a.uid)).toMatch(/nível 4/)
    expect(fuseItem(w, a.uid)).toMatch(/nível 5/)
    expect(crownItem(w, a.uid)).toMatch(/nível 6/)
  })
  it('refino leva ao nível da wave, com os mesmos atributos e todos maiores ou iguais', () => {
    const w = shop()
    const a = put(w, 'epico')
    const old = { ...a.mods }
    expect(refineItem(w, a.uid)).toBeNull()
    expect(a.ilvl).toBe(30)
    expect(Object.keys(a.mods)).toEqual(Object.keys(old))
    for (const k of Object.keys(old) as 'dmg'[]) expect(a.mods[k]!).toBeGreaterThanOrEqual(old[k]!)
    expect(refineItem(w, a.uid)).toMatch(/acompanha/)
  })
  it('reforja troca os secundários, mantém o principal e cobra uma insígnia', () => {
    const w = shop()
    const a = put(w, 'lendario')
    a.plus = 3
    const ef = a.effect
    const seen = new Set<string>()
    for (let i = 0; i < 6; i++) { expect(reforgeItem(w, a.uid)).toBeNull(); seen.add(Object.keys(a.mods).sort().join()) }
    expect(seen.size).toBeGreaterThan(2)
    expect([a.mods.dmg! > 0, a.plus, a.effect, w.mats.insignia]).toEqual([true, 3, ef, 44])
  })
  it('fusão: três viram um da raridade seguinte; lendário só sobe com a coroa', () => {
    const w = shop()
    const a = put(w, 'epico', 'capa', 12)
    a.plus = 2
    put(w, 'epico', 'anel', 20)
    put(w, 'epico', 'botas', 8)
    expect(fuseItem(w, a.uid)).toBeNull()
    expect([a.rarity, a.kind, a.ilvl, a.plus, w.bag.length, !!a.effect]).toEqual(['lendario', 'capa', 20, 2, 1, true])
    expect(fuseItem(w, a.uid)).toMatch(/até lendário/)
    expect(crownItem(w, a.uid)).toBeNull()
    expect([a.rarity, a.ilvl, w.mats.coroa]).toEqual(['mitico', 30, 1])
  })
  it('sem material ou ouro, nada muda', () => {
    const w = shop()
    const a = put(w, 'raro')
    const was = JSON.stringify(a)
    w.mats = {}
    expect(refineItem(w, a.uid)).toBe('Faltam materiais')
    w.mats = { po: 99 }
    w.res.gold = 0
    expect(refineItem(w, a.uid)).toBe('Recursos insuficientes')
    expect([JSON.stringify(a), w.mats.po]).toEqual([was, 99])
  })
  it('toda runa muda o herói, sai sem custo e respeita os encaixes', () => {
    const w = shop()
    const a = put(w, 'raro')
    w.bag = []
    w.equipped.arma = a
    w.recalc()
    for (const r of Object.keys(RUNES) as RuneId[]) {
      const k = Object.keys(RUNES[r].mods)[0] as 'hp'
      const v = w.mods[k] ?? 0
      expect(carveRune(w, r)).toBeNull()
      expect(setRune(w, a.uid, r)).toBeNull()
      expect(w.mods[k]! - v, r).toBeCloseTo(RUNES[r].mods[k]!)
      expect(setRune(w, a.uid, r)).toMatch(/não tem/)
      expect(pullRune(w, a.uid, 0)).toBeNull()
      expect([w.mods[k] ?? 0, w.runes[r]]).toEqual([v, 1])
    }
    for (let i = 0; i < SOCKETS.raro; i++) setRune(w, a.uid, 'vida')
    w.runes.olho = 1
    expect(setRune(w, a.uid, 'olho')).toMatch(/ocupados/)
  })
})

it('a comparação conta bônus de conjunto ganho e perdido, e bate com o herói de verdade', () => {
  const w = shop()
  const mk = (kind: SlotKind, set?: Item['set']) => { const i = makeItem(rng, 10, 'raro', kind); if (set) i.set = set; else delete i.set; return i }
  w.equipped = { capacete: mk('capacete', 'leao'), botas: mk('botas', 'leao'), capa: mk('capa', 'corvo') }
  w.recalc()
  const before = { ...w.mods }
  const it = mk('botas', 'corvo')
  const d = gearDelta(w.equipped, 'botas', it)
  expect(d.sets).toEqual([{ id: 'leao', from: 2, to: 1 }, { id: 'corvo', from: 1, to: 2 }])
  w.equipped.botas = it
  w.recalc()
  for (const s of d.stats) expect((w.mods[s.k] ?? 0) - (before[s.k] ?? 0), s.k).toBeCloseTo(s.v)
})

it('runas, trava, origem e venda automática voltam do save; partida antiga abre sem eles', () => {
  const w = shop()
  const a = put(w, 'lendario')
  Object.assign(a, { lock: true, fav: true, from: 'Galdor, wave 20', runes: ['rei'] })
  w.runes = { vida: 2 }
  w.autoSell = 1
  const s = JSON.parse(JSON.stringify(serialize(w)))
  const n = deserialize(structuredClone(s))
  expect([n.bag[0], n.runes, n.autoSell, n.mats.po]).toEqual([a, { vida: 2 }, 1, 500])
  for (const k of ['runes', 'autoSell', 'mats', 'spec']) delete s[k]
  expect([deserialize(s).runes, deserialize(s).autoSell]).toEqual([{}, 0])
})
