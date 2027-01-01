import * as THREE from 'three'
import { lookOf } from '../systems/EraSystem'
import type { GameEvent } from '../core/events'
import type { World } from '../core/World'
import type { Building } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { surface } from './ground'
import { SHARED, type MaterialSet } from './materials'
import { bitGeo, projectileGeo } from './models/props'
import type { QualityDef } from './quality'

/** Marcas que a batalha deixa no chão. */
export const SCAR = { cratera: 0, queimadura: 1, gelo: 2, acido: 3, cinza: 4, pegada: 5 } as const

const VERT = `
attribute vec4 aP; attribute vec3 aT; varying vec4 vP; varying float vK; uniform float uTime;
void main(){
  vP = aP; float age = uTime - aT.x;
  vec4 mv = viewMatrix * vec4(position, 1.);
  vK = aT.z * smoothstep(0., .15, age) * (1. - smoothstep(aT.y * .7, aT.y, age)) * (1. - smoothstep(110., 190., -mv.z));
  gl_Position = vK > .001 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
}`
/* A cor multiplica o chão por dois: cinza médio não muda nada, mais escuro marca, mais claro levanta. Assim a marca acompanha a luz do dia e da noite. */
const FRAG = `
varying vec4 vP; varying float vK; uniform float uLin;
float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 p = vP.xy; float r = length(p); vec3 c = vec3(.5);
  if (vP.z > 4.5) {
    float a = length(p * vec2(1.9, 1.)); c = vec3(.5 - .2 * smoothstep(.95, .55, a) + .06 * smoothstep(.25, 0., abs(a - 1.08)));
  } else {
    float ang = atan(p.y, p.x); vec2 s = vec2(vP.w * 17., vP.w * 5.);
    float e = r + (n(p * 3.1 + s) - .5) * .42 + (n(p * 8. + s) - .5) * .16;
    float body = smoothstep(.92, .25, e);
    if (vP.z < .5) {
      float rim = smoothstep(.2, 0., abs(e - .74));
      c += vec3(-.34, -.35, -.35) * smoothstep(.66, .2, e) + rim * (.05 + .14 * dot(p / max(r, .01), vec2(-.5, .8)));
      c -= .1 * step(.62, n(vec2(ang * 5., r * 2.) + s)) * smoothstep(1., .7, r) * smoothstep(.6, .8, r);
    } else if (vP.z < 1.5) {
      float ray = n(vec2(ang * 4.5, 1.) + s) * .5; c += vec3(-.4, -.42, -.43) * smoothstep(.95, .1, e + ray * r * .8);
    } else if (vP.z < 2.5) c += vec3(.1, .17, .23) * body * (.5 + .6 * n(p * 9. + s));
    else if (vP.z < 3.5) c += vec3(-.17, .03, -.24) * body * (.6 + .5 * n(p * 6. + s));
    else c += vec3(-.13, -.14, -.13) * body * (.3 + n(p * 11. + s));
  }
  c = mix(vec3(.5), c, vK * smoothstep(1., .9, r));
  gl_FragColor = vec4(uLin > .5 ? pow(c * 2., vec3(2.2)) * .5 : c, 1.);
}`

/** Retalhos moldados ao terreno, todos numa única malha; o mais antigo cede o lugar. */
class Patches {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private i = 0
  private lo = Infinity
  private hi = -1
  private per: number

  constructor(private parent: THREE.Object3D, private w: World, readonly max: number, private seg: number, linear: boolean) {
    const v = this.per = (seg + 1) ** 2
    const g = new THREE.BufferGeometry()
    for (const [k, s] of [['position', 3], ['aP', 4], ['aT', 3]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(max * v * s), s).setUsage(THREE.DynamicDrawUsage))
    const ix: number[] = []
    for (let q = 0; q < max; q++) for (let b = 0; b < seg; b++) for (let a = 0; a < seg; a++) {
      const o = q * v + b * (seg + 1) + a
      ix.push(o, o + seg + 1, o + 1, o + 1, o + seg + 1, o + seg + 2)
    }
    g.setIndex(ix)
    const t = g.getAttribute('aT').array as Float32Array
    for (let k = 0; k < t.length; k += 3) t[k] = -1e4
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uLin: { value: linear ? 1 : 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -6
    this.mesh.matrixAutoUpdate = false
    parent.add(this.mesh)
  }

  add(kind: number, x: number, z: number, r: number, rot: number, life: number, alpha: number) {
    const g = this.mesh.geometry
    const [P, A, T] = ['position', 'aP', 'aT'].map(k => g.getAttribute(k).array as Float32Array) as [Float32Array, Float32Array, Float32Array]
    const n = this.seg
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    const seed = Math.random()
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const k = this.i * this.per + j * (n + 1) + i
      const lx = (i / n) * 2 - 1
      const lz = (j / n) * 2 - 1
      const wx = x + (lx * c + lz * s) * r
      const wz = z + (lz * c - lx * s) * r
      P.set([wx, surface(this.w.map, wx, wz) + 0.09, wz], k * 3)
      A.set([lx, lz, kind, seed], k * 4)
      T.set([SHARED.uTime.value, life, alpha], k * 3)
    }
    this.lo = Math.min(this.lo, this.i)
    this.hi = Math.max(this.hi, this.i)
    this.i = (this.i + 1) % this.max
  }

