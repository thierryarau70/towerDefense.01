import { describe, expect, it } from 'vitest'
import { densityFor, sharpness } from '~/game/graphics/quality'

describe('densidade de desenho', () => {
  it('aproveita a tela do celular sem passar do teto da qualidade', () => {
    // iPhone de 393 × 852 com densidade 3: a Média antiga parava em 1,5
    expect(densityFor('media', 393, 852, 3)).toBe(2.25)
    expect(densityFor('alta', 393, 852, 3)).toBe(2.5)
  })
  it('em tela grande volta à densidade mínima da qualidade', () => {
    expect(densityFor('media', 1920, 1080, 2)).toBe(1.5)
    expect(densityFor('alta', 2560, 1440, 3)).toBe(2)
  })
  it('nunca desenha mais pontos do que a tela tem, e a Baixa não muda', () => {
    for (const q of ['baixa', 'media', 'alta'] as const) expect(densityFor(q, 1366, 768, 1)).toBe(1)
    expect(densityFor('baixa', 393, 852, 3)).toBe(1)
  })
  it('a partida começa no padrão e só sobe se houver tela para isso', () => {
    expect(sharpness('media', 393, 852, 3)).toEqual({ base: 1.5, peak: 1.5 })
    expect(sharpness('alta', 1920, 1080, 1)).toEqual({ base: 1, peak: 1 })
    expect(sharpness('baixa', 393, 852, 3)).toEqual({ base: 1, peak: 1 })
  })
})
