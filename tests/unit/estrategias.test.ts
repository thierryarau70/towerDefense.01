import { describe, expect, it } from 'vitest'
import { makeWorld } from '../helpers/bot'
import { PLANS, prepared, type Strategy, Strategist } from '../helpers/estrategia'

// Não mede equilíbrio: garante que nenhum jeito de jogar fica inviável no começo e que a comparação compara coisas diferentes.
describe('estratégias', () => {
  // Uma partida só é sorteio: qualquer ouro a mais muda a ordem das compras. Vale vencer duas de três sementes.
  it.each(Object.keys(PLANS) as Strategy[])('%s passa da wave 6 com o guerreiro em duas de três sementes', kind => {
    let won = 0
    for (const seed of [1, 2, 3]) {
      if (won === 2) break
      const b = new Strategist(makeWorld({ cls: 'guerreiro', seed }), kind)
      while (!b.w.over && b.w.wave.n < 7 && b.w.time < 1500) { b.step(); b.w.events.length = 0 }
      if (!b.w.over && b.w.wave.n >= 7) won++
    }
    expect(won).toBe(2)
  }, 60_000)

  // A economia fica de fora: aqui todos erguem as oito produções e param no limite do castelo, então a fatia dela é sorteio.
  it.each([1, 2, 3])('na wave 50, torres e herói investem mais no próprio ramo do que as outras (semente %i)', seed => {
    const part = (s: Strategy) => {
      const { spent } = prepared(s, 50, { cls: 'guerreiro', seed, level: 55, income: { gold: 5, wood: 6, stone: 5.5, crystals: 4 } })
      const all = Object.values(spent).reduce((a, b) => a + b, 0)
      return { torres: spent.torres / all, forja: spent.forja / all }
    }
    const [t, e, h] = [part('torres'), part('economia'), part('heroi')]
    expect(t.torres).toBeGreaterThan(Math.max(e.torres, h.torres))
    expect(h.forja).toBeGreaterThan(Math.max(t.forja, e.forja))
  }, 60_000)
})