  flush() {
    if (this.hi < 0) return
    for (const k of ['position', 'aP', 'aT']) {
      const a = this.mesh.geometry.getAttribute(k) as THREE.BufferAttribute
      a.clearUpdateRanges()
      a.addUpdateRange(this.lo * this.per * a.itemSize, (this.hi - this.lo + 1) * this.per * a.itemSize)
      a.needsUpdate = true
    }
    this.lo = Infinity
    this.hi = -1
  }

  dispose() {
    this.parent.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}

const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler(0, 0, 0, 'YXZ')
const P = new THREE.Vector3()
const S = new THREE.Vector3()

/** Objetos largados no campo: flechas fincadas, pedras e tábuas. Afundam quando o tempo acaba. */
class Litter {
  readonly mesh: THREE.InstancedMesh
  private till: Float64Array
  private i = 0
  live = 0
  constructor(private parent: THREE.Object3D, geo: THREE.BufferGeometry, mats: MaterialSet, readonly max: number, shadow: boolean) {
    this.till = new Float64Array(max)
    const m = this.mesh = new THREE.InstancedMesh(geo, mats.prop, max)
    m.customDepthMaterial = mats.propDepth
    m.castShadow = shadow
    m.receiveShadow = true
    m.frustumCulled = false
    m.visible = false
    M.makeScale(0, 0, 0)
    for (let i = 0; i < max; i++) m.setMatrixAt(i, M)
    parent.add(m)
  }
  add(m: THREE.Matrix4, until: number) {
    this.mesh.setMatrixAt(this.i, m)
    this.till[this.i] = until
    this.i = (this.i + 1) % this.max
    this.mesh.instanceMatrix.needsUpdate = true
  }
  sweep(now: number) {
    this.live = 0
    for (let i = 0; i < this.max; i++) {
      if (!this.till[i]) continue
      if (this.till[i]! > now) { this.live++; continue }
      this.till[i] = 0
      this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0))
      this.mesh.instanceMatrix.needsUpdate = true
    }
    this.mesh.visible = this.live > 0
  }
  dispose() {
    this.parent.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.dispose()
  }
}

const SOFT: Record<string, number> = { gelida: 1, deserto: 0.9, cinzas: 0.85, abismo: 0.7 }
const WOODEN = new Set(['barricada', 'fazenda', 'mercado', 'quartel', 'oficina', 'torre_arqueiros', 'espinhos'])

/** Cicatrizes da batalha: só desenho, com limite e duração definidos pela qualidade. Não entram no salvamento. */
export class ScarRenderer {
  private marks: Patches
  private steps: Patches | null
  private arrows: Litter
  private stones: Litter
  private planks: Litter
  private life: number
  private walked = new WeakMap<object, { x: number; z: number; side: number }>()
  private flying = new Map<object, { x: number; z: number; rot: number }>()
  /** quantos terços da vida cada construção já perdeu, para soltar entulho uma vez só */
  private worn = new Map<number, number>()
  private t = 0
  private soft: number

  constructor(parent: THREE.Object3D, private w: World, mats: MaterialSet, q: QualityDef, linear: boolean) {
    const s = q.scars
    this.life = s.life
    this.soft = SOFT[lookOf(w).id] ?? 0.5
    this.marks = new Patches(parent, w, s.marks, 6, linear)
    this.steps = s.steps ? new Patches(parent, w, s.steps, 1, linear) : null
    const shadow = q.shadow > 0
    this.arrows = new Litter(parent, projectileGeo('flecha'), mats, s.bits, false)
    this.stones = new Litter(parent, bitGeo('pedra'), mats, s.bits, shadow)
    this.planks = new Litter(parent, bitGeo('madeira'), mats, Math.ceil(s.bits / 2), shadow)
  }

  get count() { return { arrows: this.arrows.live, stones: this.stones.live, planks: this.planks.live } }

  private wet(x: number, z: number) { return this.w.map.riverDist(x, z) < 4.6 }
  mark(kind: number, x: number, z: number, r: number, k = 1) {
    if (!this.wet(x, z)) this.marks.add(kind, x, z, r, Math.random() * 6.28, this.life * (0.8 + Math.random() * 0.4), k)
  }

  handle(e: GameEvent) {
    switch (e.t) {
      case 'boom': {
        if (e.r < 1.2) break
        const k = e.type === 'gelo' ? SCAR.gelo : e.type === 'veneno' ? SCAR.acido : e.type === 'fisico' ? SCAR.cratera : e.type === 'sagrado' ? -1 : SCAR.queimadura
        if (k >= 0) this.mark(k, e.x, e.z, Math.min(5, e.r * (k === SCAR.cratera ? 0.75 : 0.95)))
        break
      }
      case 'death': {
        const u = e.unit
        if (u.boss) this.mark(SCAR.cratera, u.x, u.z, 4.5)
        else if (u.burnT > 0) this.mark(SCAR.cinza, u.x, u.z, 0.9 * u.scale)
        break
      }
      case 'collapse': {
        const b = e.b
        this.worn.delete(b.id)
        this.mark(SCAR.cinza, b.x, b.z, Math.max(b.hw, b.hd) * 1.5)
        this.rubble(b, 8, 0.9)
        break
      }
    }
  }

