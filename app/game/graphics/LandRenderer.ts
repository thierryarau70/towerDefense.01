import * as THREE from 'three'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { Mark } from '../data/waves'
import type { MaterialSet } from './materials'
import { brokenBridgeGeo, crossingGeo, riftGeo } from './models/lands'
import { type Decal, DecalPool, SHAPE } from './Decals'
import type { ParticleManager } from './ParticleManager'

const E = BALANCE.era
const COLOR: Record<string, string> = { fogo: '#ff6a1f', fenda: '#9a3cff', era: '#ff2f5e', praga: '#6fae2a' }
const GEM: Partial<Record<Mark, string>> = { capitao: '#ff9a3a', campeao: '#ffd23a', general: '#ff4a3a', comboio: '#ffe27a', batedor: '#7ad0ff' }
const M = new THREE.Matrix4()
const V = new THREE.Vector3()
const K = new THREE.Color()

/** Travessias, ponte caída, incêndios e fendas: o que o território muda no meio da partida. */
export class LandRenderer {
  private slabs: THREE.Mesh[]
  private rubble: THREE.Mesh | null = null
  private pool: DecalPool
  private decals: Decal[] = []
  private tears: THREE.Mesh[] = []
  private tearGeo: THREE.BufferGeometry | null = null
  private t = 0
  private spin = 0
  private gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial(), 24)

  constructor(private parent: THREE.Object3D, private w: World, private mats: MaterialSet, private bridges: THREE.Mesh[], private fx: ParticleManager) {
    this.pool = new DecalPool(parent, w.map, false)
    this.gems.frustumCulled = false
    this.gems.visible = false
    parent.add(this.gems)
    this.slabs = w.map.crossings.map(c => {
      const m = new THREE.Mesh(crossingGeo(w.map.def.riverKind, c.len, c.width), mats.prop)
      m.position.set(c.x, c.on ? -0.35 : -2.6, c.z)
      m.rotation.y = c.rot
      m.receiveShadow = true
      parent.add(m)
      return m
    })
  }

  update(dt: number) {
    const { w } = this
    this.slabs.forEach((m, i) => {
      const s = w.land.cross[i]!
      // gelo prestes a ceder treme
      const goal = s.on ? -0.35 - (s.load > 0.8 ? Math.abs(Math.sin(w.time * 22)) * 0.07 : 0) : -2.6
      m.position.y += (goal - m.position.y) * Math.min(1, dt * (s.on ? 3 : 2))
      m.visible = m.position.y > -2.4
    })
    const d = w.land.down
    this.bridges.forEach((m, i) => { m.visible = i !== d })
    const b = w.map.bridges[d]
    if (b && !this.rubble) {
      this.rubble = new THREE.Mesh(brokenBridgeGeo(b.len, b.width), this.mats.prop)
      this.parent.add(this.rubble)
    }
    if (this.rubble) {
      this.rubble.visible = !!b
      if (b) { this.rubble.position.set(b.x, b.y, b.z); this.rubble.rotation.y = b.rot }
    }
    const list: { kind: string; x: number; z: number; r: number; seal: number }[] = [...w.land.spots, ...w.era.rifts.map(r => ({ kind: 'era', x: r.x, z: r.z, r: E.rift.r, seal: r.seal })), ...w.era.blight.map(b => ({ kind: 'praga', x: b.x, z: b.z, r: b.r * Math.min(1, b.t), seal: 0 }))]
    // o pool devolve o primeiro livre: sem marcar os que já são nossos, todas as manchas dividiriam o mesmo desenho
    if (this.decals.length < list.length) {
      for (const q of this.decals) q.active = true
      while (this.decals.length < list.length) { const q = this.pool.get(); q.active = true; this.decals.push(q) }
    }
    this.decals.forEach((q, i) => {
      const s = list[i]
      if (!s) { if (q.active) q.hide(); return }
      q.active = true
      q.place(SHAPE.circulo, s.x, s.z, 0, s.r, { color: COLOR[s.kind]!, alpha: s.kind === 'praga' ? 0.5 : 0.7 })
      // anel cheio conforme o herói fecha a fenda ou apaga o fogo
      q.u.uProg.value = Math.min(1, s.seal / (s.kind === 'fogo' || s.kind === 'era' ? 3.5 : 4))
      q.life = q.total = 99
    })
    this.rifts(dt, list)
    this.marks(dt)
    this.t -= dt
    if (this.t > 0) return
    this.t = 0.05
    for (const s of list) for (let i = 0; i < (s.kind === 'praga' ? 1 : 2); i++) {
      if (s.kind === 'praga' && Math.random() < 0.7) continue
      const a = Math.random() * 6.28
      const r = Math.sqrt(Math.random()) * s.r
      const x = s.x + Math.cos(a) * r
      const z = s.z + Math.sin(a) * r
      const y = w.map.groundHeight(x, z)
      this.fx.ember(x, y + 0.3, z, s.kind === 'fogo' ? 'fogo' : s.kind === 'praga' ? 'veneno' : 'arcano')
      if (s.kind === 'fogo' && Math.random() < 0.2) this.fx.smoke(x, y + 1.5, z, 1.2)
    }
  }

  /** O rasgo em pé sobre cada fenda: abre crescendo, treme e murcha enquanto o herói a fecha. */
  private rifts(dt: number, list: { kind: string; x: number; z: number; seal: number }[]) {
    let n = 0
    for (const s of list) {
      if (s.kind !== 'era' && s.kind !== 'fenda') continue
      let m = this.tears[n]
      if (!m) {
        this.tearGeo ??= riftGeo()
        m = new THREE.Mesh(this.tearGeo, this.mats.prop)
        m.visible = false
        this.parent.add(m)
        this.tears.push(m)
      }
      n++
      const shut = Math.min(1, s.seal / (s.kind === 'era' ? E.rift.seal : BALANCE.land.rift.seal))
      if (!m.visible || m.position.x !== s.x || m.position.z !== s.z) { m.visible = true; m.scale.setScalar(0.01) }
      m.position.set(s.x, this.w.map.height(s.x, s.z), s.z)
      const k = Math.min(1, m.scale.y + dt * 1.6, 1 - shut * 0.6)
      const q = shut > 0 ? Math.sin(this.w.time * 30) * 0.05 : 0
      m.scale.set(k * (1 - shut * 0.3) + q, k, k)
    }
    for (let i = n; i < this.tears.length; i++) this.tears[i]!.visible = false
  }

  /** Losango sobre quem importa nesta wave: capitão, campeão, general, comboio e batedor. */
  private marks(dt: number) {
    const q = this.gems
    let n = 0
    this.spin += dt * 2
    for (const u of this.w.enemies) {
      const c = u.alive && !u.hid && u.mark && GEM[u.mark]
      if (!c || n >= 24) continue
      M.makeRotationY(this.spin).scale(V.set(1, 1.5, 1)).setPosition(u.x, this.w.map.height(u.x, u.z) + 3.3 * u.scale + 0.25 * Math.sin(this.spin * 1.4 + u.id), u.z)
      q.setMatrixAt(n, M)
      q.setColorAt(n++, K.set(c))
    }
    q.count = n
    q.visible = n > 0
    if (!n) return
    q.instanceMatrix.needsUpdate = true
    if (q.instanceColor) q.instanceColor.needsUpdate = true
  }

  dispose() {
    this.gems.geometry.dispose()
    ;(this.gems.material as THREE.Material).dispose()
    this.gems.dispose()
    for (const m of this.slabs) m.geometry.dispose()
    this.rubble?.geometry.dispose()
    this.tearGeo?.dispose()
    this.pool.dispose()
  }
}
