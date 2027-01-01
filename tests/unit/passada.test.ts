import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BOSSES, ENEMIES } from '../../app/game/data/enemies'
import { HEROES } from '../../app/game/data/heroes'
import { TROOPS } from '../../app/game/data/troops'
import { GAIT } from '../../app/game/graphics/materials'

/** Velocidade do pé no chão em relação ao corpo, dividida pela do corpo: 1 não desliza. Mesmas contas de `ebPose` e de `MovementSystem`. */
function grip(top: number, share: number) {
  const v = top * share
  const phase = 2.2 + v * 1.75
  const e = Math.min(1, share / 0.45)
  const half = (GAIT.reach * share * e * e * (3 - 2 * e)) / (GAIT.ease + (1 - GAIT.ease) * share)
  return (half * GAIT.pace * phase) / Math.PI / v
}

describe('passada', () => {
  const two = [...Object.values(TROOPS).filter(t => !['montado', 'catapulta', 'golem'].includes(t.id)), ...Object.values(ENEMIES).filter(e => !['cavalaria', 'dragao', 'ariete', 'catapulta_ini'].includes(e.id)), ...Object.values(BOSSES).filter(b => !b.flying), ...Object.values(HEROES).map(h => ({ id: h.id, speed: h.base.speed }))]
  it('em velocidade cheia o pé acompanha o chão com até 15% de folga', () => {
    for (const u of two) expect(Math.abs(grip(u.speed, 1) - 1), u.id).toBeLessThan(0.15)
  })
  it('acelerando e freando o deslize continua pequeno', () => {
    for (const u of two) for (const s of [0.4, 0.6, 0.8]) expect(Math.abs(grip(u.speed, s) - 1), `${u.id} a ${s * 100}%`).toBeLessThan(0.35)
  })
  it('a cadência fica na de gente correndo, não de desenho acelerado', () => {
    for (const u of two) expect(((2.2 + u.speed * 1.75) * GAIT.pace) / Math.PI, u.id).toBeLessThan(4.6)
  })
  it('a espera não depende da fase do passo, senão treme ao parar e arrancar', () => {
    const src = readFileSync('app/game/graphics/materials.ts', 'utf8')
    for (const name of ['breath', 'shift', 'fid']) {
      const line = src.split('\n').find(l => new RegExp(`(float|vec2|,) ?${name} = `).test(l))!
      expect(line, name).toMatch(/\bown\b/)
      expect(line, name).not.toMatch(/\bph\b/)
    }
    expect(src).not.toMatch(/uTime\*\.47 \+ ph/)
  })
  it('o pendulo antigo deslizava: a conta pega o defeito', () => {
    // seno de 0,82 rad numa perna de 0,92: o pé passava sob o corpo a 1,7 vez a velocidade dele
    const v = 7.5
    expect((0.92 * 0.82 * (2.2 + v * 1.75)) / v).toBeGreaterThan(1.4)
  })
})
