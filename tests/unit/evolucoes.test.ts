import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { ASCENSION, EVO_LEVELS, EVO_MAP, EVOLUTIONS, evosOf, evoText, FORM_TIME } from '../../app/game/data/evolutions'
import { HEROES } from '../../app/game/data/heroes'
import { SPEC_IDS, SPECS, type SpecId } from '../../app/game/data/specs'
import type { SkillSlot } from '../../app/game/data/types'
import { makeEnemy } from '../../app/game/entities/Enemy'
import { damage } from '../../app/game/systems/CombatSystem'
import { ascensions, evoAvailable, evolve, evoNext, formDeals, formTakes } from '../../app/game/systems/EvolutionSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { autoPick } from '../../app/game/systems/ProgressionSystem'
import { CONFLICTS, UPGRADE_MAP, UPGRADES } from '../../app/game/data/upgrades'
import { chooseSpec, pathRank, postponeSpec } from '../../app/game/systems/SpecSystem'
import { makeWorld } from '../helpers/bot'

/** campo vazio com o herói no caminho e com as evoluções pedidas */
function field(spec: SpecId, evos: string[] = [], level = 60) {
  const w = makeWorld({ cls: SPECS[spec].cls, seed: 5 })
  w.hold = true
  w.eventT = 1e9
  w.hero.level = level
  w.recalc()
  w.soldiers.length = 0
  expect(chooseSpec(w, spec)).toBe(true)
  for (const e of evos) expect(evolve(w, e), e).toBe(true)
  w.hero.stats.crit = 0
  w.hero.hp = w.hero.maxHp
  w.hero.setPos(0, 40)
  w.step()
  return w
}
function foe(w: World, x: number, z: number, hp = 1e9) {
  const u = makeEnemy('barbaro', 1, 1, false)
  u.setPos(x, z)
  u.maxHp = u.hp = hp
  u.dmg = u.armor = u.speed = 0
  w.enemies.push(u)
  return u
}
const step = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const use = (w: World, id: string) => {
  const slot = HEROES[w.hero.cls].skills.find(k => k.id === id)!.slot as SkillSlot
  w.hero.cds[slot] = 0
  w.hero.mana = 9999
  castSkill(w, slot, { x: 0, z: 44 })
}
/** caminho até a evolução, com a primeira opção nos degraus de baixo */
const upTo = (id: string) => { const d = EVO_MAP[id]!; return [...[1, 2].filter(t => t < d.tier).map(t => evosOf(d.spec, t)[0]!.id), id] }

describe('dados das evoluções', () => {
  it('são cinco por caminho: duas avançadas, duas mestres e uma lendária', () => {
    expect(EVOLUTIONS).toHaveLength(60)
    for (const s of SPEC_IDS) expect([1, 2, 3].map(t => evosOf(s, t).length), s).toEqual([2, 2, 1])
    expect(new Set(EVOLUTIONS.map(e => e.id)).size).toBe(60)
    expect(new Set(EVOLUTIONS.map(e => e.name)).size).toBe(60)
  })
  it('cada uma tem um poder além dos atributos, e o texto não tem lacunas', () => {
    for (const d of EVOLUTIONS) {
      expect(!!(d.effect || d.up || d.rules || d.form), d.id).toBe(true)
      expect(!!d.form, d.id).toBe(d.tier === 3)
      for (const r of d.rules ?? []) if (r.on === 'skill') expect(HEROES[SPECS[d.spec].cls].skills.some(s => s.id === r.id), d.id).toBe(true)
      const t = evoText(d)
      expect(t.length, d.id).toBeGreaterThan(1)
      for (const l of t) expect(l.text, d.id).not.toMatch(/undefined|NaN|null|\.\.| {2}/)
    }
  })
})

describe('escolha', () => {
  it('abre nos níveis 24, 40 e 60, em ordem e só dentro do caminho', () => {
    const w = field('berserker', [], EVO_LEVELS[0] - 1)
    expect(evoAvailable(w)).toBe(false)
    w.hero.level = EVO_LEVELS[0]
    expect(evoAvailable(w)).toBe(true)
    expect(evolve(w, 'muralha_viva')).toBe(false)
    expect(evolve(w, 'carnificina')).toBe(false)
    expect(evolve(w, 'ceifador_sangue')).toBe(true)
    expect(evoAvailable(w)).toBe(false)
    w.hero.level = 200
    expect(evolve(w, 'barbaro_guerra')).toBe(false)
    expect(evolve(w, 'furia_indomavel')).toBe(true)
    expect(evolve(w, 'avatar_ira')).toBe(true)
    expect(evoNext(w)).toBe(0)
  })
  it('pode ser adiada, e sem caminho não aparece', () => {
    const w = field('elite', [], 30)
    postponeSpec(w)
    expect(evoAvailable(w)).toBe(false)
    w.hero.level += 2
    expect(evoAvailable(w)).toBe(true)
    w.spec = null
    expect(evoAvailable(w)).toBe(false)
  })
  it('soma atributos, efeito de carta e cartas do caminho', () => {
    const a = field('berserker')
    const b = field('berserker', ['ceifador_sangue', 'carnificina'])
    expect(b.hero.stats.dmg).toBeGreaterThan(a.hero.stats.dmg * 1.15)
    expect([a.effect('reap'), b.effect('reap')]).toEqual([0, 1])
    expect([pathRank(a, 0), pathRank(b, 0)]).toEqual([0, 2])
  })
  it('ascende a cada 50 níveis depois da lendária, sem limite', () => {
    const w = field('piromante', upTo('sol_encarnado'), ASCENSION.from - 1)
    const at = (l: number) => { w.hero.level = l; w.recalc(); return ascensions(w) }
    expect([99, 100, 149, 150, 332, 1000].map(at)).toEqual([0, 1, 1, 2, 5, 19])
    w.evos.pop()
    expect(at(332)).toBe(0)
  })
})

