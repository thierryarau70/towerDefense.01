import { describe, expect, it } from 'vitest'
import { Rng } from '../../app/game/core/math'
import { BALANCE } from '../../app/game/data/balance'
import { duoFor, ENEMIES } from '../../app/game/data/enemies'
import { planWave, waveBoss, waveEvent } from '../../app/game/data/waves'

describe('gerador de waves', () => {
  it('segue a abertura definida no projeto', () => {
    const r = new Rng(1)
    expect(planWave(1, r).counts).toEqual({ recruta_ini: 8 })
    expect(planWave(2, r).total).toBe(12)
    expect(planWave(3, r).total).toBe(16)
    expect(planWave(4, r).total).toBe(22)
  })

  it('aplica a prioridade de eventos sem duplicar', () => {
    expect([5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200].map(waveEvent)).toEqual([
      'mini', 'chefe', 'mini', 'chefe', 'grande', 'chefe', 'lendario', 'grande', 'mitico', 'lendario', 'mitico'])
    for (let w = 1; w <= 300; w++) {
      const p = planWave(w, new Rng(w))
      expect(p.spawns.filter(s => s.boss).length).toBe(waveBoss(w) ? (duoFor(w, waveBoss(w)) ? 2 : 1) : 0)
    }
    expect(waveBoss(30)).toBe('darius')
    expect(waveBoss(100)).toBe('aetherion')
  })

  it('a fila contém exatamente o total planejado e respeita a wave mínima de cada inimigo', () => {
    for (const w of [6, 12, 25, 33, 50, 99, 100, 250]) {
      const p = planWave(w, new Rng(w * 7))
      const sum = Object.values(p.counts).reduce((a, b) => a + b, 0)
      expect(p.total).toBe(sum + (p.boss ? 1 : 0))
      expect(p.spawns.length).toBe(p.total)
      for (const s of p.spawns) if (!s.boss) expect(ENEMIES[s.id as keyof typeof ENEMIES].minWave).toBeLessThanOrEqual(w)
      if (w === 50) expect(p.sides.length).toBe(8)
    }
  })

  it('cresce sem exponencial descontrolada', () => {
    const { hpScale, dmgScale, budget } = BALANCE.waves
    for (const f of [hpScale, dmgScale, budget]) {
      for (let w = 2; w <= 400; w++) expect(f(w)).toBeGreaterThan(f(w - 1))
      expect(f(200) / f(100)).toBeLessThan(4.5)
    }
  })
})
