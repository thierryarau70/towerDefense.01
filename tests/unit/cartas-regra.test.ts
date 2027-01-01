import { describe, expect, it } from 'vitest'
import type { World } from '../../app/game/core/World'
import type { ClassId } from '../../app/game/data/types'
import { CONFLICTS, EVO_CARDS, EVO_NEED, SYNERGIES, tagsOf, UPGRADE_MAP, UPGRADES } from '../../app/game/data/upgrades'
import { makeEnemy } from '../../app/game/entities/Enemy'
import type { Unit } from '../../app/game/entities/Unit'
import { damage, heroHit, kill } from '../../app/game/systems/CombatSystem'
import { chooseCard, conflictsOf, evolutions, openCards, rerollCards, rollCards } from '../../app/game/systems/ProgressionSystem'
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
  w.step()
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
const hit = (w: World, u: Unit, mul = 1) => { const a = u.hp; heroHit(w, u, mul); return a - u.hp }
const lost = (u: Unit) => u.maxHp - u.hp
const wolves = (w: World) => w.soldiers.filter(s => s.alive && s.look === 'lobo').length
const NEW = UPGRADES.slice(75, 85)

it('catálogo: 85 cartas antigas na ordem, 28 novas no fim, toda carta com família, conflitos e combinações válidos', () => {
  expect(UPGRADES[0]!.id).toBe('forca')
  expect(UPGRADES[74]!.id).toBe('colosso')
  expect(NEW.map(c => c.name)).toEqual(['Exército dos Mortos', 'Rei Solitário', 'Fortaleza Ambulante', 'Chuva Infinita', 'Terra Arrasada', 'Último Bastião', 'Pacto Demoníaco', 'Mestre Engenheiro', 'Irmandade de Ferro', 'Senhor das Feras'])
  expect(new Set(UPGRADES.map(c => c.name)).size).toBe(113)
  expect(UPGRADES[85]!.id).toBe('multidao')
  for (const c of Object.values(UPGRADE_MAP)) expect(tagsOf(c).length, c.id).toBeGreaterThan(0)
  for (const [a, b] of CONFLICTS) expect([!!UPGRADE_MAP[a], !!UPGRADE_MAP[b]]).toEqual([true, true])
  for (const s of SYNERGIES) for (const n of s.needs) expect(UPGRADE_MAP[n], n).toBeTruthy()
})

