import * as THREE from 'three'
import type { MaterialSet } from './materials'

/** Conjunto grande de objetos fixos: só as instâncias dentro do campo de visão são enviadas à GPU. */
export class StaticField {
  readonly near: THREE.InstancedMesh
  readonly far: THREE.InstancedMesh | null
  private mats: Float32Array
  private pos: Float32Array
  private n = 0
  /** guarda qual modelo está em uso: a troca tem folga, para não oscilar na fronteira */
  private isFar: Uint8Array

  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, farGeo: THREE.BufferGeometry | null, mats: MaterialSet, cap: number, readonly r: number, shadow: boolean, readonly maxDist = 1e9, readonly farDist = 46) {
    this.mats = new Float32Array(cap * 16)
    this.pos = new Float32Array(cap * 3)
    const mk = (g: THREE.BufferGeometry, sh: boolean) => {
      const m = new THREE.InstancedMesh(g, mats.prop, cap)
      m.frustumCulled = false
      m.castShadow = sh
      m.receiveShadow = true
      m.customDepthMaterial = mats.propDepth
      m.count = 0
      parent.add(m)
      return m
    }
    this.near = mk(geo, shadow)
    this.far = farGeo ? mk(farGeo, shadow) : null
    this.isFar = new Uint8Array(cap)
  }

  add(m: THREE.Matrix4) {
    const i = this.n++
    m.toArray(this.mats, i * 16)
    this.pos.set([m.elements[12]!, m.elements[13]!, m.elements[14]!], i * 3)
  }

  /** `far` cresce com o zoom: quanto mais longe a câmera, mais cedo entra o modelo simples e mais rala fica a relva. */
  cull(fr: THREE.Frustum, tx: number, tz: number, far = 1, hidden?: Set<number>) {
    let a = 0
    let b = 0
    const A = this.near.instanceMatrix.array as Float32Array
    const B = this.far ? (this.far.instanceMatrix.array as Float32Array) : null
    const md = (this.maxDist * far) ** 2
    const f0 = (this.farDist / far) ** 2
    const f1 = f0 * 1.35
    const keep = this.maxDist < 1e8 ? Math.max(3, Math.round(16 / (far * far))) : 16
    const pl = fr.planes
    outer: for (let i = 0; i < this.n; i++) {
      const x = this.pos[i * 3]!
      const y = this.pos[i * 3 + 1]!
      const z = this.pos[i * 3 + 2]!
      const d = (x - tx) ** 2 + (z - tz) ** 2
      if (d > md || (i * 7) % 16 >= keep || hidden?.has(i)) continue
      for (let k = 0; k < 5; k++) {
        const p = pl[k]!
        if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -this.r) continue outer
      }
      if (B) this.isFar[i] = d > (this.isFar[i] ? f0 : f1) ? 1 : 0
      if (B && this.isFar[i]) {
        for (let k = 0; k < 16; k++) B[b * 16 + k] = this.mats[i * 16 + k]!
        b++
      } else {
        for (let k = 0; k < 16; k++) A[a * 16 + k] = this.mats[i * 16 + k]!
        a++
      }
    }
    const up = (m: THREE.InstancedMesh, c: number) => {
      m.count = c
      m.visible = c > 0
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, c * 16)
      m.instanceMatrix.needsUpdate = true
    }
    up(this.near, a)
    if (this.far) up(this.far, b)
  }

  dispose() {
    for (const m of [this.near, this.far]) {
      m?.geometry.dispose()
      m?.dispose()
    }
  }
}
