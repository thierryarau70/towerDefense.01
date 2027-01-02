import { gzipSync } from 'node:zlib'
import { afterAll, describe, expect, it } from 'vitest'
import { fixed, atan2, cos, exp, hypot, log, pow, sin } from '../../app/game/net/fixo'
import { Partida, type Abertura, type Pedido } from '../../app/game/net/partida'
import { retratar, revelar } from '../../app/game/net/retrato'

const abertura = (n = 2): Abertura => ({
  opts: { cls: 'guerreiro', map: 'esmeralda', seed: 77, legacy: {} },
  seats: (['guerreiro', 'arqueiro', 'mago', 'paladino'] as const).slice(0, n).map(cls => ({ cls, legacy: {} })),
})
/** jogadores de mentira: andam, lutam, constroem, treinam e escolhem carta */
function jogadas(p: Partida, t: number): Pedido[] {
  const out: Pedido[] = []
  p.w.seats.forEach((_, i) => {
    if (t % 15 === i) { const a = (t / 90 + i * 2.1) % 6.28; out.push([i, 'm', Math.cos(a), Math.sin(a), null, null, 2]) }
    if (t % 120 === 7 + i) out.push([i, 's', (t / 120 | 0) % 4])
    if (t % 200 === 20 + i) out.push([i, 'obra', i ? 'torre_arqueiros' : 'quartel', (p.w.castle.cx + 8 + (t / 200 | 0) % 6 * 3) | 0, (p.w.castle.cz - 9 + i * 14) | 0, 0, 1])
    if (t % 90 === 40 + i) out.push([i, 'recrutar', 'espadachim'])
    const c = p.w.as(i, () => p.w.cardChoices)
    if (c && t % 40 === 3 + i) out.push([i, 'carta', c[t % c.length]!.id])
    if (t % 400 === 399) out.push([i, 'pronto', true])
  })
  return out
}
const correr = (p: Partida, n: number, dup?: Partida) => { for (let k = 0; k < n; k++) { const j = jogadas(p, p.tick); dup?.passo(j); p.passo(j) } }

afterAll(() => fixed(false))

describe('contas iguais em todo aparelho', () => {
  it('acertam o valor de verdade', () => {
    fixed(false)
    for (let i = 0; i < 4000; i++) {
      const x = (i - 2000) * 0.0371; const y = (i % 97) * 0.13 - 6
      expect(sin(x)).toBeCloseTo(Math.sin(x), 11); expect(cos(x)).toBeCloseTo(Math.cos(x), 11)
      expect(atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 11); expect(hypot(x, y)).toBeCloseTo(Math.hypot(x, y), 11)
      const q = Math.abs(x) + 0.01
      expect(log(q)).toBeCloseTo(Math.log(q), 11)
      expect(pow(q, 1.15) / Math.pow(q, 1.15)).toBeCloseTo(1, 11); expect(exp(y) / Math.exp(y)).toBeCloseTo(1, 11)
    }
  })
})

describe('partida do grupo', () => {
  it('dois aparelhos com os mesmos pedidos chegam ao mesmo resultado', () => {
    const a = new Partida(abertura()); const b = new Partida(abertura())
    correr(a, 3000, b)
    expect(a.w.wave.n).toBeGreaterThan(0)
    expect(b.conta()).toBe(a.conta())
  })

  it('o retrato no meio da batalha segue idêntico', () => {
    const a = new Partida(abertura(3))
    correr(a, 1700)
    let s = retratar(a)
    for (let k = 0; !s && k < 300; k++) { correr(a, 1); s = retratar(a) }
    expect(s).toBeTruthy()
    const b = revelar(s!)
    expect(b.conta()).toBe(a.conta())
    expect(retratar(b)).toBe(s)
    for (let k = 0; k < 8; k++) { correr(a, 250, b); expect(b.conta(), `passo ${a.tick}`).toBe(a.conta()) }
    expect(a.w.stats.kills).toBeGreaterThan(5)
    console.info('retrato', (s!.length / 1024).toFixed(0), 'KB, com gzip', (gzipSync(s!).length / 1024).toFixed(0), 'KB; wave', a.w.wave.n, 'abates', a.w.stats.kills, 'obras', a.w.buildings.length, 'tropa', a.w.soldiers.length)
  })

  it('pedido adulterado não muda nada nem derruba a partida', () => {
    const a = new Partida(abertura()); const b = new Partida(abertura())
    const ruim: unknown[][] = [['obra', 'constructor', 1, 1, 0], ['obra', 'quartel', 1e9, NaN, 7], ['trocar', 'wood', 'vender', -500], ['doar', 1, { gold: -900 }], ['doar', 1, { gold: 'x' }], ['recrutar', '__proto__'], ['venderItem', { a: 1 }], ['venderItens', 'abc'], ['m', 'x', null, {}, [], 99], ['s', 88], ['toString'], ['evento', 'x'], ['fortaleza', 'nada'], ['vender', 'x'], ['caminho', 'x'], ['largarReliquia', 'x'], ['jornada', null]]
    a.passo(ruim.flatMap(r => [[0, ...r], [9, ...r]] as Pedido[])); b.passo([])
    expect(a.conta()).toBe(b.conta())
  })
})
