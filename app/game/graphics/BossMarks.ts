import * as THREE from 'three'
import type { World } from '../core/World'
import type { Unit } from '../entities/Unit'
import { BOSSES } from '../data/enemies'
import type { BossId } from '../data/types'
import { lerp } from '../core/math'
import { ICONS } from '~/utils/icons'
import { SHARED } from './materials'
import { bossPose } from './UnitRenderer'

const W = 768
const H = 168
/** Largura da placa em metros, com a câmera perto. */
const WIDE = 7.5
/** dois chefes em dupla é o máximo de uma wave; sobra um para invocações */
const MAX = 3

interface Mark { id: number; plate: THREE.Mesh; ring: THREE.Mesh; tex: THREE.CanvasTexture; pm: THREE.ShaderMaterial; rm: THREE.MeshBasicMaterial }

/** Quem é o chefe, no próprio campo: placa com caveira e nome sobre a cabeça, e um círculo no chão em volta dele, roxo para não parecer aviso de golpe. */
export class BossMarks {
  private marks: Mark[] = []
  private ringGeo = new THREE.RingGeometry(0.91, 1, 48).rotateX(-Math.PI / 2)
  private plateGeo = new THREE.PlaneGeometry(WIDE, (WIDE * H) / W)
  constructor(private parent: THREE.Object3D, private uSize: { value: number }) {}

  /** Altura da barra de vida, logo acima da cabeça. */
  static top(w: World, u: Unit, x: number, z: number) {
    const air = u.flying || u.boss?.def.flying ? 2.6 : 0
    return w.map.height(x, z) + air + (bossPose(u, w.time)?.y ?? 0) + 2.1 * u.scale * (u.scale < 2 ? SHARED.uBig.value : 1) + 0.45
  }

  private make(sharp: boolean): Mark {
    const cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    const tex = new THREE.CanvasTexture(cv)
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.anisotropy = 4
    tex.colorSpace = THREE.SRGBColorSpace
    const pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { uT: { value: tex }, uSize: this.uSize },
      // mesma conta das barras de vida: de longe, cresce para continuar legível
      vertexShader: `uniform float uSize; varying vec2 vU; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); float s = clamp(-mv.z / 40., 1., 1.9) * uSize; mv.xy += (position.xy + vec2(0., ${((WIDE * H) / W / 2 + 0.3).toFixed(2)})) * s; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform sampler2D uT; varying vec2 vU; void main(){ gl_FragColor = texture2D(uT, vU);\n#include <colorspace_fragment>\n}',
    })
    const plate = new THREE.Mesh(this.plateGeo, pm)
    plate.renderOrder = 12
    plate.frustumCulled = false
    if (sharp) plate.layers.set(1)
    const rm = new THREE.MeshBasicMaterial({ color: '#b24dff', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    const ring = new THREE.Mesh(this.ringGeo, rm)
    ring.renderOrder = 3
    this.parent.add(plate, ring)
    return { id: 0, plate, ring, tex, pm, rm }
  }

  private paint(m: Mark, u: Unit) {
    const d = BOSSES[u.def as BossId]
    const g = (m.tex.image as HTMLCanvasElement).getContext('2d')!
    g.clearRect(0, 0, W, H)
    g.lineJoin = 'round'
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    const text = (s: string, x: number, y: number, size: number, color: string, room: number) => {
      g.font = `400 ${size}px "Jersey 20", Georgia, serif`
      g.lineWidth = size * 0.2
      g.strokeStyle = '#120805'
      g.strokeText(s, x, y, room)
      g.fillStyle = color
      g.fillText(s, x, y, room)
    }
    g.font = '400 104px "Jersey 20", Georgia, serif'
    const wide = Math.min(W - 190, g.measureText(d.name).width)
    const left = (W - wide - 128) / 2
    // medalha com a caveira, na cor do chefe
    g.beginPath()
    g.arc(left + 54, 80, 52, 0, 6.3)
    g.fillStyle = '#2a0a0c'
    g.fill()
    g.lineWidth = 9
    g.strokeStyle = '#120805'
    g.stroke()
    g.lineWidth = 5
    g.strokeStyle = d.color
    g.stroke()
    g.save()
    g.translate(left + 54 - 38, 80 - 38)
    g.scale(76 / 512, 76 / 512)
    g.fillStyle = '#ffd76a'
    for (const q of ICONS['crowned-skull']!.matchAll(/ d="([^"]+)"/g)) g.fill(new Path2D(q[1]!))
    g.restore()
    text(d.name, left + 128 + wide / 2, 82, 104, '#ffe9b8', W - 190)
    m.tex.needsUpdate = true
  }

  update(w: World, a: number, sharp: boolean) {
    let n = 0
    for (const u of w.enemies) {
      if (!u.boss || !u.alive || u.hid || n >= MAX) continue
      const m = (this.marks[n] ??= this.make(sharp))
      n++
      if (m.id !== u.id) { m.id = u.id; this.paint(m, u) }
      const x = lerp(u.px, u.x, a)
      const z = lerp(u.pz, u.z, a)
      m.plate.position.set(x, BossMarks.top(w, u, x, z), z)
      const beat = Math.sin(w.time * 3.2)
      m.ring.position.set(x, w.map.height(x, z) + 0.14, z)
      m.ring.scale.setScalar((u.radius + 1.3) * (1 + beat * 0.05))
      m.rm.opacity = 0.7 + beat * 0.2
      m.plate.visible = m.ring.visible = true
    }
    for (let i = n; i < this.marks.length; i++) this.marks[i]!.plate.visible = this.marks[i]!.ring.visible = false
  }

  dispose() {
    for (const m of this.marks) {
      this.parent.remove(m.plate, m.ring)
      m.tex.dispose()
      m.pm.dispose()
      m.rm.dispose()
    }
    this.ringGeo.dispose()
    this.plateGeo.dispose()
  }
}
