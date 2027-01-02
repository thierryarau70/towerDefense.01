import { BALANCE } from '../data/balance'
import type { LandShape, MapDef } from '../data/maps'
import { clamp, dist, makeNoise, Rng, smoothstep } from './math'

export const CELL = BALANCE.map.cell
/** Lado do mapa da partida em uso. O cooperativo joga em um vale maior; quem troca é `useMap`, chamado pelo `World`. */
export let GRID = BALANCE.map.size / CELL
export let HALF = BALANCE.map.size / 2
/** Alcance do mapa de alturas (o terreno visual ultrapassa a área jogável). */
export let EXT = HALF + 54
const HRES = 1.5
let HN = Math.round((EXT * 2) / HRES) + 1
/** Passa a valer o mapa deste lado, em metros. Um processo pode ter partidas de tamanhos diferentes. */
export function useMap(size: number) {
  if (size === HALF * 2) return
  GRID = size / CELL
  HALF = size / 2
  EXT = HALF + 54
  HN = Math.round((EXT * 2) / HRES) + 1
}

export const T_FREE = 0
export const T_WATER = 1
export const T_ROCK = 2

export interface TreeProp { x: number; z: number; s: number; rot: number; kind: number; solid: boolean }
export interface RockProp { x: number; z: number; s: number; rot: number; kind: number }
export interface Bridge { x: number; z: number; rot: number; len: number; width: number; y: number; down?: boolean }
export type PoiKind = 'mina' | 'lenha' | 'pedreira' | 'santuario' | 'bau' | 'acampamento' | 'veio' | 'ruina'
  | 'vila' | 'cemiterio' | 'templo' | 'caverna' | 'observatorio' | 'fortaleza' | 'forja' | 'portal' | 'ninho' | 'altar' | 'fogueira' | 'oasis' | 'tumba'
/** `late`: acrescentado depois da versão 1; a vegetação é sorteada como se ele não existisse */
export interface Poi { id: number; kind: PoiKind; x: number; z: number; rot: number; name: string; late?: boolean }
/** Passagem sobre o rio que aparece e some: gelo, basalto ou luz. */
export interface Crossing { x: number; z: number; rot: number; len: number; width: number; cells: number[]; on: boolean }

export const cellIndex = (cx: number, cz: number) => cz * GRID + cx
export const toCell = (v: number) => clamp(Math.floor((v + HALF) / CELL), 0, GRID - 1)
export const cellCenter = (c: number) => (c + 0.5) * CELL - HALF

/** Rio: uma curva sobre um eixo que pode estar girado. */
interface River { c: number; s: number; at: (u: number) => number }
export interface Lake { x: number; z: number; r: number }

/** Geração procedural determinística do mapa: relevo, rio, estradas, vegetação e pontos de interesse. */
export class WorldMap {
  readonly def: MapDef
  readonly heights = new Float32Array(HN * HN)
  /** T_FREE | T_WATER | T_ROCK por célula */
  readonly terrain = new Uint8Array(GRID * GRID)
  readonly road = new Uint8Array(GRID * GRID)
  /** leito do rio, raso ou fundo, fora das pontes: ninguém constrói aqui */
  readonly bed = new Uint8Array(GRID * GRID)
  /** índice da árvore sólida na célula + 1 */
  readonly treeCell = new Uint16Array(GRID * GRID)
  readonly trees: TreeProp[] = []
  readonly rocks: RockProp[] = []
  readonly bridges: Bridge[] = []
  readonly pois: Poi[] = []
  readonly crossings: Crossing[] = []
  /** leito raso: dá para andar, mas segura o passo */
  readonly shallow: boolean
  readonly spawns: { x: number; z: number }[] = []
  private noise: ReturnType<typeof makeNoise>
  private roads: { x: number; z: number }[][] = []
  readonly rivers: River[]
  readonly lakes: Lake[] = []
  private hills: (Lake & { h: number })[] = []

