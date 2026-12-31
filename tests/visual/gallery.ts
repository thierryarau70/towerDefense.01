/** Galeria de desenvolvimento: `npm run gallery` e abra /tests/visual/gallery.html?m=tropas|inimigos|chefes|herois|construcoes|jogo */
import * as THREE from 'three'
import { World } from '../../app/game/core/World'
import { InstancedBatch } from '../../app/game/graphics/InstancedBatch'
import { metalEnv } from '../../app/game/graphics/LightingManager'
import { createMaterials, SHARED } from '../../app/game/graphics/materials'
import { buildBuilding } from '../../app/game/graphics/models/buildings'
import { BOSS_MODELS, buildUnit, ENEMY_MODELS, heroModel, TROOP_MODELS } from '../../app/game/graphics/models/units'
import { GameScene } from '../../app/game/graphics/SceneManager'
import { MAPS } from '../../app/game/data/maps'
import { createCastleRing } from '../../app/game/systems/ConstructionSystem'
import { startWorldEvent } from '../../app/game/systems/WorldEventSystem'
import { addBuilder } from '../../app/game/systems/BuilderSystem'
import type { WorldEventId } from '../../app/game/data/worldEvents'
import { BUILDINGS } from '../../app/game/data/buildings'
import type { BuildingId, ClassId } from '../../app/game/data/types'

const q = new URLSearchParams(location.search)
const mode = q.get('m') ?? 'tropas'
const canvas = document.getElementById('c') as HTMLCanvasElement
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
r.shadowMap.enabled = true
r.shadowMap.type = THREE.PCFShadowMap
r.toneMapping = THREE.ACESFilmicToneMapping
r.setSize(innerWidth, innerHeight)
const N = Number
if (mode === 'jogo') {
  const w = new World({ cls: (q.get('cls') ?? 'guerreiro') as ClassId, map: q.get('map') ?? 'esmeralda', seed: 5, legacy: {}, maxActive: 60 } as never)
  const L = N(q.get('l') ?? 1)
  if (L > 1) {
    w.castle.level = L
    createCastleRing(w)
    for (const b of w.buildings) b.buildT = 0
  }
  for (let i = 0; i < 2; i++) addBuilder(w)
  const s = new GameScene(r, w, (q.get('q') ?? 'media') as never)
  s.resize(innerWidth, innerHeight, 1)
  s.camera.zoomGoal = s.camera.zoom = N(q.get('z') ?? 34)
  if (q.get('x')) w.hero.setPos(N(q.get('x')), N(q.get('y') ?? 0))
  const T = N(q.get('t') ?? 3)
  w.wave.timer = 0.1
  w.input.autoAttack = true
  for (let t = 0; t < T; t += 1 / 30) { w.step(); if (t < T - 0.4) w.events.length = 0; else { s.render(1, 1 / 30); w.events.length = 0 } }
  w.time = N(q.get('time') ?? w.time)
  if (q.get('ev')) startWorldEvent(w, q.get('ev') as WorldEventId)
  s.camera.snapTo(w.hero.x, 0, w.hero.z)
  for (let i = 0; i < 4; i++) s.render(1, 0.03)
  Object.assign(window, { ready: true, info: r.info.render })
} else {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#8fa596')
  scene.environment = metalEnv(r, MAPS.esmeralda!).texture
  scene.environmentIntensity = 0.42
  scene.add(new THREE.HemisphereLight('#cfe3ff', '#5a4a33', 1.35))
  const sun = new THREE.DirectionalLight('#ffe2b0', 3.3)
  sun.position.set(-8, 14, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 })
  sun.position.multiplyScalar(2)
  scene.add(sun)
  const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5c7f38' }))
  g.receiveShadow = true
  scene.add(g)
  const mats = createMaterials(q.get('q') !== 'baixa')
  SHARED.uOcc.value = 0
  const list: { g: THREE.BufferGeometry; style: number; big?: number }[] = []
  let gap = 2.6
  if (mode === 'tropas') for (const m of Object.values(TROOP_MODELS)) list.push({ g: buildUnit(m, true), style: m.style })
  if (mode === 'inimigos') for (const m of Object.values(ENEMY_MODELS)) list.push({ g: buildUnit(m, true), style: m.style })
  if (mode === 'chefes') { gap = 5; for (const m of Object.values(BOSS_MODELS)) list.push({ g: buildUnit(m, true), style: m.style }) }
  if (mode === 'herois') for (const cls of ['guerreiro', 'arqueiro', 'mago', 'paladino'] as ClassId[]) for (const tier of [0, 2, 4]) { const m = heroModel({ cls, tier, helmTier: tier, shieldTier: tier, bootsTier: tier }); list.push({ g: buildUnit(m, true), style: m.style }) }
  if (mode === 'construcoes') { gap = 7; for (const k of Object.keys(BUILDINGS)) if (k !== 'castelo') list.push({ g: buildBuilding(k as BuildingId, N(q.get('l') ?? 1), true), style: 0 }) }
  if (mode === 'castelo') { gap = 18; for (let i = 1; i <= 5; i++) list.push({ g: buildBuilding('castelo', i, true), style: 0 }) }
  const cols = Math.ceil(Math.sqrt(list.length * 2))
  const M = new THREE.Matrix4()
  const atk = N(q.get('atk') ?? 0)
  list.forEach((it, i) => {
    const b = new InstancedBatch(it.g, mode === 'construcoes' || mode === 'castelo' ? mats.building : mats.unit, mode === 'construcoes' || mode === 'castelo' ? mats.buildingDepth : mats.unitDepth, 1, true, scene)
    M.makeRotationY(0.3).setPosition(((i % cols) - (cols - 1) / 2) * gap, 0, (Math.floor(i / cols) - 0.5) * gap * 1.25)
    b.push(M, i, N(q.get('mv') ?? 0.7), atk, it.style)
    b.end()
  })
  const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 300)
  const d = gap * cols * 0.9 * N(q.get('d') ?? 1)
  cam.position.set(0, d * 0.62, d * 1.25)
  cam.lookAt(0, gap * 0.25, 0)
  SHARED.uTime.value = 1.3
  r.render(scene, cam)
  Object.assign(window, { ready: true, info: r.info.render, tris: list.map(l => l.g.getAttribute('position').count / 3) })
}
