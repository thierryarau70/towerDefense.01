import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { HEROES } from '../../app/game/data/heroes'
import { SPEC_IDS, SPEC_LEVEL, SPEC_ULT_LEVEL, specCard, SPECS, specsOf, type SpecId } from '../../app/game/data/specs'
import type { ClassId, SkillSlot } from '../../app/game/data/types'
import { SPEC_CARDS } from '../../app/game/data/upgrades'
import { makeEnemy } from '../../app/game/entities/Enemy'
import type { Unit } from '../../app/game/entities/Unit'
import { damage, heroHit } from '../../app/game/systems/CombatSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { rollCards } from '../../app/game/systems/ProgressionSystem'
import { chooseSpec, postponeSpec, specAvailable } from '../../app/game/systems/SpecSystem'
import { makeWorld } from '../helpers/bot'

/** campo vazio, longe do castelo, herói sem crítico para medir com exatidão */
function field(id: SpecId | null, level = SPEC_ULT_LEVEL, cls: ClassId = id ? SPECS[id].cls : 'guerreiro') {
  const w = makeWorld({ cls, seed: 5 })
  w.hold = true
  w.eventT = 1e9
  w.hero.level = level
  w.recalc()
  w.soldiers.length = 0
  if (id) expect(chooseSpec(w, id)).toBe(true)
  w.hero.stats.crit = 0
  w.hero.mana = w.hero.stats.mana = 999
  w.hero.setPos(0, 40)
  w.step()
  return w
}
function foe(w: World, x: number, z: number, hp = 1e6, kind = 'barbaro') {
  const u = makeEnemy(kind as 'barbaro', 1, 1, false)
  u.setPos(x, z)
  u.maxHp = u.hp = hp
  u.dmg = 0
  u.armor = 0
  u.speed = 0
  w.enemies.push(u)
  return u
}
const step = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const use = (w: World, id: string, to = { x: 0, z: 46 }) => {
  const s = HEROES[w.hero.cls].skills.find(k => k.id === id)!
  w.hero.cds[s.slot as SkillSlot] = 0
  w.hero.mana = 999
  castSkill(w, s.slot as SkillSlot, to)
}
const hit = (w: World, u: Unit, skill = false) => { const a = u.hp; heroHit(w, u, 1, { skill }); return a - u.hp }
const lost = (u: Unit) => u.maxHp - u.hp
const look = (w: World, l: string | null) => w.soldiers.filter(s => s.alive && s.summoned && s.look === l).length

describe('escolha do caminho', () => {
  it('há três por herói, liberados no nível 8, um por partida', () => {
    for (const c of Object.keys(HEROES) as ClassId[]) expect(specsOf(c)).toHaveLength(3)
    const w = makeWorld()
    w.hero.level = SPEC_LEVEL - 1
    expect(specAvailable(w)).toBe(false)
    w.hero.level = SPEC_LEVEL
    postponeSpec(w)
    expect(specAvailable(w)).toBe(false)
    w.hero.level += 2
    expect(chooseSpec(w, 'piromante')).toBe(false)
    expect(chooseSpec(w, 'berserker')).toBe(true)
    expect(chooseSpec(w, 'guardiao')).toBe(false)
  })
  it.each(SPEC_IDS)('%s: habilidades existem, save devolve a escolha, peças do conjunto somam', (id) => {
    const d = SPECS[id]
    const ids = HEROES[d.cls].skills.map(s => s.id)
    expect(ids).toContain(d.skill.id)
    expect(HEROES[d.cls].skills.find(s => s.id === d.ult.id)?.slot).toBe('r')
    const w = field(id)
    w.cards[specCard(id, 1)] = 2
    const n = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect([n.spec, n.cards[specCard(id, 1)]]).toEqual([id, 2])
    const k = Object.keys(d.gear.mods)[0] as 'hp'
    const before = n.mods[k] ?? 0
    n.equipped.capa = { uid: 'x', kind: 'capa', name: 'x', icon: 'cape', rarity: 'comum', ilvl: 1, plus: 0, mods: {}, set: d.gear.set }
    n.recalc()
    expect(n.mods[k] - before).toBeCloseTo(d.gear.mods[k]!)
  })
  it('as cartas exclusivas só aparecem no caminho certo, e a da suprema depois que ela evolui', () => {
    const seen = (w: World) => { const s = new Set<string>(); for (let i = 0; i < 400; i++) for (const c of rollCards(w)) if (c.spec) s.add(c.id); return [...s].sort() }
    expect(SPEC_CARDS).toHaveLength(36)
    expect(seen(field(null))).toEqual([])
    expect(seen(field('criomante', SPEC_LEVEL))).toEqual(['criomante_1', 'criomante_2'])
    expect(seen(field('criomante'))).toEqual(['criomante_1', 'criomante_2', 'criomante_3'])
  })
})

