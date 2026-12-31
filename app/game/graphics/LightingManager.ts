import * as THREE from 'three'
import { lerp, smoothstep } from '../core/math'
import type { MapDef } from '../data/maps'
import { SHARED } from './materials'
import type { QualityDef } from './quality'

const C = (h: string) => new THREE.Color(h)
const NIGHT_SUN = C('#8fb0ff')
const NIGHT_SKY = C('#1a2748')
const NIGHT_FOG = C('#141d33')
const NIGHT_GROUND = C('#10131f')
const DUSK = C('#ff9a55')
const DUSK_FOG = C('#c98a68')
const CYCLE = 300

/** Sol, lua, céu, neblina e sombras. O ciclo completo dura cinco minutos de jogo. */
export class LightingManager {
  readonly sun = new THREE.DirectionalLight('#fff', 3)
  readonly hemi = new THREE.HemisphereLight('#cfe3ff', '#5a4a33', 1)
  readonly heroLight: THREE.PointLight | null = null
  readonly baseLight: THREE.PointLight | null = null
  readonly fog = new THREE.Fog('#a9bcae', 60, 160)
  private bg = new THREE.Color()
  private base: { sun: THREE.Color; sky: THREE.Color; fog: THREE.Color; ground: THREE.Color }
  cycle = true
  night = 0
  private flashT = 0

  constructor(private scene: THREE.Scene, map: MapDef, q: QualityDef) {
    this.base = { sun: C(map.palette.sun), sky: C(map.palette.sky), fog: C(map.palette.fog), ground: C(map.palette.grassB).lerp(C(map.palette.dirt), 0.5) }
    scene.add(this.sun, this.sun.target, this.hemi)
    scene.fog = this.fog
    scene.background = this.bg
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
      this.baseLight = new THREE.PointLight('#ff9a4a', 0, 42, 1.3)
      this.baseLight.position.set(0, 9, 8)
      scene.add(this.heroLight, this.baseLight)
    }
  }

  lightning() {
    this.flashT = 0.35
  }

  update(dt: number, time: number, hero: { x: number; y: number; z: number }, focus: THREE.Vector3, zoom: number, haze: number) {
    // 0..1; o jogo começa de manhã e anoitece por volta da metade do ciclo
    const t = this.cycle ? (time / CYCLE + 0.12) % 1 : 0.25
    const night = smoothstep(0.52, 0.62, t) * (1 - smoothstep(0.9, 0.985, t))
    const dusk = Math.max(smoothstep(0.42, 0.52, t) * (1 - smoothstep(0.55, 0.63, t)), smoothstep(0.88, 0.95, t) * (1 - smoothstep(0.97, 1, t)) + (1 - smoothstep(0, 0.09, t)) * 0.6)
    this.night = night
    SHARED.uNight.value = night
    const b = this.base
    this.sun.color.copy(b.sun).lerp(DUSK, dusk * 0.75).lerp(NIGHT_SUN, night)
    this.sun.intensity = lerp(3.3, 1.25, night) * (1 - haze * 0.45)
    this.hemi.color.copy(b.sky).lerp(DUSK, dusk * 0.25).lerp(NIGHT_SKY, night * 0.55)
    this.hemi.groundColor.copy(b.ground).lerp(NIGHT_GROUND, night * 0.8)
    this.hemi.intensity = lerp(1.35, 1.25, night) + haze * 0.3
    if (this.flashT > 0) {
      this.flashT -= dt
      this.hemi.intensity += Math.max(0, Math.sin(this.flashT * 40)) * 3
    }
    this.fog.color.copy(b.fog).lerp(DUSK_FOG, dusk * 0.5).lerp(NIGHT_FOG, night * 0.92)
    this.bg.copy(this.fog.color)
    this.fog.near = zoom + lerp(34, 10, haze)
    this.fog.far = zoom + lerp(135, 62, haze)

    const a = lerp(-0.95, 0.75, Math.min(1, t / 0.55))
    const el = lerp(0.95, 0.62, Math.abs(a))
    const r = 95
    const c = this.sun.shadow.camera
    const ext = Math.max(24, zoom * 1.05)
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
    const flick = 0.9 + Math.sin(time * 11) * 0.05 + Math.sin(time * 17.3) * 0.05
    if (this.heroLight) {
      this.heroLight.position.set(hero.x, hero.y + 3.2, hero.z)
      this.heroLight.intensity = night * 26 * flick
    }
    if (this.baseLight) this.baseLight.intensity = night * 190 * flick
  }

  dispose() {
    this.sun.shadow.map?.dispose()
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