describe('poderes', () => {
  it('toda regra age no gatilho dela', () => {
    for (const d of EVOLUTIONS) for (const r of d.rules ?? []) {
      const w = field(d.spec, upTo(d.id))
      const h = w.hero
      h.hp = h.maxHp * 0.5
      h.shield = 0
      const near = foe(w, 3, 42)
      w.step()
      h.evoCd = {}
      const before = { n: w.soldiers.length, hp: h.hp, boom: 0 }
      if (r.on === 'skill') use(w, r.id!)
      if (r.on === 'kill') damage(w, foe(w, 2, 41, 1), 99, { type: 'fisico', hero: true, from: h })
      if (r.on === 'hurt') damage(w, h, 5, { type: 'fisico', from: near })
      w.step()
      expect(h.evoCd[d.id], d.id).toBeDefined()
      let seen = false
      for (let i = 0; i < 12; i++) {
        w.step()
        seen ||= near.hp < near.maxHp || near.markT > 0 || near.freezeT > 0 || w.soldiers.length > before.n || h.hp > before.hp + 10 || h.shield > 0 || w.zones.length > 0
      }
      expect(seen, d.id).toBe(true)
    }
  })
  it('a forma lendária começa com a suprema, muda o combate e termina', () => {
    for (const s of SPEC_IDS) {
      const d = evosOf(s, 3)[0]!
      const w = field(s, upTo(d.id))
      foe(w, 2, 43)
      expect(formDeals(w), s).toBe(1)
      use(w, SPECS[s].ult.id)
      w.step()
      expect(w.hero.formT, s).toBeGreaterThan(FORM_TIME - 1)
      expect(formDeals(w), s).toBe(d.form!.dmg)
      expect(formTakes(w), s).toBe(d.form!.take ?? 1)
      step(w, FORM_TIME + 0.5)
      expect(formDeals(w), s).toBe(1)
    }
  })
  it('matar em cadeia não dispara explosão sem fim', () => {
    const w = field('berserker', upTo('carnificina'))
    for (let i = 0; i < 40; i++) foe(w, (i % 8) * 0.8, 42 + Math.floor(i / 8) * 0.8, 1)
    w.step()
    let booms = 0
    const emit = w.emit.bind(w)
    w.emit = (e) => { if (e.t === 'boom') booms++; emit(e) }
    damage(w, w.enemies.at(-1)!, 99, { type: 'fisico', hero: true, from: w.hero })
    step(w, 1)
    expect(booms).toBeLessThanOrEqual(1)
  })
  it('os invocados respeitam o limite', () => {
    const w = field('necromante', upTo('senhor_morte'))
    foe(w, 2, 43)
    use(w, SPECS.necromante.ult.id)
    step(w, 9)
    expect(w.soldiers.filter(s => s.alive && s.summoned && s.look === 'servo' && s.ghostT < 500).length).toBeLessThanOrEqual(40)
  })
})

describe('save', () => {
  it('guarda as evoluções e recusa sequência inválida', () => {
    const w = field('criomante', upTo('rei_inverno'))
    const s = JSON.parse(JSON.stringify(serialize(w)))
    const back = deserialize(s)
    expect(back.evos).toEqual(w.evos)
    expect(back.hero.stats.dmg).toBeCloseTo((w.recalc(), w.hero.stats.dmg), 5)
    expect(deserialize({ ...s, evos: ['rei_inverno', 'lich', 'nada'] }).evos).toEqual([])
  })
  it('partida antiga de nível alto recebe as três escolhas, uma por vez', () => {
    const s = JSON.parse(JSON.stringify(serialize(field('guardiao', [], 332))))
    expect('evos' in s).toBe(false)
    const w = deserialize(s)
    for (const t of [1, 2, 3]) {
      expect(evoAvailable(w)).toBe(true)
      expect(evolve(w, evosOf('guardiao', t)[0]!.id)).toBe(true)
    }
    expect(evoAvailable(w)).toBe(false)
    expect(ascensions(w)).toBe(5)
  })
})

describe('carta automática', () => {
  it('pega a mais rara, foge de conflito e sempre devolve uma das três', () => {
    const w = makeWorld()
    const of = (r: string) => UPGRADES.find(c => c.rarity === r && !CONFLICTS.some(x => x.includes(c.id)))!
    expect(autoPick(w, [of('comum'), of('epico'), of('raro')])!.rarity).toBe('epico')
    const [a, b] = CONFLICTS[0]!
    w.cards[a] = 1
    expect(autoPick(w, [UPGRADE_MAP[b]!, of('comum')])!.id).toBe(of('comum').id)
    expect(autoPick(w, [])).toBeNull()
  })
})
