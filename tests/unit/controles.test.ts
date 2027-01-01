import { describe, expect, it } from 'vitest'
import { bindOf, KEY_IDS, KEYS, keyName, PALETTES, rebind, RESERVED } from '../../app/game/data/controls'

describe('teclas', () => {
  it('nenhuma tecla de fábrica se repete nem é reservada', () => {
    const c = KEY_IDS.map(k => KEYS[k][1])
    expect(new Set(c).size).toBe(c.length)
    expect(c.filter(k => RESERVED.test(k))).toEqual([])
  })
  it('trocar por uma tecla em uso inverte as duas', () => {
    const b = rebind({}, 'esquiva', 'KeyQ')
    expect(bindOf(b, 'esquiva')).toBe('KeyQ')
    expect(bindOf(b, 'q')).toBe('Space')
  })
  it('qualquer sequência de trocas mantém uma tecla por ação', () => {
    let b = {}
    const codes = ['KeyJ', 'KeyK', 'KeyQ', 'Space', 'KeyW', 'Enter', 'KeyP']
    for (let i = 0; i < 200; i++) b = rebind(b, KEY_IDS[(i * 7) % KEY_IDS.length]!, codes[(i * 5) % codes.length]!)
    const c = KEY_IDS.map(k => bindOf(b, k))
    expect(new Set(c).size).toBe(c.length)
  })
  it('recusa Esc, números, setas e teclas do navegador', () => {
    for (const k of ['Escape', 'Digit1', 'ArrowUp', 'F5', 'ControlLeft', 'AltLeft']) expect(rebind({}, 'pausa', k)).toEqual({})
  })
  it('voltar à original não deixa resto guardado', () => expect(rebind(rebind({}, 'pausa', 'KeyL'), 'pausa', 'KeyP')).toEqual({}))
  it('toda tecla tem nome para a tela', () => { for (const k of KEY_IDS) expect(keyName(KEYS[k][1]).length).toBeGreaterThan(0) })
})

describe('cores para daltonismo', () => {
  // matrizes de Viénot (1999), em RGB linear
  const SIM = { deutan: [[0.29275, 0.70725, 0], [0.29275, 0.70725, 0], [-0.02234, 0.02234, 1]], protan: [[0.11238, 0.88762, 0], [0.11238, 0.88762, 0], [0.00401, -0.00401, 1]] }
  // aproximação de Brettel para tritan
  const TRI = [[1.01277, 0.13548, -0.14826], [-0.01243, 0.86812, 0.14431], [0.07589, 0.805, 0.11911]]
  const lin = (h: string) => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2)
  const see = (m: number[][], h: string) => { const c = lin(h); return m.map(r => Math.max(0, r[0]! * c[0]! + r[1]! * c[1]! + r[2]! * c[2]!) ** (1 / 2.2)) }
  const far = (m: number[][], a: string, b: string) => { const p = see(m, a); const q = see(m, b); return Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!) }
  it('aliado e inimigo continuam distantes para quem usa cada paleta', () => {
    expect(far(SIM.deutan, PALETTES.verde.ally, PALETTES.verde.foe)).toBeGreaterThan(0.5)
    expect(far(SIM.protan, PALETTES.verde.ally, PALETTES.verde.foe)).toBeGreaterThan(0.5)
    expect(far(TRI, PALETTES.azul.ally, PALETTES.azul.foe)).toBeGreaterThan(0.5)
  })
})
