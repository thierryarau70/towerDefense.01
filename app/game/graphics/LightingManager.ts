import * as THREE from 'three'
import { lerp, smoothstep } from '../core/math'
import type { MapDef } from '../data/maps'
import { SHARED } from './materials'
import type { QualityDef } from './quality'
import { PIXEL, SKY } from './pixel'
import { SkyDome } from './SkyDome'

const C = (h: string) => new THREE.Color(h)
/** meia largura da área com sombras: de muito longe elas cobrem só o centro, sem perder definição */
const clampExt = (zoom: number) => Math.min(84, Math.max(24, zoom * 1.05))
const BLOOD = C('#ff5a48')
const BLOOD_FOG = C('#2a0f18')
/** cores da noite e do entardecer de cada estilo */
const tones = () => PIXEL
  ? { sun: C(SKY.moon), sky: C(SKY.nightHemi), fog: C(SKY.nightFog), ground: C(SKY.nightGround), high: C(SKY.nightHigh), dusk: C(SKY.dusk), duskFog: C(SKY.duskFog) }
  : { sun: C('#7f9dff'), sky: C('#2a4596'), fog: C('#0f1830'), ground: C('#0d1120'), high: C('#070c1e'), dusk: C('#ff9a55'), duskFog: C('#c98a68') }

/** Sol, lua, céu, neblina e sombras. A hora vem do relógio da simulação (data/daynight.ts). */
export class LightingManager {
  readonly sun = new THREE.DirectionalLight('#fff', 3)
  readonly hemi = new THREE.HemisphereLight('#cfe3ff', '#5a4a33', 1)
  readonly heroLight: THREE.PointLight | null = null
  readonly baseLight: THREE.PointLight | null = null
  readonly fog = new THREE.Fog('#a9bcae', 60, 160)
  private bg = new THREE.Color()
  private tone = tones()
  private base: { sun: THREE.Color; sky: THREE.Color; fog: THREE.Color; ground: THREE.Color }
  cycle = true
  /** 0..1 durante a Lua de Sangue */
  blood = 0
  bloodGoal = 0
  /** cor da era e quanto ela pesa (0 a 1); muda devagar */
  readonly eraGoal = new THREE.Color('#ffffff')
  eraK = 0
  private era = new THREE.Color('#ffffff')
  private ek = 0
  /** cobertura do chão pedida pela era */
  readonly groundGoal = new THREE.Color('#ffffff')
  groundK = 0
  /** escuridão forçada por eclipse ou ataque noturno */
  darkGoal = 0
  private dark = 0
  readonly sky: SkyDome
  night = 0
  private flashT = 0

  constructor(private scene: THREE.Scene, map: MapDef, q: QualityDef) {
    this.base = { sun: C(map.palette.sun), sky: C(map.palette.sky), fog: C(map.palette.fog), ground: C(map.palette.grassB).lerp(C(map.palette.dirt), 0.5) }
    if (PIXEL) {
      // um fio da cor do mapa continua ali, para cada cenário ter o próprio crepúsculo
      this.base.sun.lerp(C(SKY.sun), 0.7)
      this.base.sky.lerp(C(SKY.hemi), 0.8)
      this.base.fog.lerp(C(SKY.fog), 0.82)
      this.base.ground.lerp(C(SKY.ground), 0.6)
    }
    scene.add(this.sun, this.sun.target, this.hemi)
    scene.fog = this.fog
    scene.background = this.bg
    this.sky = new SkyDome(scene)
    if (q.shadow) {
      this.sun.castShadow = true
      this.sun.shadow.mapSize.set(q.shadow, q.shadow)
      this.sun.shadow.bias = -0.0006
      this.sun.shadow.normalBias = 0.05
      this.sun.shadow.radius = 2.2
      const c = this.sun.shadow.camera
      c.near = 10
      c.far = 190
    }
    if (q.lights) {
      this.heroLight = new THREE.PointLight('#ffb870', 0, 17, 1.4)
      this.baseLight = new THREE.PointLight('#ff9a4a', 0, 27, 1.4)
      this.baseLight.position.set(0, 9, 8)
      scene.add(this.heroLight, this.baseLight)
    }
  }

  lightning() {
    this.flashT = 0.35
  }

