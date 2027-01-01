import { describe, expect, it } from 'vitest'
import type { World } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { MODE_IDS } from '../../app/game/data/modes'
import { prepFor } from '../../app/game/systems/ModeSystem'
import { earlyBonus, startWave } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'

const B = BALANCE.waves
const calm = (o = {}) => { const w = makeWorld(o); w.journey.fresh = false; w.eventT = 1e9; w.journey.nextGoal = 1e9; return w }
const sec = (w: World, s: number) => { for (let i = 0; i < s * 30 && !w.over; i++) w.step() }
function clear(w: World) {
  if (w.wave.phase === 'prep') startWave(w)
  w.wave.cursor = w.wave.plan.spawns.length
  for (const e of w.enemies) if (!e.camp) e.alive = false
  w.step()
}
/** põe a partida na pausa logo antes da wave `n` */
function before(w: World, n: number) {
  w.wave.n = n - 2
  w.wave.plan.wave = n - 1
  clear(w)
}
const notices = (w: World) => w.events.filter(e => e.t === 'notice').map(e => (e as { text: string }).text)

describe('tempo entre waves', () => {
  it('dura um minuto até a wave 20 e cai aos poucos, sem salto, até 35 s', () => {
    for (let n = 1; n <= 20; n++) expect(B.prep(n), `wave ${n}`).toBe(60)
    for (let n = 2; n <= 300; n++) {
      const d = B.prep(n - 1) - B.prep(n)
      expect(d, `wave ${n}`).toBeGreaterThanOrEqual(0)
      expect(d, `wave ${n}`).toBeLessThanOrEqual(1)
    }
    expect(B.prep(50)).toBeLessThan(60)
    expect(B.prep(80)).toBe(35)
    expect(B.prep(500)).toBe(35)
  })
  it('antes de chefe nunca fica abaixo de 45 s', () => {
    const w = calm()
    expect(prepFor(w, 200)).toBe(35)
    expect(prepFor(w, 200, true)).toBe(B.bossPrep)
    expect(prepFor(w, 5, true)).toBe(60)
  })
  it('dificuldade e modo multiplicam, mas ninguém com um minuto inteiro cai abaixo de 20 s', () => {
    const w = calm()
    w.rules.prep = 0.5
    expect(prepFor(w, 1)).toBe(30)
    expect(prepFor(w, 300)).toBe(B.prepMin)
    // a blitz já nasce mais curta do que o piso e fica no ritmo dela
    const b = calm({ mode: 'blitz' })
    expect(prepFor(b, 1)).toBeLessThan(B.prepMin)
    for (const mode of MODE_IDS) expect(prepFor(calm({ mode }), 60), mode).toBeGreaterThan(0)
  })
  it('a pausa seguinte usa a curva, e a wave só começa quando ela acaba', () => {
    const w = calm()
    expect(w.wave.timer).toBe(60)
    before(w, 50)
    expect(w.wave.phase).toBe('prep')
    expect(w.wave.timer).toBeCloseTo(prepFor(w, 50, !!w.wave.plan.boss), 0)
    const t = w.wave.timer
    sec(w, t - 1)
    expect(w.wave.phase).toBe('prep')
    sec(w, 2)
    expect(w.wave.phase).toBe('combate')
    expect(w.wave.n).toBe(50)
  })
  it('avisa quando faltam 20 e 10 segundos, uma vez cada, e diz o nome do chefe', () => {
    const w = calm()
    w.events.length = 0
    const seen: string[] = []
    for (let i = 0; i < 59 * 30; i++) { w.step(); seen.push(...notices(w)); w.events.length = 0 }
    expect(seen.filter(t => t.includes('começa em 20 segundos'))).toHaveLength(1)
    expect(seen.filter(t => t.includes('começa em 10 segundos'))).toHaveLength(1)
    const b = calm()
    b.wave.plan = { ...b.wave.plan, boss: 'brakk' }
    b.events.length = 0
    sec(b, 41)
    expect(notices(b).some(t => t.includes('chega em 20 segundos'))).toBe(true)
  })
  it('chamar logo paga o mesmo de quando a pausa era de 20 s, e a espera reduz o prêmio', () => {
    const w = calm()
    const full = Math.floor(B.earlySeconds * B.earlyBonusPerSecond(w.level + 1))
    expect(earlyBonus(w)).toBe(full)
    sec(w, 30)
    expect(earlyBonus(w)).toBeGreaterThan(full * 0.4)
    expect(earlyBonus(w)).toBeLessThan(full * 0.6)
    const gold = w.res.gold
    const now = earlyBonus(w)
    startWave(w, true)
    expect(w.res.gold - gold).toBeGreaterThanOrEqual(now)
    expect(earlyBonus(w)).toBe(0)
  })
  it('conta uma vez que a pausa começou a encurtar', () => {
    const w = calm()
    w.events.length = 0
    const n = Array.from({ length: 60 }, (_, i) => i + 1).find(i => B.prep(i) < 60)!
    before(w, n - 1)
    expect(notices(w).some(t => t.includes('a pausa encurta'))).toBe(false)
    w.events.length = 0
    before(w, n)
    expect(notices(w).filter(t => t.includes('a pausa encurta'))).toHaveLength(1)
  })
})
