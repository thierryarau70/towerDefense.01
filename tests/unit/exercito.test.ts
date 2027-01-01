import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { CAPTAIN, captainCap, RANKS } from '../../app/game/data/army'
import { BALANCE } from '../../app/game/data/balance'
import { makeEnemy } from '../../app/game/entities/Enemy'
import { damage } from '../../app/game/systems/CombatSystem'
import { setCommand, setFormation, setSquad } from '../../app/game/systems/FormationSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { recruit } from '../../app/game/systems/RecruitSystem'
import { orderOf } from '../../app/game/systems/SquadSystem'
import { moraleK, nextRank, waveSurvived } from '../../app/game/systems/VeteranSystem'
import { makeWorld } from '../helpers/bot'

const calm = (o = {}) => {
  const w = makeWorld({ seed: 21, ...o })
  w.hold = true
  w.eventT = 1e9
  return w
}
const slay = (w: World, u: { alive: boolean }) => damage(w, u as never, 1e9, { type: 'fisico', pure: true })
const step = (w: World, n: number) => { for (let i = 0; i < n; i++) w.step() }
const reload = (w: World) => deserialize(JSON.parse(JSON.stringify(serialize(w))))
/** todos os lugares onde um soldado pode estar */
const all = (w: World) => [...w.soldiers.filter(s => s.alive && !s.summoned).map(s => s.sid), ...w.downed.map(q => q.s.i), ...w.ward.map(q => q.s.i), ...w.fallen.flatMap(q => (q.s ? [q.s.i] : []))]

describe('patentes', () => {
  it('sobem após 3, 8 e 15 waves; capitão também precisa de feitos', () => {
    const w = calm()
    w.soldiers.length = 0
    const u = w.addSoldier('espadachim', 0, 14)
    const seen: number[] = []
    for (let i = 1; i <= 26; i++) {
      waveSurvived(w)
      if (u.rank > seen.length) seen.push(i)
    }
    expect(seen).toEqual([3, 8, 15])
    expect(nextRank(w, u)).toMatchObject({ rank: CAPTAIN, waves: 0, kills: 30 })
    u.kills = 30
    waveSurvived(w)
    expect(u.rank).toBe(CAPTAIN)
    expect(u.name && u.trait).toBeTruthy()
  })
  it('respeita o limite de líderes', () => {
    const w = calm()
    w.soldiers.length = 0
    for (let i = 0; i < 30; i++) Object.assign(w.addSoldier('recruta', i % 6, 14 + i / 6), { waves: 40, kills: 99, rank: 3 })
    for (let i = 0; i < 4; i++) waveSurvived(w)
    expect(w.soldiers.filter(s => s.rank >= CAPTAIN).length).toBe(captainCap(30))
  })
  it('patente aumenta os atributos sem curar além do máximo', () => {
    const w = calm()
    const u = w.addSoldier('espadachim', 0, 14)
    const hp = u.maxHp
    u.waves = 14
    u.rank = 2
    waveSurvived(w)
    expect(u.rank).toBe(3)
    expect(u.maxHp / hp).toBeCloseTo(RANKS[3]!.hp, 1)
    expect(u.hp).toBeLessThanOrEqual(u.maxHp)
  })
})

describe('feridos, hospital e memorial', () => {
  it('o herói por perto levanta o ferido, que continua sendo o mesmo', () => {
    const w = calm()
    const u = w.addSoldier('espadachim', 20, 20)
    Object.assign(u, { rank: 2, waves: 9, kills: 12, name: 'Teste' })
    const sid = u.sid
    slay(w, u)
    step(w, 1)
    expect(w.downed).toHaveLength(1)
    w.hero.setPos(w.downed[0]!.x, w.downed[0]!.z)
    step(w, 40)
    expect(w.downed).toHaveLength(0)
    expect(w.soldiers.find(s => s.sid === sid)).toMatchObject({ rank: 2, waves: 9, kills: 12, name: 'Teste' })
  })
  it('sem resgate, veterano vai para o memorial com a história dele', () => {
    const w = calm()
    const u = w.addSoldier('lanceiro', 60, 60)
    Object.assign(u, { rank: 2, waves: 9, kills: 12 })
    slay(w, u)
    step(w, 30 * (BALANCE.army.downTime + 22))
    expect(w.memorial).toHaveLength(1)
    expect(w.memorial[0]).toMatchObject({ d: 'lanceiro', w: 9, k: 12 })
  })
  it('Ressurreição nunca duplica ninguém', () => {
    const w = calm({ cls: 'paladino' })
    w.hero.level = 12
    w.recalc()
    w.soldiers.length = 0
    for (let i = 0; i < 6; i++) w.addSoldier('recruta', i, 15).rank = i % 2
    const before = all(w).sort()
    for (const s of w.soldiers.slice(0, 5)) slay(w, s)
    step(w, 1)
    expect(all(w).sort()).toEqual(before)
    w.hero.mana = 999
    castSkill(w, 'r', null)
    step(w, 2)
    const now = all(w)
    expect(new Set(now).size).toBe(now.length)
    expect(now.sort()).toEqual(before)
  })
  it('feridos e internados guardam vaga e o exército não passa do limite', () => {
    const w = calm()
    w.res.gold = 1e6
    while (!recruit(w, 'recruta')) { /* enche */ }
    const used = w.popUsed
    for (const s of w.soldiers.slice(0, 2)) { s.rank = 2; slay(w, s) }
    step(w, 1)
    expect(w.popUsed).toBe(used)
    expect(recruit(w, 'recruta')).toBe('Limite do exército atingido')
  })
  it('capitão que cai passa o posto', () => {
    const w = calm()
    w.soldiers.length = 0
    const c = w.addSoldier('cavaleiro', 0, 14)
    Object.assign(c, { rank: CAPTAIN, squad: 1, name: 'Chefe', trait: 'bravo' })
    const e = w.addSoldier('espadachim', 2, 14)
    Object.assign(e, { rank: 3, waves: 20, kills: 10 })
    const m = w.morale
    slay(w, c)
    expect(e).toMatchObject({ rank: CAPTAIN, squad: 1 })
    expect(w.morale).toBeLessThan(m - 5)
  })
})

