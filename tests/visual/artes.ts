/** Ilustrações das habilidades: monta a cena com o próprio jogo, lança o golpe e pinta o quadro. Usado por scripts/build-artes.mjs. */
import * as THREE from 'three'
import { World } from '../../app/game/core/World'
import { GameScene } from '../../app/game/graphics/SceneManager'
import { createCastleRing } from '../../app/game/systems/ConstructionSystem'
import { addZone } from '../../app/game/systems/CombatSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { DAY } from '../../app/game/data/daynight'
import type { ClassId, EnemyId, SkillSlot, TroopId } from '../../app/game/data/types'

type P = [number, number]
interface Shot {
  /** posições em metros a partir do herói: x para a direita, z para perto da câmera */
  foes?: P[]; kinds?: EnemyId[]; allies?: P[]; troops?: TroopId[]
  /** segundos entre o golpe e o clique */
  wait: number
  /** centro do quadro, altura, distância, inclinação e giro da câmera */
  at?: P; y?: number; dist?: number; pitch?: number; yaw?: number
  aim?: P; fallen?: number; hour?: number
  /** reforço só da ilustração, chamado a cada passo com o tempo desde o golpe */
  fx?: (w: World, x: number, z: number, t: number) => void
}
const line: P[] = [[4.6, -0.2], [6.6, 0.5], [8.6, -0.5], [10.8, 0.3]]
const front: P[] = [[4.4, -2.6], [5.2, 0.2], [4.6, 2.6], [7.2, -1.4], [7.4, 1.8], [9, -3.2], [9.4, 0.4]]
const around: P[] = [[3.4, 0.6], [2.2, -3], [-2.6, -2.8], [-3.6, 0.8], [5, -2.6], [5.4, 1.8], [-5, -1.6], [0.4, -4.4]]
const troop: P[] = [[-2.6, -1.4], [-2.8, 1.2], [2.6, -1.6], [2.8, 1], [-4.8, -0.2], [4.8, -0.4], [0, -3]]
const SHOTS: Record<string, Shot> = {
  investida: { foes: [[3.6, -1.7], [4, 1.7], [6.6, -0.3], [8, 1.6], [8.6, -1.6]], wait: 0.2, at: [5, 0], dist: 12, pitch: 0.2 },
  provocacao: { foes: around, wait: 0.24, dist: 13.5, pitch: 0.36, fx: (w, x, z, t) => { if (t === 0) w.emit({ t: 'pillar', x, z, r: 1.3, color: 0xff5a3a }) } },
  grito: { allies: troop, wait: 0.35, dist: 13.5, pitch: 0.24 },
  terremoto: { foes: around, wait: 0.42, dist: 14.5, pitch: 0.42, fx: (w, x, z, t) => { if (t < 0.3) for (let i = 0; i < 3; i++) { const a = i * 2.09 + t * 9; w.emit({ t: 'dust', x: x + Math.cos(a) * (3 + t * 14), z: z + Math.sin(a) * (3 + t * 14), n: 4 }) } } },
  perfurante: { foes: line, wait: 0.2, at: [5.4, 0], dist: 12, pitch: 0.2, yaw: 0.22 },
  armadilha: { foes: [[6.4, -2], [6.8, 0.6], [6.2, 3], [9, -0.6]], wait: 0.35, at: [3.6, 0], dist: 12.5, pitch: 0.46 },
  leque: { foes: front, wait: 0.13, at: [4.6, 0], dist: 13.5, pitch: 0.42 },
  chuva: { foes: [[8, -2], [10, 0.6], [7.4, 1.4], [11.6, -1.6], [9.4, 3], [12.4, 1.8]], aim: [9.6, 0], wait: 0.9, at: [6.6, 0], y: 1.6, dist: 16, pitch: 0.3, fx: (w, x, z, t) => { if (t === 0) for (let i = 0; i < 3; i++) addZone(w, 'chuva', x + 9.6, z, 6.5, 4, 0.33, 0.1, 'fisico') } },
  bola_fogo: { foes: front, wait: 0.24, at: [4.4, 0], dist: 12, pitch: 0.24 },
  congelar: { foes: around, wait: 0.3, dist: 14.5, pitch: 0.4 },
  teleporte: { foes: [[1.8, -0.8], [2.4, 1], [-2.2, 0.6], [-1.6, -1.6]], aim: [8, 0], wait: 0.12, at: [4, 0], dist: 13, pitch: 0.26 },
  meteoros: { foes: [[7, -2], [9, 0.8], [6.6, 1.8], [11, -1.4], [10.4, 2.8]], aim: [8.6, 0], wait: 1.12, at: [5.6, 0], y: 2.6, dist: 18, pitch: 0.26 },
  luz: { foes: around, allies: [[-1.8, 2.2], [1.8, 2.4]], wait: 0.55, dist: 15, pitch: 0.34 },
  protecao: { allies: troop, wait: 0.3, dist: 13, pitch: 0.28, fx: (w, x, z, t) => { if (t === 0) for (const [a, b] of [...troop, [0, 0] as P]) w.emit({ t: 'pillar', x: x + a, z: z + b, r: 1, color: 0x5aa8ff }) } },
  cura: { allies: troop, wait: 0.5, dist: 13, pitch: 0.28 },
  ressurreicao: { fallen: 4, wait: 0.46, dist: 11, pitch: 0.26 },
  esquiva: { foes: [[1.8, -0.6], [3.4, 0.9], [5, -0.6]], wait: 0.16, at: [2.6, 0], dist: 10, pitch: 0.2 },
}

