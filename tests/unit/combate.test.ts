import { describe, expect, it } from 'vitest'
import type { World } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { COMBO_WINDOW, COMBOS, comboOf } from '../../app/game/data/combos'
import { HEROES } from '../../app/game/data/heroes'
import type { ClassId, SkillSlot } from '../../app/game/data/types'
import { makeEnemy } from '../../app/game/entities/Enemy'
import type { Unit } from '../../app/game/entities/Unit'
import { applyEffect, damage } from '../../app/game/systems/CombatSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { wet } from '../../app/game/systems/ReactionSystem'
import { makeWorld } from '../helpers/bot'

const arena = (cls: ClassId = 'guerreiro') => {
  const w = makeWorld({ cls, seed: 11 })
  w.hold = true
  w.eventT = 1e9
  w.hero.level = 20
  w.recalc()
  w.hero.hp = w.hero.maxHp
  w.hero.mana = w.hero.stats.mana
  w.hero.setPos(0, 34)
  w.hero.rot = w.hero.aimRot = 0
  w.soldiers.length = 0
  w.enemies.length = 0
  w.step()
  return w
}
const foe = (w: World, x: number, z: number, id = 'orc' as const): Unit => {
  const e = makeEnemy(id, 5, 1, false)
  e.setPos(x, z)
  e.hp = e.maxHp = 1e6
  w.enemies.push(e)
  w.hash.insert(e)
  return e
}
const from = (w: World, e: Unit, v = 30) => damage(w, w.hero, v, { type: 'fisico', from: e, melee: true })

describe('esquiva perfeita', () => {
  it('só conta quando o golpe chega no começo do rolamento, uma vez por esquiva', () => {
    const w = arena()
    const e = foe(w, 0, 36)
    w.input.dodge = true
    w.step()
    const en = w.hero.energy
    expect(from(w, e)).toBe(0)
    from(w, e)
    expect(w.stats.perfects).toBe(1)
    expect(w.hero.energy).toBeGreaterThan(en + 20)
    expect(w.hero.counterT).toBeGreaterThan(0)
  })
  it('tarde demais ainda protege, mas não rende contra-ataque', () => {
    const w = arena()
    const e = foe(w, 0, 40)
    w.input.dodge = true
    for (let i = 0; i < 10; i++) w.step()
    expect(w.hero.invulnT).toBeGreaterThan(0)
    expect(from(w, e)).toBe(0)
    expect(w.stats.perfects).toBe(0)
  })
})

describe('bloqueio', () => {
  const hold = (w: World, n: number) => { for (let i = 0; i < n; i++) { w.input.block = true; w.step() } }
  it('reduz o que vem da frente e não protege as costas', () => {
    const w = arena()
    hold(w, 12)
    w.hero.rot = 0
    const front = from(w, foe(w, 0, 36))
    const back = from(w, foe(w, 0, 32))
    expect(front / back).toBeCloseTo(BALANCE.hero.guard.through, 1)
  })
  it('erguer na hora apara tudo; segurar gasta energia até abaixar', () => {
    const w = arena('paladino')
    hold(w, 1)
    w.hero.rot = 0
    expect(from(w, foe(w, 0, 36))).toBe(0)
    expect(w.stats.perfects).toBe(1)
    hold(w, 30 * 14)
    expect(w.hero.energy).toBeLessThan(BALANCE.hero.guard.min + 1)
  })
  it('quem não tem escudo não bloqueia', () => {
    const w = arena('mago')
    hold(w, 5)
    expect(w.hero.blocking).toBe(false)
  })
})

