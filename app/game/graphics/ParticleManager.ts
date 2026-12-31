import * as THREE from 'three'
import { SHARED } from './materials'

const VERT = `
attribute vec3 aVel; attribute vec4 aData; attribute vec4 aCol;
uniform float uTime; uniform float uScale; varying vec4 vC;
void main(){
  float age = uTime - aData.x; float k = age / aData.y;
  if (k < 0. || k > 1.) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; vC = vec4(0.); return; }
  float drag = 1. - .45*k;
  vec3 p = position + aVel * age * drag; p.y += -.5 * aCol.w * age * age;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = mix(aData.z, aData.w, k) * uScale / max(.1, -mv.z);
  vC = vec4(aCol.rgb, 1. - smoothstep(.45, 1., k));
}`
const FRAG = `
varying vec4 vC; uniform float uAdd;
void main(){
  vec2 q = gl_PointCoord - .5; float d = length(q) * 2.;
  if (d > 1.) discard;
  float a = uAdd > .5 ? pow(1. - d, 1.6) : smoothstep(1., .35, d) * .55;
  gl_FragColor = vec4(vC.rgb * (uAdd > .5 ? 1.6 : 1.), a * vC.a);
  #include <colorspace_fragment>
}`

/** Partículas simuladas na GPU: a CPU só escreve no nascimento. */
class Pool {
  readonly points: THREE.Points
  private i = 0
  private lo = Infinity
  private hi = -1
  private wrapped = false
  private attrs: THREE.BufferAttribute[]
  readonly uniforms = { uTime: SHARED.uTime, uScale: { value: 600 }, uAdd: { value: 1 } }

  constructor(readonly cap: number, additive: boolean) {
    const g = new THREE.BufferGeometry()
    const mk = (n: string, s: number) => {
      const a = new THREE.BufferAttribute(new Float32Array(cap * s), s)
      a.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(n, a)
      return a
    }
    this.attrs = [mk('position', 3), mk('aVel', 3), mk('aData', 4), mk('aCol', 4)]
    ;(this.attrs[2]!.array as Float32Array).fill(-100)
    this.uniforms.uAdd.value = additive ? 1 : 0
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })
    this.points = new THREE.Points(g, m)
    this.points.frustumCulled = false
    this.points.renderOrder = additive ? 6 : 5
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, c: THREE.Color, grav: number) {
    const i = this.i
    const [p, v, d, q] = this.attrs.map(a => a.array as Float32Array) as [Float32Array, Float32Array, Float32Array, Float32Array]
    p.set([x, y, z], i * 3)
    v.set([vx, vy, vz], i * 3)
    d.set([SHARED.uTime.value, life, s0, s1], i * 4)
    q.set([c.r, c.g, c.b, grav], i * 4)
    this.lo = Math.min(this.lo, i)
    this.hi = Math.max(this.hi, i)
    this.i++
    if (this.i >= this.cap) {
      this.i = 0
      this.wrapped = true
    }
  }

  flush() {
    if (this.hi < 0) return
    for (const a of this.attrs) {
      a.clearUpdateRanges()
      if (!this.wrapped) a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize)
      a.needsUpdate = true
    }
    this.lo = Infinity
    this.hi = -1
    this.wrapped = false
  }

  dispose() {
    this.points.geometry.dispose()
    ;(this.points.material as THREE.Material).dispose()
  }
}

const C = (h: string) => new THREE.Color(h)
const PAL = {
  fogo: [C('#ffb43a'), C('#ff6a1f'), C('#ffe48a')], gelo: [C('#bdf2ff'), C('#6fcdf0')], raio: [C('#cfeaff'), C('#7fb8ff')],
  veneno: [C('#a8f05a'), C('#5fb030')], arcano: [C('#d9b0ff'), C('#8f55ff')], sagrado: [C('#fff2b0'), C('#ffd35a')], fisico: [C('#ffe9c0'), C('#ffc56a')],
}
const DUST = [C('#b59a72'), C('#94805f'), C('#c9b48a')]
const SMOKE = [C('#4a443e'), C('#6b645b'), C('#2f2b28')]

export class ParticleManager {
  readonly group = new THREE.Group()
  private add: Pool
  private norm: Pool
  /** multiplicador de quantidade conforme a qualidade */
  density = 1

