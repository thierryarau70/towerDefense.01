import * as THREE from 'three'
import type { World } from '../core/World'
import { lerpAngle } from '../core/math'
import { CELL, GRID, HALF } from '../core/WorldMap'
import type { FortId } from '../data/fortress'
import type { BuildingId } from '../data/types'
import { Building, footprint } from '../entities/Building'
import { InstancedBatch } from './InstancedBatch'
import type { MaterialSet } from './materials'
import { MeshBuilder } from './MeshBuilder'
import { buildBuilding, tierOf } from './models/buildings'
import type { ParticleManager } from './ParticleManager'
import type { QualityDef } from './quality'

const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler(0, 0, 0, 'YXZ')
const P = new THREE.Vector3()
const S = new THREE.Vector3()
const isWall = (t: BuildingId) => t === 'muralha' || t === 'barricada'

function scaffold(): THREE.BufferGeometry {
  const b = new MeshBuilder(true)
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.05, 0.06, 1, 5, { c: '#8a6a43', p: [x, 0.5, z] })
  for (const y of [0.35, 0.72]) {
    for (const s of [1, -1]) {
      b.box(2.1, 0.03, 0.07, { c: '#a07d50', p: [0, y, s] })
      b.box(0.07, 0.03, 2.1, { c: '#a07d50', p: [s, y, 0] })
    }
    b.box(2, 0.02, 0.35, { c: '#b89462', p: [0, y + 0.02, 1.12] })
  }
  for (const s of [1, -1]) b.box(0.04, 1.1, 0.04, { c: '#8a6a43', p: [0, 0.5, s], r: [0, 0, 0.9 * s] })
  return b.build()
}

export class BuildingRenderer {
  private batches = new Map<string, InstancedBatch>()
  private scaf: InstancedBatch
  private falling: { key: string; b: Building; t: number; rot: number }[] = []
  private wallCells = new Set<number>()
  private wallVersion = -1
  private fort: FortId | null = null
  /** ângulo desenhado de cada torreta: persegue a mira em vez de saltar */
  private turrets = new Map<number, number>()
  private fired = new Map<number, number>()

  constructor(private parent: THREE.Object3D, private mats: MaterialSet, private q: QualityDef, private fx: ParticleManager) {
    this.scaf = new InstancedBatch(scaffold(), mats.building, mats.buildingDepth, 8, false, parent)
  }

  private batch(type: BuildingId, tier: number, post: boolean): InstancedBatch {
    const key = `${type}:${tier}:${post ? 1 : 0}`
    let b = this.batches.get(key)
    if (!b) {
      b = new InstancedBatch(buildBuilding(type, tier, this.q.lodNear > 0, post), this.mats.building, this.mats.buildingDepth, type === 'muralha' ? 48 : 4, this.q.shadow > 0, this.parent)
      this.batches.set(key, b)
    }
    return b
  }

