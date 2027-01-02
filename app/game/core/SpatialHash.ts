import type { Actor } from '../entities/Actor'
import { HALF } from './WorldMap'

const SIZE = 4

/** Hash espacial reconstruído a cada passo: consultas de vizinhança em O(k). */
export class SpatialHash {
  private readonly off = HALF + 20
  private readonly n = Math.ceil((HALF * 2 + 40) / SIZE)
  private head = new Int32Array(this.n * this.n).fill(-1)
  private next = new Int32Array(1024)
  private items: Actor[] = []

  private cell(v: number) {
    const c = ((v + this.off) / SIZE) | 0
    return c < 0 ? 0 : c >= this.n ? this.n - 1 : c
  }

  clear() {
    this.head.fill(-1)
    this.items.length = 0
  }

  insert(a: Actor) {
    const i = this.items.length
    if (i >= this.next.length) {
      const n = new Int32Array(this.next.length * 2)
      n.set(this.next)
      this.next = n
    }
    const k = this.cell(a.z) * this.n + this.cell(a.x)
    this.items.push(a)
    this.next[i] = this.head[k]!
    this.head[k] = i
  }

  /** Preenche `out` com atores do time cujo corpo toca o círculo. team = -1 aceita ambos. */
  query(x: number, z: number, r: number, team: number, out: Actor[]): number {
    out.length = 0
    const pad = r + 2.6
    const x0 = this.cell(x - pad)
    const x1 = this.cell(x + pad)
    const z0 = this.cell(z - pad)
    const z1 = this.cell(z + pad)
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        let i = this.head[cz * this.n + cx]!
        while (i !== -1) {
          const a = this.items[i]!
          i = this.next[i]!
          if (!a.alive || (team >= 0 && a.team !== team)) continue
          const dx = a.x - x
          const dz = a.z - z
          const rr = r + a.radius
          if (dx * dx + dz * dz <= rr * rr) out.push(a)
        }
      }
    }
    return out.length
  }

  nearest(x: number, z: number, r: number, team: number, filter?: (a: Actor) => boolean): Actor | null {
    let best: Actor | null = null
    let bd = r * r
    const x0 = this.cell(x - r)
    const x1 = this.cell(x + r)
    const z0 = this.cell(z - r)
    const z1 = this.cell(z + r)
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        let i = this.head[cz * this.n + cx]!
        while (i !== -1) {
          const a = this.items[i]!
          i = this.next[i]!
          if (!a.alive || a.team !== team) continue
          const dx = a.x - x
          const dz = a.z - z
          const d = dx * dx + dz * dz
          if (d < bd && (!filter || filter(a))) {
            bd = d
            best = a
          }
        }
      }
    }
    return best
  }
}
