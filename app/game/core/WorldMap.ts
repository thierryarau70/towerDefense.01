import { BALANCE } from '../data/balance'
import type { MapDef } from '../data/maps'
import { clamp, dist, makeNoise, Rng, smoothstep } from './math'

export const CELL = BALANCE.map.cell
export const GRID = BALANCE.map.size / CELL
export const HALF = BALANCE.map.size / 2
/** Alcance do mapa de alturas (o terreno visual ultrapassa a área jogável). */
export const EXT = HALF + 54
const HRES = 1.5
const HN = Math.round((EXT * 2) / HRES) + 1

export const T_FREE = 0
export const T_WATER = 1
export const T_ROCK = 2

export interface TreeProp { x: number; z: number; s: number; rot: number; kind: number; solid: boolean }
export interface RockProp { x: number; z: number; s: number; rot: number; kind: number }
export interface Bridge { x: number; z: number; rot: number; len: number; width: number; y: number }
export type PoiKind = 'mina' | 'lenha' | 'pedreira' | 'santuario' | 'bau' | 'acampamento' | 'veio' | 'ruina'
export interface Poi { id: number; kind: PoiKind; x: number; z: number; rot: number; name: string }

export const cellIndex = (cx: number, cz: number) => cz * GRID + cx
export const toCell = (v: number) => clamp(Math.floor((v + HALF) / CELL), 0, GRID - 1)
export const cellCenter = (c: number) => (c + 0.5) * CELL - HALF

/** Geração procedural determinística do mapa: relevo, rio, estradas, vegetação e pontos de interesse. */
export class WorldMap {
  readonly def: MapDef
  readonly heights = new Float32Array(HN * HN)
  /** T_FREE | T_WATER | T_ROCK por célula */
  readonly terrain = new Uint8Array(GRID * GRID)
  readonly road = new Uint8Array(GRID * GRID)
  /** índice da árvore sólida na célula + 1 */
  readonly treeCell = new Uint16Array(GRID * GRID)
  readonly trees: TreeProp[] = []
  readonly rocks: RockProp[] = []
  readonly bridges: Bridge[] = []
  readonly pois: Poi[] = []
  readonly spawns: { x: number; z: number }[] = []
  private noise: ReturnType<typeof makeNoise>
  private roads: { x: number; z: number }[][] = []

  constructor(def: MapDef) {
    this.def = def
    this.noise = makeNoise(def.seed)
    this.buildRoads()
    this.buildBridges()
    this.buildHeights()
    this.buildTerrain()
    this.placePois()
    this.placeProps()
    this.sealPockets()
  }

  riverZ(x: number) {
    const p = this.def.seed * 0.01
    return this.def.riverOffset + Math.sin(x * 0.032 + p) * 8 + Math.sin(x * 0.085 + p * 2) * 2.6
  }

  riverDist(x: number, z: number) {
    // aproximação perpendicular usando a inclinação local
    const dz = z - this.riverZ(x)
    const slope = (this.riverZ(x + 1) - this.riverZ(x - 1)) / 2
    return Math.abs(dz) / Math.sqrt(1 + slope * slope)
  }