describe('cartas de regra', () => {
  it('Exército dos Mortos ergue quem cai, e o erguido não se ergue de novo', () => {
    const w = field({ exercito_mortos: 1 })
    const s = w.addSoldier('espadachim', 2, 40)
    w.step()
    kill(w, s, { type: 'fisico' })
    const up = w.soldiers.filter(u => u.alive && u.look === 'servo')
    expect(up).toHaveLength(1)
    kill(w, up[0]!, { type: 'fisico' })
    expect(w.soldiers.filter(u => u.alive)).toHaveLength(0)
  })
  it('Rei Solitário: dobro sozinho, nada com dez soldados', () => {
    const w = field({ rei_solitario: 1 })
    const u = foe(w, 0, 42)
    const alone = hit(w, u)
    for (let i = 0; i < 10; i++) w.addSoldier('recruta', 20 + i, 60)
    expect(alone / hit(w, u)).toBeCloseTo(2)
  })
  it('Fortaleza Ambulante atira sozinha', () => {
    const w = field({ fortaleza_ambulante: 1 })
    const u = foe(w, 0, 52)
    step(w, 3)
    expect(lost(u)).toBeGreaterThan(0)
  })
  it('Chuva Infinita cai sobre o inimigo próximo', () => {
    const w = field({ chuva_infinita: 1 }, 'arqueiro')
    const u = foe(w, 0, 55)
    step(w, 2.5)
    expect(w.zones.some(z => z.kind === 'chuva')).toBe(true)
    expect(lost(u)).toBeGreaterThan(0)
  })
  it('Terra Arrasada queima onde o inimigo caiu, e Campo de Cinzas dobra o tempo', () => {
    const t = (c: Record<string, number>) => { const w = field(c); heroHit(w, foe(w, 0, 42, 1), 1); return w.zones.find(z => z.kind === 'chamas')!.t }
    expect(t({ terra_arrasada: 1, flamejante: 1 }) / t({ terra_arrasada: 1 })).toBeCloseTo(2)
  })
  it('Último Bastião só vale com o castelo abaixo da metade', () => {
    const w = field({ ultimo_bastiao: 1 })
    const u = foe(w, 0, 42)
    const calm = hit(w, u)
    w.castle.hp = w.castle.maxHp * 0.4
    expect(hit(w, u) / calm).toBeCloseTo(1.4)
    const hp = w.castle.hp
    damage(w, w.castle, 100, { type: 'fisico', pure: true })
    expect(hp - w.castle.hp).toBeCloseTo(70)
  })
  it('Pacto Demoníaco cobra vida em combate e nunca mata', () => {
    const w = field({ pacto: 1 })
    const h = w.hero
    h.stats.regen = 0
    const hp = h.hp
    step(w, 1)
    expect(h.hp).toBe(hp)
    foe(w, 0, 60)
    step(w, 2)
    expect(h.hp).toBeLessThan(hp)
    h.hp = h.maxHp * 0.1
    step(w, 1)
    expect(h.hp).toBeGreaterThanOrEqual(h.maxHp * 0.0999)
  })
  it('Mestre Engenheiro acelera só as torres próximas', () => {
    const shots = (x: number) => {
      const w = field({ mestre_engenheiro: 2 })
      const c = w.castle
      w.hero.setPos(x, 6)
      foe(w, c.x, c.z + 9)
      let n = 0
      let last = 0
      for (let i = 0; i < 300; i++) { w.step(); if (c.cd > last) n++; last = c.cd }
      return n
    }
    expect(shots(4)).toBeGreaterThan(shots(60) * 1.3)
  })
  it('Irmandade de Ferro divide o dano com quem está perto', () => {
    const w = field({ irmandade: 1 })
    const take = () => { w.hero.hp = w.hero.maxHp; w.hero.invulnT = 0; damage(w, w.hero, 50, { type: 'fisico', pure: true }); return w.hero.maxHp - w.hero.hp }
    const alone = take()
    for (let i = 0; i < 10; i++) w.addSoldier('recruta', i - 5, 43)
    expect(take() / alone).toBeCloseTo(0.7)
  })
  it('Senhor das Feras: dois lobos por carta, mais dois com a Alcateia', () => {
    const w = field({ senhor_feras: 1 })
    step(w, 4)
    expect(wolves(w)).toBe(2)
    const q = field({ senhor_feras: 1, marcha: 1 })
    step(q, 6)
    expect(wolves(q)).toBe(4)
  })
})

