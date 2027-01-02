import { cellCenter, cellIndex, GRID, T_FREE, toCell, type WorldMap } from '../core/WorldMap'
import type { Building } from '../entities/Building'

const MAXB = 256
const INF = 0x3fffffff
const DX = [1, -1, 0, 0, 1, 1, -1, -1]
const DZ = [0, 0, 1, -1, 1, -1, 1, -1]

/** Campo de fluxo (Dijkstra com fila de baldes): um cálculo serve para todas as unidades. */
export class FlowField {
  readonly dist = new Int32Array(GRID * GRID).fill(INF)
  /** próxima célula no caminho até o objetivo (-1 = nenhuma) */
  readonly next = new Int32Array(GRID * GRID).fill(-1)
  private buckets: number[][] = Array.from({ length: MAXB }, () => [])

  compute(goals: number[], cost: Uint8Array, maxDist = INF) {
    const { dist, next, buckets } = this
    dist.fill(INF)
    next.fill(-1)
    let pending = 0
    for (const g of goals) {
      dist[g] = 0
      buckets[0]!.push(g)
      pending++
    }
    let d = 0
    while (pending > 0) {
      const b = buckets[d % MAXB]!
      while (b.length) {
        const k = b.pop()!
        pending--
        if (dist[k]! !== d) continue
        if (d > maxDist) continue
        const cx = k % GRID
        const cz = (k / GRID) | 0
        for (let i = 0; i < 8; i++) {
          const nx = cx + DX[i]!
          const nz = cz + DZ[i]!
          if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue
          const nk = nz * GRID + nx
          const c = cost[nk]!
          if (c === 0) continue
          let step = c
          if (i >= 4) {
            // sem cortar quinas de células sólidas ou caras
            const a = cost[cz * GRID + nx]!
            const e = cost[nz * GRID + cx]!
            if (a === 0 || e === 0 || a > 40 || e > 40) continue
            step = (c * 1.414) | 0
          }
          const nd = d + step
          if (nd < dist[nk]!) {
            dist[nk] = nd
            next[nk] = k
            buckets[nd % MAXB]!.push(nk)
            pending++
          }
        }
      }
      d++
    }
  }
}

/** Caminhos que dependem de um herói e das ordens dele. */
export class Paths {
  readonly toHero = new FlowField()
  readonly toRally = new FlowField()
  /** caminho até o atirador que o exército saiu para caçar */
  readonly toSortie = new FlowField()
  heroCell = -1
  heroT = 0
  rallyCell = -1
  sortieCell = -1
  /** caminho até o posto de cada esquadrão com ordem própria; criado só quando usado */
  squad: ({ f: FlowField; cell: number } | undefined)[] = []
}

/** Mantém custos de navegação e os campos compartilhados por exército e inimigos. */
export class Navigation {
  readonly enemyCost = new Uint8Array(GRID * GRID)
  readonly allyCost = new Uint8Array(GRID * GRID)
  /** id da construção que ocupa cada célula (0 = livre) */
  readonly occ = new Int32Array(GRID * GRID)
  readonly toCastle = new FlowField()
  /** campos do exército de cada jogador; sozinho, só o primeiro existe */
  private readonly own: Paths[] = [new Paths()]
  private me = this.own[0]!
  /** troca para os campos do jogador `i` */
  use(i: number) { this.me = this.own[i] ??= new Paths() }
  get toHero() { return this.me.toHero }
  get toSortie() { return this.me.toSortie }
  dirty = true

  constructor(readonly map: WorldMap) {}

  rebuild(buildings: Building[], castle: Building) {
    const { map, enemyCost, allyCost, occ } = this
    occ.fill(0)
    for (let k = 0; k < enemyCost.length; k++) {
      const base = map.terrain[k] !== T_FREE || map.treeCell[k] ? 0 : map.road[k] ? 10 : map.shallow && map.bed[k] ? 30 : 14
      enemyCost[k] = base
      allyCost[k] = base ? 10 : 0
    }
    for (const b of buildings) {
      if (!b.alive) continue
      const w = b.w
      const d = b.d
      // inimigos preferem contornar, mas atravessam (destruindo) se o desvio for longo
      const c = b.def.walkable ? 26 : b === castle ? 12 : Math.min(175, 70 + Math.round(b.maxHp / 45))
      for (let j = 0; j < d; j++) {
        for (let i = 0; i < w; i++) {
          const k = cellIndex(b.cx + i, b.cz + j)
          occ[k] = b.id
          enemyCost[k] = c
          if (!b.def.walkable) allyCost[k] = b.def.gate ? 10 : 0
        }
      }
    }
    const goals: number[] = []
    for (let j = 0; j < castle.d; j++) for (let i = 0; i < castle.w; i++) goals.push(cellIndex(castle.cx + i, castle.cz + j))
    this.toCastle.compute(goals, enemyCost)
    for (const o of this.own) {
      o.heroCell = o.rallyCell = o.sortieCell = -1
      for (const q of o.squad) if (q) q.cell = -1
    }
    this.dirty = false
  }

