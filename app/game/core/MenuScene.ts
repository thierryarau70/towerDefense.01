import { Building } from '../entities/Building'
import { Worker } from '../entities/Worker'
import type { EquipSlot, Item } from '../data/equipment'
import type { SpecId } from '../data/specs'
import type { BuildingId, ClassId } from '../data/types'
import type { Unit } from '../entities/Unit'
import { createCastleRing, ringBounds, snap } from '../systems/ConstructionSystem'
import { clamp, lerp, lerpAngle, smoothstep } from './math'
import { World } from './World'
import { CELL, HALF } from './WorldMap'

export type MenuClock = 'auto' | 'dia' | 'tarde' | 'noite'
/** O que a tela inicial mostra: sempre tirado da conta de quem joga. */
export interface MenuLook {
  map: string
  clock: MenuClock
  castle: number
  hero: { cls: ClassId; level: number; spec: SpecId | null; evos?: string[]; gear: Partial<Record<EquipSlot, Item>> }
}
export interface Shot { x: number; y: number; z: number; dist: number; yaw: number; pitch: number }
interface Take { id: string; dur: number; at: (t: number, aspect: number) => Shot }

export const CLOCKS: Record<Exclude<MenuClock, 'auto'>, number> = { dia: 0.3, tarde: 0.5, noite: 0.72 }
/** No automático, o céu do menu segue a hora do aparelho. */
export const menuClock = (c: MenuClock, hour: number) => CLOCKS[c === 'auto' ? (hour >= 19 || hour < 6 ? 'noite' : hour >= 16 || hour < 8 ? 'tarde' : 'dia') : c]

const GLIDE = 3.2
/** quanto o assunto sai do centro para não ficar atrás dos botões (no celular deitado eles ocupam mais de metade) */
const side = (aspect: number) => (aspect < 1 ? 0 : aspect > 1.95 ? 0.36 : 0.2)
/** Construções do pátio, em metros a partir do centro; só as que o castelo da conta já teria erguido. */
const YARD: [BuildingId, number, number, number][] = [['mercado', 14, 9, 1], ['quartel', 14, -9, 1], ['ferreiro', -14, 9, 2], ['templo', -14, -9, 3], ['torre_magica', -25, 1, 5], ['torre_canhao', 25, 1, 5]]

/** Cena viva do menu: o maior castelo da conta, o herói atual, patrulhas, ferreiro, comércio e a câmera que passeia. */
export class MenuScene {
  readonly world: World
  t = 0
  clock: number
  /** câmera parada no plano geral */
  still = false
  /** troca de plano sem deslizar */
  cut = false
  /** plano em que a câmera está */
  take = 0
  private takeT = 0
  private from: Shot | null = null
  private now: Shot | null = null
  private folk: { s: Unit; path: [number, number][]; d: number; v: number; wait: number }[] = []
  private smith: { w: Worker; t: number } | null = null
  private takes: Take[] = []
  private guards: Unit[] = []
  private inner: number
  private outer: number
  cart: { x: number; z: number; rot: number } | null = null

