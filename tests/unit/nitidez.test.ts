import { describe, expect, it } from 'vitest'
import { densityFor, scaleFloor, sharpness } from '~/game/graphics/quality'

describe('densidade de desenho', () => {
  it('aproveita a tela do celular sem passar do teto da qualidade', () => {
    // iPhone de 393 × 852 com densidade 3: a Média antiga parava em 1,5
    expect(densityFor('media', 393, 852, 3)).toBe(2.25)
    expect(densityFor('alta', 393, 852, 3)).toBe(2.25)
  })
  it('em tela grande volta à densidade mínima da qualidade', () => {
    expect(densityFor('media', 1920, 1080, 2)).toBe(1.5)
    expect(densityFor('alta', 2560, 1440, 3)).toBe(2)
  })
  it('nunca desenha mais pontos do que a tela tem, e a Baixa vai só até 1,5', () => {
    for (const q of ['baixa', 'media', 'alta'] as const) expect(densityFor(q, 1366, 768, 1)).toBe(1)
    expect(densityFor('baixa', 393, 852, 3)).toBe(1.5)
    expect(densityFor('baixa', 1920, 1080, 2)).toBe(1)
  })
  it('com lentidão, a qualidade escolhida à mão também alivia, mas pouco', () => {
    for (const q of ['baixa', 'media', 'alta'] as const) expect(scaleFloor(q, false, true)).toBe(0.75)
    expect(scaleFloor('alta', true, false)).toBe(0.8)
    expect(scaleFloor('alta', true, true)).toBe(0.6)
  })
  it('a partida começa no padrão e só sobe se houver tela para isso', () => {
    expect(sharpness('media', 393, 852, 3).base).toBe(1.5)
    expect(sharpness('media', 393, 852, 3).peak).toBe(1.5)
    expect(sharpness('alta', 1920, 1080, 1)).toEqual({ base: 1, peak: 1 })
    expect(sharpness('baixa', 393, 852, 3)).toEqual({ base: 1, peak: 1.5 })
  })
})
