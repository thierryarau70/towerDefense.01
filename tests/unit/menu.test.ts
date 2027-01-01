import { describe, expect, it } from 'vitest'
import { MAPS } from '../../app/game/data/maps'
import { CLOCKS, menuClock, MenuScene, type MenuLook } from '../../app/game/core/MenuScene'

const look = (o: Partial<MenuLook> = {}): MenuLook => ({ map: 'esmeralda', clock: 'dia', castle: 5, hero: { cls: 'mago', level: 12, spec: null, gear: {} }, ...o })

describe('menu vivo', () => {
  it('mostra o castelo e o herói da conta em todos os mapas e níveis', () => {
    for (const map of Object.keys(MAPS)) for (const castle of [1, 3, 5, 10]) {
      const m = new MenuScene(look({ map, castle }), 12)
      expect(m.world.castle.level).toBe(castle)
      expect([m.world.hero.cls, m.world.hero.level]).toEqual(['mago', 12])
      if (castle > 2) expect(m.world.buildings.some(b => b.type === 'portao'), `${map} ${castle}: portões`).toBe(true)
      // nada nasce dentro de outra construção
      const own = m.world.buildings.filter(b => !b.ring)
      for (const a of own) for (const b of own) if (a.id < b.id) expect(Math.abs(a.x - b.x) >= a.hw + b.hw - 0.2 || Math.abs(a.z - b.z) >= a.hd + b.hd - 0.2, `${map} ${castle}: ${a.type} e ${b.type}`).toBe(true)
      for (let i = 0; i < 30 * 15; i++) m.step(1 / 30)
      for (const aspect of [0.5, 1.78, 2.16]) expect(Object.values(m.shot(aspect)).every(Number.isFinite)).toBe(true)
    }
  })
  it('a câmera passa por todas as cenas sem saltos e obedece a pular, parar e cortar', () => {
    const m = new MenuScene(look(), 12)
    const seen = new Set<string>()
    let p = m.shot(1.78)
    for (let i = 0; i < 30 * 80; i++) {
      m.step(1 / 30)
      const q = m.shot(1.78)
      seen.add(m.name)
      expect(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)).toBeLessThan(0.9)
      expect(Math.abs(q.dist - p.dist)).toBeLessThan(1.1)
      p = q
    }
    expect([...seen].sort()).toEqual(['ferreiro', 'heroi', 'mercado', 'patrulha', 'reino'])
    m.take = 0
    m.cut = true
    m.next()
    m.step(1 / 30)
    expect(m.name).toBe('heroi')
    expect(m.shot(1.78).dist).toBeCloseTo(7.6)
    m.still = true
    for (let i = 0; i < 30 * 60; i++) m.step(1 / 30)
    expect(m.name).toBe('reino')
  })
  it('o ferreiro bate e as pessoas andam', () => {
    let hits = 0
    const m = new MenuScene(look(), 12, () => hits++)
    const at = m.world.soldiers.map(s => [s.x, s.z])
    for (let i = 0; i < 30 * 44; i++) m.step(1 / 30)
    expect(hits).toBe(30)
    expect(m.world.soldiers.filter((s, i) => Math.hypot(s.x - at[i]![0]!, s.z - at[i]![1]!) > 1).length).toBeGreaterThan(20)
  })
  it('o céu segue a hora do aparelho só no automático', () => {
    expect([3, 7, 12, 17, 22].map(h => menuClock('auto', h))).toEqual([CLOCKS.noite, CLOCKS.tarde, CLOCKS.dia, CLOCKS.tarde, CLOCKS.noite])
    expect(menuClock('noite', 12)).toBe(CLOCKS.noite)
  })
})