  /** `t` é a hora do dia de 0 a 1. */
  update(dt: number, t: number, time: number, hero: { x: number; y: number; z: number }, focus: THREE.Vector3, zoom: number, haze: number) {
    if (!this.cycle) t = 0.3
    this.dark += (this.darkGoal - this.dark) * Math.min(1, dt * 0.9)
    if (this.dark > 0.004 && t < 0.75) t = lerp(t, 0.75, this.dark)
    const e = Math.min(1, dt * 0.35)
    this.ek += (this.eraK - this.ek) * e
    this.era.lerp(this.eraGoal, e)
    const u = SHARED.uEra.value
    if (u.w < 0.02) u.set(this.groundGoal.r, this.groundGoal.g, this.groundGoal.b, u.w)
    u.x += (this.groundGoal.r - u.x) * e
    u.y += (this.groundGoal.g - u.y) * e
    u.z += (this.groundGoal.b - u.z) * e
    u.w += (this.groundK - u.w) * e
    this.blood += (this.bloodGoal - this.blood) * Math.min(1, dt * 0.8)
    const night = smoothstep(0.52, 0.62, t) * (1 - smoothstep(0.9, 0.985, t))
    const dusk = Math.max(smoothstep(0.42, 0.52, t) * (1 - smoothstep(0.55, 0.63, t)), smoothstep(0.88, 0.95, t) * (1 - smoothstep(0.97, 1, t)) + (1 - smoothstep(0, 0.09, t)) * 0.6)
    this.night = night
    SHARED.uNight.value = PIXEL ? Math.max(SKY.lamps, night) : night
    const b = this.base
    this.sun.color.copy(b.sun).lerp(this.tone.dusk, dusk * 0.75).lerp(this.tone.sun, night).lerp(this.era, this.ek * 0.55 * (1 - night * 0.5)).lerp(BLOOD, this.blood * 0.75)
    this.sun.intensity = lerp(PIXEL ? SKY.sunK : 3.9, PIXEL ? SKY.moonK : 0.85, night) * (1 - haze * 0.45)
    this.hemi.color.copy(b.sky).lerp(this.tone.dusk, dusk * 0.25).lerp(this.tone.sky, night * 0.85).lerp(this.era, this.ek * 0.5 * (1 - night * 0.6))
    this.hemi.groundColor.copy(b.ground).lerp(this.tone.ground, night * 0.8)
    this.hemi.intensity = lerp(PIXEL ? SKY.hemiK : 0.98, PIXEL ? SKY.nightHemiK : 0.72, night) + haze * 0.3
    if (this.flashT > 0) {
      this.flashT -= dt
      this.hemi.intensity += Math.max(0, Math.sin(this.flashT * 40)) * 3
    }
    this.fog.color.copy(b.fog).lerp(this.tone.duskFog, dusk * 0.5).lerp(this.tone.fog, night * 0.94).lerp(this.era, this.ek * 0.6 * (1 - night * 0.8)).lerp(BLOOD_FOG, this.blood * 0.8)
    this.bg.copy(this.fog.color)
    this.fog.near = zoom + lerp(34, 10, haze)
    this.fog.far = zoom + lerp(135, 62, haze)

    // luz sempre de lado, nunca de frente: é ela que dá volume às formas
    const a = lerp(lerp(-1.75, -0.62, Math.min(1, t / 0.55)), 1.15, night)
    const el = lerp(lerp(0.55, 0.78, Math.sin(Math.min(1, t / 0.55) * Math.PI)), 0.8, night)
    const r = 95
    const k = this.sky.u
    k.uLow.value.copy(this.fog.color)
    k.uHigh.value.copy(b.sky).multiplyScalar(0.62).lerp(this.tone.high, night)
    if (PIXEL) k.uHigh.value.copy(C(SKY.high)).lerp(this.tone.high, night)
    k.uDisc.value.copy(this.sun.color)
    k.uDir.value.set(Math.sin(a) * Math.cos(el), Math.sin(el) * 0.6, Math.cos(a) * Math.cos(el))
    const c = this.sun.shadow.camera
    const ext = clampExt(zoom)
    // afastada, cada ponto do mapa de sombra cobre mais chão: menos desfoque mantém a silhueta
    this.sun.shadow.radius = 2.2 - 1.2 * SHARED.uFar.value
    if (this.sun.castShadow && Math.abs(c.right - ext) > 1.5) {
      c.left = c.bottom = -ext
      c.right = c.top = ext
      c.updateProjectionMatrix()
    }
    // alinhamento à grade de texels evita sombras tremendo quando a câmera anda
    const g = this.sun.castShadow ? (ext * 2) / this.sun.shadow.mapSize.x * 4 : 1
    const fx = Math.round(focus.x / g) * g
    const fz = Math.round((focus.z - zoom * 0.12) / g) * g
    this.sun.target.position.set(fx, 0, fz)
    this.sun.position.set(fx + Math.sin(a) * r * Math.cos(el), Math.sin(el) * r, fz + Math.cos(a) * r * Math.cos(el) * 0.75)
    SHARED.uSun.value.copy(this.sun.position).sub(this.sun.target.position).normalize()
    SHARED.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.32)
    const flick = 0.9 + Math.sin(time * 11) * 0.05 + Math.sin(time * 17.3) * 0.05
    if (this.heroLight) {
      this.heroLight.position.set(hero.x, hero.y + 3.2, hero.z)
      this.heroLight.intensity = night * 11 * flick
    }
    if (this.baseLight) this.baseLight.intensity = night * 30 * flick
  }

  dispose() {
    this.sun.shadow.map?.dispose()
    this.sky.dispose()
    this.scene.fog = null
  }
}

/** Mapa de ambiente simples (céu, chão e duas janelas de luz) para o brilho dos metais. */
export function metalEnv(renderer: THREE.WebGLRenderer, map: MapDef) {
  const s = new THREE.Scene()
  const add = (g: THREE.BufferGeometry, c: string, k: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(...p)
    s.add(m)
  }
  add(new THREE.SphereGeometry(20, 12, 8), map.palette.sky, 0.7, [0, 0, 0])
  add(new THREE.CircleGeometry(19, 16).rotateX(-Math.PI / 2), map.palette.grassB, 0.5, [0, -4, 0])
  add(new THREE.PlaneGeometry(9, 5), '#fff1d0', 6, [6, 8, -9])
  add(new THREE.PlaneGeometry(5, 9), '#dbe8ff', 4, [-11, 5, 4])
  const pm = new THREE.PMREMGenerator(renderer)
  const rt = pm.fromScene(s, 0.04)
  pm.dispose()
  s.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
    }
  })
  return rt
}