  /** `onHit`: martelada do ferreiro, para a faísca e o som */
  constructor(readonly look: MenuLook, hour: number, private readonly onHit: (x: number, z: number) => void = () => {}) {
    const L = clamp(Math.round(look.castle) || 1, 1, 10)
    const w = this.world = new World({ cls: look.hero.cls, map: look.map, seed: 4, legacy: {}, loadout: look.hero.gear })
    this.clock = menuClock(look.clock, hour)
    w.time = 1
    // o traçado cresce até o nível 5; daí em diante a mesma muralha só fica mais forte
    w.castle.level = Math.min(L, 5)
    createCastleRing(w)
    if (L > 5) {
      w.castle.level = L
      createCastleRing(w)
    }
    const b0 = ringBounds(w)
    const edge = Math.min(HALF - b0.x0 * CELL, (b0.x1 + 1) * CELL - HALF, HALF - b0.z0 * CELL, (b0.z1 + 1) * CELL - HALF)
    const lv = Math.min(5, Math.ceil(L / 2) + 1)
    const put = (type: BuildingId, x: number, z: number) => {
      const s = snap(type, 0, x, z)
      const b = new Building(type, s.cx, s.cz, 0)
      const k = Math.max(b.hw, b.hd)
      // em outros mapas um rio ou a própria muralha pode ocupar o lugar: aí a obra não aparece
      for (let i = -k; i <= k; i += CELL) for (let j = -k; j <= k; j += CELL) if (w.map.riverDist(b.x + i, b.z + j) < 5) return null
      if (w.buildings.some(q => Math.abs(q.x - b.x) < q.hw + b.hw - 0.1 && Math.abs(q.z - b.z) < q.hd + b.hd - 0.1)) return null
      b.level = lv
      w.addBuilding(b)
      return b
    }
    const made = new Map<BuildingId, Building>()
    for (const [t, x, z, from] of YARD) if (L >= from) { const b = put(t, x, z); if (b) made.set(t, b) }
    if (L >= 2) for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) put('torre_arqueiros', x * (edge - 3.5), z * (edge - 3.5))
    for (const b of w.buildings) b.buildT = 0
    const h = w.hero
    h.level = look.hero.level
    w.spec = look.hero.spec
    w.evos = [...(look.hero.evos ?? [])]
    w.recalc()
    h.hp = h.maxHp
    const front = w.castle.hd + 3
    h.setPos(w.castle.x + 1, w.castle.z + front)
    h.rot = h.prot = -0.3
    w.soldiers = []
    this.outer = edge + 3.5
    // entre o pátio e a muralha; castelo pequeno não tem folga, e todos marcham por fora
    this.inner = edge >= 25 ? Math.min(20.5, edge - 7.2) : this.outer + 4
    const kinds = ['cavaleiro', 'guarda', 'espadachim', 'lanceiro', 'montado', 'arqueiro'] as const
    const poor = ['recruta', 'espadachim', 'arqueiro', 'recruta', 'lanceiro', 'arqueiro'] as const
    const n = Math.min(26, 6 + L * 4)
    for (let i = 0; i < n; i++) {
      const s = w.addSoldier(L < 3 ? poor[i % 6]! : kinds[i % 6 === 4 && i > 12 ? 1 : i % 6]!, 0, 0)
      s.slot = i
      s.spawnAnim = 0
      if (L >= 6 && i % 6 === 0) s.rank = 3
      this.guards.push(s)
    }
    const person = (look: string, path: [number, number][], v: number, d = 0) => {
      const s = w.addSoldier('recruta', path[0]![0], path[0]![1])
      s.look = look
      s.spawnAnim = 0
      this.folk.push({ s, path, d, v, wait: 0 })
    }
    const market = made.get('mercado')
    const smith = made.get('ferreiro')
    const gate = edge + 2
    if (market) {
      const mz = market.z + market.hd + 1.6
      person('mercador', [[market.x - 1, mz]], 0)
      person('aldea', [[market.x - 1, mz + 1.7], [6, mz + 1.7], [6, gate], [6, gate + 16]], 1.5)
      person('aldeao', [[market.x + 1.2, mz + 1.4], [7.5, mz + 1.4], [7.5, gate], [7.5, gate + 22]], 1.35, 24)
      person('aldeao', [[-4, gate + 20], [-4, 17.5], [-12, 17.5]], 1.45, 9)
      this.cart = { x: market.x + 6.4, z: mz - 2.2, rot: 0.2 }
    }
    if (smith) {
      const k = new Worker()
      k.x = k.px = smith.x + 1.2
      k.z = k.pz = smith.z + smith.hd + 1.1
      k.rot = k.prot = Math.PI
      w.builders.push(k)
      this.smith = { w: k, t: 0 }
      person('aldeao', [[smith.x - 1.2, k.z + 1.5]], 0)
    }
    const wide: Take = { id: 'reino', dur: 20, at: (t, aspect) => {
      const a = 0.36 + t * 0.045
      const dist = (aspect < 1 ? 66 : 46) * (0.72 + 0.28 * Math.min(1, edge / 30))
      const off = aspect > 1.95 ? dist * 0.26 : 0
      return { x: -Math.cos(a) * off, y: aspect < 1 ? -4 : 8, z: Math.sin(a) * off, dist, yaw: a, pitch: 0.38 }
    } }
    // o herói e as oficinas ficam à direita dos botões; em pé, acima deles
    const south = (b0.z1 + 1) * CELL - HALF
    const east = (b0.x1 + 1) * CELL - HALF
    const walled = (x: number, z: number, a: number, d: number) => z < south && (z + Math.cos(a) * d > south - 3 || x + Math.sin(a) * d > east - 3)
    const near = (id: string, x: number, y: number, z: number, dist: number, want: number, pitch: number, pan = 0.035): Take => ({ id, dur: 11, at: (t, aspect) => {
      const tall = aspect < 1
      const d = tall ? dist * 1.35 : dist
      const off = side(aspect) * d
      // gira em volta do assunto até a muralha não ficar na frente
      let yaw = want
      for (let k = 1; k < 20; k++) {
        const clear = [-0.2, 0.2].every(q => !walled(x - Math.cos(yaw + q) * off, z + Math.sin(yaw + q) * off, yaw + q, d))
        if (clear) break
        yaw = want + Math.ceil(k / 2) * 0.13 * (k % 2 ? 1 : -1)
      }
      const a = yaw + (t - 5.5) * pan
      return { x: x - Math.cos(a) * off, y: y - (tall ? d * 0.2 : 0), z: z + Math.sin(a) * off, dist: d, yaw: a, pitch: walled(x, z, a, d) ? Math.max(pitch, 0.62) : pitch }
    } })
    this.takes = [wide, near('heroi', h.x, 1.35, h.z, 7.6, -0.45, 0.13)]
    if (smith) this.takes.push(near('ferreiro', smith.x + 0.6, 1.5, smith.z + smith.hd + 1, 11, 0.55, 0.3))
    // acompanha um esquadrão por fora, com o castelo ao fundo
    this.takes.push({ id: 'patrulha', dur: 12, at: (_t, aspect) => {
      const tall = aspect < 1
      const q = this.guards[2]!
      const a = Math.atan2(q.x, q.z) + 0.25
      const d = tall ? 20 : 15
      const off = side(aspect) * d
      const x = q.x - Math.cos(a) * off
      const z = q.z + Math.sin(a) * off
      // perto da muralha a câmera sobe e olha por cima dela
      const cx = x + Math.sin(a) * d
      const cz = z + Math.cos(a) * d
      const over = this.inner < edge ? Math.max(cz - south, cx - east, HALF * -1 + b0.z0 * CELL - cz, HALF * -1 + b0.x0 * CELL - cx) : -99
      return { x, y: tall ? -2 : 2, z, dist: d, yaw: a, pitch: lerp(tall ? 0.38 : 0.24, 0.85, smoothstep(-5, 0, over)) }
    } })
    if (market) this.takes.push(near('mercado', market.x, 1.4, market.z + market.hd + 2.4, 13, 0.4, 0.3))
    this.step(0)
  }

  get name() { return this.takes[this.take]!.id }

  /** Vai já para o plano seguinte. */
  next() {
    this.from = this.cut ? null : this.now
    this.take = (this.take + 1) % this.takes.length
    this.takeT = 0
  }

  /** Um passo de 1/30 s. */
  step(dt: number) {
    this.t += dt
    this.takeT += dt
    if (this.still) { if (this.take) { this.from = this.now; this.take = 0; this.takeT = 0 } } else if (this.takeT > this.takes[this.take]!.dur) this.next()
    for (const s of this.guards) this.patrol(s, dt)
    for (const f of this.folk) this.walk(f, dt)
    const k = this.smith
    if (k) {
      k.w.pswing = k.w.swing
      k.t += dt
      // três marteladas, uma pausa para olhar a peça
      const c = k.t % 4.4
      const q = c < 3 ? c % 1 : 1
      const was = k.w.swing
      k.w.swing = q < 0.62 ? 1 - q / 0.62 : 0
      if (was > 0.6 && k.w.swing <= 0.6 && k.w.swing > 0) this.onHit(k.w.x, k.w.z - 0.9)
    }
  }

  private place(s: Unit, x: number, z: number, rot: number, dt: number, move: number, pace: number) {
    s.px = s.x; s.pz = s.z; s.prot = s.rot; s.pwalk = s.walk; s.pmove = s.move
    s.x = x; s.z = z
    s.rot = lerpAngle(s.rot, rot, dt ? Math.min(1, dt * 7) : 1)
    if (!dt) s.setPos(x, z)
    s.move = move
    s.walk += dt * pace
  }

  private patrol(s: Unit, dt: number) {
    const squad = Math.floor(s.slot / 6)
    const inner = squad % 2 === 0
    const r = inner ? this.inner + (s.slot % 2) * 1.4 : this.outer + (s.slot % 2) * 1.5
    const side = r * 2
    const d = this.t * (inner ? 1.7 : -1.5) + squad * 34 - Math.floor((s.slot % 6) / 2) * 1.9
    const q = ((d % (side * 4)) + side * 4) % (side * 4)
    const k = Math.floor(q / side)
    const u = q - k * side - r
    const [x, z, a] = k === 0 ? [u, r, Math.PI / 2] : k === 1 ? [r, -u, Math.PI] : k === 2 ? [-u, -r, -Math.PI / 2] : [-r, u, 0]
    this.place(s, x, z, inner ? a : a + Math.PI, dt, 0.45, 4.6)
  }

  /** Vai e volta pelo caminho, com uma parada em cada ponta. */
  private walk(f: MenuScene['folk'][number], dt: number) {
    const { s, path } = f
    if (path.length < 2) return this.place(s, path[0]![0], path[0]![1], s.look === 'mercador' ? 0 : Math.PI, dt, 0, 1)
    const len = path.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1]), 0)
    if (f.wait > 0) { f.wait -= dt; return this.place(s, s.x, s.z, s.rot, dt, 0, 1) }
    const was = f.d
    f.d = (f.d + dt * f.v) % (len * 2)
    if (Math.floor(was / len) !== Math.floor(f.d / len)) f.wait = 3.5
    const back = f.d > len
    let q = back ? len * 2 - f.d : f.d
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1]!
      const [bx, bz] = path[i]!
      const l = Math.hypot(bx - ax, bz - az)
      if (q > l && i < path.length - 1) { q -= l; continue }
      const k = Math.min(1, q / l)
      const a = Math.atan2(bx - ax, bz - az)
      return this.place(s, lerp(ax, bx, k), lerp(az, bz, k), back ? a + Math.PI : a, dt, 0.42, 4.4)
    }
  }

  /** Enquadramento no instante atual, deslizando do plano anterior. */
  shot(aspect: number): Shot {
    const g = this.takes[this.take]!.at(this.take === 0 ? this.t : this.takeT, aspect)
    const k = this.from ? smoothstep(0, GLIDE, this.takeT) : 1
    if (k >= 1) this.from = null
    const f = this.from
    const arc = Math.sin(k * Math.PI)
    return this.now = f
      ? { x: lerp(f.x, g.x, k), y: lerp(f.y, g.y, k) + arc * 1.5, z: lerp(f.z, g.z, k), dist: lerp(f.dist, g.dist, k) + arc * 5, yaw: lerpAngle(f.yaw, g.yaw, k), pitch: lerp(f.pitch, g.pitch, k) + arc * 0.14 }
      : g
  }
}