const Q = (new URLSearchParams(location.search).get('q') ?? 'alta') as 'alta'
const W = 960
const H = 540
const canvas = document.getElementById('c') as HTMLCanvasElement
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
r.shadowMap.type = THREE.PCFShadowMap
r.shadowMap.enabled = true
r.toneMapping = THREE.ACESFilmicToneMapping
r.toneMappingExposure = 1.16
r.info.autoReset = false

/** Filtro de Kuwahara, desligado desde a arte em pixels (`brush` 0): cada ponto recebe a média do quadrante mais uniforme. O resultado parece pincelada. */
function paint(src: ImageData, rad: number) {
  const { width: w, height: h, data: d } = src
  const n = (w + 1) * (h + 1)
  const sum = [0, 1, 2, 3].map(() => new Float64Array(n))
  for (let y = 0; y < h; y++) {
    const row = [0, 0, 0, 0]
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const [R, G, B] = [d[i]!, d[i + 1]!, d[i + 2]!]
      const l = R * 0.3 + G * 0.59 + B * 0.11
      row[0]! += R; row[1]! += G; row[2]! += B; row[3]! += l * l
      for (let c = 0; c < 4; c++) sum[c]![(y + 1) * (w + 1) + x + 1] = sum[c]![y * (w + 1) + x + 1]! + row[c]!
    }
  }
  const out = new ImageData(w, h)
  const box = (c: number, x0: number, y0: number, x1: number, y1: number) => { const s = sum[c]!; const q = w + 1; return s[y1 * q + x1]! - s[y0 * q + x1]! - s[y1 * q + x0]! + s[y0 * q + x0]! }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let best = Infinity
    let col = [0, 0, 0]
    for (const [sx, sy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) {
      const x0 = Math.max(0, x + sx * rad); const x1 = Math.min(w, x + (sx + 1) * rad + 1)
      const y0 = Math.max(0, y + sy * rad); const y1 = Math.min(h, y + (sy + 1) * rad + 1)
      const k = 1 / ((x1 - x0) * (y1 - y0))
      const m = [box(0, x0, y0, x1, y1) * k, box(1, x0, y0, x1, y1) * k, box(2, x0, y0, x1, y1) * k]
      const l = m[0]! * 0.3 + m[1]! * 0.59 + m[2]! * 0.11
      const v = box(3, x0, y0, x1, y1) * k - l * l
      if (v < best) { best = v; col = m }
    }
    const i = (y * w + x) * 4
    out.data[i] = col[0]!; out.data[i + 1] = col[1]!; out.data[i + 2] = col[2]!; out.data[i + 3] = 255
  }
  return out
}