  /** Entulho em volta (ou por cima, quando a construção caiu). */
  private rubble(b: Building, n: number, inside = 0) {
    const pool = b.ring && b.level < 3 || WOODEN.has(b.type) ? this.planks : this.stones
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28
      const k = inside ? Math.sqrt(Math.random()) * inside : 1.05 + Math.random() * 0.25
      const x = b.x + Math.cos(a) * (b.hw + (inside ? 0 : 0.3)) * k * 1.2
      const z = b.z + Math.sin(a) * (b.hd + (inside ? 0 : 0.3)) * k * 1.2
      if (this.wet(x, z)) continue
      E.set(Math.random() * 0.5, Math.random() * 6.28, Math.random() * 0.5)
      pool.add(M.compose(P.set(x, surface(this.w.map, x, z) + 0.04, z), Q.setFromEuler(E), S.setScalar(0.6 + Math.random() * 0.8)), SHARED.uTime.value + this.life)
    }
  }

  private step(u: { x: number; z: number; rot: number }, stride: number, size: number, k: number) {
    let p = this.walked.get(u)
    if (!p) this.walked.set(u, p = { x: u.x, z: u.z, side: 1 })
    const d = Math.hypot(u.x - p.x, u.z - p.z)
    if (d < stride) return
    const far = d > stride * 4
    p.x = u.x
    p.z = u.z
    p.side = -p.side
    if (far || this.wet(u.x, u.z)) return
    const o = p.side * size * 0.62
    this.steps!.add(SCAR.pegada, u.x + Math.cos(u.rot) * o, u.z - Math.sin(u.rot) * o, size, u.rot, Math.min(26, this.life * 0.3), this.soft * k)
  }

  /** `tx, tz, view`: o que a câmera enxerga; fora dali ninguém deixa pegada. */
  update(dt: number, tx: number, tz: number, view: number) {
    const { w } = this
    for (const p of w.projectiles) {
      if (p.kind !== 'flecha') continue
      const was = this.flying.get(p)
      if (p.active) {
        const rot = Math.atan2(p.x - p.px, p.z - p.pz)
        if (was) { was.x = p.x; was.z = p.z; if (p.x !== p.px || p.z !== p.pz) was.rot = rot } else this.flying.set(p, { x: p.x, z: p.z, rot })
      } else if (was) {
        this.flying.delete(p)
        // uma em cada três erra o corpo e finca no chão
        if (Math.random() < 0.35) this.stick(was.x + Math.random() * 1.6 - 0.8, was.z + Math.random() * 1.6 - 0.8, was.rot)
      }
    }
    for (const z of w.zones) if (z.kind === 'chuva' && Math.random() < dt * 14) {
      const a = Math.random() * 6.28
      const r = Math.sqrt(Math.random()) * z.r
      this.stick(z.x + Math.cos(a) * r, z.z + Math.sin(a) * r, a)
    }
    if (this.steps) {
      const v2 = Math.min(40, view) ** 2
      const walk = (u: Unit) => {
        if (!u.alive || u.flying || u.move < 0.3 || (u.x - tx) ** 2 + (u.z - tz) ** 2 > v2 || u.boss?.def.flying) return
        const big = u.boss ? 2.2 : 1
        this.step(u, 0.72 * u.scale * big ** 0.5, 0.2 * u.scale * big ** 0.5, big > 1 ? 1.5 : 1)
      }
      for (const u of w.enemies) walk(u)
      for (const u of w.soldiers) walk(u)
      if (w.hero.alive && w.hero.move > 0.3) this.step(w.hero, 0.75, 0.22, 1.15)
      this.steps.flush()
    }
    this.marks.flush()
    if ((this.t -= dt) > 0) return
    this.t = 0.5
    const now = SHARED.uTime.value
    for (const l of [this.arrows, this.stones, this.planks]) l.sweep(now)
    for (const b of w.buildings) {
      if (b === w.castle || b.buildT > 0) continue
      const k = Math.floor((1 - b.hp / b.maxHp) * 3)
      const was = this.worn.get(b.id) ?? 0
      if (k === was) continue
      this.worn.set(b.id, k)
      if (k > was) this.rubble(b, 2 + k)
    }
  }

  private stick(x: number, z: number, rot: number) {
    if (this.wet(x, z)) return
    E.set(0.85 + Math.random() * 0.45, rot, 0)
    this.arrows.add(M.compose(P.set(x, surface(this.w.map, x, z) + 0.28, z), Q.setFromEuler(E), S.setScalar(1)), SHARED.uTime.value + this.life * 0.6)
  }

  dispose() {
    this.marks.dispose()
    this.steps?.dispose()
    for (const l of [this.arrows, this.stones, this.planks]) l.dispose()
  }
}
