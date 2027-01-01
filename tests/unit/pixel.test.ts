import { describe, expect, it } from 'vitest'
import { blockFor, blockOf } from '../../app/game/graphics/pixel'

describe('tamanho do pixel da arte', () => {
  it('aliviar o aparelho nunca deixa a cena maior, em nenhuma altura de tela', () => {
    for (let px = 200; px <= 2200; px += 7) {
      let last = Infinity
      for (const ease of [1, 0.875, 0.75, 0.625, 0.6, 0.45]) {
        const lines = px / blockFor(px, ease)
        expect(lines).toBeLessThanOrEqual(last + 1e-9)
        expect(lines).toBeGreaterThanOrEqual(Math.min(px / blockOf(px), 240) - 1e-9)
        last = lines
      }
    }
  })
  it('sem alívio o bloco é inteiro', () => {
    for (const px of [360, 576, 810, 1080, 1440, 2160]) expect(blockFor(px)).toBe(blockOf(px))
  })
})
