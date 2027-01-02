/** Utilidades matemáticas puras (sem dependência do Three.js). */

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const dist2 = (ax: number, az: number, bx: number, bz: number) => {
  const dx = ax - bx
  const dz = az - bz
  return dx * dx + dz * dz
}
export const dist = (ax: number, az: number, bx: number, bz: number) => Math.sqrt(dist2(ax, az, bx, bz))

export const wrapAngle = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}
export const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t

/** Ângulo (rotação em Y do Three) cujo "para frente" é +Z. */
export const angleTo = (dx: number, dz: number) => Math.atan2(dx, dz)

/** Relógio do número de série dos itens; no cooperativo é fixo, para todos sortearem o mesmo. */
let clock: (() => number) | null = null
export const stampWith = (f: (() => number) | null) => { clock = f }
export const stamp = () => (clock ?? Date.now)()

/** Gerador pseudoaleatório serializável (mulberry32). */
export class Rng {
  state: number
  constructor(seed: number) {
    this.state = seed >>> 0
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  range(a: number, b: number) {
    return a + (b - a) * this.next()
  }

  int(a: number, b: number) {
    return Math.floor(this.range(a, b + 1))
  }

  chance(p: number) {
    return this.next() < p
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)]!
  }

  weighted<T>(arr: readonly T[], weight: (t: T) => number): T | undefined {
    let total = 0
    for (const a of arr) total += Math.max(0, weight(a))
    if (total <= 0) return undefined
    let r = this.next() * total
    for (const a of arr) {
      r -= Math.max(0, weight(a))
      if (r <= 0) return a
    }
    return arr[arr.length - 1]
  }
}

/** Ruído de valor 2D determinístico em [0,1]. */
export function makeNoise(seed: number) {
  const hash = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  const base = (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const fx = x - xi
    const fy = y - yi
    const u = fx * fx * (3 - 2 * fx)
    const v = fy * fy * (3 - 2 * fy)
    return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v)
  }
  return (x: number, y: number, octaves = 1) => {
    let sum = 0
    let amp = 1
    let total = 0
    for (let i = 0; i < octaves; i++) {
      sum += base(x, y) * amp
      total += amp
      amp *= 0.5
      x = x * 2.03 + 17.1
      y = y * 2.03 + 9.7
    }
    return sum / total
  }
}
