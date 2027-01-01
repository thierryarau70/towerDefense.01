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
  // `s=torre_fogo,portao` mostra só estas; `q=baixa` usa a malha simples
  if (mode === 'construcoes') { gap = 7; for (const k of Object.keys(BUILDINGS)) if (k !== 'castelo' && (!q.get('s') || q.get('s')!.split(',').includes(k))) list.push({ g: buildBuilding(k as BuildingId, N(q.get('l') ?? 1), q.get('q') !== 'baixa', q.get('post') === '1'), style: 0 }) }
  if (mode === 'castelo') { gap = 18; for (let i = N(q.get('de') ?? 1); i <= N(q.get('ate') ?? 10); i++) list.push({ g: buildBuilding('castelo', i, q.get('q') !== 'baixa'), style: 0 }) }
  // `m=poses`: cada linha é um movimento, cada coluna um instante dele
  const rows: { mv: number; st: number; atk?: boolean; dead?: boolean }[] = []
  if (mode === 'poses') {
    gap = 1.9
    const mk = (g: THREE.BufferGeometry, r: typeof rows) => r.forEach((o) => { for (let i = 0; i < 10; i++) { list.push({ g: g.clone(), style: o.st }); rows.push(o) } })
    const hero = (cls: ClassId) => buildUnit(heroModel({ cls, tier: 2, helmTier: 2, shieldTier: 2, bootsTier: 2 }), true)
    // `u=i:orc` troca o boneco; `s=ciclo` mostra parado, andando e correndo; `s=golpe` os três golpes dele
    const [uk, uid] = (q.get('u') ?? '').split(':') as [string, 'recruta']
    const own = ({ t: TROOP_MODELS, i: ENEMY_MODELS, c: BOSS_MODELS } as Record<string, typeof TROOP_MODELS>)[uk]?.[uid]
    if (own) mk(buildUnit(own, true), q.get('s') === 'golpe' ? [0, 0.25, 0.5].map(v => ({ mv: 0, st: own.style + v, atk: true })) : [{ mv: 0, st: own.style }, { mv: 0.5, st: own.style }, { mv: 1, st: own.style }].slice(0, q.get('s') === 'espera' ? 1 : 3))
    else if (q.get('s') === 'queda') mk(hero('guerreiro'), [{ mv: 0, st: 5, atk: true }, { mv: 0, st: 0, dead: true }, { mv: 1, st: 0, atk: true }])
    else if (q.get('s') === 'andar') mk(hero('guerreiro'), [{ mv: 0, st: 0 }, { mv: 0.5, st: 0 }, { mv: 1, st: 0 }])
    else if (q.get('s') === 'espada') mk(hero('guerreiro'), [{ mv: 0, st: 0, atk: true }, { mv: 0, st: 0.25, atk: true }, { mv: 0, st: 0.5, atk: true }])
    else { mk(hero('arqueiro'), [{ mv: 0, st: 1, atk: true }]); mk(hero('mago'), [{ mv: 0, st: 2, atk: true }]); mk(buildUnit(TROOP_MODELS.lanceiro!, true), [{ mv: 0, st: TROOP_MODELS.lanceiro!.style, atk: true }]) }
  }
  // `m=tempo&u=t:recruta&v=4.6`: as contas de `walk` e `move` da simulação, um quadro a cada 1/15 s: parado, arranca, corre, para
  const tempo: [ph: number, mv: number, t: number, atk?: number, st?: number, flash?: number][] = []
  // `g=golpe` mostra os três golpes, um por linha; `g=reacao`: guarda subindo e descendo, dano e queda
  if (mode === 'tempo' && q.get('g')) {
    for (let i = 0; i < 30; i++) {
      const c = i % 10, row = Math.floor(i / 10)
      if (q.get('g') === 'golpe') tempo.push([0, 0, 30 + c / 15, 0.99 - c / 10, row * 0.25])
      else if (!row) tempo.push([0, 0, 30 + c / 15, [0, 0.95, 0.9, 0.86, 0.86, 0.86, 0.86, 0.9, 0.95, 0][c]!, 5])
      else if (row === 1) tempo.push([0, 0, 30 + c / 15, 0, 0, Math.max(0, 1 - c * 0.12)])
      else tempo.push([3, -Math.max(0.001, c / 10), 30 + c / 15, -1])
    }
  } else if (mode === 'tempo') {
    const v = N(q.get('v') ?? 4.6)
    let walk = 0, move = 0
    for (let i = 0; i < 180; i++) {
      const go = i > 20 && i < 90
      move += ((go ? 1 : 0) - move) * Math.min(1, 8 / 60)
      walk += (2.2 + (go ? v : 0) * 1.75) / 60 * (move > 0.05 ? 1 : 0)
      if (i >= 12 && i % 4 === 0 && tempo.length < 30) tempo.push([walk, move, 30 + i / 60])
    }
  }
  // `m=perto&s=h:mago:2,t:recruta,i:troll,c:brakk`: cada boneco em uma linha, de frente, de lado, de costas, correndo e no meio do golpe
  if (mode === 'perto') {
    const VIEWS: [r: number, mv: number, atk: number][] = [[0.35, 0, 0], [Math.PI / 2, 0, 0], [Math.PI + 0.45, 0, 0], [0.9, 1, 0], [0.9, 0, 0.47], [-0.5, 0, 0.72]]
    const names = q.get('s')!.split(',')
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    const cw = innerWidth / VIEWS.length
    const ch = innerHeight / names.length
    r.autoClear = false
    r.setScissorTest(true)
    scene.fog = null
    names.forEach((n, y) => {
      const [k, id, t] = n.split(':') as [string, string, string]
      const tier = N(t ?? 2)
      const m = k === 'h' ? heroModel({ cls: id as ClassId, tier, helmTier: tier, shieldTier: tier, bootsTier: tier }) : ({ t: TROOP_MODELS, i: ENEMY_MODELS, c: BOSS_MODELS }[k] as typeof TROOP_MODELS)[id as 'recruta']
      const geo = buildUnit(m, true)
      const b = new InstancedBatch(geo, mats.unit, mats.unitDepth, 1, true, scene)
      geo.computeBoundingBox()
      const h = N(q.get('h') ?? Math.max(2.5, geo.boundingBox!.max.y * 1.02))
      VIEWS.forEach(([rot, mv, atk], x) => {
        b.begin()
        b.push(new THREE.Matrix4().makeRotationY(rot), mv ? 0.9 : 0, mv, atk, m.style + (x === 5 ? 0.25 : 0))
        b.end()
        const cy = N(q.get('cy') ?? h * 0.5)
        const half = N(q.get('half') ?? h * 0.56)
        Object.assign(cam, { left: -half * cw / ch, right: half * cw / ch, top: half, bottom: -half })
        cam.updateProjectionMatrix()
        cam.position.set(0, cy + 3.2, 14)
        cam.lookAt(0, cy, 0)
        r.setViewport(x * cw, innerHeight - (y + 1) * ch, cw, ch)
        r.setScissor(x * cw, innerHeight - (y + 1) * ch, cw, ch)
        SHARED.uTime.value = 1.3
        r.clear()
        r.render(scene, cam)
      })
      b.begin()
      b.end()
    })
    Object.assign(window, { ready: true, info: r.info.render, tris: [] })
  } else {
  if (mode === 'tempo') {
    const [k, id] = q.get('u')!.split(':') as [string, 'recruta']
    const m = k === 'h' ? heroModel({ cls: id as unknown as ClassId, tier: 2, helmTier: 2, shieldTier: 2, bootsTier: 2 }) : ({ t: TROOP_MODELS, i: ENEMY_MODELS, c: BOSS_MODELS }[k] as typeof TROOP_MODELS)[id]
    const b = new InstancedBatch(buildUnit(m, true), mats.unit, mats.unitDepth, 1, true, scene)
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    const cw = innerWidth / 10, ch = innerHeight / 3, h = N(q.get('h') ?? 2.3)
    r.autoClear = false
    r.setScissorTest(true)
    tempo.forEach(([ph, mv, t, atk = 0, st = 0, flash = 0], i) => {
      b.begin()
      b.push(new THREE.Matrix4().makeRotationY(N(q.get('r') ?? 1.57)), ph, mv, atk, (st === 5 ? 5 : m.style + st) + 0.08, flash)
      b.end()
      Object.assign(cam, { left: -h / 2 * cw / ch, right: h / 2 * cw / ch, top: h / 2, bottom: -h / 2 })
      cam.updateProjectionMatrix()
      cam.position.set(0, h * 0.44 + 2, 14)
      cam.lookAt(0, h * 0.44, 0)
      const x = i % 10 * cw, y = innerHeight - (Math.floor(i / 10) + 1) * ch
      r.setViewport(x, y, cw, ch)
      r.setScissor(x, y, cw, ch)
      SHARED.uTime.value = t
      r.clear()
      r.render(scene, cam)
    })
    Object.assign(window, { ready: true, tris: [] })
  } else {
  const cols = mode === 'poses' ? 10 : Math.ceil(Math.sqrt(list.length * 2))
  const M = new THREE.Matrix4()
  const atk = N(q.get('atk') ?? 0)
  list.forEach((it, i) => {
    const b = new InstancedBatch(it.g, mode === 'construcoes' || mode === 'castelo' ? mats.building : mats.unit, mode === 'construcoes' || mode === 'castelo' ? mats.buildingDepth : mats.unitDepth, 1, true, scene)
    M.makeRotationY(0.3).setPosition(((i % cols) - (cols - 1) / 2) * gap, 0, (Math.floor(i / cols) - 0.5) * gap * 1.25)
    const o = rows[i]
    const f = (i % 10) / 10
    if (o) { M.makeRotationY(N(q.get('r') ?? 0.9)).setPosition(((i % cols) - 4.5) * gap, 0, (Math.floor(i / cols) - 1) * gap * 1.7); b.push(M, o.atk ? 0 : f * Math.PI * 2, o.dead ? -f : o.mv, o.atk ? 1 - f - 0.02 : 0, o.st) } else b.push(M, i, N(q.get('mv') ?? 0.7), atk, it.style)
    b.end()
  })
  const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 300)
  const d = gap * cols * 0.9 * N(q.get('d') ?? 1)
  cam.position.set(0, d * 0.62, d * 1.25)
  cam.lookAt(0, gap * 0.25, 0)
  if (mode === 'poses' && q.get('d')) { const z = q.get('s') === 'espera' ? -gap * 1.7 : N(q.get('z') ?? 0); cam.position.set(0, 1 + d * 0.2, d * 1.1 + z); cam.lookAt(0, 1, z) }
  SHARED.uTime.value = N(q.get('tm') ?? 1.3)
  r.render(scene, cam)
  Object.assign(window, { ready: true, info: r.info.render, tris: list.map(l => l.g.getAttribute('position').count / 3) })
}
}
}
