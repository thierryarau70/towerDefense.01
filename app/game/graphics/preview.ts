import * as THREE from 'three'
import { MAPS } from '../data/maps'
import { InstancedBatch } from './InstancedBatch'
import { metalEnv } from './LightingManager'
import { createMaterials, SHARED } from './materials'
import { PIXEL } from './pixel'
import { buildUnit, heroModel, type HeroLook } from './models/units'

/** Herói em 3D numa tela pequena, com contexto próprio que é liberado ao fechar. Só desenha enquanto algo se move. */
export function createPreview(canvas: HTMLCanvasElement) {
  canvas.style.imageRendering = PIXEL ? '' : 'auto'
  const r = new THREE.WebGLRenderer({ canvas, antialias: !PIXEL, alpha: true, powerPreference: 'low-power' })
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.15
  r.setClearColor(0, 0)
  const env = metalEnv(r, MAPS.esmeralda!)
  const mats = createMaterials(true)
  const s = new THREE.Scene()
  s.environment = env.texture
  s.environmentIntensity = 0.6
  const key = new THREE.DirectionalLight('#ffe6bd', 3.4)
  key.position.set(3, 5, 6)
  const rim = new THREE.DirectionalLight('#8fb6ff', 2.6)
  rim.position.set(-5, 4, -5)
  s.add(new THREE.HemisphereLight('#dfeaff', '#6a5236', 1.5), key, rim)
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 60)
  const mat = new THREE.Matrix4()
  let batch: InstancedBatch | null = null
  let style = 0
  /** armas altas e heróis evoluídos pedem um pouco mais de distância */
  let far = 1
  let w = 1
  let h = 1
  let raf = 0
  let last = 0
  const v = { rot: -0.32, zoom: 1 }
  function draw(now: number) {
    raf = requestAnimationFrame(draw)
    // 30 quadros bastam para a respiração e a capa
    if (!batch || now - last < 32) return
    last = now
    // a partida está parada atrás do painel: o relógio e a visibilidade dela voltam logo depois do desenho
    const t = SHARED.uTime.value
    const occ = SHARED.uOcc.value
    SHARED.uTime.value = now / 1000
    SHARED.uOcc.value = 0
    batch.begin()
    batch.push(mat.makeRotationY(v.rot), 0.9, 0.25, 0, style)
    batch.end()
    const d = 7.4 / v.zoom * far * Math.max(1, 0.42 / cam.aspect)
    const y = 1.12 + (far - 1) * 0.9 + (v.zoom - 1) * 0.3
    cam.position.set(0, y + 0.12 * d, d)
    cam.lookAt(0, y, 0)
    const { uFar, uBig } = SHARED
    const was = [uFar.value, uBig.value]
    uFar.value = 0
    uBig.value = 1
    r.render(s, cam)
    uFar.value = was[0]!
    uBig.value = was[1]!
    SHARED.uTime.value = t
    SHARED.uOcc.value = occ
  }
  raf = requestAnimationFrame(draw)
  return {
    view: v,
    look(l: HeroLook) {
      const m = heroModel(l)
      batch?.dispose()
      batch = new InstancedBatch(buildUnit(m, true), mats.unit, null, 1, false, s)
      style = m.style
      far = l.spec === 'berserker' ? 1.24 : l.evoTier ? 1.12 : 1
    },
    size(nw: number, nh: number) {
      w = Math.max(1, nw)
      h = Math.max(1, nh)
      // em pixel art o herói é desenhado pequeno e o CSS amplia sem borrar
      r.setPixelRatio(PIXEL ? Math.min(1, 210 / h) : Math.min(2, devicePixelRatio || 1))
      r.setSize(w, h, false)
      cam.aspect = w / h
      cam.updateProjectionMatrix()
    },
    dispose() {
      cancelAnimationFrame(raf)
      batch?.dispose()
      env.dispose()
      for (const m of Object.values(mats)) (m as THREE.Material).dispose()
      r.dispose()
      r.forceContextLoss()
    },
  }
}