  private refreshWalls(w: World) {
    let v = w.buildings.length
    for (const b of w.buildings) if (b.type === 'muralha' || b.type === 'portao') v = (v * 31 + b.id) % 1e9
    if (v === this.wallVersion) return
    this.wallVersion = v
    this.wallCells.clear()
    for (const b of w.buildings) {
      if (b.type !== 'muralha' && b.type !== 'portao') continue
      for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) this.wallCells.add((b.cz + j) * GRID + b.cx + i)
    }
  }

  /** Muralhas giram e viram cantos conforme os vizinhos. */
  private wallShape(cx: number, cz: number, turn: number): [number, boolean] {
    const has = (x: number, z: number) => this.wallCells.has(z * GRID + x)
    const ew = has(cx - 1, cz) || has(cx + 1, cz)
    const ns = has(cx, cz - 1) || has(cx, cz + 1)
    if (ew && ns) return [0, true]
    if (ns) return [Math.PI / 2, false]
    if (ew) return [0, false]
    return [(turn * Math.PI) / 2, false]
  }

  private muzzle(b: Building, y: number) {
    const top = y + b.def.height
    const x = b.x + Math.sin(b.aim) * 1.7
    const z = b.z + Math.cos(b.aim) * 1.7
    if (b.type === 'torre_canhao') {
      this.fx.spark(x, top, z, 'fogo', 8)
      this.fx.smoke(x, top - 0.6, z, 1.2)
      this.fx.smoke(x + Math.sin(b.aim), top - 0.6, z + Math.cos(b.aim), 0.8)
    } else if (b.type === 'torre_draconica') {
      this.fx.spark(x, top, z, 'fogo', 16)
      this.fx.ember(x, top, z)
    } else if (b.type === 'torre_fogo') this.fx.spark(b.x, top, b.z, 'fogo', 6)
    else if (b.type === 'torre_gelo') this.fx.spark(b.x, top, b.z, 'gelo', 6)
    else if (b.type === 'torre_magica') this.fx.spark(b.x, top, b.z, 'arcano', 6)
    else if (b.type === 'torre_veneno') this.fx.spark(b.x, top, b.z, 'veneno', 5)
  }

  onCollapse(b: Building) {
    this.turrets.delete(b.id)
    this.fired.delete(b.id)
    const [rot, post] = b.type === 'muralha' ? this.wallShape(b.cx, b.cz, b.turn) : [b.rot, false]
    this.batch(b.type, tierOf(b.type, b.level, this.fort), post)
    this.falling.push({ key: `${b.type}:${tierOf(b.type, b.level, this.fort)}:${post ? 1 : 0}`, b, t: 0, rot })
  }

  update(w: World, dt: number, ghost: { type: BuildingId; cx: number; cz: number; turn: number; level: number; ok: boolean } | null) {
    this.fort = w.fort
    this.refreshWalls(w)
    for (const b of this.batches.values()) b.begin()
    this.scaf.begin()
    for (const b of w.buildings) {
      const [rot, post] = isWall(b.type) && b.type === 'muralha' ? this.wallShape(b.cx, b.cz, b.turn) : [b.rot, false]
      const k = b.buildT > 0 ? 1 - b.buildT / b.buildTotal : 1
      const y = w.map.groundHeight(b.x, b.z)
      const grow = k < 1 ? 0.12 + 0.88 * k : 1
      const hit = b.flash > 0 ? Math.sin(w.time * 60) * 0.03 * b.flash : 0
      E.set(0, rot, 0)
      M.compose(P.set(b.x + hit, y - 0.02, b.z), Q.setFromEuler(E), S.set(1, grow, 1))
      let turret = 0
      if (b.def.attack) {
        const cur = lerpAngle(this.turrets.get(b.id) ?? b.aim, b.aim, 1 - Math.exp(-dt * 16))
        this.turrets.set(b.id, cur)
        turret = cur - rot
        // clarão na boca da torre no instante do disparo
        if (b.attackAnim > (this.fired.get(b.id) ?? 0) + 0.2 && b.type !== 'castelo') this.muzzle(b, y)
        this.fired.set(b.id, b.attackAnim)
      }
      this.batch(b.type, tierOf(b.type, b.level, this.fort), post).push(M, turret, 0, b.attackAnim, 0, b.flash * 0.45, k < 1 ? 0 : 1 - b.hp / b.maxHp, k < 1 ? 0.25 * (1 - k) : 0, 0)
      if (k < 1) {
        if (!b.ring) {
          M.compose(P.set(b.x, y, b.z), Q.setFromEuler(E), S.set(b.def.w * 1.05, Math.max(1.6, b.def.height * 0.85), b.def.d * 1.05))
          this.scaf.push(M, 0, 0, 0, 0, 0, 0, Math.max(0, k - 0.8) * 5, 0)
        }
        if (Math.random() < dt * 5) this.fx.dust(b.x + (Math.random() - 0.5) * b.hw * 2, y, b.z + (Math.random() - 0.5) * b.hd * 2, 2)
      } else if (b.hp < b.maxHp * 0.45 && Math.random() < dt * 3) {
        this.fx.smoke(b.x + (Math.random() - 0.5) * b.hw, y + b.def.height * 0.6, b.z + (Math.random() - 0.5) * b.hd, 1)
        if (b.hp < b.maxHp * 0.25) this.fx.ember(b.x, y + b.def.height * 0.4, b.z)
      } else if ((b.type === 'ferreiro' || b.type === 'torre_fogo' || b.type === 'oficina') && Math.random() < dt * 2) this.fx.smoke(b.x, y + b.def.height, b.z, 0.7)
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]!
      f.t += dt
      const k = f.t / (f.b.type === 'castelo' ? 3 : 1.3)
      if (k >= 1) {
        this.falling.splice(i, 1)
        continue
      }
      const y = w.map.groundHeight(f.b.x, f.b.z)
      E.set(0.3 * k * k, f.rot, 0.22 * k * k)
      M.compose(P.set(f.b.x + Math.sin(f.t * 50) * 0.05, y - f.b.def.height * k * k * 0.9, f.b.z), Q.setFromEuler(E), S.set(1, 1 - k * 0.25, 1))
      this.batches.get(f.key)!.push(M, 0, 0, 0, 0, 0, 0, Math.max(0, k * 1.6 - 0.6), 0)
      if (Math.random() < dt * 30) this.fx.dust(f.b.x + (Math.random() - 0.5) * f.b.hw * 2, y, f.b.z + (Math.random() - 0.5) * f.b.hd * 2, 3, 2.4)
    }
    // obras na fila aparecem como sombras no lugar em que vão nascer
    for (const q of w.queue) {
      if (q.k !== 'obra') continue
      const [fw, fd] = footprint(q.type, q.turn)
      const x = (q.cx + fw / 2) * CELL - HALF
      const z = (q.cz + fd / 2) * CELL - HALF
      const [rot, post] = q.type === 'muralha' ? this.wallShape(q.cx, q.cz, q.turn) : [(q.turn * Math.PI) / 2, false]
      E.set(0, rot, 0)
      M.compose(P.set(x, w.map.groundHeight(x, z), z), Q.setFromEuler(E), S.setScalar(0.99))
      this.batch(q.type, tierOf(q.type, q.level, this.fort), post).push(M, 0, 0, 0, 0, 0, 0, 0.72, 0)
    }
    if (ghost) {
      const [fw, fd] = footprint(ghost.type, ghost.turn)
      const x = (ghost.cx + fw / 2) * CELL - HALF
      const z = (ghost.cz + fd / 2) * CELL - HALF
      const [rot, post] = ghost.type === 'muralha' ? this.wallShape(ghost.cx, ghost.cz, ghost.turn) : [(ghost.turn * Math.PI) / 2, false]
      E.set(0, rot, 0)
      M.compose(P.set(x, w.map.groundHeight(x, z) + 0.05, z), Q.setFromEuler(E), S.setScalar(1.01))
      this.batch(ghost.type, tierOf(ghost.type, ghost.level, this.fort), post).push(M, 0, 0, 0, 0, 0, 0, 0.42, ghost.ok ? 1 : 2)
    }
    for (const b of this.batches.values()) b.end()
    this.scaf.end()
  }

  dispose() {
    for (const b of this.batches.values()) b.dispose()
    this.scaf.dispose()
  }
}