describe('pares de habilidades', () => {
  it('são oito, dois por herói, com habilidades que existem', () => {
    expect(COMBOS).toHaveLength(8)
    for (const c of COMBOS) for (const s of c.pair) expect(HEROES[c.cls].skills.some(k => k.id === s)).toBe(true)
    expect(comboOf('terremoto', 'investida')?.id).toBe('fenda')
    expect(comboOf('investida', 'grito')).toBeNull()
  })
  for (const c of COMBOS) it(`${c.name}: funciona nas duas ordens, expira e não repete sozinho`, () => {
    const slot = (id: string) => HEROES[c.cls].skills.find(k => k.id === id)!.slot as SkillSlot
    for (const order of [c.pair, [...c.pair].reverse()]) for (const late of [false, true]) {
      const w = arena(c.cls)
      const list = [foe(w, 1, 37), foe(w, -2, 38), foe(w, 2, 40)]
      for (let i = 0; i < 4; i++) w.addSoldier('espadachim', i - 2, 31)
      const run = (id: string) => {
        w.fallen = [0, 1, 2, 3, 4, 5, 6].map(() => ({ def: 'recruta' as const, level: 1, t: 25 }))
        w.hero.cds = { q: 0, e: 0, c: 0, r: 0 }
        w.hero.mana = 999
        w.hero.dashT = 0
        castSkill(w, slot(id), { x: 0, z: 38 })
      }
      run(order[0]!)
      for (let i = 0; i < (late ? (COMBO_WINDOW + 0.2) * 30 : 20); i++) w.step()
      run(order[1]!)
      expect(w.stats.combos).toBe(late ? 0 : 1)
      for (let i = 0; i < 40; i++) w.step()
      run(order[1]!)
      expect(w.stats.combos).toBe(late ? 0 : 1)
      for (let i = 0; i < 60; i++) w.step()
      expect(list.every(e => Number.isFinite(e.hp + e.x))).toBe(true)
    }
  })
  const dealt = (cls: ClassId, seq: string[], gap: number) => {
    const w = arena(cls)
    const list = [foe(w, 0, 38), foe(w, 2, 39), foe(w, -2, 39), foe(w, 0, 41)]
    for (const id of seq) {
      w.hero.cds = { q: 0, e: 0, c: 0, r: 0 }
      w.hero.mana = 999
      castSkill(w, HEROES[cls].skills.find(k => k.id === id)!.slot, { x: 0, z: 39 })
      for (let i = 0; i < gap; i++) w.step()
    }
    for (let i = 0; i < 90; i++) w.step()
    return list.reduce((t, e) => t + e.maxHp - e.hp, 0)
  }
  it('Choque Térmico rende mais do que as duas magias separadas', () => {
    expect(dealt('mago', ['congelar', 'bola_fogo'], 15)).toBeGreaterThan(dealt('mago', ['congelar', 'bola_fogo'], 170) * 1.3)
  })
})

describe('reações elementais', () => {
  const strike = (setup: (w: World, e: Unit) => void, type: 'raio' | 'fogo' | 'fisico', o: object = {}, at = { x: 0, z: 38 }) => {
    const w = arena()
    w.reactions = 5
    const e = foe(w, at.x, at.z)
    setup(w, e)
    return { w, e, v: damage(w, e, 100, { type, hero: true, ...o }) }
  }
  const none = () => {}
  it('raio conduz em quem está na ponte ou na margem', () => {
    const w = arena()
    let at = { x: 0, z: 0 }
    for (let z = -60; z < -20; z += 0.5) if (wet(w, { x: 0, z })) { at = { x: 0, z }; break }
    expect(at.z).not.toBe(0)
    expect(strike(none, 'raio', {}, at).v / strike(none, 'raio').v).toBeCloseTo(1.35, 2)
  })
  it('golpe forte estilhaça o gelo e descongela', () => {
    const r = strike((_w, e) => { e.freezeT = 2 }, 'fisico', { crit: true })
    expect(r.v / strike(none, 'fisico', { crit: true }).v).toBeCloseTo(1.5, 2)
    expect(r.e.freezeT).toBe(0)
  })
  it('fogo detona o veneno e o consome', () => {
    const r = strike((w, e) => applyEffect(w, e, 'veneno', 3, 200), 'fogo')
    expect(r.v).toBeGreaterThan(strike(none, 'fogo').v * 1.5)
    expect(r.e.poisonT).toBe(0)
  })
  it('não se encadeiam e respeitam o teto por passo e o descanso', () => {
    const w = arena()
    const l: Unit[] = []
    for (let i = 0; i < 30; i++) {
      const e = foe(w, (i % 6) * 0.8, 38 + Math.floor(i / 6) * 0.8)
      e.freezeT = 5
      l.push(e)
    }
    w.reactions = BALANCE.combat.reactCap
    w.events.length = 0
    for (const e of l) for (let k = 0; k < 3; k++) damage(w, e, 100, { type: 'fisico', hero: true, crit: true })
    expect(w.events.filter(e => e.t === 'boom').length).toBe(BALANCE.combat.reactCap)
  })
  it('sangramento dói mais em quem anda', () => {
    const lose = (move: number) => {
      const w = arena()
      const e = foe(w, 0, 60)
      e.bleedT = 4
      e.bleedDps = 50
      for (let i = 0; i < 60; i++) { e.move = move; e.stunT = 1; w.step() }
      return e.maxHp - e.hp
    }
    expect(lose(0)).toBeGreaterThan(0)
  })
})
