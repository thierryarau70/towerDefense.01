import * as THREE from 'three'

/** Identificadores de "osso" interpretados no vertex shader (ver materials.ts). */
export const BONE = {
  corpo: 0, cabeca: 1, bracoE: 2, bracoD: 3, pernaE: 4, pernaD: 5, capa: 6, asaE: 7, asaD: 8, roda: 9, catapulta: 10, tronco: 11,
  cauda: 12, canelaE: 14, canelaD: 15, anteE: 16, anteD: 17, quadril: 18,
  bandeira: 20, folha: 21, giro: 22, chama: 23, torreta: 24, flutua: 25,
} as const

type V3 = [number, number, number]
export interface PartOpts {
  c: string | number
  /** cor no topo (gradiente vertical) */
  c2?: string | number
  p?: V3
  r?: V3
  s?: V3 | number
  metal?: number
  glow?: number
  /** oclusão fake: escurece a base da peça */
  ao?: number
  /** variação aleatória de tom por face */
  jitter?: number
}
interface Section { y: number; w: number; d: number; x?: number; z?: number; b?: number }

const m4 = new THREE.Matrix4()
const mP = new THREE.Matrix4()
const q = new THREE.Quaternion()
const e = new THREE.Euler()
const vp = new THREE.Vector3()
const vs = new THREE.Vector3()
const va = new THREE.Vector3()
const vb = new THREE.Vector3()
const vc = new THREE.Vector3()
const vn = new THREE.Vector3()
const colA = new THREE.Color()
const colB = new THREE.Color()

/**
 * Monta modelos low poly por código. Todas as peças viram UMA geometria, com cor, material
 * e osso por vértice: cada tipo de personagem ou construção custa um único draw call.
 */
