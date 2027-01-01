import { existsSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FALAS, FalaDirector, SPEAKERS, type FalaId } from '../../app/game/core/falas'
import { BOSSES } from '../../app/game/data/enemies'
import { HEROES } from '../../app/game/data/heroes'
import { COMMANDS } from '../../app/game/systems/FormationSystem'
import type { GameEvent } from '../../app/game/core/events'
import { makeWorld } from '../helpers/bot'

const file = (f: string) => new URL(`../../public/audio/fala/${f}.mp3`, import.meta.url)
const all = Object.entries(FALAS)
const pass = (d: FalaDirector, s: number) => { const w = makeWorld({}); d.tick(s, w) }

describe('falas', () => {
  it('toda fala escrita tem gravação e quem fala', () => {
    let bytes = 0
    for (const [id, q] of all) {
      expect(SPEAKERS[q.who], id).toBeTruthy()
      q.lines.forEach((t, i) => {
        expect(t.length, t).toBeLessThan(64)
        expect(existsSync(file(`${id}_${i + 1}`)), `${id}_${i + 1}`).toBe(true)
        bytes += statSync(file(`${id}_${i + 1}`)).size
      })
    }
    expect(bytes).toBeLessThan(2.5e6)
  })
  it('há falas para cada herói, chefe e ordem', () => {
    const want = [...Object.keys(HEROES).flatMap(c => ['nivel', 'ferido', 'cai', 'luta'].map(k => `${c}_${k}`)), ...Object.keys(BOSSES).flatMap(b => ['chega', 'furia', 'cai'].map(k => `${b}_${k}`)), ...COMMANDS.map(c => `ordem_${c.id}`)]
    expect(want.filter(k => !(k in FALAS))).toEqual([])
  })
  it('uma voz por vez, com pausa, e a importante passa na frente', () => {
    const d = new FalaDirector(() => 0)
    expect(d.say('ordem_atacar')).toBeTruthy()
    expect(d.say('ordem_recuar'), 'ainda estão falando').toBeNull()
    expect(d.say('mordrak_chega', 4)?.who, 'o chefe corta a tropa').toBe('mordrak')
    expect(d.say('perigo'), 'ninguém corta o chefe').toBeNull()
    pass(d, 4.5)
    expect(d.say('ordem_recuar'), 'silêncio entre falas comuns').toBeNull()
    expect(d.say('perigo'), 'aviso urgente não espera o silêncio').toBeTruthy()
    pass(d, 20)
    expect(d.say('perigo'), 'o mesmo assunto demora a voltar').toBeNull()
  })
  it('não repete a variação em seguida', () => {
    const d = new FalaDirector(() => 0.3)
    const takes: number[] = []
    for (let i = 0; i < 8; i++) { takes.push(d.say('horda')!.take); pass(d, 60) }
    takes.forEach((t, i) => i && expect(t).not.toBe(takes[i - 1]))
  })
  it('os acontecimentos da partida chamam as falas certas', () => {
    const w = makeWorld({})
    const d = new FalaDirector(() => 0)
    const on = (e: Partial<GameEvent>) => { pass(d, 90); return d.hear(e as GameEvent, w)?.id }
    w.wave.plan.boss = null
    expect(on({ t: 'wave' })).toBe('horda')
    w.wave.plan.boss = 'brakk'
    expect(on({ t: 'wave' })).toBe('horda_chefe')
    expect(on({ t: 'boss', id: 'brakk' })).toBe('brakk_chega')
    expect(on({ t: 'bossdown', id: 'brakk' })).toBe('brakk_cai')
    expect(on({ t: 'levelup' })).toBe('guerreiro_nivel')
    expect(on({ t: 'night', on: true })).toBe('noite')
    expect(on({ t: 'gameover' })).toBe('fim')
    expect(on({ t: 'dust' })).toBeUndefined()
    pass(d, 90)
    w.hero.hp = w.hero.maxHp * 0.2
    expect(d.tick(0.1, w)?.id).toBe('guerreiro_ferido')
    pass(d, 90)
    w.hero.alive = false
    expect(d.tick(0.1, w)?.id).toBe('guerreiro_cai')
    pass(d, 90)
    w.hero.alive = true
    w.hero.hp = w.hero.maxHp
    w.castle.hp = w.castle.maxHp * 0.4
    w.wave.phase = 'combate'
    expect(d.tick(0.1, w)?.id).toBe('perigo' satisfies FalaId)
  })
})