  private buildRoads() {
    const p = this.def.seed
    const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
    dirs.forEach(([dx, dz], i) => {
      const pts: { x: number; z: number }[] = []
      for (let r = 6; r <= HALF + 45; r += 2) {
        const sway = Math.sin(r * 0.055 + p + i * 1.7) * 7 * smoothstep(20, 55, r)
        pts.push({ x: dx * r + dz * sway, z: dz * r + dx * sway })
      }
      this.roads.push(pts)
      const end = pts.find(q => Math.max(Math.abs(q.x), Math.abs(q.z)) > HALF - 8)!
      this.spawns.push({ x: end.x, z: end.z })
    })
    // trilha de flanco ligando a estrada leste à margem norte por uma segunda ponte
    const s = Math.sign(this.def.riverOffset) || -1
    const side: { x: number; z: number }[] = []
    for (let t = 0; t <= 1; t += 0.0125) side.push({ x: 46 + Math.sin(t * 8) * 3, z: s * (t * (HALF - 16)) })
    this.roads.push(side)
    const d = HALF - 26
    for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1], [-1, -1]] as const) this.spawns.push({ x: sx * d, z: sz * d })
  }

  roadDist(x: number, z: number) {
    let best = 1e9
    for (const road of this.roads) {
      for (let i = 1; i < road.length; i += 1) {
        const a = road[i - 1]!
        const b = road[i]!
        if (Math.abs(a.x - x) > 14 || Math.abs(a.z - z) > 14) continue
        const vx = b.x - a.x
        const vz = b.z - a.z
        const t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz), 0, 1)
        const d = dist(x, z, a.x + vx * t, a.z + vz * t)
        if (d < best) best = d
      }
    }
    return best
  }

  private buildBridges() {
    for (const road of this.roads) {
      for (let i = 1; i < road.length; i++) {
        const a = road[i - 1]!
        const b = road[i]!
        const da = a.z - this.riverZ(a.x)
        const db = b.z - this.riverZ(b.x)
        if (da * db <= 0 && Math.abs(a.x) < HALF) {
          const t = Math.abs(da) / (Math.abs(da) + Math.abs(db) || 1)
          const x = a.x + (b.x - a.x) * t
          const z = a.z + (b.z - a.z) * t
          if (this.bridges.some(q => dist(q.x, q.z, x, z) < 12)) break
          this.bridges.push({ x, z, rot: Math.atan2(b.x - a.x, b.z - a.z), len: 16, width: 7, y: 0.45 })
          break
        }
      }
    }
  }

  /** Distância com sinal até o retângulo da ponte (negativo = em cima). */
  onBridge(x: number, z: number, pad = 0): Bridge | null {
    for (const b of this.bridges) {
      const c = Math.cos(b.rot)
      const s = Math.sin(b.rot)
      const lx = (x - b.x) * c - (z - b.z) * s
      const lz = (x - b.x) * s + (z - b.z) * c
      if (Math.abs(lx) < b.width / 2 + pad && Math.abs(lz) < b.len / 2 + pad) return b
    }
    return null
  }

  private rawHeight(x: number, z: number) {
    const r = Math.sqrt(x * x + z * z)
    const n = this.noise(x * 0.022 + 50, z * 0.022 + 50, 3) - 0.5
    let h = n * 5 * smoothstep(40, 72, r)
    // montanhas na borda, abertas onde passam as estradas
    const edge = Math.max(Math.abs(x), Math.abs(z)) * 0.72 + r * 0.32
    const m = smoothstep(HALF - 16, HALF + 18, edge + (this.noise(x * 0.05, z * 0.05, 2) - 0.5) * 16)
    if (m > 0) {
      const open = smoothstep(5, 17, this.roadDist(x, z))
      const ridge = this.noise(x * 0.045 + 9, z * 0.045 + 3, 3)
      h += m * open * (9 + ridge * 27)
    }
    const rd = this.riverDist(x, z)
    if (rd < 10) {
      const t = smoothstep(2.4, 9, rd)
      h = h * t - (1 - t) * 2.3
    }
    return h
  }

  private buildHeights() {
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) this.heights[j * HN + i] = this.rawHeight(i * HRES - EXT, j * HRES - EXT)
  }

  /** Altura do terreno (sem pontes). */
  groundHeight(x: number, z: number) {
    const fx = clamp((x + EXT) / HRES, 0, HN - 1.001)
    const fz = clamp((z + EXT) / HRES, 0, HN - 1.001)
    const i = fx | 0
    const j = fz | 0
    const u = fx - i
    const v = fz - j
    const k = j * HN + i
    const h = this.heights
    return (h[k]! * (1 - u) + h[k + 1]! * u) * (1 - v) + (h[k + HN]! * (1 - u) + h[k + HN + 1]! * u) * v
  }

  /** Altura onde uma unidade pisa. */
  height(x: number, z: number) {
    if (this.riverDist(x, z) < 9) {
      const b = this.onBridge(x, z)
      if (b) return Math.max(b.y, this.groundHeight(x, z))
    }
    return this.groundHeight(x, z)
  }

  private buildTerrain() {
    for (let cz = 0; cz < GRID; cz++) {
      for (let cx = 0; cx < GRID; cx++) {
        const x = cellCenter(cx)
        const z = cellCenter(cz)
        const k = cellIndex(cx, cz)
        const rd = this.roadDist(x, z)
        this.road[k] = rd < 2.6 ? 1 : 0
        if (this.riverDist(x, z) < 3.6 && !this.onBridge(x, z, 0)) this.terrain[k] = T_WATER
        else if (this.groundHeight(x, z) > 6.5 && rd > 3) this.terrain[k] = T_ROCK
      }
    }
    // borda sólida, exceto nas estradas
    for (let i = 0; i < GRID; i++) {
      for (const [cx, cz] of [[i, 0], [i, GRID - 1], [0, i], [GRID - 1, i]] as const) {
        const k = cellIndex(cx, cz)
        if (!this.road[k]) this.terrain[k] = T_ROCK
      }
    }
  }

  /** Abre as células que uma construção de partida antiga já ocupa: a árvore ou pedra que nasceu ali sai. */
  clearFor(cx: number, cz: number, w: number, d: number) {
    for (let j = 0; j < d; j++) {
      for (let i = 0; i < w; i++) {
        const k = cellIndex(cx + i, cz + j)
        const t = this.treeCell[k]
        if (t) this.trees[t - 1]!.s = 0
        if (this.terrain[k] === T_ROCK) for (const r of this.rocks) if (Math.abs(r.x - cellCenter(cx + i)) < CELL && Math.abs(r.z - cellCenter(cz + j)) < CELL) r.s = 0
        this.treeCell[k] = 0
        this.terrain[k] = T_FREE
      }
    }
  }

  isTerrainSolid(x: number, z: number) {
    if (Math.abs(x) >= HALF - 1 || Math.abs(z) >= HALF - 1) return true
    return this.terrain[cellIndex(toCell(x), toCell(z))] !== T_FREE
  }

  private flatFree(x: number, z: number, r: number) {
    for (let a = 0; a < 8; a++) {
      const px = x + Math.cos((a * Math.PI) / 4) * r
      const pz = z + Math.sin((a * Math.PI) / 4) * r
      if (this.isTerrainSolid(px, pz) || this.riverDist(px, pz) < 5) return false
    }
    return !this.isTerrainSolid(x, z)
  }

  private placePois() {
    const rng = new Rng(this.def.seed + 77)
    let id = 1
    const place = (kind: PoiKind, name: string, rMin: number, rMax: number, gap = 17, clear = 5) => {
      for (let t = 0; t < 400; t++) {
        const a = rng.range(0, Math.PI * 2)
        const r = rng.range(rMin, rMax)
        const x = Math.cos(a) * r
        const z = Math.sin(a) * r
        if (Math.abs(x) > HALF - 14 || Math.abs(z) > HALF - 14) continue
        if (!this.flatFree(x, z, clear)) continue
        if (this.roadDist(x, z) < clear + 1.5) continue
        if (this.pois.some(p => dist(p.x, p.z, x, z) < gap)) continue
        if (this.spawns.some(p => dist(p.x, p.z, x, z) < 16)) continue
        this.pois.push({ id: id++, kind, x, z, rot: rng.range(0, 6.28), name })
        return
      }
    }
    place('veio', 'Veio de ouro', 27, 36, 14, 4)
    place('veio', 'Veio de ouro', 27, 38, 14, 4)
    place('mina', 'Mina abandonada', 46, 66)
    place('mina', 'Mina abandonada', 58, 80)
    place('lenha', 'Acampamento de lenhadores', 42, 66)
    place('pedreira', 'Pedreira antiga', 42, 72)
    place('santuario', 'Santuário das ruínas', 40, 62, 17, 6)
    place('santuario', 'Santuário das ruínas', 60, 84, 17, 6)
    place('acampamento', 'Acampamento de bandidos', 54, 78, 22, 6)
    place('acampamento', 'Acampamento de bandidos', 60, 86, 22, 6)
    for (let i = 0; i < 6; i++) place('bau', 'Baú esquecido', 34, 88, 14, 2.5)
    // terras distantes: sempre depois dos antigos, para as partidas salvas manterem os números
    const far = HALF - 18
    place('mina', 'Mina abandonada', 92, far)
    place('lenha', 'Acampamento de lenhadores', 88, far)
    place('pedreira', 'Pedreira antiga', 88, far)
    place('santuario', 'Santuário das ruínas', 96, far, 17, 6)
    for (let i = 0; i < 3; i++) place('acampamento', 'Acampamento de bandidos', 92, far, 26, 6)
    for (let i = 0; i < 8; i++) place('bau', 'Baú esquecido', 90, far + 8, 18, 2.5)
  }

  /** Bolsões cercados por árvores ou rochas viram sólidos: toda célula livre alcança o castelo. */
  private sealPockets() {
    const seen = new Uint8Array(GRID * GRID)
    const start = cellIndex(toCell(0), toCell(0))
    const stack = [start]
    seen[start] = 1
    while (stack.length) {
      const k = stack.pop()!
      const cx = k % GRID
      const cz = (k / GRID) | 0
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cx + i
        const nz = cz + j
        if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue
        const n = cellIndex(nx, nz)
        if (seen[n] || this.terrain[n] !== T_FREE || this.treeCell[n]) continue
        seen[n] = 1
        stack.push(n)
      }
    }
    for (let k = 0; k < seen.length; k++) if (!seen[k] && this.terrain[k] === T_FREE && !this.treeCell[k]) this.terrain[k] = T_ROCK
  }

  private placeProps() {
    const rng = new Rng(this.def.seed + 5)
    const forest = this.def.forest
    for (let cz = 0; cz < GRID; cz++) {
      for (let cx = 0; cx < GRID; cx++) {
        const k = cellIndex(cx, cz)
        const x = cellCenter(cx) + rng.range(-0.6, 0.6)
        const z = cellCenter(cz) + rng.range(-0.6, 0.6)
        const roll = rng.next()
        const roll2 = rng.next()
        const s = rng.range(0.8, 1.35)
        const rot = rng.range(0, 6.28)
        const kind = rng.int(0, 5)
        if (this.terrain[k] === T_WATER) continue
        const r = Math.sqrt(x * x + z * z)
        // a muralha do último nível precisa caber sem árvores no caminho
        if (r < BALANCE.map.baseRadius + 6 || Math.max(Math.abs(x), Math.abs(z)) < 42) continue
        if (this.spawns.some(p => dist(p.x, p.z, x, z) < 5)) continue
        const rd = this.roadDist(x, z)
        if (rd < 3.6 || this.riverDist(x, z) < 5.4) continue
        if (this.pois.some(p => dist(p.x, p.z, x, z) < (p.kind === 'bau' ? 3 : 7))) continue
        const h = this.groundHeight(x, z)
        if (h > 17) continue
        const f = this.noise(x * 0.036 + 200, z * 0.036 + 200, 2)
        const density = (f > 0.56 ? 0.3 : f > 0.46 ? 0.07 : 0.014) * forest * (this.terrain[k] === T_ROCK ? 0.8 : 1)
        if (roll < density) {
          const solid = this.terrain[k] === T_FREE
          this.trees.push({ x, z, s, rot, kind, solid })
          if (solid) this.treeCell[k] = this.trees.length
        } else if (roll2 < 0.011) {
          this.rocks.push({ x, z, s: s * rng.range(0.8, 1.5), rot, kind: kind % 3 })
          if (this.terrain[k] === T_FREE) this.terrain[k] = T_ROCK
        }
      }
    }
    // moldura de árvores fora da área jogável
    for (let i = 0; i < 420 * forest; i++) {
      const a = rng.range(0, 6.283)
      const r = rng.range(HALF, HALF + 42)
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      if (Math.max(Math.abs(x), Math.abs(z)) < HALF || this.roadDist(x, z) < 6 || this.riverDist(x, z) < 7) continue
      if (this.groundHeight(x, z) > 15) continue
      this.trees.push({ x, z, s: rng.range(1, 1.7), rot: rng.range(0, 6.28), kind: rng.int(0, 5), solid: false })
    }
  }
}
