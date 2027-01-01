import * as THREE from 'three'
import { clamp, lerp, lerpAngle, smoothstep } from '../core/math'

const BOUND = 90

/** Câmera em perspectiva inclinada: segue suavemente, com zoom, giro, tremor e enquadramento cinematográfico. */
export class CameraController {
  readonly cam = new THREE.PerspectiveCamera(36, 1, 1, 420)
  readonly target = new THREE.Vector3()
  /** ponto e distância realmente enquadrados, já com a cena cinematográfica */
  readonly center = new THREE.Vector3()
  dist = 28
  /** altura do terreno, para a câmera nunca entrar num morro */
  ground?: (x: number, z: number) => number
  yaw = 0
  yawGoal = 0
  zoom = 32
  zoomGoal = 32
  minZoom = 14
  maxZoom = 110
  pitch = 0.74
  shakeScale = 1
  private shakeV = 0
  private focus: { x: number; z: number; y: number; t: number; dur: number; zoom: number; yaw?: number; pitch: number } | null = null
  private mix = 0
  private fpos = new THREE.Vector3()
  private fz = 34
  private fyaw = 0
  private fpitch = 0.55

  resize(w: number, h: number) {
    this.cam.aspect = w / h
    // em retrato o campo vertical cresce para não perder a visão lateral
    this.cam.fov = this.cam.aspect < 1 ? 52 : this.cam.aspect > 1.9 ? 34 : 36
    this.cam.updateProjectionMatrix()
  }

  shake(v: number) {
    this.shakeV = Math.min(1.3, this.shakeV + v)
  }

  addZoom(k: number) {
    this.zoomGoal = clamp(this.zoomGoal * k, this.minZoom, this.maxZoom)
  }

  snapTo(x: number, y: number, z: number) {
    this.target.set(x, y, z)
    this.zoom = this.zoomGoal
    this.yaw = this.yawGoal
  }

  /** Aproxima de um ponto por alguns segundos (chegada de chefe, evolução do castelo). */
  cinematic(x: number, y: number, z: number, dur: number, zoom: number, yaw?: number, pitch = 0.55) {
    this.focus = { x, y, z, t: 0, dur, zoom, yaw, pitch }
  }

  skipCinematic() {
    if (this.focus) this.focus.t = Math.max(this.focus.t, this.focus.dur - 0.35)
  }

  get inCinematic() { return !!this.focus }

  update(dt: number, x: number, y: number, z: number, lead: { x: number; z: number }) {
    const k = 1 - Math.exp(-dt * 6)
    this.target.x += (clamp(x + lead.x, -BOUND, BOUND) - this.target.x) * k
    this.target.y += (y - this.target.y) * (1 - Math.exp(-dt * 4))
    this.target.z += (clamp(z + lead.z, -BOUND, BOUND) - this.target.z) * k
    this.zoom += (this.zoomGoal - this.zoom) * (1 - Math.exp(-dt * 8))
    this.yaw += (this.yawGoal - this.yaw) * (1 - Math.exp(-dt * 8))

    if (this.focus) {
      const f = this.focus
      f.t += dt
      this.mix = smoothstep(0, 0.7, f.t) * (1 - smoothstep(f.dur - 0.6, f.dur, f.t))
      this.fpos.set(f.x, f.y, f.z)
      // aproximação lenta durante toda a cena
      this.fz = f.zoom * (1.12 - 0.12 * smoothstep(0, f.dur, f.t))
      this.fyaw = f.yaw ?? this.yaw + 0.35
      this.fpitch = f.pitch
      if (f.t >= f.dur) {
        this.focus = null
        this.mix = 0
      }
    }
    const tx = lerp(this.target.x, this.fpos.x, this.mix)
    const ty = lerp(this.target.y, this.fpos.y, this.mix)
    const tz = lerp(this.target.z, this.fpos.z, this.mix)
    const d = lerp(this.zoom, this.fz, this.mix)
    // mais baixa quando próxima, mais "tática" quando distante
    const pitch = lerp(Math.min(1.1, this.pitch - 0.1 + ((d - 18) / 36) * 0.18), this.fpitch, this.mix)
    const yaw = lerpAngle(this.yaw, this.fyaw, this.mix)
    this.center.set(tx, ty, tz)
    this.dist = d
    const c = Math.cos(pitch) * d
    this.cam.position.set(tx + Math.sin(yaw) * c, ty + Math.sin(pitch) * d, tz + Math.cos(yaw) * c)
    if (this.ground) {
      const p = this.cam.position
      p.y = Math.max(p.y, this.ground(p.x, p.z) + 2.2)
    }
    this.shakeV = Math.max(0, this.shakeV - dt * 1.9)
    const s = this.shakeV * this.shakeV * 0.9 * this.shakeScale
    if (s > 0.0005) {
      const t = performance.now() * 0.001
      this.cam.position.x += Math.sin(t * 71) * s
      this.cam.position.y += Math.sin(t * 89 + 2) * s * 0.7
      this.cam.position.z += Math.cos(t * 63 + 1) * s
    }
    // olha um pouco à frente: o herói fica no terço de baixo e sobra campo para ver o inimigo chegar
    const f = (1 - this.mix) * d * 0.05
    this.cam.lookAt(tx - Math.sin(yaw) * f, ty + 1.2 * (1 - this.mix), tz - Math.cos(yaw) * f)
  }

  /** Enquadramento pronto, usado pelos planos do menu. */
  frame({ x, y, z, dist, yaw, pitch }: { x: number; y: number; z: number; dist: number; yaw: number; pitch: number }) {
    const c = Math.cos(pitch) * dist
    y += this.ground?.(x, z) ?? 0
    this.cam.position.set(x + Math.sin(yaw) * c, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * c)
    if (this.ground) this.cam.position.y = Math.max(this.cam.position.y, this.ground(this.cam.position.x, this.cam.position.z) + 1)
    this.cam.lookAt(x, y, z)
    this.target.set(x, 0, z)
    this.center.copy(this.target)
    this.dist = dist
    this.zoom = dist
  }
}