export class MeshBuilder {
  private pos: number[] = []
  private nor: number[] = []
  private col: number[] = []
  private bon: number[] = []
  private pv2: number[] = []
  private mat: number[] = []
  private boneId = 0
  private pivot: V3 = [0, 0, 0]
  private pivot2: V3 = [0, 0, 0]
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()]
  private seed = 1

  /** hi = false descarta detalhes pequenos (nível de detalhe distante). */
  constructor(readonly hi = true) {}

  get tris() { return this.pos.length / 9 }

  private rnd() {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647
  }

  bone(id: number, pivot: V3 = [0, 0, 0], pivot2: V3 = [0, 0, 0]) {
    this.boneId = id
    this.pivot = pivot
    this.pivot2 = pivot2
    return this
  }

  push(p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    this.compose(p, r, s, mP)
    this.stack.push(new THREE.Matrix4().multiplyMatrices(this.stack[this.stack.length - 1]!, mP))
    return this
  }

  pop() {
    this.stack.pop()
    return this
  }

  private compose(p: V3, r: V3, s: V3 | number, out: THREE.Matrix4) {
    e.set(r[0], r[1], r[2])
    q.setFromEuler(e)
    vp.set(p[0], p[1], p[2])
    if (typeof s === 'number') vs.set(s, s, s)
    else vs.set(s[0], s[1], s[2])
    out.compose(vp, q, vs)
  }

  /** Acrescenta triângulos (posições locais) com normais facetadas. */
  add(tri: ArrayLike<number>, o: PartOpts) {
    this.compose(o.p ?? [0, 0, 0], o.r ?? [0, 0, 0], o.s ?? 1, mP)
    m4.multiplyMatrices(this.stack[this.stack.length - 1]!, mP)
    const flip = m4.determinant() < 0
    colA.set(o.c)
    colB.set(o.c2 ?? o.c)
    let y0 = Infinity
    let y1 = -Infinity
    for (let i = 1; i < tri.length; i += 3) {
      if (tri[i]! < y0) y0 = tri[i]!
      if (tri[i]! > y1) y1 = tri[i]!
    }
    const h = y1 - y0 || 1
    const ao = o.ao ?? 0.22
    const jit = o.jitter ?? 0.05
    const verts = [va, vb, vc]
    for (let i = 0; i < tri.length; i += 9) {
      va.set(tri[i]!, tri[i + 1]!, tri[i + 2]!)
      vb.set(tri[i + 3]!, tri[i + 4]!, tri[i + 5]!)
      vc.set(tri[i + 6]!, tri[i + 7]!, tri[i + 8]!)
      const ys = [va.y, vb.y, vc.y]
      va.applyMatrix4(m4)
      vb.applyMatrix4(m4)
      vc.applyMatrix4(m4)
      if (flip) {
        verts[1] = vc
        verts[2] = vb
        const t = ys[1]!
        ys[1] = ys[2]!
        ys[2] = t
      } else {
        verts[1] = vb
        verts[2] = vc
      }
      const A = verts[0]!
      const B = verts[1]!
      const C = verts[2]!
      const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z
      const wx = C.x - A.x, wy = C.y - A.y, wz = C.z - A.z
      vn.set(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx)
      if (vn.lengthSq() < 1e-14) continue
      vn.normalize()
      const f = 1 + (this.rnd() - 0.5) * 2 * jit
      // faces voltadas para baixo recebem menos luz ambiente
      const under = vn.y < -0.3 ? 0.72 : 1
      for (let k = 0; k < 3; k++) {
        const v = verts[k]!
        const t = (ys[k]! - y0) / h
        const a = f * under * (1 - ao * (1 - t))
        this.pos.push(v.x, v.y, v.z)
        this.nor.push(vn.x, vn.y, vn.z)
        this.col.push((colA.r + (colB.r - colA.r) * t) * a, (colA.g + (colB.g - colA.g) * t) * a, (colA.b + (colB.b - colA.b) * t) * a)
        this.bon.push(this.pivot[0], this.pivot[1], this.pivot[2], this.boneId)
        this.pv2.push(this.pivot2[0], this.pivot2[1], this.pivot2[2])
        this.mat.push(o.metal ?? 0, o.glow ?? 0)
      }
    }
    return this
  }

  private geo(g: THREE.BufferGeometry, o: PartOpts) {
    const n = g.index ? g.toNonIndexed() : g
    this.add(n.getAttribute('position').array, o)
    g.dispose()
    if (n !== g) n.dispose()
    return this
  }

  box(w: number, h: number, d: number, o: PartOpts) {
    return this.geo(new THREE.BoxGeometry(w, h, d), o)
  }

  /** Cilindro/cone facetado; a origem fica no centro. */
  cyl(rt: number, rb: number, h: number, n: number, o: PartOpts) {
    return this.geo(new THREE.CylinderGeometry(rt, rb, h, this.hi ? n : Math.max(4, Math.ceil(n * 0.6)), 1), o)
  }

  ball(r: number, o: PartOpts, detail = 1) {
    return this.geo(new THREE.IcosahedronGeometry(r, this.hi ? detail : 0), o)
  }

  torus(r: number, t: number, n: number, o: PartOpts, arc = Math.PI * 2) {
    return this.geo(new THREE.TorusGeometry(r, t, 4, this.hi ? n : Math.ceil(n / 2), arc), o)
  }

  /** Pedra irregular. */
  rock(r: number, o: PartOpts, k = 0.25) {
    const g = new THREE.IcosahedronGeometry(r, this.hi ? 1 : 0)
    const a = g.getAttribute('position')
    const map = new Map<string, number>()
    for (let i = 0; i < a.count; i++) {
      const key = `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`
      if (!map.has(key)) map.set(key, 1 + (this.rnd() - 0.5) * 2 * k)
      const f = map.get(key)!
      a.setXYZ(i, a.getX(i) * f, a.getY(i) * f, a.getZ(i) * f)
    }
    return this.geo(g, o)
  }

  /** Seções octogonais empilhadas: torsos, membros, elmos e muralhas com quinas chanfradas. */
  loft(sec: Section[], o: PartOpts, caps = true) {
    const ring = (s: Section) => {
      const w = s.w / 2
      const d = s.d / 2
      const b = Math.min(w, d) * (s.b ?? 0.45)
      const x = s.x ?? 0
      const z = s.z ?? 0
      return [[w, d - b], [w - b, d], [-w + b, d], [-w, d - b], [-w, -d + b], [-w + b, -d], [w - b, -d], [w, -d + b]].map(([px, pz]) => [px! + x, s.y, pz! + z] as V3)
    }
    const t: number[] = []
    const tri = (a: V3, b: V3, c: V3) => t.push(...a, ...b, ...c)
    const rings = sec.map(ring)
    for (let i = 1; i < rings.length; i++) {
      const A = rings[i - 1]!
      const B = rings[i]!
      for (let k = 0; k < 8; k++) {
        const n = (k + 1) % 8
        tri(A[k]!, B[k]!, B[n]!)
        tri(A[k]!, B[n]!, A[n]!)
      }
    }
    if (caps) {
      const bottom = rings[0]!
      const top = rings[rings.length - 1]!
      for (let k = 1; k < 7; k++) {
        tri(bottom[0]!, bottom[k]!, bottom[k + 1]!)
        tri(top[0]!, top[k + 1]!, top[k]!)
      }
    }
    return this.add(t, o)
  }

  /** Polígono extrudado no eixo Z (lâminas, escudos, machados). */
  plate(pts: [number, number][], depth: number, o: PartOpts, bevel = 0) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])))
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0 && this.hi, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 })
    g.translate(0, 0, -depth / 2)
    return this.geo(g, o)
  }

  /** Telhado de duas águas, cumeeira ao longo de Z. */
  gable(w: number, h: number, d: number, o: PartOpts) {
    return this.plate([[-w / 2, 0], [w / 2, 0], [0, h]], d, o)
  }

  /** Pano subdividido (bandeiras e capas) preso em x=0, com dupla face. */
  cloth(w: number, h: number, nx: number, ny: number, o: PartOpts, shape?: (u: number, v: number) => [number, number, number]) {
    const t: number[] = []
    const P = (i: number, j: number): V3 => {
      const u = i / nx
      const v = j / ny
      return shape ? shape(u, v) : [u * w, -v * h, 0]
    }
    if (!this.hi) {
      nx = Math.max(1, nx >> 1)
      ny = Math.max(1, ny >> 1)
    }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const a = P(i, j)
        const b = P(i + 1, j)
        const c = P(i + 1, j + 1)
        const d = P(i, j + 1)
        t.push(...a, ...d, ...c, ...a, ...c, ...b)
        t.push(...a, ...c, ...d, ...a, ...b, ...c)
      }
    }
    return this.add(t, o)
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.bon, 4))
    g.setAttribute('aPivot2', new THREE.Float32BufferAttribute(this.pv2, 3))
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 2))
    g.computeBoundingSphere()
    return g
  }
}