  /** `plan`: só estradas, rios e pontes, para conferir um traçado antes de montar o resto */
  constructor(def: MapDef, plan = false) {
    this.def = def
    this.shallow = def.riverKind === 'areia' || def.riverKind === 'lodo'
    this.noise = makeNoise(def.seed)
    const p = def.seed * 0.01
    this.rivers = def.shape
      ? def.shape.rivers.map((r, i) => ({ c: Math.cos(r.turn), s: Math.sin(r.turn), at: (u: number) => r.off - r.bend * u * u + Math.sin(u * r.freq + p + i * 2) * r.amp + Math.sin(u * 0.085 + p * 2 + i) * 2.2 }))
      : [{ c: 1, s: 0, at: (x: number) => def.riverOffset + Math.sin(x * 0.032 + p) * 8 + Math.sin(x * 0.085 + p * 2) * 2.6 }]
    if (def.shape) this.buildPaths(def.shape)
    else this.buildRoads()
    this.buildBridges()
    if (plan) return
    if (def.shape) this.placeWaters(def.shape)
    this.buildHeights()
    this.buildTerrain()
    this.placePois()
    this.placeProps()
    const seen = this.sealPockets()
    if (def.shape) this.openWays(seen)
    this.placeCrossings()
  }

  /** Distância aproximada até o meio do leito. Num lago, até onde começa a margem. */
  riverDist(x: number, z: number) {
    let best = 1e9
    for (const r of this.rivers) {
      // aproximação perpendicular usando a inclinação local
      const u = x * r.c + z * r.s
      const slope = (r.at(u + 1) - r.at(u - 1)) / 2
      const d = Math.abs(z * r.c - x * r.s - r.at(u)) / Math.sqrt(1 + slope * slope)
      if (d < best) best = d
    }
    for (const l of this.lakes) best = Math.min(best, Math.max(0, dist(x, z, l.x, l.z) - l.r + 3.6))
    return best
  }

  /** Onde passa o rio principal em `x`, nos mapas de desenho original. */
  riverZ(x: number) { return this.riverPoint(0, x).z }

