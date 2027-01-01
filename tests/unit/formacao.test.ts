import { describe, expect, it } from 'vitest'
import type { World, WorldOptions } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { Building } from '../../app/game/entities/Building'
import type { Unit } from '../../app/game/entities/Unit'
import { damage, type DamageSource } from '../../app/game/systems/CombatSystem'
import { ringLevel } from '../../app/game/systems/ConstructionSystem'
import { newFoe } from '../../app/game/systems/ModeSystem'
import { castleHeld, drillOf, formationHud, formationK, garrison, garrisoned, handsOn, watchOf } from '../../app/game/systems/PhalanxSystem'
import { makeWorld } from '../helpers/bot'

const F = BALANCE.formation
const at = (n: number, o: Partial<WorldOptions> = {}) => { const w = makeWorld(o); w.wave.n = n; w.wave.phase = 'combate'; w.time = 100; return w }
const foe = (w: World, x = 30, z = 30) => { const u = newFoe(w, 'orc', w.level); u.setPos(x, z); u.armor = 0; w.enemies.push(u); w.hash.rebuild?.([...w.enemies]); return u }
const hero = (w: World, o: Partial<DamageSource> = {}): DamageSource => ({ type: 'fisico', from: w.hero, hero: true, pure: true, ...o })
const towerShot: DamageSource = { type: 'fisico', tower: true, pure: true }
const soldier = (summoned = false) => ({ kind: 'soldier', alive: true, summoned, def: 'espadachim', x: 0, z: 0 }) as unknown as Unit
const hit = (w: World, u: Unit, src: DamageSource, v = 1) => { const hp = u.hp; damage(w, u, v, src); return hp - u.hp }

describe('formação cerrada', () => {
  it('não existe até a wave 20 e cresce até a 100', () => {
    expect(formationK(at(F.from - 1))).toBe(0)
    expect(formationK(at(60))).toBeGreaterThan(0.4)
    expect(formationK(at(60))).toBeLessThan(0.6)
    expect(formationK(at(100))).toBe(1)
    expect(formationK(at(400))).toBe(1)
    expect(formationHud(at(5))).toBeNull()
  })
  it('fica fora de quem não pode construir', () => {
    expect(formationK(at(100, { mode: 'solo' }))).toBe(0)
  })
  it('fechada, o herói fere menos; torre ou tropa abre, e a brecha rende mais', () => {
    for (const src of [towerShot, { type: 'fisico', from: soldier(), pure: true } as DamageSource]) {
      const w = at(100)
      const u = foe(w)
      const shut = hit(w, u, hero(w))
      const plain = hit(w, u, src) / (src === towerShot ? 1 : 1)
      expect(plain).toBeGreaterThan(0)
      const open = hit(w, u, hero(w))
      expect(open / shut).toBeCloseTo((1 + F.cross) / (1 - F.cut), 1)
      w.time += F.open + 0.1
      expect(hit(w, u, hero(w))).toBeCloseTo(shut, 5)
    }
  })
  it('o que veio de graça com o castelo e o que foi invocado não abrem', () => {
    const w = at(100)
    const u = foe(w)
    hit(w, u, { ...towerShot, keep: true })
    hit(w, u, { type: 'fisico', from: soldier(true), pure: true })
    expect(u.openT).toBeLessThan(w.time)
  })
  it('atordoar abre só meia brecha, sem bônus', () => {
    const w = at(100)
    const u = foe(w)
    const shut = hit(w, u, hero(w))
    u.stunT = 1
    const daze = hit(w, u, hero(w))
    expect(daze).toBeGreaterThan(shut)
    expect(daze / shut).toBeCloseTo((1 - F.cut * F.daze) / (1 - F.cut), 1)
  })
  it('um golpe do herói não atravessa a linha fechada de uma vez', () => {
    const w = at(100)
    const u = foe(w)
    const got = hit(w, u, hero(w), 1e9)
    expect(got).toBeLessThanOrEqual(u.maxHp * F.cap + 0.01)
    hit(w, u, towerShot)
    hit(w, u, hero(w), 1e9)
    expect(u.alive).toBe(false)
  })
  it('chefes não usam formação', () => {
    const w = at(100)
    const b = newFoe(w, 'brakk', 100, true)
    w.enemies.push(b)
    expect(formationK(w)).toBe(1)
    hit(w, b, towerShot)
    expect(b.openT).toBeLessThan(w.time)
  })
})

describe('guarnição', () => {
  const tower = (w: World, level = 1, ring = false) => { const b = new Building('torre_arqueiros', 4 + w.buildings.length * 2, 4, 0); b.level = level; b.ring = ring as never; w.addBuilding(b); return b }
  it('conta torre erguida ou evoluída, e não a que o castelo deu', () => {
    const w = at(100)
    expect(garrisoned(w, w.castle)).toBe(false)
    expect(garrisoned(w, tower(w))).toBe(true)
    const gift = tower(w, 1, true)
    gift.level = ringLevel(w, 'torre_arqueiros')
    expect(garrisoned(w, gift)).toBe(false)
    gift.level++
    expect(garrisoned(w, gift)).toBe(true)
  })
  it('vale por torres, por tropas ou pelos dois, até 100%', () => {
    const w = at(100)
    w.soldiers.length = 0
    const base = garrison(w)
    for (let i = 0; i < 4; i++) tower(w)
    expect(garrison(w)).toBeGreaterThan(base)
    for (let i = 0; i < BALANCE.hands.pop; i++) w.soldiers.push(soldier())
    expect(garrison(w)).toBe(1)
    w.soldiers.length = 0
    for (let i = 0; i < 60; i++) w.soldiers.push(soldier(true))
    expect(garrison(w)).toBeLessThan(1)
  })
  it('protege e conserta o castelo em combate; fora dele o conserto é inteiro', () => {
    const w = at(100)
    w.garrison = 0
    expect(castleHeld(w)).toBeCloseTo(1 + BALANCE.hands.bare, 5)
    expect(handsOn(w)).toBeCloseTo(BALANCE.hands.least, 5)
    w.garrison = 1
    expect(castleHeld(w)).toBeCloseTo(1 - BALANCE.hands.hold, 5)
    expect(handsOn(w)).toBe(1)
    w.garrison = 0
    w.wave.phase = 'prep'
    expect(handsOn(w)).toBe(1)
    const early = at(10)
    early.garrison = 0
    expect(handsOn(early)).toBe(1)
    expect(castleHeld(early)).toBe(1)
  })
  it('a tropa treinada acompanha a horda depois da wave 40; a invocada, não', () => {
    const w = at(40)
    expect(drillOf(w, soldier())).toEqual({ dmg: 1, hp: 1 })
    w.wave.n = 100
    expect(drillOf(w, soldier()).dmg).toBeGreaterThan(1.3)
    expect(drillOf(w, soldier()).hp).toBeGreaterThan(1.1)
    expect(drillOf(w, soldier(true))).toEqual({ dmg: 1, hp: 1 })
  })
  it('a torre do jogador acompanha a horda depois da wave 40; a do castelo, não', () => {
    const w = at(40)
    const b = tower(w)
    expect(watchOf(w, b)).toEqual({ dmg: 1, hp: 1 })
    w.wave.n = 100
    expect(watchOf(w, b).dmg).toBeGreaterThan(1.5)
    expect(watchOf(w, b).hp).toBeGreaterThan(1.2)
    expect(watchOf(w, w.castle)).toEqual({ dmg: 1, hp: 1 })
  })
})