describe('guerreiro', () => {
  it('Berserker: ferido bate mais, Investida que mata recarrega, Terremoto abre o frenesi', () => {
    const w = field('berserker')
    const u = foe(w, 0, 42)
    const full = hit(w, u)
    w.hero.hp = w.hero.maxHp * 0.1
    expect(hit(w, u) / full).toBeCloseTo(1.54, 1)
    u.alive = false
    foe(w, 0, 43, 1)
    use(w, 'investida')
    step(w, 0.3)
    expect(w.hero.cds.q).toBe(0)
    step(w, 1)
    use(w, 'terremoto')
    expect(w.hero.specT).toBeGreaterThan(7)
  })
  it('Guardião: bloqueio devolve o golpe, Provocação puxa, Terremoto dá escudos', () => {
    const w = field('guardiao')
    const u = foe(w, 0, 48)
    const s = w.addSoldier('espadachim', 3, 40)
    w.step()
    use(w, 'provocacao')
    step(w, 0.5)
    expect(u.z).toBeLessThan(47)
    expect(s.shield).toBeGreaterThan(0)
    const hp = u.hp
    Object.assign(w.hero, { blocking: true, blockAge: 1, energy: 100, rot: 0, shield: 0 })
    damage(w, w.hero, 50, { type: 'fisico', from: u, melee: true })
    expect(hp - u.hp).toBeGreaterThan(20)
    s.shield = 0
    use(w, 'terremoto')
    expect(s.shield).toBeGreaterThan(s.maxHp * 0.25)
  })
  it('Comandante: tropa próxima bate mais, Grito convoca, Carga Geral inspira', () => {
    const w = field('comandante')
    const s = w.addSoldier('espadachim', 2, 40)
    const u = foe(w, 3, 42)
    w.step()
    const blow = () => { const a = u.hp; damage(w, u, 100, { type: 'fisico', from: s, pure: true }); return a - u.hp }
    const near = blow()
    w.hero.setPos(0, 70)
    expect(near / blow()).toBeCloseTo(1.12, 1)
    w.hero.setPos(0, 40)
    use(w, 'grito')
    expect(look(w, null)).toBe(3)
    use(w, 'terremoto')
    expect(w.morale).toBe(100)
    expect(blow()).toBeGreaterThan(near * 1.3)
  })
})

describe('arqueiro', () => {
  it('Atirador de Elite: parado bate mais, a flecha cresce ao atravessar, a chuva marca', () => {
    const w = field('elite')
    const a = foe(w, 0, 43)
    w.hero.aimT = 0
    const base = hit(w, a)
    w.hero.aimT = 2
    expect(hit(w, a) / base).toBeCloseTo(1.4)
    const line = [a, foe(w, 0, 46), foe(w, 0, 49)]
    for (const u of line) u.hp = u.maxHp
    w.step()
    w.hero.aimRot = 0
    use(w, 'perfurante')
    step(w, 0.6)
    expect(lost(line[2]!)).toBeGreaterThan(lost(line[0]!) * 1.3)
    use(w, 'chuva', { x: 0, z: 46 })
    step(w, 1)
    expect(line[1]!.markT).toBeGreaterThan(0)
  })
  it('Caçador: lobo acompanha e volta, armadilha sangra, chuva chama a matilha', () => {
    const w = field('cacador')
    step(w, 2)
    expect(look(w, 'lobo')).toBe(1)
    w.soldiers.find(s => s.look === 'lobo')!.alive = false
    step(w, 15)
    expect(look(w, 'lobo')).toBe(1)
    w.hero.setPos(0, 40)
    w.hero.aimRot = 0
    const u = foe(w, 0, 43.4)
    use(w, 'armadilha')
    step(w, 1.2)
    expect(u.bleedT).toBeGreaterThan(0)
    expect(u.markT).toBeGreaterThan(0)
    use(w, 'chuva')
    expect(look(w, 'lobo')).toBe(4)
  })
  it('Arqueiro Elemental: fogo, gelo e raio no mesmo alvo; a chuva incendeia e troveja', () => {
    const w = field('elemental')
    const u = foe(w, 0, 46)
    w.input.attack = true
    w.input.aim = { x: 0, z: 46 }
    let fire = false
    let ice = false
    for (let i = 0; i < 90; i++) { w.step(); fire ||= u.burnT > 0; ice ||= u.slowT > 0 }
    expect([fire, ice]).toEqual([true, true])
    w.input.attack = false
    use(w, 'chuva', { x: 0, z: 46 })
    expect(w.zones.map(z => z.kind)).toContain('chamas')
    w.events.length = 0
    step(w, 2)
    expect(w.events.some(e => e.t === 'beam')).toBe(true)
  })
})