describe('moral e auras', () => {
  it('moral volta ao repouso e fica entre 0 e 100', () => {
    const w = calm()
    w.morale = 5
    expect(moraleK(w)).toBeLessThan(0.9)
    step(w, 30 * 200)
    expect(w.morale).toBe(BALANCE.army.morale.rest)
  })
  it('dois capitães com o mesmo traço não somam', () => {
    const w = calm()
    w.soldiers.length = 0
    const u = w.addSoldier('recruta', 0, 14)
    for (const x of [1, 2]) Object.assign(w.addSoldier('cavaleiro', x, 14), { rank: CAPTAIN, trait: 'bravo' })
    step(w, 20)
    expect(u.aura?.dmg).toBeCloseTo(0.08)
  })
})

describe('esquadrões', () => {
  it('um segura o ponto enquanto o resto acompanha o herói; ordem geral reúne todos', () => {
    const w = calm()
    w.soldiers.length = 0
    const a = w.addSoldier('espadachim', 0, 14)
    const b = w.addSoldier('espadachim', 1, 14)
    setSquad(b, 2)
    w.hero.setPos(0, 30)
    step(w, 200)
    setCommand(w, 'ponto', 2)
    setFormation(w, 'circulo', 2)
    w.hero.setPos(0, 62)
    step(w, 300)
    expect(Math.hypot(b.x, b.z - 30)).toBeLessThan(8)
    expect(Math.hypot(a.x, a.z - 62)).toBeLessThan(12)
    setCommand(w, 'seguir')
    expect(orderOf(w, b).command).toBe('seguir')
    expect(orderOf(w, b).formation).toBe('circulo')
  })
  it('tudo sobrevive ao save, e partida antiga abre sem nada disso', () => {
    const w = calm()
    const u = w.addSoldier('espadachim', 0, 14)
    Object.assign(u, { rank: CAPTAIN, waves: 30, kills: 41, bossKills: 2, name: 'Rosa', trait: 'medico', fav: true, squad: 3, duty: 'resgate' })
    const d = w.addSoldier('lanceiro', 30, 30)
    d.rank = 2
    slay(w, d)
    step(w, 1)
    setCommand(w, 'manter', 3)
    w.morale = 77
    const n = reload(w)
    expect(n.soldiers.find(s => s.sid === u.sid)).toMatchObject({ rank: CAPTAIN, waves: 30, kills: 41, bossKills: 2, name: 'Rosa', trait: 'medico', fav: true, squad: 3, duty: 'resgate' })
    expect(all(n).sort()).toEqual(all(w).sort())
    expect([n.squads, n.morale, n.nextSid]).toEqual([w.squads, 77, w.nextSid])
    const old = JSON.parse(JSON.stringify(serialize(w)))
    for (const k of ['downed', 'ward', 'fallen', 'memorial', 'nextSid', 'morale', 'squads']) delete old[k]
    old.soldiers = old.soldiers.map(({ d, x, z, hp, l, xp }: Record<string, unknown>) => ({ d, x, z, hp, l, xp }))
    const o = deserialize(old)
    expect(new Set(o.soldiers.map(s => s.sid)).size).toBe(o.soldiers.length)
    step(o, 30)
  })
  it('120 soldados com história cabem com folga no limite da nuvem', () => {
    const w = calm()
    for (let i = 0; i < 120; i++) Object.assign(w.addSoldier('guarda', i % 11, 14 + i / 11, 20), { rank: 4, waves: 99, kills: 999, bossKills: 20, name: 'Um Nome Bem Comprido Aqui', trait: 'cacador', fav: true, squad: 3, duty: 'resgate' })
    const kb = JSON.stringify(serialize(w)).length / 1024
    console.log('save com 120 veteranos:', kb.toFixed(1), 'KB')
    expect(kb).toBeLessThan(200)
  })
})
