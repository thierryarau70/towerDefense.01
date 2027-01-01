import * as THREE from 'three'
import type { MaterialSet } from './materials'

/** Conjunto grande de objetos fixos: só as instâncias dentro do campo de visão são enviadas à GPU. */
export class StaticField {
  readonly mesh: THREE.InstancedMesh
  private mats: Float32Array
  private pos: Float32Array
  private n = 0

  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, mats: MaterialSet, cap: number, readonly r: number, shadow: boolean, readonly maxDist = 1e9, readonly thin = 0.25) {
    this.mats = new Float32Array(cap * 16)
    this.pos = new Float32Array(cap * 3)
    const m = this.mesh = new THREE.InstancedMesh(geo, mats.prop, cap)
    m.frustumCulled = false
    m.castShadow = shadow
    m.receiveShadow = true
    m.customDepthMaterial = mats.propDepth
    m.count = 0
    parent.add(m)
  }

  add(m: THREE.Matrix4) {
    const i = this.n++
    m.toArray(this.mats, i * 16)
    this.pos.set([m.elements[12]!, m.elements[13]!, m.elements[14]!], i * 3)
  }

  /** Some com a instância (árvore queimada): encolhe a zero, sem refazer o lote. */
  hide(i: number) {
    for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) this.mats[i * 16 + k] = 0
  }

  /** `far` cresce com o zoom e leva junto o alcance da relva, que rareia conforme `thin`. `slack` é a folga em metros até o próximo recorte. */
  cull(fr: THREE.Frustum, tx: number, tz: number, far = 1, slack = 0) {
    let a = 0
    const A = this.mesh.instanceMatrix.array as Float32Array
    const md = (this.maxDist * far) ** 2
    const keep = this.maxDist < 1e8 ? Math.round(16 / far ** this.thin) : 16
    const pl = fr.planes
    outer: for (let i = 0; i < this.n; i++) {
      const x = this.pos[i * 3]!
      const y = this.pos[i * 3 + 1]!
      const z = this.pos[i * 3 + 2]!
      if ((x - tx) ** 2 + (z - tz) ** 2 > md || (i * 7) % 16 >= keep) continue
      for (let k = 0; k < 5; k++) {
        const p = pl[k]!
        if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -this.r - slack) continue outer
      }
      for (let k = 0; k < 16; k++) A[a * 16 + k] = this.mats[i * 16 + k]!
      a++
    }
    const m = this.mesh
    m.count = a
    m.visible = a > 0
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.addUpdateRange(0, a * 16)
    m.instanceMatrix.needsUpdate = true
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.dispose()
  }
}
