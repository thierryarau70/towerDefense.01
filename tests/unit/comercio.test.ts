import { describe, expect, it } from 'vitest'
import { makeWorld } from '../helpers/bot'
import { trade, tradeMax, tradePrice } from '../../app/game/systems/EconomySystem'

const shop = () => {
  const w = makeWorld()
  w.bestLevel = () => 1
  return w
}
describe('comércio em quantidade', () => {
  it('cem lotes custam cem vezes um lote', () => {
    const w = shop(), p = tradePrice(w, 'wood')
    w.res.gold = p.buy * 100 + 3; w.res.wood = 0
    expect(trade(w, 'wood', 'comprar', 100)).toBe(true)
    expect([w.res.gold, w.res.wood]).toEqual([3, p.lot * 100])
  })
  it('o máximo gasta só lotes inteiros, e nada sai do bolso sem saldo', () => {
    const w = shop(), p = tradePrice(w, 'stone')
    w.res.gold = p.buy * 7 + 1; w.res.stone = 0
    expect(tradeMax(w, 'stone', 'comprar')).toBe(7)
    expect(trade(w, 'stone', 'comprar', 8)).toBe(false)
    expect([w.res.gold, w.res.stone]).toEqual([p.buy * 7 + 1, 0])
    expect(trade(w, 'stone', 'comprar', 7)).toBe(true)
    expect(w.res.gold).toBe(1)
  })
  it('vende em quantidade e recusa número inválido', () => {
    const w = shop(), p = tradePrice(w, 'crystals')
    w.res.gold = 0; w.res.crystals = 25
    for (const n of [0, -1, 1.5, NaN, 26]) expect(trade(w, 'crystals', 'vender', n)).toBe(false)
    expect(trade(w, 'crystals', 'vender', 25)).toBe(true)
    expect([w.res.gold, w.res.crystals]).toEqual([p.sell * 25, 0])
  })
})
