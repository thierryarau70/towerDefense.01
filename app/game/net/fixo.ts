/**
 * Contas que dão o mesmo número em qualquer navegador. O padrão só garante soma, produto, divisão e raiz: seno, potência e
 * companhia mudam no último dígito de um motor para outro, e numa partida calculada em vários aparelhos isso vira duas partidas
 * diferentes. Aqui tudo é feito só das operações garantidas. Vale apenas no cooperativo; o solo segue com as do aparelho.
 */
import { stampWith } from '../core/math'

const H = Math.PI / 2
const H1 = 1.5707963267341256
const H2 = 6.077100506506192e-11
const LN2 = 0.6931471805599453
const sinK = (x: number) => { const z = x * x; return x + x * z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z / 6227020800))))) }
const cosK = (x: number) => { const z = x * x; return 1 + z * (-0.5 + z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z / 479001600))))) }
function turn(x: number, k: number) {
  if (!Number.isFinite(x)) return NaN
  const n = Math.round(x / H)
  const r = x - n * H1 - n * H2
  const q = (((n + k) % 4) + 4) % 4
  return q === 0 ? sinK(r) : q === 1 ? cosK(r) : q === 2 ? -sinK(r) : -cosK(r)
}
export const sin = (x: number) => turn(x, 0)
export const cos = (x: number) => turn(x, 1)
export const tan = (x: number) => sin(x) / cos(x)

export function atan(x: number): number {
  if (x !== x) return NaN
  if (x < 0) return -atan(-x)
  if (x > 1) return H - atan(1 / x)
  // metade do ângulo, duas vezes: a série fecha em poucos termos
  let y = x
  let m = 1
  for (let i = 0; i < 2; i++) { y = y / (1 + Math.sqrt(1 + y * y)); m *= 2 }
  const z = y * y
  let s = 0
  for (let n = 21; n > 0; n -= 2) s = (n % 4 === 1 ? 1 : -1) / n + z * s
  return m * y * s
}
export function atan2(y: number, x: number): number {
  if (y !== y || x !== x) return NaN
  if (!y) return x > 0 || Object.is(x, 0) ? y : Object.is(y, -0) ? -Math.PI : Math.PI
  if (!x) return y > 0 ? H : -H
  const a = atan(Math.abs(y / x))
  const b = x > 0 ? a : Math.PI - a
  return y > 0 ? b : -b
}

const two = (n: number) => { let v = 1; let b = n < 0 ? 0.5 : 2; for (let k = Math.abs(n); k > 0; k = Math.floor(k / 2)) { if (k % 2) v *= b; b *= b } return v }
export function exp(x: number): number {
  if (x !== x) return NaN
  if (x > 709.7) return Infinity
  if (x < -745) return 0
  const n = Math.round(x / LN2)
  const r = x - n * LN2
  let s = 1
  for (let k = 18; k > 0; k--) s = 1 + (r * s) / k
  return s * two(n)
}
export function log(x: number): number {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN
  if (x === Infinity) return x
  let n = 0
  while (x > 1.5) { x /= 2; n++ }
  while (x < 0.75) { x *= 2; n-- }
  const t = (x - 1) / (x + 1)
  const z = t * t
  let s = 0
  for (let k = 29; k > 0; k -= 2) s = 1 / k + z * s
  return 2 * t * s + n * LN2
}
export function pow(x: number, y: number): number {
  if (y === 0) return 1
  if (x !== x || y !== y) return NaN
  if (Number.isInteger(y) && Math.abs(y) <= 1024) { let v = 1; let b = x; for (let k = Math.abs(y); k > 0; k = Math.floor(k / 2)) { if (k % 2) v *= b; b *= b } return y < 0 ? 1 / v : v }
  if (x === 0) return y > 0 ? 0 : Infinity
  return x < 0 ? NaN : exp(y * log(x))
}
export function hypot(...v: number[]): number { let s = 0; for (const a of v) s += a * a; return Math.sqrt(s) }

const MINE = { sin, cos, tan, atan, atan2, exp, log, pow, hypot }
type Fn = keyof typeof MINE
let old: Record<Fn, (...a: number[]) => number> | null = null
/** Liga as contas iguais para todos. Fica ligado enquanto durar a partida: trocar a cada passo faria o navegador recompilar tudo. */
export function fixed(on: boolean) {
  if (on === !!old) return
  const m = Math as unknown as Record<Fn, (...a: number[]) => number>
  if (on) {
    old = {} as Record<Fn, (...a: number[]) => number>
    for (const k of Object.keys(MINE) as Fn[]) { old[k] = m[k]; m[k] = MINE[k] as (...a: number[]) => number }
  } else {
    for (const k of Object.keys(MINE) as Fn[]) m[k] = old![k]
    old = null
  }
  // o número de série dos itens não pode depender do relógio do aparelho
  stampWith(on ? () => 0 : null)
}
