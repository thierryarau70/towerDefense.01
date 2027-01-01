import * as THREE from 'three'
import type { GameEvent } from '../core/events'
import { lerp } from '../core/math'
import type { World } from '../core/World'
import type { ProjectileKind, ResourceKey } from '../data/types'
import type { DamageType } from '../entities/Projectile'
import { type Decal, DecalPool, SHAPE } from './Decals'
import { InstancedBatch } from './InstancedBatch'
import { SHARED, type MaterialSet } from './materials'
import { BALANCE } from '../data/balance'
import { meteorGeo, orbGeo, orbitBladeGeo, pickupGeo, projectileGeo } from './models/props'
import type { ParticleManager } from './ParticleManager'

const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler(0, 0, 0, 'YXZ')
const P = new THREE.Vector3()
const S = new THREE.Vector3()
const TELE: Record<string, string> = { fogo: '#ff5a1f', gelo: '#35c8ff', raio: '#7f9dff', terra: '#ff8a3a', sombra: '#b04aff' }
const TRAIL: Partial<Record<ProjectileKind, DamageType>> = { fogo: 'fogo', gelo: 'gelo', arcano: 'arcano', veneno: 'veneno', luz: 'sagrado', osso: 'veneno' }
const DMG: Record<DamageType, number> = { fisico: 0xffffff, fogo: 0xffa03a, gelo: 0x9fe8ff, raio: 0xa8ccff, veneno: 0xa6ec58, arcano: 0xd3a4ff, sagrado: 0xffec9a }

/** raio em que as Lâminas Orbitais giram; a ponta chega aos 3,4 m do corte */
const ORBIT = 2.7

interface Fx { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dur: number }

/** Projéteis, avisos no chão, ondas de choque, rastros de arma, raios e colunas de luz. */
export class EffectsRenderer {
  private proj = new Map<ProjectileKind, InstancedBatch>()
  private picks = new Map<ResourceKey, InstancedBatch>()
  private meteor: InstancedBatch
  private tele: DecalPool
  private rings: DecalPool
  private byId = new Map<number, Decal>()
  private swings: Fx[] = []
  private beams: Fx[] = []
  private pillars: Fx[] = []
  /** lâminas em volta do herói, o rastro de luz delas e o orbe familiar */
  private blades: InstancedBatch
  private trail: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null
  private trailN = 0
  private orbs: InstancedBatch
  private form: Decal | null = null
  readonly range: Decal
  readonly grid: Decal
  readonly mark: Decal

  constructor(private parent: THREE.Object3D, private w: World, private mats: MaterialSet, private fx: ParticleManager) {
    this.tele = new DecalPool(parent, w.map, false, 72)
    this.rings = new DecalPool(parent, w.map, true, 22)
    this.meteor = new InstancedBatch(meteorGeo(), mats.prop, null, 8, false, parent, false)
    this.blades = new InstancedBatch(orbitBladeGeo(), mats.orbit, mats.propDepth, 5, true, parent, false)
    this.orbs = new InstancedBatch(orbGeo(), mats.orbit, null, 3, false, parent, false)
    const one = new DecalPool(parent, w.map, false)
    this.range = one.get()
    this.range.active = true
    this.grid = one.get()
    this.grid.active = true
    this.mark = one.get()
  }

  /** Um arco de luz atrás de cada lâmina: some da ponta até a cauda. */
  private trailMesh(n: number) {
    if (this.trail && this.trailN === n) return this.trail
    this.dropTrail()
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    const seg = 14
    const len = Math.min(1.25, (Math.PI * 2) / n * 0.72)
    for (let b = 0; b < n; b++) {
      for (let i = 0; i <= seg; i++) {
        const k = i / seg
        // gira no sentido de +ângulo: o rastro fica para trás
        const a = (b / n) * Math.PI * 2 - k * len
        const c = (1 - k) ** 1.6 * 0.55
        for (const r of [ORBIT - 0.2 * (1 - k), ORBIT + 0.34 * (1 - k * 0.6)]) {
          pos.push(Math.sin(a) * r, 0, Math.cos(a) * r)
          col.push(c * 0.72, c * 0.88, c)
        }
        if (i < seg) {
          const o = (b * (seg + 1) + i) * 2
          idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }))
    this.trail.frustumCulled = false
    this.trail.renderOrder = 7
    this.trailN = n
    this.parent.add(this.trail)
    return this.trail
  }