  constructor(cap: number) {
    this.add = new Pool(cap, true)
    this.norm = new Pool(Math.round(cap * 0.6), false)
    this.group.add(this.norm.points, this.add.points)
  }

  setScale(h: number, fov: number) {
    const s = h / (2 * Math.tan((fov * Math.PI) / 360))
    this.add.uniforms.uScale.value = this.norm.uniforms.uScale.value = s
  }

  private n(v: number) {
    const q = v * this.density
    return Math.floor(q) + (Math.random() < q % 1 ? 1 : 0)
  }

  spark(x: number, y: number, z: number, type: keyof typeof PAL, count = 6, speed = 5) {
    const pal = PAL[type]
    for (let i = this.n(count); i > 0; i--) {
      const a = Math.random() * 6.283
      const s = speed * (0.4 + Math.random())
      this.add.emit(x, y, z, Math.cos(a) * s, Math.random() * speed * 0.9, Math.sin(a) * s, 0.25 + Math.random() * 0.25, 0.28, 0.04, pal[i % pal.length]!, 14)
    }
  }

  boom(x: number, y: number, z: number, r: number, type: keyof typeof PAL) {
    const pal = PAL[type]
    this.add.emit(x, y + 0.6, z, 0, 0, 0, 0.22, r * 1.5, r * 2.4, pal[pal.length - 1]!, 0)
    for (let i = this.n(8 + r * 5); i > 0; i--) {
      const a = Math.random() * 6.283
      const s = r * (1 + Math.random() * 1.8)
      this.add.emit(x, y + 0.4, z, Math.cos(a) * s, 1 + Math.random() * r * 1.6, Math.sin(a) * s, 0.35 + Math.random() * 0.4, 0.45 + r * 0.06, 0.05, pal[i % pal.length]!, 9)
    }
    if (type === 'fogo' || type === 'fisico') {
      for (let i = this.n(4 + r * 2); i > 0; i--) {
        const a = Math.random() * 6.283
        this.norm.emit(x + Math.cos(a) * r * 0.4, y + 0.4, z + Math.sin(a) * r * 0.4, Math.cos(a) * r * 0.5, 1.4 + Math.random() * 1.6, Math.sin(a) * r * 0.5, 0.8 + Math.random() * 0.8, 0.8, 2 + r * 0.35, (type === 'fogo' ? SMOKE : DUST)[i % 3]!, -0.4)
      }
    }
  }

  dust(x: number, y: number, z: number, count: number, spread = 1.4) {
    for (let i = this.n(count); i > 0; i--) {
      const a = Math.random() * 6.283
      const s = spread * (0.4 + Math.random())
      this.norm.emit(x + Math.cos(a) * 0.3, y + 0.15, z + Math.sin(a) * 0.3, Math.cos(a) * s, 0.5 + Math.random() * 1.2, Math.sin(a) * s, 0.5 + Math.random() * 0.5, 0.35, 1.2, DUST[i % 3]!, 0.6)
    }
  }

  smoke(x: number, y: number, z: number, big = 1) {
    this.norm.emit(x, y, z, (Math.random() - 0.3) * 0.5, 1.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4, 2 + Math.random() * 1.4, 0.4 * big, 2.1 * big, SMOKE[(Math.random() * 3) | 0]!, -0.12)
  }

  ember(x: number, y: number, z: number, type: keyof typeof PAL = 'fogo') {
    const p = PAL[type]
    this.add.emit(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7, 1 + Math.random() * 1.4, (Math.random() - 0.5) * 0.7, 0.6 + Math.random() * 0.7, 0.2, 0.04, p[(Math.random() * p.length) | 0]!, -0.6)
  }

  heal(x: number, y: number, z: number) {
    for (let i = this.n(6); i > 0; i--) this.add.emit(x + (Math.random() - 0.5) * 1.1, y + Math.random(), z + (Math.random() - 0.5) * 1.1, 0, 1.4 + Math.random(), 0, 0.8, 0.24, 0.05, PAL.veneno[0]!, 0)
  }

  coin(x: number, y: number, z: number) {
    for (let i = this.n(4); i > 0; i--) this.add.emit(x, y + 0.8, z, (Math.random() - 0.5) * 2.4, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 2.4, 0.4, 0.22, 0.03, PAL.sagrado[1]!, 6)
  }

  update() {
    this.add.flush()
    this.norm.flush()
  }

  dispose() {
    this.add.dispose()
    this.norm.dispose()
  }
}
