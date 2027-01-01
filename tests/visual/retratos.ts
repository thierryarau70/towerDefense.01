/** Usado por scripts/build-images.mjs: fotografa os modelos do jogo para a interface, ícones e splash. */
import * as THREE from 'three'
import { InstancedBatch } from '../../app/game/graphics/InstancedBatch'
import { metalEnv } from '../../app/game/graphics/LightingManager'
import { createMaterials, SHARED } from '../../app/game/graphics/materials'
import { buildBuilding } from '../../app/game/graphics/models/buildings'
import { BOSS_MODELS, buildUnit, ENEMY_MODELS, EXTRA_MODELS, heroModel, TROOP_MODELS } from '../../app/game/graphics/models/units'
import { SPECS, SPEC_IDS, type SpecId } from '../../app/game/data/specs'
import { MAPS } from '../../app/game/data/maps'
import { BUILDINGS } from '../../app/game/data/buildings'
import type { BuildingId, ClassId } from '../../app/game/data/types'

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, alpha: true, preserveDrawingBuffer: true })
r.toneMapping = THREE.ACESFilmicToneMapping
r.toneMappingExposure = 1.15
r.setClearColor(0, 0)
const env = metalEnv(r, MAPS.esmeralda!).texture
const mats = createMaterials(true)
SHARED.uOcc.value = 0
SHARED.uTime.value = 1.1

function shot(kind: string, id: string, tier: number, size: number, frame: 'corpo' | 'busto', w = size) {
  const s = new THREE.Scene()
  s.environment = env
  s.environmentIntensity = 0.6
  s.add(new THREE.HemisphereLight('#dfeaff', '#6a5236', 1.5))
  const key = new THREE.DirectionalLight('#ffe6bd', 3.4)
  key.position.set(3, 5, 6)
  const rim = new THREE.DirectionalLight('#8fb6ff', 2.6)
  rim.position.set(-5, 4, -5)
  s.add(key, rim)
  const b = kind === 'construcao'
  const m = kind === 'caminho' ? heroModel({ cls: SPECS[id as SpecId].cls, spec: id as SpecId, tier, helmTier: tier, shieldTier: tier, bootsTier: tier }) : kind === 'heroi' ? heroModel({ cls: id as ClassId, tier, helmTier: tier, shieldTier: tier, bootsTier: tier }) : (TROOP_MODELS as never)[id] ?? (ENEMY_MODELS as never)[id] ?? (BOSS_MODELS as never)[id] ?? (EXTRA_MODELS as never)[id]
  const geo = b ? buildBuilding(id as BuildingId, tier, true) : buildUnit(m, true)
  const batch = new InstancedBatch(geo, b ? mats.building : mats.unit, null, 1, false, s)
  // com a arma em uma mão só, vira para o outro lado: assim ela não passa na frente do rosto
  const style = (m as { style?: number })?.style ?? 0
  batch.push(new THREE.Matrix4().makeRotationY(b ? 0.62 : style === 1 || style === 4 ? 0.5 : -0.32), 0.9, 0.25, 0, style)
  batch.end()
  geo.computeBoundingBox()
  const box = geo.boundingBox!
  const c = box.getCenter(new THREE.Vector3())
  const e = box.getSize(new THREE.Vector3())
  const cam = new THREE.PerspectiveCamera(22, w / size, 0.1, 200)
  const human = kind !== 'construcao' && id !== 'lobo' && e.y < 3.6 && e.z < 3
  let look: THREE.Vector3
  let ext: number
  if (frame === 'busto' && human) { const up = id === 'montado' || id === 'cavalaria' ? 0.5 : 0; look = new THREE.Vector3(0.03, 1.66 + up, 0); ext = 1.35 + up * 0.5 } else if (human) { look = new THREE.Vector3(0, 1.17, 0); ext = 2.75 } else { look = c; ext = Math.max(e.y * 1.1, Math.hypot(e.x, e.z) * 0.86) }
  const d = ext / 2 / Math.tan((11 * Math.PI) / 180)
  const p = b ? 0.42 : 0.12
  cam.position.set(look.x, look.y + Math.sin(p) * d, look.z + Math.cos(p) * d)
  cam.lookAt(look)
  r.setSize(w, size, false)
  r.render(s, cam)
  const u = r.domElement.toDataURL('image/webp', 0.86)
  const png = r.domElement.toDataURL('image/png')
  batch.dispose()
  return { u, png }
}
Object.assign(window, { shot, ids: { specs: SPEC_IDS, troops: Object.keys(TROOP_MODELS), enemies: [...Object.keys(ENEMY_MODELS), ...Object.keys(EXTRA_MODELS)], bosses: Object.keys(BOSS_MODELS), buildings: Object.keys(BUILDINGS) }, ready: true })