  private dropTrail() {
    if (!this.trail) return
    this.parent.remove(this.trail)
    this.trail.geometry.dispose()
    this.trail.material.dispose()
    this.trail = null
    this.trailN = 0
  }

  /** O que acompanha o herói o tempo todo: lâminas, orbe e o círculo da forma lendária. */
  private companions(a: number) {
    const w = this.w
    const h = w.hero
    const x = lerp(h.px, h.x, a)
    const z = lerp(h.pz, h.z, a)
    const y = w.map.height(x, z)
    // relógio da simulação, suavizado entre dois passos: para junto com a partida
    const t = w.time + (a - 1) * BALANCE.tick
    const bl = h.alive ? w.effect('blades') : 0
    this.blades.begin()
    if (bl) {
      const n = Math.min(5, 2 + Math.ceil(bl))
      const spin = t * (w.synergies.has('tornado') ? 7.5 : 5.4)
      for (let i = 0; i < n; i++) {
        const q = spin + (i / n) * Math.PI * 2
        E.set(0, q + Math.PI / 2 + 0.22, 0.35)
        M.compose(P.set(x + Math.sin(q) * ORBIT, y + 1.15 + Math.sin(q * 2 + i) * 0.1, z + Math.cos(q) * ORBIT), Q.setFromEuler(E), S.setScalar(1.15))
        this.blades.push(M)
      }
      const m = this.trailMesh(n)
      m.visible = true
      m.position.set(x, y + 1.15, z)
      m.rotation.y = spin
    } else if (this.trail) this.trail.visible = false
    this.blades.end()

    const fm = h.alive ? Math.min(3, Math.ceil(w.effect('familiar'))) : 0
    this.orbs.begin()
    for (let i = 0; i < fm; i++) {
      const q = t * 1.3 + (i / fm) * Math.PI * 2
      E.set(0, t * 2, 0)
      M.compose(P.set(x + Math.sin(q) * 1.15, y + 2.35 + Math.sin(t * 2.2 + i * 2) * 0.14, z + Math.cos(q) * 1.15), Q.setFromEuler(E), S.setScalar(1))
      this.orbs.push(M)
    }
    this.orbs.end()

    if (h.alive && h.formT > 0) {
      this.form ??= this.rings.get()
      this.form.place(SHAPE.selecao, x, z, t * 1.5, 2.1 + Math.sin(t * 6) * 0.15, { color: '#ffd76a', alpha: 1 })
      this.form.life = this.form.total = 99
      if (Math.random() < 0.5) this.fx.ember(x + (Math.random() - 0.5) * 1.6, y + Math.random() * 1.8, z + (Math.random() - 0.5) * 1.6, 'sagrado')
    } else if (this.form) {
      this.form.hide()
      this.form = null
    }
  }

