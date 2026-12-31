import { describe, expect, it } from 'vitest'
import type { ClassId } from '../../app/game/data/types'
import { SYNERGIES, UPGRADE_MAP, UPGRADES } from '../../app/game/data/upgrades'
import { ICONS } from '../../app/utils/icons'
import { damage, heroHit, kill } from '../../app/game/systems/CombatSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'

type W = ReturnType<typeof makeWorld>
const steps = (w: W, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
/** mundo parado e longe do castelo; `cards` já aplicadas, sem críticos para medir com exatidão */
const arena = (cls: ClassId, cards: string[] = [], far = true) => {
  const w = makeWorld({ cls })
  w.wave.timer = w.eventT = 1e9
  w.enemies.length = 0
  w.soldiers.length = 0
  for (const c of cards) w.cards[c] = 1
  w.recalc()
  w.hero.stats.crit = 0
  w.hero.level = 10
  w.hero.mana = w.hero.stats.mana
  if (far) w.hero.setPos(0, 40)
  w.hero.aimRot = 0
  return w
}
const dummy = (w: W, dx = 0, dz = 1.8, boss = false) => {
  const e = spawnFoe(w, boss ? 'brakk' : 'orc', w.hero.x + dx, w.hero.z + dz, boss)
  e.maxHp = e.hp = 1e6
  e.armor = 0
  e.dmg = 0
  e.speed = 0
  return e
}
const hit = (w: W, e: ReturnType<typeof dummy>) => { const h = e.hp; heroHit(w, e, 1); return h - e.hp }
/** dano total sofrido por um alvo enquanto o herói ataca sozinho */
const fight = (cls: ClassId, cards: string[], s = 12) => {
  const w = arena(cls, cards)
  const a = dummy(w)
  const b = dummy(w, 2.4, 2.4)
  w.input.autoAttack = true
  steps(w, s)
  return { w, total: 2e6 - a.hp - b.hp, a, b }
}

describe('cartas', () => {
  it('têm identificador único, ícone, texto e algum efeito', () => {
    expect(new Set(UPGRADES.map(u => u.id)).size).toBe(UPGRADES.length)
    for (const u of [...UPGRADES, ...SYNERGIES]) {
      expect(ICONS[u.icon as keyof typeof ICONS], u.icon).toBeTruthy()
      expect(u.desc.length).toBeGreaterThan(8)
    }
    for (const u of UPGRADES) expect(!!(u.mods || u.effect || u.instant), u.id).toBe(true)
    for (const s of SYNERGIES) for (const n of s.needs) expect(UPGRADE_MAP[n], n).toBeTruthy()
  })
  it('cada herói tem cartas só dele', () => {
    for (const c of ['guerreiro', 'arqueiro', 'mago', 'paladino'] as ClassId[]) expect(UPGRADES.filter(u => u.classes?.includes(c)).length).toBeGreaterThanOrEqual(4)
  })
  it('dano condicional: vida cheia, chefe, noite, vida baixa e mana', () => {
    const base = arena('guerreiro')
    const plain = hit(base, dummy(base))
    const ratio = (card: string, prep?: (w: W) => void, boss = false, cls: ClassId = 'guerreiro') => {
      const w = arena(cls, [card])
      const n = arena(cls)
      prep?.(w)
      prep?.(n)
      return hit(w, dummy(w, 0, 1.8, boss)) / hit(n, dummy(n, 0, 1.8, boss))
    }
    expect(plain).toBeGreaterThan(0)
    expect(ratio('abertura')).toBeCloseTo(1.4, 2)
    expect(ratio('gigantes', undefined, true)).toBeCloseTo(1.3, 2)
    expect(ratio('gigantes')).toBeCloseTo(1, 2)
    expect(ratio('noturno', (w) => { Object.defineProperty(w, 'night', { value: true }) })).toBeCloseTo(1.3, 2)
    expect(ratio('noturno')).toBeCloseTo(1, 2)
    expect(ratio('fervor', (w) => { w.hero.hp = w.hero.maxHp * 0.2 })).toBeCloseTo(1.4, 2)
    expect(ratio('sobrecarga', undefined, false, 'mago')).toBeCloseTo(1.3, 2)
  })
  it('Colheita de Almas e Embalo premiam eliminações', () => {
    const w = arena('guerreiro', ['colheita', 'embalo'])
    w.hero.hp = w.hero.maxHp * 0.5
    w.hero.mana = 10
    const hp = w.hero.hp
    kill(w, dummy(w), { type: 'fisico', hero: true, from: w.hero })
    expect(w.hero.hp).toBeGreaterThan(hp)
    expect(w.hero.mana).toBeGreaterThan(12)
    expect(w.hero.rushT).toBe(3)
  })
  it('Último Bastião protege só com a vida baixa', () => {
    const w = arena('guerreiro', ['ultimo'])
    const take = (f: number) => { w.hero.hp = w.hero.maxHp * f; return damage(w, w.hero, 20, { type: 'fisico' }) }
    expect(take(0.3) / take(0.9)).toBeCloseTo(0.7, 2)
  })
  it('golpes especiais aumentam o dano de cada herói', () => {
    for (const [cls, card] of [['guerreiro', 'tremor'], ['paladino', 'julgamento'], ['arqueiro', 'certeiro'], ['arqueiro', 'ricochete'], ['mago', 'familiar'], ['mago', 'trovao'], ['guerreiro', 'nova']] as [ClassId, string][]) {
      expect(fight(cls, [card]).total, card).toBeGreaterThan(fight(cls, []).total * 1.08)
    }
  })
  it('Pulso Gélido atrasa e, com Toque Gélido, congela', () => {
    const w = arena('guerreiro', ['nova', 'gelo'])
    const e = dummy(w, 0, 5)
    w.hero.novaCd = 0
    w.step()
    expect(e.slowT).toBeGreaterThan(0)
    expect(e.freezeT).toBeGreaterThan(1)
  })
  it('habilidades: Investida explode, armadilhas aumentam, Eco poupa mana e Mãos Santas dá escudo', () => {
    const g = arena('guerreiro', ['investida'])
    const e = dummy(g, 0, 11.5)
    castSkill(g, 'q', null)
    steps(g, 0.8)
    expect(e.hp).toBeLessThan(1e6)
    const a = arena('arqueiro', ['cacadas'])
    castSkill(a, 'e', null)
    expect(a.zones.filter(z => z.kind === 'armadilha').length).toBe(5)
    const m = arena('mago', ['eco', 'foco'])
    let free = 0
    for (let i = 0; i < 300; i++) {
      m.hero.cds.q = 0
      m.hero.mana = m.hero.stats.mana
      castSkill(m, 'q', null)
      if (m.hero.mana === m.hero.stats.mana) free++
      m.projectiles.forEach((p) => { p.active = false })
    }
    expect(free / 300).toBeGreaterThan(0.3)
    expect(free / 300).toBeLessThan(0.5)
    const p = arena('paladino', ['maos'])
    const s = p.addSoldier('recruta', 1, 41)
    p.step()
    castSkill(p, 'c', null)
    castSkill(p, 'e', null)
    expect(p.hero.def.skills.some(k => k.id === 'cura')).toBe(true)
    castSkill(p, p.hero.def.skills.find(k => k.id === 'cura')!.slot, null)
    expect(s.shield).toBeGreaterThanOrEqual(s.maxHp * 0.099)
  })
  it('Pedra Viva repara e Coração de Fênix revida e encurta a espera', () => {
    const mended = (cards: string[]) => {
      const w = arena('guerreiro', cards)
      const b = w.buildings.find(x => x.type === 'torre_arqueiros')!
      b.hp = b.maxHp * 0.5
      steps(w, 10)
      return b.hp / b.maxHp
    }
    expect(mended(['remendo']) - mended([])).toBeCloseTo(0.04, 2)
    const wait = (cards: string[]) => {
      const f = arena('guerreiro', cards)
      const e = dummy(f, 0, 4)
      f.hash.insert(e)
      f.hero.invulnT = 0
      damage(f, f.hero, 1e7, { type: 'fisico', pure: true })
      return { t: f.hero.respawnT, hurt: 1e6 - e.hp }
    }
    expect(wait(['fenix']).t).toBeCloseTo(wait([]).t / 2, 3)
    expect(wait(['fenix']).hurt).toBeGreaterThan(0)
    expect(wait([]).hurt).toBe(0)
  })
})
