import * as THREE from 'three'
import { SHARED } from './materials'
import type { MapDef } from '../data/maps'

export type Weather = MapDef['weather'][number]

/** Cor comum, cor de uma em cada quatro, vento (x, queda, balanço), tamanho, neblina e brilho de cada clima de flocos. */
const FLAKES: Partial<Record<Weather, { a: string; b: string; w: [number, number, number]; size: number; haze: number; glow: number }>> = {
  neve: { a: '#ffffff', b: '#ffffff', w: [0.8, 1.6, 1.6], size: 1, haze: 0.4, glow: 0.8 },
  cinzas: { a: '#4d4745', b: '#ff731f', w: [0.8, 1.6, 1.6], size: 1, haze: 0.45, glow: 0.8 },
  areia: { a: '#d9b26a', b: '#f2d79a', w: [19, 1.1, 2.6], size: 1.25, haze: 0.85, glow: 0.55 },
  vazio: { a: '#8a4fe0', b: '#e6a8ff', w: [0.5, -1.5, 1.3], size: 0.9, haze: 0.4, glow: 0.8 },
  polen: { a: '#ffe9a0', b: '#ffffff', w: [5, -0.3, 2.2], size: 0.7, haze: 0.12, glow: 0.8 },
}

/** Chuva, neve, cinzas, areia, pólen, vazio e neblina. Partículas vivem num cubo que acompanha a câmera e se repete. */
export class WeatherManager {
  readonly points: THREE.LineSegments | THREE.Points
  readonly rain: THREE.LineSegments
  readonly flakes: THREE.Points
  current: Weather = 'limpo'
  enabled = true
  haze = 0
  /** clima imposto por um evento de mundo */
  force: Weather | null = null
  /** clima da era: vale quando o clima está ligado e nada mais o impõe */
  era: Weather | null = null
  private k = 0
  private px = 1
  private shown: Weather | null = null
  private timer = 50
  private u = { uTime: SHARED.uTime, uC: { value: new THREE.Vector3() }, uK: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uW: { value: new THREE.Vector3() }, uGlow: { value: 0 }, uPx: { value: 1 } }
  onThunder?: () => void

  constructor(parent: THREE.Object3D, private map: MapDef, count: number) {
    const mk = (n: number, line: boolean) => {
      const g = new THREE.BufferGeometry()
      const a: number[] = []
      const e: number[] = []
      for (let i = 0; i < n; i++) {
        const p = [Math.random() * 60, Math.random() * 30, Math.random() * 60, Math.random()]
        a.push(...p)
        e.push(0)
        if (line) {
          a.push(...p)
          e.push(1)
        }
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(e.length * 3), 3))
      g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 4))
      g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1))
      return g
    }
    const wrap = 'vec3 b = vec3(60.,30.,60.); p = mod(p - uC + b*.5, b) - b*.5 + uC; p.y += 8.;'
    this.rain = new THREE.LineSegments(mk(count, true), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aS; attribute float aE; uniform float uTime; uniform vec3 uC; varying float vA; void main(){ vec3 p = aS.xyz; p.y -= uTime * (26. + aS.w*8.); p.x -= uTime*4.; ${wrap} p.y += aE*.9; p.x += aE*.14; vA = aE; gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }`,
      fragmentShader: 'uniform float uK; varying float vA; void main(){ gl_FragColor = vec4(.75,.85,1., (.12 + .22*vA) * uK); }',
    }))
    this.flakes = new THREE.Points(mk(count, false), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aS; uniform float uTime; uniform vec3 uC; uniform float uPx; uniform vec3 uW; varying float vS; void main(){ vec3 p = aS.xyz; p.y -= uTime*uW.y*(1. + aS.w); p.x += sin(uTime*.7 + aS.w*20.)*uW.z + uTime*uW.x*(.8 + aS.w*.4); p.z += cos(uTime*.6 + aS.w*31.)*uW.z*.75; ${wrap} vS = aS.w; vec4 mv = viewMatrix * vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (90. + aS.w*90.) * uPx / -mv.z; }`,
      fragmentShader: 'uniform float uK; uniform vec3 uA; uniform vec3 uB; uniform float uGlow; varying float vS; void main(){ float d = length(gl_PointCoord-.5)*2.; if (d>1.) discard; gl_FragColor = vec4(vS > .75 ? uB : uA, (1.-d*d)*uGlow*uK); }',
    }))
    this.points = this.flakes
    for (const p of [this.rain, this.flakes]) {
      p.frustumCulled = false
      p.visible = false
      p.renderOrder = 8
      parent.add(p)
    }
    this.current = map.weather[0]!
  }

  setPixel(k: number) {
    this.px = k
  }

  update(dt: number, target: THREE.Vector3) {
    this.timer -= dt
    if (this.timer <= 0) {
      this.timer = 60 + Math.random() * 60
      this.current = this.map.weather[Math.floor(Math.random() * this.map.weather.length)]!
      this.k = 0
    }
    const w = this.force ?? (this.enabled ? this.era ?? this.current : 'limpo')
    this.k = Math.min(1, this.k + dt * 0.25)
    const goal = w === 'neblina' ? 0.9 : w === 'chuva' ? 0.5 : FLAKES[w]?.haze ?? 0
    this.haze += (goal - this.haze) * Math.min(1, dt * 0.5)
    this.u.uC.value.copy(target)
    this.u.uK.value = this.k
    const f = FLAKES[w]
    if (f && w !== this.shown) {
      this.shown = w
      // as cores vão direto para a tela, sem conversão
      this.u.uA.value.set(f.a).convertLinearToSRGB()
      this.u.uB.value.set(f.b).convertLinearToSRGB()
      this.u.uW.value.fromArray(f.w)
      this.u.uGlow.value = f.glow
    }
    this.u.uPx.value = this.px * (f?.size ?? 1)
    this.rain.visible = w === 'chuva'
    this.flakes.visible = !!f
    if (w === 'chuva' && Math.random() < dt * 0.05) this.onThunder?.()
  }

  dispose() {
    for (const p of [this.rain, this.flakes]) {
      p.geometry.dispose()
      ;(p.material as THREE.Material).dispose()
    }
  }
}