  private arc(): Fx {
    let f = this.swings.find(q => q.t >= q.dur)
    if (f) return f
    const n = 20
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= n; i++) {
      for (const k of [0, 1]) {
        pos.push(i / n, k, 0)
        uv.push(i / n, k)
      }
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color() }, uR: { value: 3 }, uA: { value: 2 }, uDir: { value: 1 } },
      vertexShader: 'uniform float uR; uniform float uA; uniform float uDir; varying vec2 vU; void main(){ vU = position.xy; float a = (position.x - .5) * uA * uDir; float w = sin(position.x*3.14159); float r = uR * (1. - (1.-position.y) * .42 * w); vec3 p = vec3(sin(a)*r, .25*sin(a*1.3)*uDir, cos(a)*r); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }',
      fragmentShader: 'uniform float uK; uniform vec3 uC; varying vec2 vU; void main(){ float head = clamp(uK*2.4, 0., 1.); float t = smoothstep(head - .75, head, vU.x) * step(vU.x, head); float a = t * pow(vU.y, 1.6) * (1. - smoothstep(.45, 1., uK)); gl_FragColor = vec4(mix(uC, vec3(1.), pow(vU.y, 6.)*.8) * 1.5, a); }',
    })
    f = { mesh: new THREE.Mesh(g, m), t: 9, dur: 0.24 }
    f.mesh.frustumCulled = false
    f.mesh.renderOrder = 7
    this.parent.add(f.mesh)
    this.swings.push(f)
    return f
  }

  private pillar(): Fx {
    let f = this.pillars.find(q => q.t >= q.dur)
    if (f) return f
    const g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0)
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color() }, uTime: SHARED.uTime },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform float uK; uniform vec3 uC; uniform float uTime; varying vec2 vU; void main(){ float s = .55 + .45*sin(vU.x*50. + uTime*5. + sin(vU.y*6. - uTime*7.)*1.6); float a = pow(1.-vU.y, 1.8) * s * sin(min(1., uK*1.4 + .15)*3.14159); gl_FragColor = vec4(uC*1.3, a*.75); }',
    })
    f = { mesh: new THREE.Mesh(g, m), t: 9, dur: 1 }
    f.mesh.renderOrder = 7
    this.parent.add(f.mesh)
    this.pillars.push(f)
    return f
  }

  private beam(): Fx {
    let f = this.beams.find(q => q.t >= q.dur)
    if (f) return f
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(160 * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(160), 1).setUsage(THREE.DynamicDrawUsage))
    const idx: number[] = []
    for (let i = 0; i < 79; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    g.setIndex(idx)
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color() } },
      vertexShader: 'attribute float aV; varying float vV; void main(){ vV = aV; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform float uK; uniform vec3 uC; varying float vV; void main(){ float d = 1. - abs(vV); gl_FragColor = vec4(mix(uC, vec3(1.), pow(d, 3.))*1.7, pow(d, 1.2) * (1.-uK)); }',
    })
    f = { mesh: new THREE.Mesh(g, m), t: 9, dur: 0.26 }
    f.mesh.frustumCulled = false
    f.mesh.renderOrder = 7
    this.parent.add(f.mesh)
    this.beams.push(f)
    return f
  }

  /** cor única de perigo, para quem não separa os tons dos elementos */
  danger: string | null = null

  ring(x: number, z: number, r: number, color: number, dur = 0.55) {
    const d = this.rings.get()
    d.place(SHAPE.onda, x, z, 0, r, { color })
    d.life = d.total = dur
  }

  /** Golpes seguidos no mesmo lugar viram um número só, em vez de uma pilha ilegível. */
  private sums: { x: number; y: number; z: number; v: number; n: number; c: number; s: number; t: number; q: string }[] = []
  /** os últimos números soltos, para o próximo não cair em cima */
  private near: { x: number; z: number; t: number }[] = []
  private sum(x: number, y: number, z: number, v: number, c: number, s: number, wait: number, suf = '') {
    const q = this.sums.find(q => q.c === c && Math.abs(q.x - x) < 3 && Math.abs(q.z - z) < 3)
    if (q) {
      // o número fica no meio de quem apanhou
      q.n++
      q.v += v
      q.x += (x - q.x) / q.n
      q.z += (z - q.z) / q.n
    }
    else this.sums.push({ x, y, z, v, n: 1, c, s, t: wait, q: suf })
  }

  flushNumbers(dt: number, over: { number: (x: number, y: number, z: number, v: number, c: number, s: number, p?: string, q?: string) => void }) {
    this.near = this.near.filter(q => (q.t -= dt) > 0)
    this.sums = this.sums.filter((q) => {
      if ((q.t -= dt) > 0) return true
      // degraus: cada número perto de outro recente sobe um andar
      const k = this.near.filter(p => Math.abs(p.x - q.x) < 2.6 && Math.abs(p.z - q.z) < 2.6).length % 4
      this.near.push({ x: q.x, z: q.z, t: 0.45 })
      over.number(q.x, q.y + k * 0.95, q.z, q.v, q.c, q.s * Math.min(1.4, 1 + (q.n - 1) * 0.06), '', q.q)
      return false
    })
  }

  handle(e: GameEvent, over: { number: (x: number, y: number, z: number, v: number, c: number, s: number, p?: string, q?: string) => void }) {
    const map = this.w.map
    switch (e.t) {
      case 'dmg': {
        const foeHit = e.team !== 0
        if (e.crit) this.sum(e.x, e.y + 1.4, e.z, e.v, 0xffd23a, 0.9, 0.06, '!')
        else if (e.hero || !foeHit) this.sum(e.x, e.y + 1, e.z, e.v, foeHit ? DMG[e.type] : 0xff6a5a, e.hero ? 0.66 : 0.5, e.hero ? 0.08 : 0.22)
        else this.sum(e.x, e.y + 0.9, e.z, e.v, 0xc9d3dd, 0.4, 0.3)
        break
      }
      case 'heal': {
        const y = map.height(e.x, e.z)
        over.number(e.x, y + 2.2, e.z, e.v, 0x8cf07a, 0.52, '+')
        this.fx.heal(e.x, y, e.z)
        break
      }
      case 'swing': {
        const f = this.arc()
        const u = f.mesh.material.uniforms
        f.t = 0
        f.dur = e.big ? 0.34 : 0.24
        u.uC!.value.set(e.color)
        u.uR!.value = e.r
        u.uA!.value = Math.min(6.1, e.arc)
        u.uDir!.value = Math.random() < 0.5 ? 1 : -1
        f.mesh.position.set(e.x, map.height(e.x, e.z) + 1.15, e.z)
        f.mesh.rotation.set(0, e.rot, 0)
        break
      }
      case 'boom': {
        const y = map.height(e.x, e.z)
        this.fx.boom(e.x, y, e.z, e.r, e.type)
        if (e.r > 2) this.ring(e.x, e.z, e.r * 1.1, e.type === 'fisico' ? 0xffc98a : DMG[e.type], 0.42)
        break
      }
      case 'ring': this.ring(e.x, e.z, e.r, e.color); break
      case 'pillar': {
        const f = this.pillar()
        f.t = 0
        f.mesh.material.uniforms.uC!.value.set(e.color)
        f.mesh.position.set(e.x, map.height(e.x, e.z), e.z)
        f.mesh.scale.set(e.r, 5 + e.r * 1.6, e.r)
        break
      }
      case 'beam': this.setBeam(e.pts, e.color); break
      case 'dust': this.fx.dust(e.x, map.height(e.x, e.z), e.z, e.n, 1.8); break
      case 'spark': this.fx.spark(e.x, e.y, e.z, e.type, e.type === 'fisico' ? 5 : 7); break
      case 'death': {
        const y = map.height(e.unit.x, e.unit.z)
        this.fx.dust(e.unit.x, y, e.unit.z, e.unit.boss ? 26 : 5, e.unit.boss ? 5 : 1.6)
        if (e.unit.boss) {
          this.fx.boom(e.unit.x, y, e.unit.z, 5, 'sagrado')
          this.ring(e.unit.x, e.unit.z, 14, 0xffd76a, 1.1)
        }
        break
      }
      case 'collapse': this.fx.dust(e.b.x, map.height(e.b.x, e.b.z), e.b.z, 16, 3); break
      case 'built': if (!e.b.ring) {
        this.fx.dust(e.b.x, map.height(e.b.x, e.b.z), e.b.z, 8, 2.4)
        this.ring(e.b.x, e.b.z, e.b.radius + 1.5, 0xffd76a)
      }
    }
  }

  private setBeam(pts: number[], color: number) {
    const f = this.beam()
    f.t = 0
    f.mesh.material.uniforms.uC!.value.set(color)
    const pos = f.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
    const av = f.mesh.geometry.getAttribute('aV') as THREE.BufferAttribute
    const seg = pts.length / 3 - 1
    const per = Math.max(2, Math.min(10, Math.floor(78 / Math.max(1, seg))))
    let k = 0
    for (let s = 0; s < seg && k < 78; s++) {
      const [ax, ay, az, bx, by, bz] = pts.slice(s * 3, s * 3 + 6) as [number, number, number, number, number, number]
      const dx = bx - ax
      const dz = bz - az
      const l = Math.hypot(dx, dz) || 1
      for (let i = 0; i <= per && k < 80; i++) {
        const t = i / per
        const j = i === 0 || i === per ? 0 : 0.55
        const nx = (-dz / l) * (Math.random() - 0.5) * j * 2
        const nz = (dx / l) * (Math.random() - 0.5) * j * 2
        const x = lerp(ax, bx, t) + nx
        const y = lerp(ay, by, t) + (Math.random() - 0.5) * j * 1.6
        const z = lerp(az, bz, t) + nz
        const w = 0.2
        pos.setXYZ(k * 2, x - (dz / l) * w, y + w * 0.6, z + (dx / l) * w)
        pos.setXYZ(k * 2 + 1, x + (dz / l) * w, y - w * 0.6, z - (dx / l) * w)
        av.setX(k * 2, 1)
        av.setX(k * 2 + 1, -1)
        k++
      }
    }
    pos.needsUpdate = av.needsUpdate = true
    f.mesh.geometry.setDrawRange(0, Math.max(0, (k - 1) * 6))
  }

  update(a: number, dt: number) {
    const w = this.w
    for (const b of this.proj.values()) b.begin()
    for (const b of this.picks.values()) b.begin()
    this.meteor.begin()
    const push = (kind: ProjectileKind) => {
      let b = this.proj.get(kind)
      if (!b) {
        b = new InstancedBatch(projectileGeo(kind), this.mats.prop, null, 32, false, this.parent, false)
        this.proj.set(kind, b)
      }
      b.push(M)
    }
    for (const p of w.projectiles) {
      if (!p.active) continue
      const x = lerp(p.px, p.x, a)
      const y = lerp(p.py, p.y, a)
      const z = lerp(p.pz, p.z, a)
      const dx = p.x - p.px
      const dy = p.y - p.py
      const dz = p.z - p.pz
      E.set(-Math.atan2(dy, Math.hypot(dx, dz) || 0.001), Math.atan2(dx, dz), p.kind === 'pedra' ? w.time * 6 : 0)
      M.compose(P.set(x, y, z), Q.setFromEuler(E), S.setScalar(p.size * (p.hero ? 1.25 : 1)))
      push(p.kind)
      const t = TRAIL[p.kind]
      if (t && Math.random() < dt * 34) this.fx.ember(x, y - 0.3, z, t)
      else if (p.kind === 'flecha' && p.effect && Math.random() < dt * 25) this.fx.ember(x, y, z, p.effect)
    }

    this.companions(a)

    const time = SHARED.uTime.value
    for (const it of w.pickups) {
      let b = this.picks.get(it.kind)
      if (!b) {
        b = new InstancedBatch(pickupGeo(it.kind), this.mats.prop, null, 32, false, this.parent, false)
        this.picks.set(it.kind, b)
      }
      M.makeTranslation(it.x, w.map.height(it.x, it.z) + 0.15 + Math.sin(time * 3 + it.id) * 0.1 + it.fly * 0.8, it.z)
      b.push(M)
    }

    // zonas de habilidades
    const seen = new Set<number>()
    for (const z of w.zones) {
      const key = -z.id
      seen.add(key)
      let d = this.byId.get(key)
      if (!d) {
        d = this.rings.get()
        const c = z.kind === 'gelo' ? 0x9fe6ff : z.kind === 'chuva' ? 0xd8c88a : z.kind === 'armadilha' ? 0xe0a050 : z.kind === 'luz' ? 0xe8ffb0 : z.type === 'gelo' ? 0x9fe6ff : 0xff7a2a
        d.place(z.kind === 'meteoro' ? SHAPE.circulo : SHAPE.selecao, z.x, z.z, 0, z.r, { color: c, alpha: 0.7 })
        d.life = d.total = 99
        this.byId.set(key, d)
      }
      d.u.uProg.value = 1 - z.t / z.total
      const gy = w.map.height(z.x, z.z)
      if (z.kind === 'meteoro') {
        const h = z.t * 24
        E.set(0, 0, -0.35)
        M.compose(P.set(z.x + h * 0.35, gy + h, z.z), Q.setFromEuler(E), S.setScalar(0.6 + z.r * 0.2))
        this.meteor.push(M)
        this.fx.ember(z.x + h * 0.35, gy + h + 1, z.z, z.type === 'gelo' ? 'gelo' : undefined)
      } else if (z.kind === 'chuva') {
        for (let i = 0; i < 16; i++) {
          const f = (time * 2.6 + i * 0.371) % 1
          const s = Math.floor(time * 2.6 + i * 0.371) * 7.13 + i * 2.4
          const r = Math.sqrt((Math.sin(s) * 0.5 + 0.5)) * z.r
          E.set(Math.PI / 2 - 0.1, 0, 0)
          M.compose(P.set(z.x + Math.cos(s * 1.7) * r, gy + (1 - f) * 13, z.z + Math.sin(s * 1.7) * r), Q.setFromEuler(E), S.setScalar(1.25))
          push('flecha')
        }
      } else if (z.kind === 'gelo' || z.kind === 'chamas' || z.kind === 'luz') {
        if (Math.random() < dt * 26) {
          const q = Math.random() * 6.28
          const r = Math.sqrt(Math.random()) * z.r
          this.fx.ember(z.x + Math.cos(q) * r, gy + 0.2, z.z + Math.sin(q) * r, z.kind === 'gelo' ? 'gelo' : z.kind === 'luz' ? 'sagrado' : 'fogo')
        }
      }
    }
    for (const t of w.telegraphs) {
      seen.add(t.id)
      let d = this.byId.get(t.id)
      // a área ainda acompanha o alvo: remolda no terreno e fica mais fraca até travar
      if (!d || d.rev !== t.rev) {
        d ??= this.tele.get()
        d.rev = t.rev
        d.place(SHAPE[t.shape], t.x, t.z, t.rot, t.r, { len: t.len, inner: t.inner, angle: t.angle, color: this.danger ?? TELE[t.effect] ?? '#ff5030', alpha: t.aiming ? 0.6 : 1, edge: true })
        d.life = d.total = 99
        this.byId.set(t.id, d)
      }
      d.u.uProg.value = 1 - t.t / t.total
    }
    for (const [id, d] of this.byId) {
      if (seen.has(id)) continue
      d.hide()
      this.byId.delete(id)
    }
    for (const d of this.rings.list) {
      if (!d.active || d.total === 99) continue
      d.life -= dt
      d.u.uProg.value = Math.min(1, 1 - d.life / d.total)
      if (d.life <= 0) d.hide()
    }
    for (const list of [this.swings, this.beams, this.pillars]) {
      for (const f of list) {
        f.t += dt
        f.mesh.visible = f.t < f.dur
        f.mesh.material.uniforms.uK!.value = Math.min(1, f.t / f.dur)
      }
    }
    for (const b of this.proj.values()) b.end()
    for (const b of this.picks.values()) b.end()
    this.meteor.end()
  }

  dispose() {
    for (const b of this.proj.values()) b.dispose()
    for (const b of this.picks.values()) b.dispose()
    this.meteor.dispose()
    this.blades.dispose()
    this.orbs.dispose()
    this.dropTrail()
    this.tele.dispose()
    this.rings.dispose()
    for (const d of [this.range, this.grid, this.mark]) d.dispose()
    for (const list of [this.swings, this.beams, this.pillars]) {
      for (const f of list) {
        f.mesh.geometry.dispose()
        f.mesh.material.dispose()
      }
    }
  }
}
