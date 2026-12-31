import * as THREE from 'three'

/** Lote de instâncias refeito a cada quadro. Um tipo de unidade = um draw call (+1 de sombra). */
export class InstancedBatch {
  mesh: THREE.InstancedMesh
  private anim!: THREE.InstancedBufferAttribute
  private fx!: THREE.InstancedBufferAttribute
  private cap: number
  n = 0

  constructor(readonly geo: THREE.BufferGeometry, readonly mat: THREE.Material, readonly depth: THREE.Material | null, cap: number, readonly shadow: boolean, readonly parent: THREE.Object3D, readonly animated = true) {
    this.cap = cap
    this.mesh = this.create()
  }

  private create() {
    if (this.animated) {
      this.anim = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4)
      this.fx = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4)
      this.anim.setUsage(THREE.DynamicDrawUsage)
      this.fx.setUsage(THREE.DynamicDrawUsage)
      this.geo.setAttribute('iAnim', this.anim)
      this.geo.setAttribute('iFx', this.fx)
    }
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap)
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.frustumCulled = false
    m.castShadow = this.shadow
    m.receiveShadow = true
    if (this.depth) m.customDepthMaterial = this.depth
    m.count = 0
    m.visible = false
    this.parent.add(m)
    return m
  }

  begin() {
    this.n = 0
  }

  private grow() {
    const old = this.mesh
    const m = old.instanceMatrix.array as Float32Array
    const a = this.animated ? (this.anim.array as Float32Array) : null
    const f = this.animated ? (this.fx.array as Float32Array) : null
    this.cap *= 2
    this.parent.remove(old)
    old.dispose()
    this.mesh = this.create()
    ;(this.mesh.instanceMatrix.array as Float32Array).set(m)
    if (a && f) {
      ;(this.anim.array as Float32Array).set(a)
      ;(this.fx.array as Float32Array).set(f)
    }
  }

  push(m: THREE.Matrix4, a0 = 0, a1 = 0, a2 = 0, a3 = 0, f0 = 0, f1 = 0, f2 = 0, f3 = 0) {
    if (this.n >= this.cap) this.grow()
    const i = this.n++
    m.toArray(this.mesh.instanceMatrix.array as Float32Array, i * 16)
    if (this.animated) {
      const A = this.anim.array as Float32Array
      const F = this.fx.array as Float32Array
      const k = i * 4
      A[k] = a0
      A[k + 1] = a1
      A[k + 2] = a2
      A[k + 3] = a3
      F[k] = f0
      F[k + 1] = f1
      F[k + 2] = f2
      F[k + 3] = f3
    }
  }

  end() {
    const m = this.mesh
    m.count = this.n
    m.visible = this.n > 0
    if (!this.n) return
    const up = (a: THREE.BufferAttribute, s: number) => {
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.n * s)
      a.needsUpdate = true
    }
    up(m.instanceMatrix, 16)
    if (this.animated) {
      up(this.anim, 4)
      up(this.fx, 4)
    }
  }

  dispose() {
    this.parent.remove(this.mesh)
    this.mesh.dispose()
    this.geo.dispose()
  }
}
