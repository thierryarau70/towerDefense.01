import * as THREE from 'three'
import type { World } from '../core/World'
import type { MaterialSet } from './materials'
import { brokenBridgeGeo, crossingGeo } from './models/lands'
import { type Decal, DecalPool, SHAPE } from './Decals'
import type { ParticleManager } from './ParticleManager'

/** Travessias, ponte caída, incêndios e fendas: o que o território muda no meio da partida. */
export class LandRenderer {
  private slabs: THREE.Mesh[]
  private rubble: THREE.Mesh | null = null
  private pool: DecalPool
  private decals: Decal[] = []
  private t = 0

  constructor(private parent: THREE.Object3D, private w: World, private mats: MaterialSet, private bridges: THREE.Mesh[], private fx: ParticleManager) {
    this.pool = new DecalPool(parent, w.map, false)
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
    const list = w.land.spots
    while (this.decals.length < list.length) this.decals.push(this.pool.get())
    this.decals.forEach((q, i) => {
      const s = list[i]
      if (!s) { if (q.active) q.hide(); return }
      q.active = true
      q.place(SHAPE.circulo, s.x, s.z, 0, s.r, { color: s.kind === 'fogo' ? '#ff6a1f' : '#9a3cff', alpha: 0.7 })
      // anel cheio conforme o herói fecha a fenda ou apaga o fogo
      q.u.uProg.value = Math.min(1, s.seal / (s.kind === 'fogo' ? 3.5 : 4))
      q.life = q.total = 99
    })
    this.t -= dt
    if (this.t > 0) return
    this.t = 0.05
    for (const s of list) for (let i = 0; i < 2; i++) {
      const a = Math.random() * 6.28
      const r = Math.sqrt(Math.random()) * s.r
      const x = s.x + Math.cos(a) * r
      const z = s.z + Math.sin(a) * r
      const y = w.map.groundHeight(x, z)
      this.fx.ember(x, y + 0.3, z, s.kind === 'fogo' ? 'fogo' : 'arcano')
      if (s.kind === 'fogo' && Math.random() < 0.2) this.fx.smoke(x, y + 1.5, z, 1.2)
    }
  }

  dispose() {
    for (const m of this.slabs) m.geometry.dispose()
    this.rubble?.geometry.dispose()
    this.pool.dispose()
  }
}