describe('mago', () => {
  it('Piromante: quem morre em chamas explode, a bola deixa fogo, caem mais meteoros', () => {
    const w = field('piromante')
    const a = foe(w, 0, 46, 10)
    const b = foe(w, 1.5, 46)
    a.burnT = 3
    w.step()
    heroHit(w, a, 1)
    step(w, 0.3)
    expect(lost(b)).toBeGreaterThan(0)
    use(w, 'bola_fogo', { x: 0, z: 46 })
    w.hero.aimRot = 0
    step(w, 0.8)
    expect(w.zones.some(z => z.kind === 'chamas')).toBe(true)
    use(w, 'meteoros')
    expect(w.zones.filter(z => z.kind === 'meteoro').length).toBe(13)
  })
  it('Criomante: lento sofre mais, congela mais longe, meteoros viram gelo', () => {
    const w = field('criomante')
    const u = foe(w, 0, 51.5)
    const a = hit(w, u)
    expect(u.slowT).toBeGreaterThan(0)
    expect(hit(w, u) / a).toBeCloseTo(1.2)
    w.step()
    use(w, 'congelar')
    expect(u.freezeT).toBeGreaterThan(3)
    use(w, 'meteoros')
    expect(w.zones.every(z => z.type === 'gelo')).toBe(true)
  })
  it('Necromante: ergue caídos até o limite, drena ao saltar, meteoros levantam cinco', () => {
    const w = field('necromante')
    for (let i = 0; i < 80; i++) { const u = foe(w, 3, 46, 1); heroHit(w, u, 1) }
    expect(look(w, 'servo')).toBe(5)
    w.enemies.length = 0
    for (let i = 0; i < 4; i++) foe(w, i - 1, 42)
    w.step()
    w.hero.hp = w.hero.maxHp * 0.3
    const hp = w.hero.hp
    use(w, 'teleporte', { x: 0, z: 30 })
    expect((w.hero.hp - hp) / w.hero.maxHp).toBeCloseTo(0.12, 1)
    w.soldiers.length = 0
    use(w, 'meteoros')
    step(w, 1.5)
    expect(look(w, 'servo')).toBeGreaterThanOrEqual(5)
  })
})

describe('paladino', () => {
  it('Inquisidor: mortos-vivos sofrem mais, Luz marca, julgamento sem caídos', () => {
    const w = field('inquisidor')
    const a = foe(w, 1, 42)
    const b = foe(w, -1, 42, 1e6, 'esqueleto')
    expect(hit(w, b) / hit(w, a)).toBeCloseTo(1.25)
    w.step()
    use(w, 'luz')
    expect(a.markT).toBeGreaterThan(0)
    const hp = a.hp
    use(w, 'ressurreicao')
    expect(a.hp).toBeLessThan(hp - w.hero.stats.dmg * 4)
  })
  it('Protetor: ninguém cai durante a promessa, e depois cai', () => {
    const w = field('protetor')
    const s = w.addSoldier('espadachim', 2, 40)
    w.step()
    use(w, 'protecao')
    const big = s.shield
    const q = field(null, SPEC_ULT_LEVEL, 'paladino')
    const t = q.addSoldier('espadachim', 2, 40)
    q.step()
    use(q, 'protecao')
    expect(big / t.shield).toBeGreaterThan(1.3)
    s.shield = 0
    use(w, 'ressurreicao')
    damage(w, s, 1e6, { type: 'fisico', pure: true })
    expect(s.alive).toBe(true)
    step(w, 5.2)
    damage(w, s, 1e6, { type: 'fisico', pure: true })
    expect(s.alive).toBe(false)
  })
  it('Sacerdote: cura sozinho, deixa solo sagrado, levanta oito', () => {
    const w = field('sacerdote')
    const s = w.addSoldier('cavaleiro', 2, 40)
    s.hp = s.maxHp * 0.2
    step(w, 2.2)
    expect(s.hp / s.maxHp).toBeGreaterThan(0.3)
    use(w, 'cura')
    expect(w.zones.map(z => z.kind)).toContain('luz')
    // sem emendar: o par com a Bênção levantaria mais dois
    w.hero.lastSkill = null
    w.fallen = Array.from({ length: 10 }, () => ({ def: 'recruta' as const, level: 1, t: 25 }))
    use(w, 'ressurreicao')
    expect(w.fallen).toHaveLength(2)
  })
})
