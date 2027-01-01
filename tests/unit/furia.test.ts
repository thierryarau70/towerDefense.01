import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { BALANCE } from '../../app/game/data/balance'
import { damage } from '../../app/game/systems/CombatSystem'
import { foeMatch, furyEnd, furyHud, furyMul, furyStart, furyStep, furyWatch, heroPower } from '../../app/game/systems/FurySystem'
import { newFoe } from '../../app/game/systems/ModeSystem'
import type { World, WorldOptions } from '../../app/game/core/World'
import { makeWorld } from '../helpers/bot'

/** herói na wave `n`, com dano multiplicado para ficar acima do comum */
const at = (n: number, o: Partial<WorldOptions> = {}, strong = true) => { const w = makeWorld(o); w.wave.n = n; if (strong) w.hero.stats.dmg *= 400; return w }
/** uma wave vencida, com o herói caindo até `low` da vida e o castelo perdendo `hurt` */
const win = (w: World, low = 1, hurt = 0) => {
  furyStart(w)
  w.hero.hp = w.hero.maxHp * low
  furyWatch(w)
  w.report.castle.teste = (w.report.castle.teste ?? 0) + hurt * w.castle.maxHp
  w.hero.hp = w.hero.maxHp
  furyEnd(w)
}

describe('fúria da horda', () => {
  it('sobe com folga, para no aperto e desce quando a defesa sofre', () => {
    expect(furyStep(0, 1, false)).toBe(3)
    expect(furyStep(0.02, 0.6, false)).toBe(1)
    expect(furyStep(0.06, 0.3, false)).toBe(0)
    expect(furyStep(0, 0.1, false)).toBe(-2)
    expect(furyStep(0.3, 1, false)).toBe(-4)
    expect(furyStep(0, 1, true)).toBe(-4)
  })
  it('equipamento comum não é punido: só sobe devagar, da wave 20 em diante', () => {
    const w = at(12, {}, false)
    expect(heroPower(w)).toBeLessThan(BALANCE.fury.strong)
    expect(heroPower(at(12))).toBeGreaterThan(BALANCE.fury.strong)
    win(w)
    expect(w.fury.n).toBe(0)
    w.wave.n = 20
    win(w)
    expect(w.fury.n).toBe(1)
  })
  it('só começa na wave 8 e respeita o teto', () => {
    const w = at(7)
    win(w)
    expect(w.fury.n).toBe(0)
    expect(furyHud(w)).toBeNull()
    w.wave.n = 8
    for (let i = 0; i < 20; i++) win(w)
    expect(w.fury.n).toBe(BALANCE.fury.max)
    win(w, 1, 0.5)
    expect(w.fury.n).toBe(BALANCE.fury.max - 4)
  })
  it('deixa o inimigo mais forte e mais valioso', () => {
    const a = newFoe(at(20, {}, false), 'recruta_ini', 20)
    const w = at(20, {}, false)
    w.fury.n = 10
    const b = newFoe(w, 'recruta_ini', 20)
    expect(b.maxHp / a.maxHp).toBeCloseTo(1 + BALANCE.fury.hp * 10, 1)
    expect(b.dmg / a.dmg).toBeCloseTo(1 + BALANCE.fury.dmg * 10, 2)
    expect(b.goldValue).toBeGreaterThan(a.goldValue)
  })
  it('mede o equipamento: herói forte demais encara vida e golpe maiores, o comum não', () => {
    expect(foeMatch(at(20, {}, false)).hp).toBe(1)
    const w = at(20)
    const m = foeMatch(w)
    expect(m.hp).toBeGreaterThan(3)
    const a = newFoe(at(20, {}, false), 'recruta_ini', 20)
    const b = newFoe(w, 'recruta_ini', 20)
    expect(b.maxHp / a.maxHp).toBeCloseTo(m.hp, 0)
    expect(furyHud(w)!.match).toBeGreaterThan(1)
    // a torre derruba no mesmo número de tiros
    w.enemies.push(b)
    expect(damage(w, b, 10, { type: 'fisico', tower: true, pure: true }) / 10).toBeCloseTo(m.hp, 0)
    // mais dano do herói nunca deixa a luta mais demorada
    w.hero.stats.dmg *= 2
    expect(foeMatch(w).hp).toBeLessThanOrEqual(m.hp * 2)
    w.wave.n = 7
    expect(foeMatch(w).hp).toBe(1)
  })
  it('a horda à altura vai e volta no salvamento', () => {
    const w = at(20)
    const b = newFoe(w, 'orc', 20)
    w.enemies.push(b)
    const q = deserialize(JSON.parse(JSON.stringify(serialize(w)))).enemies.find(e => e.def === 'orc')!
    expect([q.maxHp, q.tough, q.sting]).toEqual([b.maxHp, expect.closeTo(b.tough, 1), expect.closeTo(b.sting, 1)])
  })
  it('fica fora do Aventureiro, do desafio diário, da campanha e do campo de testes', () => {
    for (const o of [{ diff: 'aventureiro' }, { mode: 'diario' }, { mode: 'campanha', chapter: 1 }, { mode: 'sandbox' }] as Partial<WorldOptions>[]) {
      const w = at(20, o)
      win(w)
      expect(w.fury.n, JSON.stringify(o)).toBe(0)
      w.fury.n = 9
      expect(furyMul(w).hp).toBe(1)
    }
  })
  it('vai e volta no salvamento, e o antigo começa sem fúria', () => {
    const w = at(20)
    win(w)
    const s = JSON.parse(JSON.stringify(serialize(w)))
    expect(deserialize(s).fury.n).toBe(3)
    delete s.fury
    expect(deserialize(s).fury).toEqual({ n: 0, low: 1, castle: 0, deaths: 0 })
  })
})