  updateHero(x: number, z: number, dt: number) {
    this.me.heroT -= dt
    if (this.me.heroT > 0) return
    this.me.heroT = 0.35
    const k = cellIndex(toCell(x), toCell(z))
    if (k === this.me.heroCell) return
    this.me.heroCell = k
    this.me.toHero.compute([k], this.allyCost, 700)
  }

  updateRally(x: number, z: number) {
    const k = cellIndex(toCell(x), toCell(z))
    if (k === this.me.rallyCell) return
    this.me.rallyCell = k
    this.me.toRally.compute([k], this.allyCost)
  }

  updateSquad(n: number, x: number, z: number) {
    const q = (this.me.squad[n] ??= { f: new FlowField(), cell: -1 })
    const k = cellIndex(toCell(x), toCell(z))
    if (k === q.cell) return
    q.cell = k
    q.f.compute([k], this.allyCost)
  }
  rally(n: number) { return (n ? this.me.squad[n]?.f : null) ?? this.me.toRally }

  updateSortie(x: number, z: number) {
    const p = this.nearestFree(x, z, 0)
    const k = cellIndex(toCell(p.x), toCell(p.z))
    if (k === this.me.sortieCell) return
    this.me.sortieCell = k
    this.me.toSortie.compute([k], this.allyCost)
  }

  /** Linha reta livre para o time (0 aliados, 1 inimigos)? */
  clearLine(x0: number, z0: number, x1: number, z1: number, team: number): boolean {
    const dx = x1 - x0
    const dz = z1 - z0
    const len = Math.sqrt(dx * dx + dz * dz)
    const n = Math.ceil(len / 0.9)
    const cost = team === 0 ? this.allyCost : this.enemyCost
    for (let i = 1; i <= n; i++) {
      const c = cost[cellIndex(toCell(x0 + (dx * i) / n), toCell(z0 + (dz * i) / n))]!
      if (c === 0 || c > 40) return false
    }
    return true
  }

  /** O exército ainda consegue sair da base se estas células forem ocupadas? */
  keepsExit(blocked: Set<number>, castle: Building): boolean {
    const seen = new Uint8Array(GRID * GRID)
    const stack: number[] = []
    for (let j = -1; j <= castle.d; j++) {
      for (let i = -1; i <= castle.w; i++) {
        const k = cellIndex(castle.cx + i, castle.cz + j)
        if (this.allyCost[k] && !blocked.has(k)) {
          stack.push(k)
          seen[k] = 1
        }
      }
    }
    const goals = new Set(this.map.spawns.slice(0, 4).map(s => cellIndex(toCell(s.x), toCell(s.z))))
    while (stack.length) {
      const k = stack.pop()!
      if (goals.has(k)) return true
      const cx = k % GRID
      const cz = (k / GRID) | 0
      for (let i = 0; i < 4; i++) {
        const nx = cx + DX[i]!
        const nz = cz + DZ[i]!
        if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue
        const nk = nz * GRID + nx
        if (seen[nk] || !this.allyCost[nk] || blocked.has(nk)) continue
        seen[nk] = 1
        stack.push(nk)
      }
    }
    return false
  }

  /** Célula livre mais próxima (para nascimento e desatolamento). */
  nearestFree(x: number, z: number, team: number): { x: number; z: number } {
    const cost = team === 0 ? this.allyCost : this.enemyCost
    const cx = toCell(x)
    const cz = toCell(z)
    for (let r = 0; r < 14; r++) {
      let best = -1
      let bd = 1e9
      for (let j = -r; j <= r; j++) {
        for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue
          const nx = cx + i
          const nz = cz + j
          if (nx < 1 || nz < 1 || nx >= GRID - 1 || nz >= GRID - 1) continue
          const k = cellIndex(nx, nz)
          const c = cost[k]!
          if (c === 0 || c > 40) continue
          const d = Math.pow(cellCenter(nx) - x, 2) + Math.pow(cellCenter(nz) - z, 2)
          if (d < bd) {
            bd = d
            best = k
          }
        }
      }
      if (best >= 0) return { x: cellCenter(best % GRID), z: cellCenter((best / GRID) | 0) }
    }
    return { x, z }
  }
}
