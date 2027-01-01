import { describe, expect, it } from 'vitest'
import type { World } from '../../app/game/core/World'
import type { ClassId } from '../../app/game/data/types'
import { UPGRADES } from '../../app/game/data/upgrades'
import { makeEnemy } from '../../app/game/entities/Enemy'
import type { Unit } from '../../app/game/entities/Unit'
import { damage, heal, heroHit, kill } from '../../app/game/systems/CombatSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { rollCards } from '../../app/game/systems/ProgressionSystem'
import { makeWorld } from '../helpers/bot'

function field(cards: Record<string, number> = {}, cls: ClassId = 'guerreiro') {
  const w = makeWorld({ cls, seed: 5 })
  w.hold = true
  w.eventT = 1e9
  w.soldiers.length = 0
  w.cards = { ...cards }
  w.hero.setPos(0, 40)
  w.recalc()
  w.hero.stats.crit = 0
  w.hero.stats.regen = 0
  w.step()
  w.hero.stillT = 0
  return w
}
function foe(w: World, x: number, z: number, hp = 1e6) {
  const u = makeEnemy('barbaro', 1, 1, false)
  u.setPos(x, z)
  u.maxHp = u.hp = hp
  u.dmg = u.armor = u.speed = 0
  w.enemies.push(u)
  return u
}
const step = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const hit = (w: World, u: Unit, o = {}) => { const a = u.hp; heroHit(w, u, 1, o); return a - u.hp }
const lost = (u: Unit) => u.maxHp - u.hp
/** quanto a carta multiplica um acerto na mesma situação */
const gain = (id: string, prep: (w: World, u: Unit) => void = () => {}, cls: ClassId = 'guerreiro', z = 42, o = {}) => {
  const run = (c: Record<string, number>) => { const w = field(c, cls); const u = foe(w, 0, z); w.hero.crowdN = 1; prep(w, u); return hit(w, u, o) }
  return run({ [id]: 1 }) / run({})
}

describe('cartas de posição e ritmo', () => {
  it('cada bônus vale na situação dele e só nela', () => {
    expect(gain('multidao', (w) => { w.hero.crowdN = 5 })).toBeCloseTo(1.1)
    expect(gain('multidao', (w) => { w.hero.crowdN = 99 })).toBeCloseTo(1.3)
    expect(gain('misericordia', (_w, u) => { u.hp = u.maxHp * 0.3 })).toBeCloseTo(1.35)
    expect(gain('misericordia')).toBeCloseTo(1)
    expect(gain('aproveitador', (_w, u) => { u.stunT = 1 })).toBeCloseTo(1.25)
    expect(gain('aproveitador')).toBeCloseTo(1)
    expect(gain('caca_elite', (_w, u) => { u.elite = true })).toBeCloseTo(1.35)
    expect(gain('postura', (w) => { w.hero.stillT = 2 })).toBeCloseTo(1.2)
    expect(gain('postura')).toBeCloseTo(1)
    expect(gain('cranios', (w) => { w.stats.kills = 950 })).toBeCloseTo(1.09)
    expect(gain('cranios', (w) => { w.stats.kills = 99999 })).toBeCloseTo(1.4)
    expect(gain('muro_aco', (w) => { w.hero.armor = 200 })).toBeCloseTo(1.2)
    expect(gain('duelista')).toBeCloseTo(1.4)
    expect(gain('duelista', (w) => { w.hero.crowdN = 3 })).toBeCloseTo(1)
    expect(gain('distancia', undefined, 'arqueiro', 55)).toBeCloseTo(1.35)
    expect(gain('distancia', undefined, 'arqueiro', 45)).toBeCloseTo(1)
    expect(gain('mare', (w) => { w.hero.surgeN = 5; w.hero.surgeT = 5 }, 'mago', 42, { skill: true })).toBeCloseTo(1.4)
    expect(gain('resplendor', undefined, 'paladino')).toBeCloseTo(1.22)
    expect(gain('resplendor', (w) => { w.hero.hp = w.hero.maxHp * 0.5 }, 'paladino')).toBeCloseTo(1)
  })
  it('Sequência Mortal cresce no mesmo alvo e zera ao trocar', () => {
    const w = field({ sequencia: 1 })
    const a = foe(w, 0, 42)
    const first = hit(w, a)
    for (let i = 0; i < 20; i++) hit(w, a)
    expect(hit(w, a) / first).toBeCloseTo(1.4)
    expect(hit(w, foe(w, 1, 42)) / first).toBeCloseTo(1)
  })
  it('Troféu de Guerra vem de elite, não de inimigo comum', () => {
    const w = field({ trofeu: 1 })
    kill(w, foe(w, 0, 42), { type: 'fisico', hero: true, from: w.hero })
    expect(w.hero.trophyT).toBe(0)
    const e = foe(w, 0, 42)
    e.elite = true
    kill(w, e, { type: 'fisico', hero: true, from: w.hero })
    expect(w.hero.trophyT).toBe(8)
  })
  it('Impulso Arcano fortalece três ataques depois da habilidade', () => {
    const swing = (c: Record<string, number>) => {
      const w = field(c)
      const u = foe(w, 0, 42)
      w.hero.primed = 3
      w.input.autoAttack = true
      step(w, 6)
      return { u: lost(u), n: w.hero.primed }
    }
    const a = swing({ encadeado: 1 })
    expect(a.u).toBeGreaterThan(swing({}).u)
    const w = field({ encadeado: 1 })
    w.hero.level = 10
    w.hero.mana = w.hero.stats.mana
    castSkill(w, 'q', null)
    expect(w.hero.primed).toBe(3)
  })
})