  /** Ponto do rio `i` a `u` metros do meio do mapa, com a direção que cruza o leito. */
  riverPoint(i: number, u: number) {
    const r = this.rivers[i]!
    const v = r.at(u)
    const slope = (r.at(u + 1) - r.at(u - 1)) / 2
    const l = Math.hypot(1, slope)
    const a = -slope / l
    const b = 1 / l
    return { x: u * r.c - v * r.s, z: u * r.s + v * r.c, nx: a * r.c - b * r.s, nz: a * r.s + b * r.c }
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

  /** Estradas de um traçado próprio: saídas deslocadas e atalhos em arco entre elas. */
  private buildPaths(s: LandShape) {
    const p = this.def.seed
    const lane = (i: number, r: number) => {
      const [dx, dz] = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[i % 4]!
      const sway = Math.sin(r * 0.05 + p + i * 1.7) * s.sway * smoothstep(20, 55, r) + s.exits[i % 4]! * smoothstep(38, HALF - 10, r)
      return { x: dx * r + dz * sway, z: dz * r + dx * sway }
    }
    for (let i = 0; i < 4; i++) {
      const pts: { x: number; z: number }[] = []
      for (let r = 6; r <= HALF + 45; r += 2) pts.push(lane(i, r))
      this.roads.push(pts)
      const end = pts.find(q => Math.max(Math.abs(q.x), Math.abs(q.z)) > HALF - 8)!
      this.spawns.push({ x: end.x, z: end.z })
    }
    for (const [i, r] of s.loops) {
      const a = lane(i, r)
      const b = lane(i + 1, r)
      const a0 = Math.atan2(a.z, a.x)
      const ra = Math.hypot(a.x, a.z)
      const rb = Math.hypot(b.x, b.z)
      let turn = Math.atan2(b.z, b.x) - a0
      while (turn < 0) turn += Math.PI * 2
      const pts: { x: number; z: number }[] = []
      for (let t = 0; t <= 1.0001; t += 0.0125) {
        const q = ra + (rb - ra) * t + Math.sin(t * Math.PI * 3 + p) * 5 * Math.sin(t * Math.PI)
        pts.push({ x: Math.cos(a0 + turn * t) * q, z: Math.sin(a0 + turn * t) * q })
      }
      this.roads.push(pts)
    }
    const d = HALF - 26
    for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1], [-1, -1]] as const) this.spawns.push({ x: sx * d, z: sz * d })
  }

  /** O traçado serve: nenhuma estrada entra na água fora de uma ponte, e o castelo e as entradas ficam longe do leito. */
  sound() {
    if (this.bridges.length < 2 || this.bridges.length > 7) return false
    if (this.bridges.some((a, i) => this.bridges.some((b, k) => k > i && dist(a.x, a.z, b.x, b.z) < 24))) return false
    for (let a = 0; a < 6.28; a += 0.2) for (const r of [0, 12, 24, 30]) if (this.riverDist(Math.cos(a) * r, Math.sin(a) * r) < 6) return false
    if (this.spawns.some(q => this.riverDist(q.x, q.z) < 9)) return false
    for (const road of this.roads) for (const q of road) if (Math.max(Math.abs(q.x), Math.abs(q.z)) < HALF && this.riverDist(q.x, q.z) < 5.6 && !this.onBridge(q.x, q.z, 0)) return false
    return true
  }

  /** Lagos e morros, longe das estradas, das entradas e do pátio. */
  private placeWaters(s: LandShape) {
    const rng = new Rng(this.def.seed + 311)
    const spot = (rMin: number, rMax: number, gap: number) => {
      for (let t = 0; t < 60; t++) {
        const a = rng.range(0, Math.PI * 2)
        const far = rng.range(58, HALF - 8)
        const r = rng.range(rMin, rMax)
        const x = Math.cos(a) * far
        const z = Math.sin(a) * far
        if (Math.max(Math.abs(x), Math.abs(z)) + r > HALF - 12 || far - r < 46) continue
        if (this.riverDist(x, z) < r + 13 || this.spawns.some(q => dist(q.x, q.z, x, z) < r + 15)) continue
        if ([...this.lakes, ...this.hills].some(q => dist(q.x, q.z, x, z) < r + q.r + 12)) continue
        let clear = this.roadDist(x, z) > gap
        for (let k = 0; k < 12 && clear; k++) clear = this.roadDist(x + Math.cos(k * 0.5236) * r, z + Math.sin(k * 0.5236) * r) > gap
        if (clear) return { x, z, r }
      }
      return null
    }
    for (let i = 0; i < s.lakes; i++) {
      const l = spot(9, 19, 7)
      if (l) this.lakes.push(l)
    }
    for (let i = 0; i < s.hills; i++) {
      const l = spot(11, 21, 5)
      if (l) this.hills.push({ ...l, h: rng.range(10, 17) })
    }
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
    const v = (r: River, q: { x: number; z: number }) => q.z * r.c - q.x * r.s - r.at(q.x * r.c + q.z * r.s)
    for (const road of this.roads) for (const river of this.rivers) {
      for (let i = 1; i < road.length; i++) {
        const a = road[i - 1]!
        const b = road[i]!
        const da = v(river, a)
        const db = v(river, b)
        if (da * db <= 0 && Math.max(Math.abs(a.x), this.def.shape ? Math.abs(a.z) : 0) < HALF) {
          const t = Math.abs(da) / (Math.abs(da) + Math.abs(db) || 1)
          const x = a.x + (b.x - a.x) * t
          const z = a.z + (b.z - a.z) * t
          if (!this.bridges.some(q => dist(q.x, q.z, x, z) < 12)) this.bridges.push({ x, z, rot: Math.atan2(b.x - a.x, b.z - a.z), len: 16, width: 7, y: 0.45 })
          // no desenho original cada estrada cruza o rio uma vez só
          if (!this.def.shape) break
        }
      }
    }
  }

  /** Distância com sinal até o retângulo da ponte (negativo = em cima). */
  onBridge(x: number, z: number, pad = 0): Bridge | null {
    for (const b of this.bridges) {
      if (b.down) continue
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
    for (const q of this.hills) {
      const d = dist(x, z, q.x, q.z)
      if (d < q.r + 5) h += q.h * smoothstep(q.r + 2, q.r * 0.45, d + (this.noise(x * 0.09 + 31, z * 0.09 + 17, 2) - 0.5) * 9) * smoothstep(4, 11, this.roadDist(x, z))
    }
    const rd = this.riverDist(x, z)
    if (rd < 10) {
      const t = smoothstep(2.4, 9, rd)
      h = h * t - (1 - t) * (this.shallow ? 1.15 : 2.3)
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
      if (this.onCrossing(x, z)) return Math.max(-0.35, this.groundHeight(x, z))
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
        if (this.riverDist(x, z) < 3.6 && !this.onBridge(x, z, 0)) this.bed[k] = 1
        if (this.bed[k] && !this.shallow) this.terrain[k] = T_WATER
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
    let late = false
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
        this.pois.push({ id: id++, kind, x, z, rot: rng.range(0, 6.28), name, ...(late ? { late } : {}) })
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
    // versão 2.0: também no fim da fila, pelo mesmo motivo
    late = true
    place('vila', 'Vila do Moinho', 50, 84, 20, 7)
    place('vila', 'Vila da Colina', 90, far, 20, 7)
    place('forja', 'Forja abandonada', 46, 92, 17, 6)
    place('altar', 'Altar profano', 54, far, 17, 5)
    place('observatorio', 'Observatório em ruínas', 58, far, 18, 6)
    place('templo', 'Templo esquecido', 60, far, 18, 7)
    place('cemiterio', 'Cemitério antigo', 60, far, 18, 7)
    place('caverna', 'Caverna funda', 62, far, 18, 6)
    place('caverna', 'Caverna funda', 92, far, 18, 6)
    place('ninho', 'Toca de lobos', 78, far, 20, 6)
    place('portal', 'Portal rubro', 92, far, 22, 6)
    place('fortaleza', 'Forte Carmesim', 88, far, 26, 8)
    place('fortaleza', 'Forte das Cinzas', 88, far, 26, 8)
    for (const [kind, name, n] of this.def.land.extra) for (let i = 0; i < n; i++) place(kind, name, 44, far, 16, 5)
    // vale ampliado do cooperativo: a terra nova também tem o que explorar
    const old = BALANCE.map.size / 2 - 18
    for (let k = Math.round((HALF * 2 - BALANCE.map.size) / 50); k > 0; k--) {
      place('mina', 'Mina abandonada', old, far)
      place(k % 2 ? 'lenha' : 'pedreira', k % 2 ? 'Acampamento de lenhadores' : 'Pedreira antiga', old, far)
      place('acampamento', 'Acampamento de bandidos', old, far, 26, 6)
      for (let i = 0; i < 3; i++) place('bau', 'Baú esquecido', old, far + 8, 18, 2.5)
      if (k % 2) place('santuario', 'Santuário das ruínas', old, far, 17, 6)
      if (k % 3 === 1) place('caverna', 'Caverna funda', old, far, 18, 6)
      if (k % 3 === 2) place('vila', 'Vila da Fronteira', old, far, 20, 7)
    }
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
    return seen
  }

  /** Traçado próprio: entradas fechadas vão para o chão aberto mais próximo, e um local cercado ganha uma picada até ele. */
  private openWays(seen: Uint8Array) {
    /** sem água no caminho em linha reta */
    const dry = (x: number, z: number, at: number) => {
      const n = Math.hypot(cellCenter(at % GRID) - x, cellCenter((at / GRID) | 0) - z)
      for (let d = 0; d < n; d += 1) if (this.terrain[cellIndex(toCell(x + ((cellCenter(at % GRID) - x) * d) / n), toCell(z + ((cellCenter((at / GRID) | 0) - z) * d) / n))] === T_WATER) return false
      return true
    }
    const nearest = (x: number, z: number, land = false) => {
      const cx = toCell(x)
      const cz = toCell(z)
      let at = -1
      let best = 1e9
      for (let j = Math.max(0, cz - 30); j < Math.min(GRID, cz + 31); j++) for (let i = Math.max(0, cx - 30); i < Math.min(GRID, cx + 31); i++) {
        const d = Math.pow(i - cx, 2) + Math.pow(j - cz, 2)
        if (d < best && seen[cellIndex(i, j)] && (!land || dry(x, z, cellIndex(i, j)))) { best = d; at = cellIndex(i, j) }
      }
      return { at, d: Math.sqrt(best) }
    }
    for (const q of this.spawns) {
      const n = nearest(q.x, q.z)
      if (n.at < 0 || n.d < 1) continue
      q.x = cellCenter(n.at % GRID)
      q.z = cellCenter((n.at / GRID) | 0)
    }
    for (const q of this.pois) {
      const n = nearest(q.x, q.z, true)
      if (n.at < 0 || n.d < 2) continue
      const tx = cellCenter(n.at % GRID)
      const tz = cellCenter((n.at / GRID) | 0)
      for (let t = 0; t <= 1; t += 0.5 / n.d) {
        const cx = toCell(q.x + (tx - q.x) * t)
        const cz = toCell(q.z + (tz - q.z) * t)
        for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (this.terrain[cellIndex(cx + i, cz + j)] !== T_WATER) this.clearFor(cx + i, cz + j, 1, 1)
      }
    }
  }

  /** Três travessias do rio longe das pontes, nos territórios em que o leito abre e fecha. */
  private placeCrossings() {
    const kind = this.def.riverKind
    if (kind !== 'gelo' && kind !== 'lava' && kind !== 'nuvem') return
    for (const want of [-96, 0, 96]) {
      for (let i = 0; i < 40; i++) {
        const u = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2 + 1
        const { x, z, nx, nz } = this.riverPoint(0, u)
        if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 12 || this.bridges.some(b => dist(b.x, b.z, x, z) < 20)) continue
        // as duas margens precisam ser chão livre, senão a travessia não leva a lugar nenhum
        const open = (d: number) => { const k = cellIndex(toCell(x + nx * d), toCell(z + nz * d)); return this.terrain[k] === T_FREE && !this.treeCell[k] }
        if (!open(7) || !open(-7) || !open(5.4) || !open(-5.4)) continue
        const c: Crossing = { x, z, rot: Math.atan2(nx, nz), len: 11, width: 8, cells: [], on: false }
        for (let k = 0; k < this.terrain.length; k++) if (this.terrain[k] === T_WATER && this.inCrossing(c, cellCenter(k % GRID), cellCenter((k / GRID) | 0), 0.2)) c.cells.push(k)
        if (c.cells.length) this.crossings.push(c)
        break
      }
    }
  }

  inCrossing(c: Crossing, x: number, z: number, pad = 0) {
    const s = Math.sin(c.rot)
    const k = Math.cos(c.rot)
    const lx = (x - c.x) * k - (z - c.z) * s
    const lz = (x - c.x) * s + (z - c.z) * k
    return Math.abs(lx) < c.width / 2 + pad && Math.abs(lz) < c.len / 2 + pad
  }

  onCrossing(x: number, z: number) {
    for (const c of this.crossings) if (c.on && this.inCrossing(c, x, z)) return c
    return null
  }

  setCrossing(c: Crossing, on: boolean) {
    c.on = on
    for (const k of c.cells) this.terrain[k] = on ? T_FREE : T_WATER
  }

  /** Derruba ou reergue uma ponte. Devolve falso se a queda isolaria alguma entrada do castelo. */
  setBridge(i: number, down: boolean): boolean {
    const b = this.bridges[i]
    if (!b || !!b.down === down) return false
    if (!down) b.down = false
    const cells: number[] = []
    for (let k = 0; k < this.terrain.length; k++) {
      const x = cellCenter(k % GRID)
      const z = cellCenter((k / GRID) | 0)
      if (Math.abs(x - b.x) > 14 || Math.abs(z - b.z) > 14 || this.riverDist(x, z) >= 3.6) continue
      const c = Math.cos(b.rot)
      const s = Math.sin(b.rot)
      if (Math.abs((x - b.x) * c - (z - b.z) * s) < b.width / 2 && Math.abs((x - b.x) * s + (z - b.z) * c) < b.len / 2) cells.push(k)
    }
    for (const k of cells) this.terrain[k] = down ? T_WATER : T_FREE
    if (down) {
      b.down = true
      if (!this.linked()) {
        b.down = false
        for (const k of cells) this.terrain[k] = T_FREE
        return false
      }
    }
    return true
  }

  /** Toda entrada da horda alcança o castelo pelo chão? */
  linked() {
    const seen = new Uint8Array(GRID * GRID)
    const stack = [cellIndex(toCell(0), toCell(0))]
    seen[stack[0]!] = 1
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
    return this.spawns.every(p => {
      const cx = toCell(p.x)
      const cz = toCell(p.z)
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (seen[cellIndex(Math.min(GRID - 1, Math.max(0, cx + i)), Math.min(GRID - 1, Math.max(0, cz + j)))]) return true
      return false
    })
  }

  private placeProps() {
    const rng = new Rng(this.def.seed + 5)
    const forest = this.def.forest
    const wood = this.def.shape?.wood ?? { size: 0.036, cut: 0.56, thick: 0.3 }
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
        const near = (late: boolean) => this.pois.some(p => !!p.late === late && dist(p.x, p.z, x, z) < (p.kind === 'bau' ? 3 : 7))
        if (near(false)) continue
        const keep = !near(true)
        const h = this.groundHeight(x, z)
        if (h > 17) continue
        const f = this.noise(x * wood.size + 200, z * wood.size + 200, 2)
        const density = (f > wood.cut ? wood.thick : f > wood.cut - 0.1 ? 0.07 : 0.014) * forest * (this.terrain[k] === T_ROCK ? 0.8 : 1)
        if (roll < density) {
          const solid = this.terrain[k] === T_FREE
          if (keep) this.trees.push({ x, z, s, rot, kind, solid })
          if (keep && solid) this.treeCell[k] = this.trees.length
        } else if (roll2 < 0.011) {
          const size = s * rng.range(0.8, 1.5)
          if (keep) this.rocks.push({ x, z, s: size, rot, kind: kind % 3 })
          if (keep && this.terrain[k] === T_FREE) this.terrain[k] = T_ROCK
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
