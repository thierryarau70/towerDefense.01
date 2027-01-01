import * as THREE from 'three'
import { SURF } from './materials'

/** Identificadores de "osso" interpretados no vertex shader (ver materials.ts). */
export const BONE = {
  corpo: 0, cabeca: 1, bracoE: 2, bracoD: 3, pernaE: 4, pernaD: 5, capa: 6, asaE: 7, asaD: 8, roda: 9, catapulta: 10, tronco: 11,
  cauda: 12, saia: 13, canelaE: 14, canelaD: 15, anteE: 16, anteD: 17, escudo: 18, arma: 19,
  bandeira: 20, folha: 21, giro: 22, chama: 23, torreta: 24, flutua: 25, fogo: 26,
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
  /** textura procedural (SURF); sem isso é deduzida da cor registrada em `reg` */
  surf?: number
  /** normais apontando para fora deste centro (folhagem) */
  radial?: V3
  /** coordenadas de textura por vértice, no lugar das deduzidas da forma */
  uv?: number[]
}
/** Cores com textura conhecida, comuns a construções e adereços. */
const SURF_OF = new Map<string, number>()
export const registerSurfaces = (surf: number, ...colors: string[]) => colors.forEach(c => SURF_OF.set(c.toLowerCase(), surf))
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

/** Caixa com as doze arestas cortadas a 45 graus (44 triângulos). */
function chamfer(x: number, y: number, z: number, c: number): number[] {
  const t: number[] = []
  const tri = (a: V3, b: V3, d: V3) => {
    // a origem fica dentro da peça: basta garantir a orientação para fora
    const nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1])
    const ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2])
    const nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
    if (nx * a[0] + ny * a[1] + nz * a[2] < 0) t.push(...a, ...d, ...b)
    else t.push(...a, ...b, ...d)
  }
  const quad = (a: V3, b: V3, d: V3, f: V3) => {
    tri(a, b, d)
    tri(a, d, f)
  }
  const X = (sx: number, sy: number, sz: number): V3 => [sx * x, sy * (y - c), sz * (z - c)]
  const Y = (sx: number, sy: number, sz: number): V3 => [sx * (x - c), sy * y, sz * (z - c)]
  const Z = (sx: number, sy: number, sz: number): V3 => [sx * (x - c), sy * (y - c), sz * z]
  for (const s of [1, -1]) {
    quad(X(s, -1, -1), X(s, 1, -1), X(s, 1, 1), X(s, -1, 1))
    quad(Y(-1, s, -1), Y(1, s, -1), Y(1, s, 1), Y(-1, s, 1))
    quad(Z(-1, -1, s), Z(1, -1, s), Z(1, 1, s), Z(-1, 1, s))
    for (const q of [1, -1]) {
      quad(X(s, q, -1), X(s, q, 1), Y(s, q, 1), Y(s, q, -1))
      quad(X(s, -1, q), X(s, 1, q), Z(s, 1, q), Z(s, -1, q))
      quad(Y(-1, s, q), Y(1, s, q), Z(1, s, q), Z(-1, s, q))
      for (const r of [1, -1]) tri(X(s, q, r), Y(s, q, r), Z(s, q, r))
    }
  }
  return t
}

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
  private sur: number[] = []
  private boneId = 0
  /** o boneco anda com pé plantado: vai na fração do osso, lida em `ebPose` */
  biped = false
  private pivot: V3 = [0, 0, 0]
  private pivot2: V3 = [0, 0, 0]
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()]
  private seed = 1
  private own = new Map<string, number>()

  /** peças pequenas presentes; `false` só na qualidade baixa */
  readonly hi: boolean
  /** malha fina. O nível médio tem as mesmas peças e cores do completo com um quarto dos triângulos: de longe não se distingue */
  private full: boolean
  private mid: boolean

  constructor(level: boolean | 'medio' = true) {
    this.hi = level !== false
    this.full = level === true
    this.mid = level === 'medio'
  }

  /** quantos cartões de folha usar: com menos, cada um fica maior e a copa mantém o volume */
  lush = 1

  get tris() { return this.pos.length / 9 }

  private rnd() {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647
  }

  /** Textura das peças com estas cores, só neste modelo. */
  reg(surf: number, ...colors: (string | undefined)[]) {
    for (const c of colors) if (c) this.own.set(c.toLowerCase(), surf)
    return this
  }

  private surfOf(o: PartOpts): number {
    if (o.surf !== undefined) return o.surf
    if ((o.glow ?? 0) > 0.3) return SURF.liso
    if ((o.metal ?? 0) > 0.5) return SURF.metal
    const k = typeof o.c === 'string' ? o.c.toLowerCase() : ''
    return this.own.get(k) ?? SURF_OF.get(k) ?? SURF.liso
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

  /**
   * Acrescenta triângulos (posições locais). Arestas suaves são alisadas e quinas de verdade
   * continuam vivas; `wrap` é o raio usado para enrolar a textura em peças cilíndricas.
   */
  add(tri: ArrayLike<number>, o: PartOpts, wrap = 0) {
    this.compose(o.p ?? [0, 0, 0], o.r ?? [0, 0, 0], o.s ?? 1, mP)
    m4.multiplyMatrices(this.stack[this.stack.length - 1]!, mP)
    const flip = m4.determinant() < 0
    colA.set(o.c)
    colB.set(o.c2 ?? o.c)
    const lo = [Infinity, Infinity, Infinity]
    const up = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < tri.length; i++) {
      const v = tri[i]!
      if (v < lo[i % 3]!) lo[i % 3] = v
      if (v > up[i % 3]!) up[i % 3] = v
    }
    const dim = [up[0]! - lo[0]!, up[1]! - lo[1]!, up[2]! - lo[2]!]
    const y0 = lo[1]!
    const h = dim[1]! || 1
    const ao = o.ao ?? 0.22
    const jit = o.jitter ?? 0.05
    const surf = this.surfOf(o)
    const k = typeof o.s === 'number' ? o.s : 1
    const roof = surf === SURF.telha || surf === SURF.palha
    const upright = surf === SURF.pedra || roof

    // 1) normais das faces no espaço do modelo
    const n = tri.length / 9
    const P = new Float32Array(tri.length)
    const F = new Float32Array(n * 3)
    for (let i = 0; i < n * 3; i++) {
      va.set(tri[i * 3]!, tri[i * 3 + 1]!, tri[i * 3 + 2]!).applyMatrix4(m4)
      P[i * 3] = va.x
      P[i * 3 + 1] = va.y
      P[i * 3 + 2] = va.z
    }
    const at = new Map<string, number[]>()
    const keys: string[] = []
    const smooth = !o.radial && n > 2
    for (let i = 0; i < n; i++) {
      const j = i * 9
      vb.set(P[j + 3]! - P[j]!, P[j + 4]! - P[j + 1]!, P[j + 5]! - P[j + 2]!)
      vc.set(P[j + 6]! - P[j]!, P[j + 7]! - P[j + 1]!, P[j + 8]! - P[j + 2]!)
      vn.crossVectors(vb, vc)
      if (flip) vn.negate()
      F[i * 3] = vn.x
      F[i * 3 + 1] = vn.y
      F[i * 3 + 2] = vn.z
      if (smooth) for (let q = 0; q < 3; q++) {
        const key = `${Math.round(tri[j + q * 3]! * 2000)},${Math.round(tri[j + q * 3 + 1]! * 2000)},${Math.round(tri[j + q * 3 + 2]! * 2000)}`
        keys.push(key)
        const l = at.get(key)
        if (l) l.push(i)
        else at.set(key, [i])
      }
    }
    // 2) vértices com normal média das faces quase alinhadas, cor e coordenada de textura
    const e4 = m4.elements
    for (let i = 0; i < n; i++) {
      vn.set(F[i * 3]!, F[i * 3 + 1]!, F[i * 3 + 2]!)
      const len = vn.length()
      if (len < 1e-7) continue
      vn.divideScalar(len)
      const f = 1 + (this.rnd() - 0.5) * 2 * jit
      // eixo dominante no espaço da peça define o plano da textura
      const j = i * 9
      const lx = (tri[j + 4]! - tri[j + 1]!) * (tri[j + 8]! - tri[j + 2]!) - (tri[j + 5]! - tri[j + 2]!) * (tri[j + 7]! - tri[j + 1]!)
      const ly = (tri[j + 5]! - tri[j + 2]!) * (tri[j + 6]! - tri[j]!) - (tri[j + 3]! - tri[j]!) * (tri[j + 8]! - tri[j + 2]!)
      const lz = (tri[j + 3]! - tri[j]!) * (tri[j + 7]! - tri[j + 1]!) - (tri[j + 4]! - tri[j + 1]!) * (tri[j + 6]! - tri[j]!)
      const ax = Math.abs(lx)
      const ay = Math.abs(ly)
      const az = Math.abs(lz)
      const side = ay <= Math.max(ax, az)
      let U = 0
      let V = 1
      let sv = 1
      if (!side) {
        U = 0
        V = 2
        // telhados inclinados: as fiadas de telha descem a encosta
        if (roof && Math.abs(e4[1]!) > 0.1) {
          U = 2
          V = 0
          sv = e4[1]! < 0 ? -1 : 1
        } else if (roof && Math.max(ax, az) > ay * 0.2) {
          // água de telhado pouco inclinada que já vem na forma da peça
          U = ax > az ? 2 : 0
          V = ax > az ? 0 : 2
          sv = (ax > az ? lx : lz) > 0 ? -1 : 1
        }
      } else U = ax > az ? 2 : 0
      if (!upright && dim[U]! > dim[V]!) [U, V] = [V, U]
      const round = wrap > 0 && side
      const a0 = round ? Math.atan2(tri[j]!, tri[j + 2]!) : 0
      const ord = flip ? [0, 2, 1] : [0, 1, 2]
      for (const q of ord) {
        const x = tri[j + q * 3]!
        const y = tri[j + q * 3 + 1]!
        const z = tri[j + q * 3 + 2]!
        const t = (y - y0) / h
        this.pos.push(P[j + q * 3]!, P[j + q * 3 + 1]!, P[j + q * 3 + 2]!)
        if (o.radial) va.set(P[j + q * 3]! - o.radial[0], P[j + q * 3 + 1]! - o.radial[1], P[j + q * 3 + 2]! - o.radial[2]).normalize()
        else if (smooth) {
          va.set(0, 0, 0)
          for (const m of at.get(keys[i * 3 + q]!)!) {
            const mx = F[m * 3]!
            const my = F[m * 3 + 1]!
            const mz = F[m * 3 + 2]!
            const ml = Math.sqrt(mx * mx + my * my + mz * mz)
            if (ml > 1e-7 && (mx * vn.x + my * vn.y + mz * vn.z) / ml > 0.6) {
              va.x += mx
              va.y += my
              va.z += mz
            }
          }
          va.normalize()
        } else va.copy(vn)
        this.nor.push(va.x, va.y, va.z)
        // a sombra de baixo acompanha a curva, sem escurecer uma face inteira de uma vez
        const down = Math.min(1, Math.max(0, (-va.y - 0.2) / 0.5))
        const a = f * (1 - 0.28 * down * down * (3 - 2 * down)) * (1 - ao * (1 - t))
        this.col.push((colA.r + (colB.r - colA.r) * t) * a, (colA.g + (colB.g - colA.g) * t) * a, (colA.b + (colB.b - colA.b) * t) * a)
        this.bon.push(this.pivot[0], this.pivot[1], this.pivot[2], this.boneId + (this.biped ? 0.25 : 0))
        this.pv2.push(this.pivot2[0], this.pivot2[1], this.pivot2[2])
        this.mat.push(o.metal ?? 0, o.glow ?? 0)
        const c = [x, y, z]
        if (o.uv) this.sur.push(o.uv[(i * 3 + q) * 2]!, o.uv[(i * 3 + q) * 2 + 1]!, surf)
        else if (round) {
          let g = Math.abs(x) + Math.abs(z) < 1e-6 ? a0 : Math.atan2(x, z)
          if (g - a0 > Math.PI) g -= Math.PI * 2
          else if (g - a0 < -Math.PI) g += Math.PI * 2
          this.sur.push(g * wrap * k, y * k, surf)
        } else this.sur.push(c[U]! * k, c[V]! * k * sv, surf)
      }
    }
    return this
  }

  private geo(g: THREE.BufferGeometry, o: PartOpts, wrap = 0) {
    const n = g.index ? g.toNonIndexed() : g
    this.add(n.getAttribute('position').array, o, wrap)
    g.dispose()
    if (n !== g) n.dispose()
    return this
  }

  /** Caixa; de perto as quinas são chanfradas e pegam luz como peças de verdade. */
  box(w: number, h: number, d: number, o: PartOpts) {
    const m = Math.min(w, h, d)
    if (this.full && m >= 0.11 && (o.glow ?? 0) < 0.3) return this.add(chamfer(w / 2, h / 2, d / 2, Math.min(0.07, m * 0.16)), o)
    return this.geo(new THREE.BoxGeometry(w, h, d), o)
  }

  /** Caixa sem chanfro, para peças miúdas e repetidas: ameias, mísulas, cunhais. */
  brick(w: number, h: number, d: number, o: PartOpts) {
    return this.geo(new THREE.BoxGeometry(w, h, d), o)
  }

  /**
   * Telhado pontudo em fiadas que se sobrepõem, com o beiral mais aberto que o corpo. `n` lados; com 4, `r` é a meia
   * largura e as faces ficam alinhadas aos eixos. A origem é o centro do beiral.
   */
  spire(n: number, r: number, h: number, o: PartOpts, flare = 0.3, rows = 5) {
    const sides = n === 4 ? 4 : this.full ? Math.max(12, n) : this.mid ? 10 : 7
    const k = this.full ? rows : this.mid ? 3 : 2
    const R = n === 4 ? r * Math.SQRT2 : r
    const lip = this.full ? r * 0.055 : 0
    const at = (u: number) => R * ((1 - u) * (1 - flare) + flare * (1 - u) ** 3)
    const P = (j: number, q: number, y: number): V3 => { const a = ((j + 0.5) / sides) * Math.PI * 2; return [Math.sin(a) * q, y, Math.cos(a) * q] }
    const t: number[] = []
    for (let i = 0; i < k; i++) {
      const y0 = (h * i) / k - (i ? lip * 0.9 : 0)
      const y1 = (h * (i + 1)) / k
      const r0 = at(i / k) + (i ? lip : 0)
      const r1 = Math.max(0.01, at((i + 1) / k))
      for (let j = 0; j < sides; j++) t.push(...P(j, r0, y0), ...P(j + 1, r0, y0), ...P(j + 1, r1, y1), ...P(j, r0, y0), ...P(j + 1, r1, y1), ...P(j, r1, y1))
    }
    this.add(t, { ao: 0.28, jitter: 0.03, ...o }, n === 4 ? 0 : R * 0.7)
    // forro do beiral
    const f: number[] = []
    for (let j = 0; j < sides; j++) f.push(...P(j + 1, R, 0), ...P(j, R, 0), ...P(j, R * 0.55, 0.06), ...P(j + 1, R, 0), ...P(j, R * 0.55, 0.06), ...P(j + 1, R * 0.55, 0.06))
    return this.add(f, { c: '#3a2a1c', p: o.p, r: o.r, s: o.s, ao: 0 })
  }

  /** Viga reta entre dois pontos: cordas, estacas inclinadas e escoras. */
  beam(a: V3, b: V3, r: number, o: PartOpts, r2 = r, n = 5) {
    return this.tube([a, b], [r, r2], n, o)
  }

  /** Cilindro/cone facetado; a origem fica no centro. */
  cyl(rt: number, rb: number, h: number, n: number, o: PartOpts) {
    const r = Math.max(rt, rb)
    // cristais e telhados de quatro águas continuam facetados
    const seg = !this.full ? Math.max(this.mid ? (r < 0.05 ? 4 : 6) : 4, Math.min(n, Math.ceil(n * (this.mid ? 0.8 : 0.6)))) : n <= 4 || (o.glow ?? 0) > 0.3 || r < 0.055 ? n : Math.max(r < 0.3 ? 9 : 12, Math.round(n * 1.5))
    return this.geo(new THREE.CylinderGeometry(rt, rb, h, seg, 1), o, Math.max(0.05, rt < rb * 0.3 ? rb * 0.7 : (rt + rb) / 2))
  }

  ball(r: number, o: PartOpts, detail = 1) {
    return this.geo(new THREE.IcosahedronGeometry(r, this.full ? detail + (r >= 0.13 ? 1 : 0) : this.mid && r >= 0.09 ? 1 : 0), o, r)
  }

  torus(r: number, t: number, n: number, o: PartOpts, arc = Math.PI * 2) {
    return this.geo(new THREE.TorusGeometry(r, t, this.full && t > 0.045 ? 7 : 4, this.full ? Math.round(n * 1.35) : Math.ceil(n / 2), arc), o)
  }

  /** Pedra irregular. */
  rock(r: number, o: PartOpts, k = 0.25) {
    const g = new THREE.IcosahedronGeometry(r, this.full ? (r >= 0.35 ? 2 : 1) : 0)
    const a = g.getAttribute('position')
    const map = new Map<string, number>()
    for (let i = 0; i < a.count; i++) {
      const key = `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`
      if (!map.has(key)) map.set(key, 1 + (this.rnd() - 0.5) * 2 * k)
      const f = map.get(key)!
      a.setXYZ(i, a.getX(i) * f, a.getY(i) * f, a.getZ(i) * f)
    }
    return this.geo(g, o, r)
  }

  /** Chama viva: um plano que o vertex shader vira para a câmera. `w` é a meia largura. */
  fire(p: V3, w: number, h: number, c: string, c2: string) {
    vp.set(p[0], p[1], p[2]).applyMatrix4(this.stack[this.stack.length - 1]!)
    const at: V3 = [vp.x, vp.y, vp.z]
    const s = this.stack[this.stack.length - 1]!.getMaxScaleOnAxis()
    const A = new THREE.Color(c2)
    const B = new THREE.Color(c)
    const z = SURF.fogo + ((Math.abs(at[0] * 3.7 + at[2] * 5.1 + at[1]) % 1) * 0.4)
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as const) {
      const k = y ? B : A
      this.pos.push(...at)
      this.nor.push(0, 1, 0)
      this.col.push(k.r, k.g, k.b)
      this.bon.push(...at, BONE.fogo)
      this.pv2.push(w * s, h * s, 0)
      this.mat.push(0, 2.8)
      this.sur.push(x, y, z)
    }
    return this
  }

  /** Cartão de folhagem com as duas faces; cantos em ordem: base esquerda, base direita, ponta direita, ponta esquerda. */
  private card(A: V3, B: V3, C: V3, D: V3, o: PartOpts, v0 = 0, v1 = 1) {
    const uv = [0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1]
    this.add([...A, ...B, ...C, ...A, ...C, ...D, ...C, ...B, ...A, ...D, ...C, ...A], { jitter: 0, ao: 0, ...o, uv: [...uv, 1, v1, 1, v0, 0, v0, 0, v1, 1, v1, 0, v0] })
  }

  /** Copa em camadas: ramos de folhas voltados para fora, mais claros no alto, em volta de um miolo escuro. */
  crown(c: V3, r: V3, n: number, size: number, low: string, top: string) {
    const A = new THREE.Color(low)
    const B = new THREE.Color(top)
    const k = new THREE.Color()
    n = Math.max(6, Math.round(n * this.lush))
    size /= Math.sqrt(this.lush)
    this.geo(new THREE.IcosahedronGeometry(1, 1), { c: k.copy(A).multiplyScalar(0.45).getHex(), c2: k.copy(A).lerp(B, 0.5).multiplyScalar(0.72).getHex(), p: c, s: [r[0] * 0.74, r[1] * 0.74, r[2] * 0.74], ao: 0.3, surf: SURF.folha }, 1)
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.72
      const a = i * 2.39996 + this.rnd() * 0.6
      const q = Math.sqrt(Math.max(0, 1 - y * y))
      // a folha olha para fora, com um desvio que embaralha a silhueta
      const d = new THREE.Vector3(Math.sin(a) * q + (this.rnd() - 0.5) * 0.8, y + 0.25 + (this.rnd() - 0.5) * 0.7, Math.cos(a) * q + (this.rnd() - 0.5) * 0.8).normalize()
      const u = new THREE.Vector3(Math.cos(a), (this.rnd() - 0.5) * 0.8, -Math.sin(a)).cross(d).normalize()
      const v = new THREE.Vector3().crossVectors(d, u)
      const f = 0.82 + this.rnd() * 0.18
      const s = size * (0.8 + this.rnd() * 0.45) * 0.5
      const p = [c[0] + Math.sin(a) * q * r[0] * f, c[1] + y * r[1] * f, c[2] + Math.cos(a) * q * r[2] * f] as const
      const at = (x: number, z: number): V3 => [p[0] + (u.x * x + v.x * z) * s, p[1] + (u.y * x + v.y * z) * s, p[2] + (u.z * x + v.z * z) * s]
      const l = Math.min(1, Math.max(0, (y + 0.75) / 1.6)) * 0.85 + this.rnd() * 0.15
      k.copy(A).lerp(B, l).multiplyScalar((0.62 + 0.42 * l) * (0.9 + this.rnd() * 0.2))
      this.card(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), { c: k.getHex(), surf: SURF.folhagem, radial: [c[0], c[1] - r[1] * 0.45, c[2]] })
    }
    return this
  }

  /** Conífera: andares de galhos caídos em volta do tronco, curtos no alto. */
  fir(y0: number, y1: number, r: number, tiers: number, low: string, top: string, lean = 0) {
    const A = new THREE.Color(low)
    const B = new THREE.Color(top)
    const k = new THREE.Color()
    const H = y1 - y0
    // cada ramo de conífera é estreito: ralear demais abriria vãos entre os andares
    const lush = Math.max(0.85, this.lush)
    this.cyl(0.04, r * 0.52, H * 0.96, 9, { c: k.copy(A).multiplyScalar(0.5).getHex(), p: [0, y0 + H * 0.5, 0], ao: 0.3, surf: SURF.folha })
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1)
      const R = r * (1 - t * 0.8)
      const y = y0 + H * (0.06 + t * 0.8)
      const n = Math.round((12 - t * 6) * lush)
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 6.283 + i * 0.9 + (this.rnd() - 0.5) * 0.3
        const L = R * (0.9 + this.rnd() * 0.25)
        const w = (L * 0.27 + 0.13) / lush
        const X = Math.sin(a)
        const Z = Math.cos(a)
        const up = 0.26 + t * 0.3
        const drop = L * (0.56 - t * 0.2) + this.rnd() * 0.1
        const at = (q: number, s: number, h: number): V3 => [X * L * q + Z * w * s + lean * y * 0.02, y + h, Z * L * q - X * w * s]
        k.copy(A).lerp(B, j % 3 === i % 3 ? 1 : t * 0.5).multiplyScalar(0.82 + this.rnd() * 0.3)
        const o: PartOpts = { c: k.getHex(), surf: SURF.agulha, radial: [0, y - R * 1.1, 0] }
        const m = (q: number) => up - (up + drop) * q * q
        if (t > 0.6) {
          this.card(at(0, -1, m(0)), at(0, 1, m(0)), at(1, 1, m(1) + 0.06), at(1, -1, m(1) + 0.06), o)
          continue
        }
        // dois trechos: o galho sai do tronco e verga
        this.card(at(0, -1, m(0)), at(0, 1, m(0)), at(0.55, 1, m(0.55) - 0.04), at(0.55, -1, m(0.55) - 0.04), o, 0, 0.55)
        this.card(at(0.55, -1, m(0.55) - 0.04), at(0.55, 1, m(0.55) - 0.04), at(1, 1, m(1)), at(1, -1, m(1)), o, 0.55, 1)
      }
    }
    // ponteira
    for (const a of [0, 1.57]) this.card([-0.2 * Math.cos(a), y1 - 0.55, 0.2 * Math.sin(a)], [0.2 * Math.cos(a), y1 - 0.55, -0.2 * Math.sin(a)], [0.2 * Math.cos(a), y1 + 0.35, -0.2 * Math.sin(a)], [-0.2 * Math.cos(a), y1 + 0.35, 0.2 * Math.sin(a)], { c: k.copy(A).lerp(B, 0.6).getHex(), surf: SURF.agulha, radial: [0, y1 - 1, 0] })
    return this
  }

  /** Folhas soltas na superfície de uma copa: quebram a silhueta lisa. */
  leaves(c: V3, r: V3, n: number, size: number, o: PartOpts) {
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.7
      const a = i * 2.39996 + this.rnd() * 0.5
      const q = Math.sqrt(Math.max(0, 1 - y * y))
      const d: V3 = [Math.sin(a) * q, y, Math.cos(a) * q]
      const s = size * (0.7 + this.rnd() * 0.7)
      const x = c[0] + d[0] * r[0]
      const yy = c[1] + d[1] * r[1]
      const z = c[2] + d[2] * r[2]
      const t = this.rnd() * 6.28
      // losango inclinado para fora, com duas faces
      const ux = Math.cos(a) * Math.cos(t)
      const uy = Math.sin(t)
      const uz = -Math.sin(a) * Math.cos(t)
      const A: V3 = [x - ux * s * 0.5, yy - uy * s * 0.5, z - uz * s * 0.5]
      const B: V3 = [x + ux * s * 0.5, yy + uy * s * 0.5, z + uz * s * 0.5]
      const C: V3 = [x + d[0] * s * 0.95, yy + d[1] * s * 0.95 - s * 0.25, z + d[2] * s * 0.95]
      this.add([...A, ...B, ...C, ...B, ...A, ...C], { jitter: 0.22, ao: 0, surf: SURF.liso, ...o, radial: [c[0], c[1] - r[1] * 0.35, c[2]] })
    }
    return this
  }

  /** Seções octogonais empilhadas: torsos, membros, elmos e muralhas com quinas chanfradas. */
  loft(sec: Section[], o: PartOpts, caps = true) {
    const fine = this.full && sec.every(q => Math.max(q.w, q.d) < 1.3)
    // seções elípticas gastam lados conforme o tamanho; as de canto arredondado usam 16
    const oval = fine && sec.every(q => (q.b ?? 0.45) >= 0.78)
    const big = oval ? Math.max(...sec.map(q => Math.max(q.w, q.d))) : 0
    const N = oval ? (big < 0.13 ? 7 : big < 0.24 ? 9 : big < 0.36 ? 12 : 14) : fine ? 16 : 8
    const ring = (s: Section) => {
      const w = s.w / 2
      const d = s.d / 2
      const b = Math.min(w, d) * (s.b ?? 0.45)
      const x = s.x ?? 0
      const z = s.z ?? 0
      if (oval) return Array.from({ length: N }, (_, i) => { const a = ((i + 0.5) / N) * Math.PI * 2; return [Math.cos(a) * w + x, s.y, Math.sin(a) * d + z] as V3 })
      if (fine) {
        // cantos arredondados: corpos, roupas e elmos
        const out: V3[] = []
        for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) {
          for (let i = 0; i < 4; i++) {
            const a = (a0 + i / 3) * (Math.PI / 2)
            const m = b * 1.25
            const mx = Math.min(m, w)
            const mz = Math.min(m, d)
            out.push([sx * (w - mx) + Math.cos(a) * mx + x, s.y, sz * (d - mz) + Math.sin(a) * mz + z])
          }
        }
        return out
      }
      return [[w, d - b], [w - b, d], [-w + b, d], [-w, d - b], [-w, -d + b], [-w + b, -d], [w - b, -d], [w, -d + b]].map(([px, pz]) => [px! + x, s.y, pz! + z] as V3)
    }
    const t: number[] = []
    const tri = (a: V3, b: V3, c: V3) => t.push(...a, ...b, ...c)
    const rings = sec.map(ring)
    for (let i = 1; i < rings.length; i++) {
      const A = rings[i - 1]!
      const B = rings[i]!
      for (let k = 0; k < N; k++) {
        const n = (k + 1) % N
        tri(A[k]!, B[k]!, B[n]!)
        tri(A[k]!, B[n]!, A[n]!)
      }
    }
    if (caps) {
      const bottom = rings[0]!
      const top = rings[rings.length - 1]!
      for (let k = 1; k < N - 1; k++) {
        tri(bottom[0]!, bottom[k]!, bottom[k + 1]!)
        tri(top[0]!, top[k + 1]!, top[k]!)
      }
    }
    return this.add(t, o, fine ? Math.max(0.05, (sec[0]!.w + sec[sec.length - 1]!.w) / 4) : 0)
  }

  /** Volume orgânico: poucas seções viram uma superfície curva e contínua (músculos, tecidos, elmos). */
  body(sec: Section[], o: PartOpts, caps = true) {
    const S = sec.map(q => ({ x: 0, z: 0, b: 0.8, ...q }))
    if (!this.full || S.length < 3) return this.loft(S, o, caps)
    const out: typeof S = []
    const K = ['y', 'w', 'd', 'x', 'z', 'b'] as const
    for (let i = 0; i < S.length - 1; i++) {
      const [A, B, C, D] = [S[Math.max(0, i - 1)]!, S[i]!, S[i + 1]!, S[Math.min(S.length - 1, i + 2)]!]
      for (const t of [0, 0.5]) {
        const r = { ...B }
        if (t) for (const k of K) r[k] = 0.5 * (B[k] + C[k]) + (B[k] + C[k] - A[k] - D[k]) * 0.0625
        out.push(r)
      }
    }
    out.push(S[S.length - 1]!)
    return this.loft(out, o, caps)
  }

  /** Tubo que segue uma curva: chifres, caudas, mechas, arcos e galhos. */
  tube(pts: V3[], radii: number[], n: number, o: PartOpts) {
    const t: number[] = []
    const rings: V3[][] = []
    const sides = this.full ? n : Math.max(3, n - 2)
    const path = this.full && pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))) : null
    const steps = path ? (pts.length - 1) * 2 : pts.length - 1
    const at = (i: number) => (path ? path.getPoint(i / steps) : new THREE.Vector3(...pts[i]!))
    const nrm = new THREE.Vector3()
    const bin = new THREE.Vector3()
    const dir = new THREE.Vector3()
    for (let i = 0; i <= steps; i++) {
      const c = at(i)
      dir.subVectors(at(Math.min(steps, i + 1)), at(Math.max(0, i - 1))).normalize()
      if (i === 0) nrm.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0)
      bin.crossVectors(dir, nrm).normalize()
      nrm.crossVectors(bin, dir).normalize()
      const f = (i / steps) * (radii.length - 1)
      const a = Math.min(radii.length - 2, Math.floor(f))
      const r = Math.max(0.0015, radii[a]! + (radii[a + 1]! - radii[a]!) * (f - a))
      rings.push(Array.from({ length: sides }, (_, j) => {
        const g = (j / sides) * Math.PI * 2
        const x = Math.cos(g) * r
        const y = Math.sin(g) * r
        return [c.x + nrm.x * x + bin.x * y, c.y + nrm.y * x + bin.y * y, c.z + nrm.z * x + bin.z * y] as V3
      }))
    }
    for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      const [a, b, c, d] = [rings[i]![j]!, rings[i]![k]!, rings[i + 1]![k]!, rings[i + 1]![j]!]
      t.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
    const z = rings[steps]!
    for (let j = 1; j < sides - 1; j++) t.push(...rings[0]![0]!, ...rings[0]![j + 1]!, ...rings[0]![j]!, ...z[0]!, ...z[j]!, ...z[j + 1]!)
    return this.add(t, o)
  }

  /** Calota: ombreiras, elmos e capuzes. `gap` abre a frente (em radianos). */
  dome(r: number, theta: number, o: PartOpts, gap = 0) {
    return this.geo(new THREE.SphereGeometry(r, this.full ? 14 : this.mid ? 10 : 8, this.full ? 6 : 4, Math.PI / 2 + gap / 2, Math.PI * 2 - gap, 0, theta), o, r)
  }

  /** Saia ou manto com pregas; `rag` deixa a barra irregular. Visível pelos dois lados. */
  skirt(sec: Section[], folds: number, depth: number, o: PartOpts, rag = 0) {
    const N = this.full ? Math.max(20, folds * 3) : this.mid ? 14 : 8
    const t: number[] = []
    const last = sec.length - 1
    const P = (i: number, j: number): V3 => {
      const q = sec[i]!
      const g = (j / N) * Math.PI * 2
      const k = i / last
      const m = this.full ? 1 + Math.cos(g * folds + Math.sin(g * 2) * 0.8) * depth * k : 1
      const drop = i === last && this.full ? (Math.sin(g * 5.3) + Math.sin(g * 8.7 + 1)) * rag * 0.5 : 0
      return [Math.sin(g) * q.w * 0.5 * m + (q.x ?? 0), q.y + drop, Math.cos(g) * q.d * 0.5 * m + (q.z ?? 0)]
    }
    const inner: number[] = []
    for (let i = 0; i < last; i++) for (let j = 0; j < N; j++) {
      const a = P(i, j)
      const b = P(i, (j + 1) % N)
      const c = P(i + 1, (j + 1) % N)
      const d = P(i + 1, j)
      t.push(...a, ...d, ...c, ...a, ...c, ...b)
      if (this.full) inner.push(...a, ...c, ...d, ...a, ...b, ...c)
    }
    this.add(t, { surf: SURF.pano, ...o })
    if (this.full) this.add(inner, { surf: SURF.pano, ...o, c: '#1d1712', c2: undefined })
    return this
  }

  /** Lâmina com fio e nervura central; cada lado é uma peça, para a nervura brilhar. */
  blade(prof: [number, number][], thick: number, o: PartOpts) {
    const h = prof[prof.length - 1]![0]
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      const t: number[] = []
      for (let i = 1; i < prof.length; i++) {
        const [y0, w0] = prof[i - 1]!
        const [y1, w1] = prof[i]!
        const z0 = thick * (1 - (y0 / h) * 0.6) * sz
        const z1 = (i === prof.length - 1 ? 0 : thick * (1 - (y1 / h) * 0.6)) * sz
        const q: V3[] = [[0, y0, z0], [w0 * sx, y0, 0], [w1 * sx, y1, 0], [0, y1, z1]]
        const f = sx * sz > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]
        for (const k of f) t.push(...q[k]!)
      }
      this.add(t, o)
    }
    return this
  }

  /** Placa curva (escudos, tassetas): `half` dá a meia largura em cada altura v. */
  curved(h: number, half: (v: number) => number, bend: number, o: PartOpts, u0 = -1, u1 = 1, v0 = 0, v1 = 1, back = true) {
    const nx = this.full ? Math.max(2, Math.round(5 * (u1 - u0))) : 2
    const ny = this.full ? Math.max(2, Math.round(9 * (v1 - v0))) : 3
    const t: number[] = []
    const P = (i: number, j: number): V3 => {
      const u = u0 + (u1 - u0) * (i / nx)
      const v = v0 + (v1 - v0) * (j / ny)
      const x = u * half(v)
      return [x, h * (0.5 - v), -bend * (x * x) / 0.09]
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const a = P(i, j)
      const b = P(i + 1, j)
      const c = P(i + 1, j + 1)
      const d = P(i, j + 1)
      t.push(...a, ...d, ...c, ...a, ...c, ...b)
    }
    this.add(t, o)
    if (!back) return this
    const r: number[] = []
    for (let i = 0; i < t.length; i += 9) r.push(t[i]!, t[i + 1]!, t[i + 2]! - 0.012, t[i + 6]!, t[i + 7]!, t[i + 8]! - 0.012, t[i + 3]!, t[i + 4]!, t[i + 5]! - 0.012)
    return this.add(r, { ...o, c: '#4a3524', c2: undefined, metal: 0, surf: SURF.madeira })
  }

  /** Tufos de pelo em volta de uma elipse: golas, cintos e ombros. */
  fur(y: number, rx: number, rz: number, n: number, len: number, o: PartOpts, down = 0.9) {
    const m = this.full ? n : Math.ceil(n / 2)
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2 + this.rnd() * 0.3
      const l = len * (0.75 + this.rnd() * 0.5)
      const [x, z] = [Math.sin(a), Math.cos(a)]
      this.tube([[x * rx, y, z * rz], [x * (rx + l * 0.55), y - l * 0.18 * down, z * (rz + l * 0.55)], [x * (rx + l * 0.7), y - l * down, z * (rz + l * 0.7)]], [len * 0.34, len * 0.3, 0], 4, { jitter: 0.18, ...o })
    }
    return this
  }

  /** Polígono extrudado no eixo Z (lâminas, escudos, machados). */
  plate(pts: [number, number][], depth: number, o: PartOpts, bevel = 0) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])))
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0 && this.full, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 })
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
    if (!this.full) {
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
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.sur, 3))
    g.computeBoundingSphere()
    return g
  }
}