describe('cartas de defesa', () => {
  const take = (w: World, v = 100) => damage(w, w.hero, v, { type: 'fisico', pure: true, from: foe(w, 0, 42) })
  it('Pele de Pedra anula um golpe em sete', () => {
    const w = field({ pele_pedra: 1 })
    w.hero.maxHp = w.hero.hp = 1e6
    expect(Array.from({ length: 14 }, () => take(w)).filter(v => v === 0)).toHaveLength(2)
  })
  it('Égide Arcana divide com a mana e para quando ela acaba', () => {
    const w = field({ egide: 1 }, 'mago')
    w.hero.maxHp = w.hero.hp = 1e6
    w.hero.mana = 50
    expect(take(w)).toBeCloseTo(75)
    expect(w.hero.mana).toBeCloseTo(42.5)
    w.hero.mana = 0
    expect(take(w)).toBeCloseTo(100)
  })
  it('Retaliação responde e espera a recarga', () => {
    const w = field({ retaliacao: 1 })
    const u = foe(w, 0, 42)
    w.hero.maxHp = w.hero.hp = 1e6
    take(w)
    step(w, 0.2)
    const one = lost(u)
    expect(one).toBeGreaterThan(0)
    take(w)
    step(w, 0.2)
    expect(lost(u)).toBe(one)
  })
  it('Zelo guarda a cura que sobra, até o teto', () => {
    const w = field({ zelo: 1 }, 'paladino')
    const h = w.hero
    h.shield = 0
    h.hp = h.maxHp - 10
    heal(w, h, 30)
    expect([h.hp, h.shield]).toEqual([h.maxHp, 20])
    heal(w, h, 1e9)
    expect(h.shield).toBeCloseTo(h.maxHp * 0.2)
  })
})

describe('cartas que agem sozinhas', () => {
  const idle = (id: string, cls: ClassId, z: number, s: number) => { const w = field({ [id]: 1 }, cls); const u = foe(w, 0, z); step(w, s); return { w, u } }
  it('Lâminas, Vórtice e Colunas ferem sem atacar', () => {
    expect(lost(idle('laminas', 'guerreiro', 42, 2).u)).toBeGreaterThan(0)
    expect(lost(idle('laminas', 'guerreiro', 50, 2).u)).toBe(0)
    expect(lost(idle('vortice', 'guerreiro', 48, 6).u)).toBeGreaterThan(0)
    expect(lost(idle('colunas', 'paladino', 48, 5).u)).toBeGreaterThan(0)
  })
  it('Vórtice aproxima os inimigos entre si', () => {
    const w = field({ vortice: 1 })
    const a = foe(w, 0, 44)
    const b = foe(w, 6, 46)
    w.hero.vortexCd = 0
    const d0 = Math.hypot(a.x - b.x, a.z - b.z)
    step(w, 0.5)
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(d0 - 1)
  })
  it('Passo do Vento pede movimento', () => {
    const go = (mx: number) => { const w = field({ passo_vento: 1 }); const u = foe(w, 0, 42); for (let i = 0; i < 150; i++) { w.input.mx = i % 30 < 15 ? mx : -mx; w.step() } return lost(u) }
    expect(go(0)).toBe(0)
    expect(go(1)).toBeGreaterThan(0)
  })
  it('Corte de Vento alcança longe; Rolamento dispara mais flechas; Prisma alterna elementos', () => {
    const g = field({ corte_vento: 1 })
    foe(g, 0, 42)
    const far = foe(g, 0, 50)
    g.input.autoAttack = true
    step(g, 5)
    expect(lost(far)).toBeGreaterThan(0)
    const shots = (roll: number) => {
      const w = field({ rolamento: 1 }, 'arqueiro')
      foe(w, 0, 52)
      w.hero.rollN = roll
      w.input.autoAttack = true
      for (let i = 0; i < 60 && !w.projectiles.some(p => p.active && p.hero); i++) w.step()
      return w.projectiles.filter(p => p.active && p.hero).length
    }
    expect([shots(0), shots(3)]).toEqual([1, 3])
    const m = field({ prisma: 1 }, 'mago')
    foe(m, 0, 50)
    m.input.autoAttack = true
    const seen = new Set<string>()
    for (let i = 0; i < 240; i++) { m.step(); for (const p of m.projectiles) if (p.active && p.hero) seen.add(p.kind) }
    expect([...seen].sort()).toEqual(['fogo', 'gelo', 'raio'])
  })
  it('Flecha Estilhaçada só nasce de crítico', () => {
    const t = (crit: number) => { const w = field({ estilhaco_flecha: 1 }, 'arqueiro'); w.hero.stats.crit = crit; const u = foe(w, 0, 50); const v = foe(w, 2, 50); w.step(); hit(w, u); return lost(v) }
    expect(t(0)).toBe(0)
    expect(t(1)).toBeGreaterThan(0)
  })
})

it('no modo solo cada herói encontra cartas novas dele e as gerais', () => {
  const fresh = new Set(UPGRADES.slice(85).map(c => c.id))
  for (const cls of ['guerreiro', 'arqueiro', 'mago', 'paladino'] as ClassId[]) {
    const w = makeWorld({ cls, mode: 'solo', seed: 9 })
    const seen = new Set<string>()
    for (let i = 0; i < 1500; i++) for (const c of rollCards(w)) if (fresh.has(c.id)) seen.add(c.id)
    expect(seen.size, cls).toBe(19)
  }
})