describe('evoluções', () => {
  it('com três cópias, o próximo nível mostra os três ramos; escolher um fecha os outros', () => {
    for (const base of new Set(EVO_CARDS.map(e => e.evo!))) {
      const w = field({ [base]: EVO_NEED - 1 })
      expect(evolutions(w)).toBeNull()
      w.cards[base] = EVO_NEED
      w.pendingLevels = 2
      openCards(w)
      expect(w.cardChoices!.map(c => c.evo)).toEqual([base, base, base])
      chooseCard(w, w.cardChoices![1]!.id)
      expect(evolutions(w)).toBeNull()
      openCards(w)
      expect(w.cardChoices!.some(c => c.evo)).toBe(false)
    }
  })
  it('recusar não custa ouro, mostra cartas comuns e a evolução volta no nível seguinte', () => {
    const w = field({ gelo: 3 })
    w.pendingLevels = 2
    w.res.gold = 0
    openCards(w)
    expect(rerollCards(w)).toBe(true)
    expect(w.cardChoices!.some(c => c.evo)).toBe(false)
    expect(w.rerolls).toBe(2)
    expect(rerollCards(w)).toBe(false)
    chooseCard(w, w.cardChoices![0]!.id)
    openCards(w)
    expect(w.cardChoices!.every(c => c.evo === 'gelo')).toBe(true)
  })
  const pair = (c: Record<string, number>, prep: (a: Unit, b: Unit, w: World) => void, d = 2) => {
    const w = field(c)
    const a = foe(w, 0, 42, 20)
    const b = foe(w, d, 42)
    w.step()
    prep(a, b, w)
    return { w, a, b }
  }
  it('fogo: explode, alastra ou chama meteoro', () => {
    const x = pair({ fogo_explosivo: 1 }, a => { a.burnT = 3 })
    heroHit(x.w, x.a, 9)
    step(x.w, 0.3)
    expect(lost(x.b)).toBeGreaterThan(0)
    const y = pair({ fogo_alastra: 1 }, a => { a.burnT = 3; a.burnDps = 1 }, 3)
    step(y.w, 1.1)
    expect(y.b.burnT).toBeGreaterThan(0)
    const z = pair({ fogo_meteoros: 1 }, (_a, b) => { b.burnT = 3 })
    heroHit(z.w, z.b, 1)
    heroHit(z.w, z.b, 1)
    expect(z.w.zones.filter(q => q.kind === 'meteoro')).toHaveLength(1)
  })
  it('raio: atordoa, desce nos críticos ou carrega a tropa', () => {
    const x = pair({ raio_condutor: 1, eletrico: 4, ritmo: 1 }, () => {})
    for (let i = 0; i < 30 && x.b.stunT < 0.5 && x.a.stunT < 0.5; i++) heroHit(x.w, x.b, 0.01)
    expect(Math.max(x.a.stunT, x.b.stunT)).toBeGreaterThan(0.5)
    const y = pair({ raio_ceu: 1 }, (a, _b, w) => { a.maxHp = a.hp = 1e6; w.hero.stats.crit = 1 })
    heroHit(y.w, y.a, 1)
    expect(lost(y.b)).toBeGreaterThan(0)
    const z = pair({ raio_tropa: 1 }, () => {})
    const s = z.w.addSoldier('espadachim', 1, 42)
    for (let i = 0; i < 60; i++) damage(z.w, z.b, 0.01, { type: 'fisico', from: s })
    expect(z.w.events.some(e => e.t === 'beam')).toBe(true)
  })
  it('gelo: congela no quinto golpe, estoura em lascas ou enfraquece', () => {
    const x = pair({ gelo_profundo: 1 }, () => {})
    for (let i = 0; i < 4; i++) heroHit(x.w, x.b, 1)
    expect(x.b.freezeT).toBeLessThanOrEqual(0)
    heroHit(x.w, x.b, 1)
    expect(x.b.freezeT).toBeCloseTo(1.5)
    const y = pair({ gelo_lascas: 1 }, a => { a.slowT = 2 })
    heroHit(y.w, y.a, 9)
    step(y.w, 0.3)
    expect(y.b.slowT).toBeGreaterThan(0)
    const z = pair({ gelo_manto: 1 }, () => {})
    const blow = () => { z.w.hero.hp = z.w.hero.maxHp; z.w.hero.invulnT = 0; damage(z.w, z.w.hero, 50, { type: 'fisico', pure: true, from: z.b, melee: true }); return z.w.hero.maxHp - z.w.hero.hp }
    const first = blow()
    expect(z.b.slowT).toBeGreaterThan(0)
    expect(blow() / first).toBeCloseTo(0.75)
  })
  it('veneno: nuvem, paralisia ou letal', () => {
    const x = pair({ veneno_nuvem: 1, veneno: 3 }, a => { a.poisonT = 3 })
    heroHit(x.w, x.a, 9)
    expect(x.b.poisonT).toBeGreaterThan(0)
    const y = pair({ veneno_paralisa: 1 }, (_a, b) => { b.poisonT = 3 })
    heroHit(y.w, y.b, 1)
    expect(y.b.slowF).toBeCloseTo(0.8)
    const z = pair({ veneno_letal: 1 }, () => {})
    const n = hit(z.w, z.b)
    z.b.poisonT = 3
    expect(hit(z.w, z.b) / n).toBeCloseTo(1.3)
  })
})

describe('sorteio', () => {
  const freq = (w: World, id: string) => { let n = 0; for (let i = 0; i < 2500; i++) if (rollCards(w).some(c => c.id === id)) n++; return n }
  it('o que combina aparece mais; o que conflita aparece menos e avisa', () => {
    const base = freq(field(), 'lideranca')
    expect(freq(field({ aura: 1, tropa_dano: 2 }), 'lideranca')).toBeGreaterThan(base * 1.3)
    const w = field({ rei_solitario: 1 })
    expect(freq(w, 'lideranca')).toBeLessThan(base * 0.7)
    expect(conflictsOf(w, 'lideranca')[0]!.card.id).toBe('rei_solitario')
  })
  it('Rei Solitário não é oferecido a quem tem dez soldados', () => {
    const w = field()
    for (let i = 0; i < 10; i++) w.addSoldier('recruta', i, 50)
    expect(freq(w, 'rei_solitario')).toBe(0)
  })
  it('segunda troca do mesmo nível custa o dobro', () => {
    const w = field()
    w.pendingLevels = 1
    w.res.gold = 1000
    openCards(w)
    rerollCards(w)
    const one = 1000 - w.res.gold
    rerollCards(w)
    expect(1000 - w.res.gold).toBe(one * 3)
    expect(rerollCards(w)).toBe(false)
  })
})
