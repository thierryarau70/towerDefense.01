import * as THREE from 'three'
import { SHARED } from './materials'
import type { MapDef } from '../data/maps'

export type Weather = MapDef['weather'][number]

/** Chuva, neve, cinzas e neblina. Partículas vivem num cubo que acompanha a câmera e se repete. */
export class WeatherManager {
  readonly points: THREE.LineSegments | THREE.Points
  readonly rain: THREE.LineSegments
  readonly flakes: THREE.Points
  current: Weather = 'limpo'
  enabled = true
  haze = 0
  /** clima imposto por um evento de mundo */
  force: Weather | null = null
  private k = 0
  private timer = 50
  private u = { uTime: SHARED.uTime, uC: { value: new THREE.Vector3() }, uK: { value: 0 }, uAsh: { value: 0 }, uPx: { value: 1 } }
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
      vertexShader: `attribute vec4 aS; uniform float uTime; uniform vec3 uC; uniform float uPx; varying float vS; void main(){ vec3 p = aS.xyz; p.y -= uTime*(1.6 + aS.w*1.6); p.x += sin(uTime*.7 + aS.w*20.)*1.6 + uTime*.8; p.z += cos(uTime*.6 + aS.w*31.)*1.2; ${wrap} vS = aS.w; vec4 mv = viewMatrix * vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (90. + aS.w*90.) * uPx / -mv.z; }`,
      fragmentShader: 'uniform float uK; uniform float uAsh; varying float vS; void main(){ float d = length(gl_PointCoord-.5)*2.; if (d>1.) discard; vec3 c = uAsh > .5 ? (vS > .75 ? vec3(1.,.45,.12) : vec3(.3,.28,.27)) : vec3(1.); gl_FragColor = vec4(c, (1.-d*d)*.8*uK); }',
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
    this.u.uPx.value = k
  }

  update(dt: number, target: THREE.Vector3) {
    this.timer -= dt
    if (this.timer <= 0) {
      this.timer = 60 + Math.random() * 60
      this.current = this.map.weather[Math.floor(Math.random() * this.map.weather.length)]!
      this.k = 0
    }
    const w = this.force ?? (this.enabled ? this.current : 'limpo')
    this.k = Math.min(1, this.k + dt * 0.25)
    const goal = w === 'neblina' ? 0.9 : w === 'chuva' ? 0.5 : w === 'neve' ? 0.4 : w === 'cinzas' ? 0.45 : 0
    this.haze += (goal - this.haze) * Math.min(1, dt * 0.5)
    this.u.uC.value.copy(target)
    this.u.uK.value = this.k
    this.u.uAsh.value = w === 'cinzas' ? 1 : 0
    this.rain.visible = w === 'chuva'
    this.flakes.visible = w === 'neve' || w === 'cinzas'
    if (w === 'chuva' && Math.random() < dt * 0.05) this.onThunder?.()
  }

  dispose() {
    for (const p of [this.rain, this.flakes]) {
      p.geometry.dispose()
      ;(p.material as THREE.Material).dispose()
    }
  }
}