async function art(cls: ClassId, id: string, slot: SkillSlot | null, brush = 0) {
  const o = SHOTS[id]!
  const w = new World({ cls, map: 'esmeralda', seed: 5, legacy: {}, maxActive: 60 } as never)
  w.castle.level = 4
  createCastleRing(w)
  for (const b of w.buildings) b.buildT = 0
  w.soldiers.length = 0
  w.recalc()
  const h = w.hero
  const X = 12
  const Z = 56
  h.level = 16
  h.setPos(X, Z)
  h.rot = h.aimRot = Math.PI / 2
  h.hp = h.maxHp
  h.mana = 999
  w.time = ((o.hour ?? 0.57) - DAY.start) * DAY.length
  w.wave.timer = 999
  // palco limpo: sem árvores nem tocos na frente da câmera, mas com a grama
  const out = (x: number, z: number) => Math.hypot(x - X - 3, z - Z) > 17 && !(z > Z && Math.abs(x - X) < 30)
  w.map.trees = w.map.trees.filter(t => out(t.x, t.z))
  w.map.rocks = w.map.rocks.filter(t => out(t.x, t.z))
  const road = w.map.roadDist.bind(w.map)
  w.map.roadDist = (x, z) => (out(x, z) ? road(x, z) : 3.6)
  const s = new GameScene(r, w, Q)
  s.refreshHero()
  const foes = (o.foes ?? []).map(([x, z], i) => {
    const u = spawnFoe(w, (o.kinds ?? ['barbaro', 'recruta_ini', 'escudeiro', 'recruta_ini', 'lanceiro_ini'] as EnemyId[])[i % (o.kinds?.length ?? 5)]!, X + x, Z + z)
    u.setPos(X + x, Z + z)
    u.rot = Math.atan2(-x, -z)
    u.hp = u.maxHp = 99999
    u.spawnAnim = 0
    return u
  })
  const kinds = o.troops ?? ['espadachim', 'guarda', 'lanceiro', 'cavaleiro'] as TroopId[]
  const allies = (o.allies ?? []).map(([x, z], i) => {
    const u = w.addSoldier(kinds[i % kinds.length]!, X + x, Z + z, 6)
    u.setPos(X + x, Z + z)
    u.rot = Math.PI / 2
    u.hp = u.maxHp * 0.5
    u.spawnAnim = 0
    return u
  })
  if (o.fallen) for (let i = 0; i < o.fallen; i++) w.fallen.push({ def: kinds[i % 4]!, level: 6 } as never)
  const lock = () => {
    // ninguém anda: só o golpe se move
    for (const [i, u] of foes.entries()) if (u.alive && !['terremoto', 'luz', 'investida', 'esquiva'].includes(id)) { u.setPos(X + o.foes![i]![0], Z + o.foes![i]![1]) }
    for (const [i, u] of allies.entries()) { u.setPos(X + o.allies![i]![0], Z + o.allies![i]![1]); u.rot = Math.PI / 2 }
  }
  s.overlay.update = () => {}
  const bare = () => { for (const v of Object.values(s.overlay as object)) if (v?.isObject3D && !v.isScene) v.visible = false; for (const u of [...foes, ...allies]) u.flash = 0; h.flash = 0 }
  const cam = s.camera
  cam.update = () => {
    const d = (o.dist ?? 13) * 0.78
    const p = o.pitch ?? 0.3
    const yaw = o.yaw ?? 0.12
    const [x, z] = o.at ?? [0, 0]
    const gy = w.map.height(X + x, Z + z)
    cam.center.set(X + x, gy, Z + z)
    cam.dist = 30
    cam.zoom = cam.zoomGoal = 20
    cam.cam.fov = 40
    cam.cam.aspect = W / H
    cam.cam.updateProjectionMatrix()
    cam.cam.position.set(X + x + Math.sin(yaw) * Math.cos(p) * d, gy + 0.6 + Math.sin(p) * d, Z + z + Math.cos(yaw) * Math.cos(p) * d)
    cam.cam.lookAt(X + x, gy + 1 + (o.y ?? 0), Z + z)
  }
  const tick = () => {
    w.step()
    lock()
    bare()
    s.render(1, 1 / 30)
    w.events.length = 0
  }
  s.resize(160, 90, 1)
  r.setSize(160, 90, false)
  for (let i = 0; i < 3; i++) tick()
  h.rot = h.aimRot = Math.PI / 2
  h.mana = 999
  if (slot) castSkill(w, slot, { x: X + (o.aim?.[0] ?? 9), z: Z + (o.aim?.[1] ?? 0) })
  else Object.assign(w.input, { dodge: true, mx: 1, mz: 0 })
  for (let t = 0; t < o.wait; t += 1 / 30) { o.fx?.(w, X, Z, t); tick(); w.input.dodge = false }
  r.setSize(W, H, false)
  s.resize(W, H, 1)
  bare()
  s.render(1, 0.001)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.drawImage(canvas, 0, 0, W, H)
  if (brush) g.putImageData(paint(g.getImageData(0, 0, W, H), brush), 0, 0)
  if (id === 'chuva') {
    // as flechas em voo são finas demais para o filtro: entram à mão, em diagonal
    for (let i = 0; i < 34; i++) {
      const k = (i * 0.618) % 1
      const L = 46 + ((i * 7) % 5) * 13
      g.save()
      g.translate(230 + ((i * 97) % 700), k * 330)
      g.rotate(1.92)
      g.globalAlpha = 0.62 + ((i * 3) % 4) * 0.1
      g.fillStyle = '#5a3a1e'
      g.fillRect(-L, -1.6, L, 3.2)
      g.fillStyle = '#f4ead0'
      for (const s of [1, -1]) { g.beginPath(); g.moveTo(-L, 0); g.lineTo(-L - 7, 7 * s); g.lineTo(-L + 9, 7 * s); g.lineTo(-L + 16, 0); g.fill() }
      g.fillStyle = '#dfe6ee'
      g.beginPath(); g.moveTo(14, 0); g.lineTo(-3, 6); g.lineTo(-3, -6); g.fill()
      g.restore()
    }
  }
  // luz e moldura escura de quadro antigo
  g.filter = 'saturate(1.25) contrast(1.08)'
  g.drawImage(c, 0, 0)
  g.filter = 'none'
  g.globalCompositeOperation = 'soft-light'
  const warm = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, W * 0.6)
  warm.addColorStop(0, 'rgba(255,222,150,.6)')
  warm.addColorStop(1, 'rgba(30,16,40,.7)')
  g.fillStyle = warm
  g.fillRect(0, 0, W, H)
  g.globalCompositeOperation = 'source-over'
  const f = document.createElement('canvas')
  f.width = 800
  f.height = 450
  const k = f.getContext('2d')!
  k.imageSmoothingQuality = 'high'
  k.drawImage(c, 0, 0, 800, 450)
  s.dispose()
  return f.toDataURL('image/webp', 0.76)
}
Object.assign(window, { ready: true, art, r })
