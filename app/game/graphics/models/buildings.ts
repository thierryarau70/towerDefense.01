import type { BufferGeometry } from 'three'
import type { BuildingId } from '../../data/types'
import { FORT_IDS, type FortId } from '../../data/fortress'
import { ADVANCED, fortress } from './forts'
import { SURF } from '../materials'
import { BONE, MeshBuilder, registerSurfaces } from '../MeshBuilder'

type V3 = [number, number, number]
const WOOD = '#7d5835'
const WOOD2 = '#5a3e26'
const PLANK = '#96704a'
const STONE = '#8d8b84'
const STONE2 = '#74726c'
const STONE3 = '#a6a49b'
const ROOF_B = '#2f4f8f'
const ROOF_R = '#8a4a2e'
const THATCH = '#b39a5c'
const GOLD = '#d1a848'
const BLUE = '#2f55b0'
const DARK = '#2a211a'

registerSurfaces(SURF.madeira, WOOD, WOOD2, PLANK)
registerSurfaces(SURF.pedra, STONE, STONE2, STONE3, '#b9b6aa', '#a19f97', '#9b978b', '#b3b0a5', '#e2dccb', '#d0cabb')
registerSurfaces(SURF.telha, ROOF_B, ROOF_R, '#7a2436', '#5b3a8c')
registerSurfaces(SURF.palha, THATCH)
registerSurfaces(SURF.pano, BLUE, '#d8c79e', '#4a6bb0', '#c9b487')

const roofOf = (t: number) => (t <= 1 ? THATCH : t === 2 ? ROOF_R : ROOF_B)

export function flag(b: MeshBuilder, p: V3, h = 1.8, c = BLUE, w = 0.95, hh = 0.55) {
  b.bone(BONE.corpo)
  b.cyl(0.03, 0.04, h, 5, { c: WOOD2, p: [p[0], p[1] + h / 2, p[2]] })
  b.ball(0.06, { c: GOLD, metal: 0.9, p: [p[0], p[1] + h, p[2]] }, 0)
  b.bone(BONE.bandeira, [p[0], p[1] + h - 0.08, p[2]])
  b.cloth(w, hh, 5, 2, { c, ao: 0.1, p: [p[0] + 0.03, p[1] + h - 0.1, p[2]] })
  b.cloth(w * 0.9, hh * 0.18, 5, 1, { c: GOLD, ao: 0, p: [p[0] + 0.03, p[1] + h - 0.1 - hh * 0.42, p[2] + 0.012] })
  b.bone(BONE.corpo)
}

export function torch(b: MeshBuilder, p: V3, s = 1) {
  b.cyl(0.05 * s, 0.035 * s, 0.45 * s, 5, { c: WOOD2, p })
  b.cyl(0.09 * s, 0.05 * s, 0.1 * s, 6, { c: '#4a4744', metal: 0.7, p: [p[0], p[1] + 0.24 * s, p[2]] })
  flame(b, [p[0], p[1] + 0.27 * s, p[2]], 0.14 * s)
}

export function flame(b: MeshBuilder, p: V3, r: number, c = '#ff8a22', c2 = '#ffbf4a') {
  b.bone(BONE.chama, p)
  b.cyl(0, r, r * 3.2, 5, { c, c2, glow: 2.6, ao: 0, p: [p[0], p[1] + r * 1.6, p[2]] })
  b.cyl(0, r * 0.6, r * 2.2, 4, { c: c2, glow: 3, ao: 0, p: [p[0] + r * 0.35, p[1] + r * 1.05, p[2] + r * 0.3] })
  b.bone(BONE.corpo)
}

/** cor das janelas acesas: a Fortaleza Sombria troca enquanto se constrói */
export const lit = { window: '#ffcf73' }
export function windowLit(b: MeshBuilder, p: V3, r: V3 = [0, 0, 0], w = 0.32, h = 0.46) {
  b.push(p, r)
  b.box(w + 0.12, h + 0.12, 0.08, { c: WOOD2 })
  b.box(w, h, 0.1, { c: lit.window, glow: 0.8, ao: 0 })
  b.box(0.05, h, 0.12, { c: WOOD2 })
  b.pop()
}

export function door(b: MeshBuilder, p: V3, r: V3 = [0, 0, 0], w = 0.9, h = 1.4) {
  b.push(p, r)
  b.box(w + 0.22, h + 0.12, 0.12, { c: STONE2, p: [0, h / 2, 0] })
  b.box(w, h, 0.16, { c: WOOD2, p: [0, h / 2, 0.02] })
  if (b.hi) for (const y of [0.3, 0.75]) b.box(w, 0.07, 0.19, { c: '#4b4a4c', metal: 0.7, p: [0, h * y, 0.02] })
  b.pop()
}

/** Ameias em volta de um quadrado. */
export function battlements(b: MeshBuilder, w: number, y: number, n: number, c: string, s = 0.34) {
  for (let i = 0; i < n; i++) {
    const t = -w / 2 + (w * (i + 0.5)) / n
    for (const [x, z] of [[t, w / 2], [t, -w / 2], [w / 2, t], [-w / 2, t]] as const) b.box(s, 0.42, s, { c, p: [x, y + 0.2, z], ao: 0.1 })
  }
}

export function stones(b: MeshBuilder, w: number, y0: number, y1: number, n: number, c: string) {
  if (!b.hi) return
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * 2.7) % 4
    const t = ((i * 0.618) % 1 - 0.5) * w * 0.72
    const y = y0 + ((i * 0.377) % 1) * (y1 - y0)
    const s: V3 = a < 2 ? [0.42, 0.2, 0.06] : [0.06, 0.2, 0.42]
    b.box(s[0], s[1], s[2], { c, p: a < 2 ? [t, y, (a ? 1 : -1) * w * 0.5] : [(a === 2 ? 1 : -1) * w * 0.5, y, t] })
  }
}

export function crates(b: MeshBuilder, x: number, z: number) {
  b.box(0.5, 0.5, 0.5, { c: PLANK, p: [x, 0.25, z], r: [0, 0.3, 0] })
  b.box(0.38, 0.38, 0.38, { c: WOOD, p: [x + 0.45, 0.19, z + 0.15], r: [0, -0.2, 0] })
  b.cyl(0.2, 0.18, 0.5, 8, { c: WOOD, p: [x - 0.1, 0.25, z + 0.6] })
}

function tent(b: MeshBuilder, p: V3, r: number, c: string, s = 1) {
  b.push(p, [0, r, 0], s)
  b.plate([[-0.95, 0], [0.95, 0], [0, 1.45]], 1.9, { c, ao: 0.35 })
  b.plate([[-0.35, 0], [0.35, 0], [0, 1.1]], 1.94, { c: DARK })
  b.cyl(0.035, 0.035, 2.2, 5, { c: WOOD2, p: [0, 1.44, 0], r: [Math.PI / 2, 0, 0] })
  b.box(0.1, 0.02, 1.92, { c: GOLD, p: [0.5, 0.74, 0], r: [0, 0, -0.99] })
  b.box(0.1, 0.02, 1.92, { c: GOLD, p: [-0.5, 0.74, 0], r: [0, 0, 0.99] })
  b.pop()
}

export function house(b: MeshBuilder, p: V3, r: number, w: number, d: number, h: number, roof: string, stone = false) {
  b.push(p, [0, r, 0])
  b.box(w + 0.12, 0.34, d + 0.12, { c: STONE2, p: [0, 0.17, 0] })
  b.box(w, h, d, { c: stone ? STONE : '#d9c9a2', p: [0, h / 2 + 0.2, 0], ao: 0.3 })
  if (!stone) for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.14, h, 0.14, { c: WOOD2, p: [(x * w) / 2, h / 2 + 0.2, (z * d) / 2] })
  if (!stone && b.hi) for (const z of [-1, 1]) {
    b.box(w, 0.12, 0.08, { c: WOOD2, p: [0, h * 0.62, (z * d) / 2] })
    b.box(0.1, h * 0.75, 0.08, { c: WOOD2, p: [w * 0.27, h * 0.62, (z * d) / 2], r: [0, 0, 0.6] })
  }
  b.gable(w + 0.1, w * 0.62, d, { c: stone ? STONE : '#d9c9a2', p: [0, h + 0.2, 0] })
  const sl = Math.atan2(w * 0.62, w / 2)
  const L = Math.hypot(w * 0.62, w / 2) + 0.36
  for (const s of [1, -1]) {
    b.box(L, 0.13, d + 0.5, { c: roof, p: [s * (w / 4 + 0.08), h + 0.2 + w * 0.31 + 0.02, 0], r: [0, 0, -s * sl], jitter: 0.08 })
    if (b.hi) for (let i = 0; i < 3; i++) b.box(0.05, 0.17, d + 0.54, { c: roof, p: [s * w * (0.12 + i * 0.16), h + 0.24 + w * 0.62 * (1 - (0.24 + i * 0.32)), 0], r: [0, 0, -s * sl] })
  }
  b.box(0.16, 0.16, d + 0.56, { c: WOOD2, p: [0, h + 0.24 + w * 0.62, 0] })
  door(b, [0, 0.12, d / 2 + 0.02], [0, 0, 0], 0.6, 1.05)
  windowLit(b, [w / 2 + 0.02, h * 0.6 + 0.2, 0], [0, Math.PI / 2, 0])
  windowLit(b, [-w / 2 - 0.02, h * 0.6 + 0.2, 0], [0, -Math.PI / 2, 0])
  b.pop()
}

function chimney(b: MeshBuilder, p: V3, h = 1) {
  b.box(0.42, h, 0.42, { c: STONE2, p: [p[0], p[1] + h / 2, p[2]] })
  b.box(0.52, 0.12, 0.52, { c: STONE, p: [p[0], p[1] + h, p[2]] })
}

export function roundTower(b: MeshBuilder, p: V3, r: number, h: number, c: string, roof: string | null, lit = true) {
  b.push(p)
  b.cyl(r * 1.18, r * 1.32, h * 0.12, 12, { c: STONE2, p: [0, h * 0.06, 0] })
  b.cyl(r, r * 1.12, h, 12, { c, p: [0, h / 2, 0], ao: 0.32, jitter: 0.09 })
  b.cyl(r * 1.24, r * 1.02, 0.4, 12, { c: STONE2, p: [0, h + 0.1, 0] })
  for (let i = 0; i < 8; i++) b.box(r * 0.42, 0.42, 0.26, { c, p: [Math.sin(i * 0.785) * r * 1.12, h + 0.48, Math.cos(i * 0.785) * r * 1.12], r: [0, i * 0.785, 0] })
  if (roof) {
    b.cyl(r * 0.86, r * 0.86, 0.7, 10, { c, p: [0, h + 0.6, 0] })
    b.cyl(0.02, r * 1.4, r * 2.1, 12, { c: roof, p: [0, h + 0.9 + r * 1.05, 0], jitter: 0.1 })
    b.ball(0.12, { c: GOLD, metal: 0.95, p: [0, h + 1 + r * 2.1, 0] }, 0)
  }
  if (lit) for (let i = 0; i < 3; i++) windowLit(b, [Math.sin(i * 2.1) * r * 1.03, h * (0.42 + i * 0.17), Math.cos(i * 2.1) * r * 1.03], [0, i * 2.1, 0], 0.2, 0.42)
  b.pop()
}

/* ------------------------------------------------------------------ castelo: cinco modelos */

/** Cores de uma fortaleza: a mesma planta real, com outra pedra, outros telhados e outros metais. */
export interface CastleSkin { stone: string; roof: string; spire: string; trim: string; banner: string; glow: string }
export function castle(b: MeshBuilder, tier: number, skin?: CastleSkin) {
  if (tier === 1) {
    // Acampamento: paliçada, tendas e uma torre de madeira
    b.cyl(5.7, 5.9, 0.12, 20, { c: '#8c6f48', p: [0, 0.06, 0] })
    b.box(3.4, 0.4, 3.4, { c: STONE2, p: [0, 0.2, 0] })
    for (const x of [-1.35, 1.35]) for (const z of [-1.35, 1.35]) b.cyl(0.16, 0.2, 5, 6, { c: WOOD, p: [x, 2.6, z] })
    b.box(2.9, 2.3, 2.9, { c: PLANK, p: [0, 1.5, 0], ao: 0.35, jitter: 0.1 })
    if (b.hi) for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
      b.box(0.06, 2.3, 0.04, { c: WOOD2, p: [-1.2 + i * 0.48, 1.5, 1.46 * s] })
      b.box(0.04, 2.3, 0.06, { c: WOOD2, p: [1.46 * s, 1.5, -1.2 + i * 0.48] })
    }
    b.box(3.6, 0.2, 3.6, { c: WOOD2, p: [0, 3.9, 0] })
    for (const s of [1, -1]) {
      b.box(3.6, 0.5, 0.12, { c: PLANK, p: [0, 4.25, 1.75 * s] })
      b.box(0.12, 0.5, 3.6, { c: PLANK, p: [1.75 * s, 4.25, 0] })
    }
    b.cyl(0.05, 2.7, 1.9, 4, { c: THATCH, p: [0, 6.05, 0], r: [0, Math.PI / 4, 0], jitter: 0.12 })
    door(b, [0, 0.35, 1.5], [0, 0, 0], 0.95, 1.5)
    windowLit(b, [0.9, 1.9, 1.49])
    flag(b, [0, 6.8, 0], 1.7)
    tent(b, [-4, 0.1, 2.2], 0.5, '#d8c79e')
    tent(b, [4.1, 0.1, 1.4], -0.7, '#4a6bb0')
    tent(b, [-3.6, 0.1, -2.8], 2.4, '#c9b487', 0.9)
    crates(b, 3.2, -3.2)
    campfire(b, [2.1, 0.1, 3.9])
    b.cyl(0.04, 0.04, 1.5, 5, { c: WOOD2, p: [-1.8, 0.8, 4.4] })
    for (const s of [1, -1]) torch(b, [1.1 * s, 1.1, 2.1])
    return
  }
  if (tier === 2) {
    // Vila: solar de madeira e pedra cercado por casas
    b.cyl(5.8, 6, 0.14, 20, { c: '#94805c', p: [0, 0.07, 0] })
    b.box(4.4, 2.4, 3.8, { c: STONE, p: [0, 1.2, 0], jitter: 0.09, ao: 0.35 })
    stones(b, 3.9, 0.4, 2.2, 12, STONE3)
    b.push([0, 2.4, 0])
    b.box(4.7, 2.1, 4.1, { c: '#ddceaa', p: [0, 1.05, 0] })
    for (const x of [-2.3, -0.8, 0.8, 2.3]) for (const s of [1, -1]) b.box(0.18, 2.1, 0.12, { c: WOOD2, p: [x, 1.05, 2.05 * s] })
    for (const y of [0.05, 2.05]) b.box(4.9, 0.18, 4.3, { c: WOOD2, p: [0, y, 0] })
    b.gable(4.7, 2.5, 4.1, { c: '#ddceaa', p: [0, 2.1, 0] })
    for (const s of [1, -1]) b.box(3.75, 0.18, 4.9, { c: ROOF_R, p: [1.27 * s, 3.4, 0], r: [0, 0, -0.816 * s], jitter: 0.12 })
    b.box(0.22, 0.22, 5, { c: WOOD2, p: [0, 4.72, 0] })
    for (const x of [-1.4, 0, 1.4]) windowLit(b, [x, 1.1, 2.07], [0, 0, 0], 0.4, 0.62)
    b.pop()
    chimney(b, [1.5, 5.4, -0.9], 1.9)
    door(b, [0, 0.1, 1.95], [0, 0, 0], 1.2, 1.7)
    roundTower(b, [-2.9, 0, -1.7], 0.95, 5.6, STONE, ROOF_R)
    flag(b, [0, 7.1, 1.9], 1.8)
    house(b, [-4.4, 0, 2.6], 0.9, 1.7, 2, 1.3, THATCH)
    house(b, [4.5, 0, 2.2], -0.8, 1.8, 2.1, 1.3, ROOF_R)
    house(b, [4, 0, -3.2], -2.3, 1.7, 1.9, 1.2, THATCH)
    crates(b, 2.6, 3.8)
    for (const s of [1, -1]) torch(b, [0.95 * s, 1.4, 2.15], 1.2)
    return
  }
  // Níveis 3 a 5: castelo de pedra que cresce em altura, torres e ornamentos
  const L = tier - 3
  const G = Math.min(L, 2)
  const X = L - G
  const H = 5 + G * 1.2 + X * 0.42
  const TR = skin?.trim ?? GOLD
  const BN = skin?.banner ?? BLUE
  const CR = skin?.glow ?? '#8fd0ff'
  const c = skin ? skin.stone : X >= 4 ? '#e2dccb' : X >= 2 ? '#d0cabb' : G === 2 ? '#b9b6aa' : G === 1 ? '#a19f97' : STONE
  // acima do Castelo Real os telhados mudam: vinho, violeta e, por fim, ouro
  const roof = skin ? skin.roof : X >= 5 ? '#d9a93c' : X >= 3 ? '#5b3a8c' : X >= 1 ? '#7a2436' : ROOF_B
  const spire = skin ? skin.spire : X >= 3 ? TR : roof
  b.box(11.4, 0.5, 11.4, { c: STONE2, p: [0, 0.25, 0] })
  b.box(10.6, 0.3, 10.6, { c: '#9b978b', p: [0, 0.62, 0] })
  // corpo baixo
  const W = 7.4
  b.box(W, H * 0.62, W, { c, p: [0, H * 0.31 + 0.6, 0], ao: 0.35, jitter: 0.06 })
  stones(b, W, 1, H * 0.6, 34, STONE3)
  b.box(W + 0.5, 0.35, W + 0.5, { c: STONE2, p: [0, H * 0.62 + 0.7, 0] })
  battlements(b, W + 0.2, H * 0.62 + 0.85, 8, c, 0.44)
  // torreão
  const kw = 4.2 - G * 0.1
  const kh = H * 1.32
  b.box(kw, kh, kw, { c, p: [0, kh / 2 + 0.6, 0], ao: 0.3, jitter: 0.06 })
  b.box(kw + 0.5, 0.35, kw + 0.5, { c: STONE2, p: [0, kh + 0.7, 0] })
  battlements(b, kw + 0.2, kh + 0.85, 5, c, 0.42)
  b.cyl(0.05, (kw * 0.86) / Math.SQRT2 * 1.25, 2.6 + G * 0.9, 4, { c: spire, metal: X >= 3 && !skin ? 0.8 : 0, p: [0, kh + 2.1 + G * 0.45, 0], r: [0, Math.PI / 4, 0], jitter: 0.1 })
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    windowLit(b, [Math.sin(a) * (kw / 2 + 0.03), kh * 0.82, Math.cos(a) * (kw / 2 + 0.03)], [0, a, 0], 0.42, 0.9)
    for (const s of [-1, 1]) windowLit(b, [Math.sin(a) * (W / 2 + 0.03) + Math.cos(a) * 2.3 * s, H * 0.4, Math.cos(a) * (W / 2 + 0.03) - Math.sin(a) * 2.3 * s], [0, a, 0], 0.34, 0.7)
  }
  // quatro torres de canto
  for (const x of [-1, 1]) for (const z of [-1, 1]) roundTower(b, [x * (W / 2 + 0.35), 0.4, z * (W / 2 + 0.35)], 1.1 + G * 0.08, H * (0.86 + (x === z ? 0.08 : 0)), c, roof)
  // portal
  b.box(2.7, 3, 0.8, { c: STONE2, p: [0, 2, W / 2 + 0.25] })
  door(b, [0, 0.6, W / 2 + 0.62], [0, 0, 0], 1.6, 2.2)
  for (let i = 0; i < 3; i++) b.box(2.8 + i * 0.4, 0.2, 0.5, { c: STONE3, p: [0, 0.6 - i * 0.2, W / 2 + 0.95 + i * 0.42] })
  for (const s of [1, -1]) torch(b, [1.12 * s, 2.3, W / 2 + 0.78], 1.5)
  // estandartes na fachada
  for (const s of [1, -1]) {
    b.box(0.85, 2.3, 0.05, { c: BN, p: [2.25 * s, H * 0.42 + 0.4, W / 2 + 0.06] })
    b.plate([[0, -0.22], [0.18, 0], [0, 0.22], [-0.18, 0]], 0.05, { c: TR, metal: 0.7, p: [2.25 * s, H * 0.45 + 0.4, W / 2 + 0.09] })
  }
  flag(b, [0, kh + 3.2 + G * 0.9, 0], 2.1, BN, 1.5, 0.85)
  if (L >= 1) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) flag(b, [x * (W / 2 + 0.35), H * 0.9 + 3.6, z * (W / 2 + 0.35)], 1.4, x === z || skin ? BN : '#7a2f8a')
    b.bone(BONE.giro, [0, kh * 0.55, 0])
    b.bone(BONE.corpo)
    for (const s of [1, -1]) {
      b.box(1.4, H * 0.95, 1.4, { c, p: [s * (kw / 2 + 0.2), H * 0.72, -1.2], ao: 0.25 })
      b.cyl(0.04, 1.25, 1.9, 4, { c: roof, p: [s * (kw / 2 + 0.2), H * 1.2 + 0.95, -1.2], r: [0, Math.PI / 4, 0] })
    }
  }
  if (L >= 2) {
    // ornamentos reais: domos dourados, coroa flutuante de cristal e estátuas
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(1.32, 1.42, 0.2, 12, { c: TR, metal: 0.9, p: [x * (W / 2 + 0.35), H * (0.86 + (x === z ? 0.08 : 0)) + 0.95, z * (W / 2 + 0.35)] })
    b.box(kw + 0.62, 0.16, kw + 0.62, { c: TR, metal: 0.9, p: [0, kh + 0.95, 0] })
    b.box(W + 0.62, 0.14, W + 0.62, { c: TR, metal: 0.9, p: [0, H * 0.62 + 0.95, 0] })
    b.bone(BONE.giro, [0, kh + 5.2, 0])
    for (let i = 0; i < 6; i++) b.cyl(0, 0.16, 0.7, 4, { c: CR, glow: 2.2, p: [Math.sin(i * 1.047) * 1.35, kh + 4.4, Math.cos(i * 1.047) * 1.35] })
    b.bone(BONE.corpo)
    for (const s of [1, -1]) {
      b.box(0.9, 0.9, 0.9, { c: STONE3, p: [2.6 * s, 1, W / 2 + 1.4] })
      b.loft([{ y: 0, w: 0.6, d: 0.4 }, { y: 0.8, w: 0.5, d: 0.4 }, { y: 1.2, w: 0.7, d: 0.4 }, { y: 1.35, w: 0.3, d: 0.3 }], { c: TR, metal: 0.85, p: [2.6 * s, 1.45, W / 2 + 1.4] })
      b.ball(0.24, { c: TR, metal: 0.85, p: [2.6 * s, 3, W / 2 + 1.4] })
      b.box(0.08, 1.6, 0.08, { c: TR, metal: 0.9, p: [2.6 * s, 2.2, W / 2 + 1.75] })
    }
  }
  const R = W / 2 + 0.55
  const sides = [0, 1, 2, 3].map(i => (i * Math.PI) / 2)
  if (X >= 1) {
    // 6: torres no meio dos lados e guaritas sobre o portal
    for (const a of [sides[1]!, sides[2]!, sides[3]!]) roundTower(b, [Math.sin(a) * R, 0.4, Math.cos(a) * R], 0.95, H * 0.74, c, roof)
    for (const s of [1, -1]) roundTower(b, [1.75 * s, 0.4, W / 2 + 0.55], 0.62, H * 0.6, c, roof)
  }
  if (X >= 2) {
    // 7: segundo corpo entre o pátio e o torreão, com ameias próprias
    const m = kw + 1.5
    b.box(m, H * 0.36, m, { c, p: [0, H * 0.8 + 0.7, 0], ao: 0.3, jitter: 0.05 })
    b.box(m + 0.4, 0.3, m + 0.4, { c: STONE2, p: [0, H * 0.98 + 0.75, 0] })
    battlements(b, m + 0.1, H * 0.98 + 0.88, 6, c, 0.38)
    for (const x of [-1, 1]) for (const z of [-1, 1]) roundTower(b, [x * (m / 2), H * 0.62, z * (m / 2)], 0.62, H * 0.52, c, roof)
  }
  if (X >= 3) {
    // 8: frisos e placas de ouro nas quatro faces
    for (const a of sides) {
      const f = (r: number, y: number, o = 0): V3 => [Math.sin(a) * r + Math.cos(a) * o, y, Math.cos(a) * r - Math.sin(a) * o]
      for (const o of [-1, 1]) b.box(0.3, H * 0.6, 0.16, { c: TR, metal: 0.92, p: f(W / 2 + 0.06, H * 0.31 + 0.6, 2.95 * o), r: [0, a, 0] })
      b.torus(0.62, 0.11, 18, { c: TR, metal: 0.95, p: f(kw / 2 + 0.06, kh * 0.95), r: [0, a, 0] })
      b.ball(0.34, { c: '#ffe6a0', glow: 1.7, p: f(kw / 2 + 0.05, kh * 0.95), s: [1, 1, 0.4] })
    }
  }
  if (X >= 4) {
    // 9: cristais celestes nas torres de canto e um anel que gira em volta do torreão
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const y = H * (0.86 + (x === z ? 0.08 : 0)) + 4.5
      b.ball(0.36, { c: CR, glow: 2.2, p: [x * R * 0.985, y, z * R * 0.985], s: [0.7, 1.9, 0.7] }, 0)
    }
    b.bone(BONE.giro, [0, kh * 0.8, 0])
    b.torus(3.5, 0.09, 40, { c: TR, metal: 0.95, p: [0, kh * 0.8, 0], r: [Math.PI / 2 + 0.12, 0, 0] })
    for (let i = 0; i < 8; i++) b.ball(0.2, { c: '#bfe4ff', glow: 2.4, p: [Math.sin(i * 0.785) * 3.5, kh * 0.8 + Math.cos(i * 0.785) * 0.42, Math.cos(i * 0.785) * 3.5], s: [0.7, 1.7, 0.7] }, 0)
    b.bone(BONE.corpo)
  }
  if (X >= 5) {
    // 10: sol de ouro suspenso sobre o torreão
    const y = kh + 6.9
    b.ball(0.85, { c: '#ffd76a', glow: 2.6, p: [0, y, 0] })
    b.bone(BONE.giro, [0, y, 0])
    b.torus(1.5, 0.1, 30, { c: TR, metal: 0.95, p: [0, y, 0], r: [Math.PI / 2 - 0.3, 0, 0] })
    for (let i = 0; i < 12; i++) b.cyl(0, 0.13, i % 2 ? 0.8 : 1.3, 4, { c: '#ffe49a', glow: 1.6, p: [Math.sin(i * 0.5236) * (i % 2 ? 1.95 : 2.2), y, Math.cos(i * 0.5236) * (i % 2 ? 1.95 : 2.2)], r: [Math.PI / 2, 0, -i * 0.5236] })
    b.bone(BONE.corpo)
  }
}

export function campfire(b: MeshBuilder, p: V3, s = 1) {
  for (let i = 0; i < 7; i++) b.rock(0.13 * s, { c: STONE2, p: [p[0] + Math.sin(i * 0.9) * 0.42 * s, p[1] + 0.06, p[2] + Math.cos(i * 0.9) * 0.42 * s] })
  for (let i = 0; i < 3; i++) b.cyl(0.05 * s, 0.05 * s, 0.7 * s, 5, { c: WOOD2, p: [p[0], p[1] + 0.12, p[2]], r: [1.35, i * 1.05, 0] })
  flame(b, [p[0], p[1] + 0.1, p[2]], 0.2 * s)
}

/* ------------------------------------------------------------------ torres */

function towerBase(b: MeshBuilder, t: number, h: number, w = 2.6) {
  if (t <= 1) {
    b.box(w + 0.5, 0.35, w + 0.5, { c: STONE2, p: [0, 0.17, 0] })
    const q = w / 2 - 0.15
    for (const x of [-q, q]) for (const z of [-q, q]) b.cyl(0.15, 0.2, h, 6, { c: WOOD, p: [x, h / 2, z] })
    for (let i = 0; i < 2; i++) for (const s of [1, -1]) {
      const y = h * (0.3 + i * 0.38)
      b.box(Math.hypot(w, h * 0.34), 0.13, 0.1, { c: WOOD2, p: [0, y, q * s], r: [0, 0, (i % 2 ? 1 : -1) * Math.atan2(h * 0.34, w)] })
      b.box(0.1, 0.13, Math.hypot(w, h * 0.34), { c: WOOD2, p: [q * s, y, 0], r: [(i % 2 ? 1 : -1) * Math.atan2(h * 0.34, w), 0, 0] })
    }
    b.box(w * 0.66, h * 0.9, w * 0.66, { c: PLANK, p: [0, h * 0.45, 0], ao: 0.4, jitter: 0.1 })
  } else {
    const c = t >= 4 ? '#b3b0a5' : t === 3 ? '#9c9a92' : STONE
    b.box(w + 0.7, 0.45, w + 0.7, { c: STONE2, p: [0, 0.22, 0] })
    b.loft([{ y: 0.4, w: w + 0.25, d: w + 0.25, b: 0.3 }, { y: h * 0.3, w: w - 0.05, d: w - 0.05, b: 0.3 }, { y: h, w: w - 0.25, d: w - 0.25, b: 0.3 }], { c, ao: 0.35, jitter: 0.08 })
    stones(b, w - 0.12, h * 0.32, h * 0.9, 10, STONE3)
    door(b, [0, 0.4, w / 2 + 0.03], [0, 0, 0], 0.6, 1.05)
    if (t >= 3) for (const s of [1, -1]) b.box(0.6, 1.5, 0.05, { c: BLUE, p: [(w / 2 - 0.02) * s, h * 0.62, 0], r: [0, Math.PI / 2, 0] })
    if (t >= 4) b.box(w + 0.1, 0.16, w + 0.1, { c: GOLD, metal: 0.9, p: [0, h - 0.12, 0] })
  }
}

function platform(b: MeshBuilder, t: number, y: number, w = 3) {
  const c = t <= 1 ? WOOD2 : STONE2
  b.box(w, 0.25, w, { c, p: [0, y, 0] })
  if (t <= 1) {
    for (const s of [1, -1]) {
      b.box(w, 0.42, 0.12, { c: PLANK, p: [0, y + 0.32, (w / 2 - 0.06) * s] })
      b.box(0.12, 0.42, w, { c: PLANK, p: [(w / 2 - 0.06) * s, y + 0.32, 0] })
    }
  } else {
    battlements(b, w - 0.3, y + 0.12, 4, t >= 4 ? '#b3b0a5' : STONE, 0.36)
  }
}

const TOWERS: Partial<Record<BuildingId, (b: MeshBuilder, t: number) => void>> = {
  torre_arqueiros: (b, t) => {
    const h = 4.2 + t * 0.35
    towerBase(b, t, h)
    platform(b, t, h)
    // dois arqueiros estilizados girando com a mira
    b.bone(BONE.torreta, [0, h, 0])
    for (const s of t >= 3 ? [-0.6, 0.6] : [0]) {
      b.loft([{ y: 0, w: 0.4, d: 0.32 }, { y: 0.5, w: 0.44, d: 0.32 }, { y: 0.85, w: 0.48, d: 0.32 }], { c: BLUE, p: [s, h + 0.12, 0.2] })
      b.ball(0.2, { c: '#d9a679', p: [s, h + 1.15, 0.22] })
      b.cyl(0.05, 0.25, 0.3, 7, { c: '#24386e', p: [s, h + 1.32, 0.2] })
      b.torus(0.42, 0.03, 8, { c: WOOD2, p: [s, h + 0.75, 0.62], r: [0, Math.PI / 2, 0] }, 3.1)
      b.cyl(0.015, 0.015, 0.8, 4, { c: '#e9dfc4', p: [s, h + 0.78, 0.7], r: [Math.PI / 2, 0, 0] })
    }
    b.bone(BONE.corpo)
    for (const x of [-1.25, 1.25]) for (const z of [-1.25, 1.25]) b.cyl(0.08, 0.08, 1.9, 5, { c: WOOD2, p: [x, h + 1.05, z] })
    b.cyl(0.04, 2.35, 1.4 + t * 0.12, 4, { c: roofOf(t), p: [0, h + 2.65, 0], r: [0, Math.PI / 4, 0], jitter: 0.12 })
    flag(b, [0, h + 3.2, 0], 1.1, BLUE, 0.8, 0.42)
  },
  torre_canhao: (b, t) => {
    const h = 2.7 + t * 0.3
    towerBase(b, Math.max(2, t), h, 3)
    platform(b, Math.max(2, t), h, 3.4)
    b.bone(BONE.torreta, [0, h, 0])
    b.box(1.1, 0.5, 1.3, { c: WOOD, p: [0, h + 0.38, -0.1] })
    const n = t >= 4 ? [-0.36, 0.36] : [0]
    for (const x of n) {
      b.cyl(0.24 + t * 0.012, 0.34 + t * 0.015, 1.9, 10, { c: '#3e4046', metal: 0.85, p: [x, h + 0.85, 0.5], r: [Math.PI / 2 - 0.1, 0, 0] })
      b.torus(0.28 + t * 0.012, 0.06, 10, { c: t >= 3 ? GOLD : '#55575e', metal: 0.9, p: [x, h + 0.94, 1.42], r: [-0.1, 0, 0] })
      b.torus(0.33, 0.05, 10, { c: t >= 3 ? GOLD : '#55575e', metal: 0.9, p: [x, h + 0.84, 0.3], r: [-0.1, 0, 0] })
    }
    for (const s of [1, -1]) b.cyl(0.42, 0.42, 0.14, 10, { c: WOOD2, p: [0.66 * s, h + 0.42, 0], r: [0, 0, Math.PI / 2] })
    b.bone(BONE.corpo)
    if (b.hi) for (let i = 0; i < 4; i++) b.ball(0.16, { c: '#2f3035', metal: 0.7, p: [-1.15 + (i % 2) * 0.3, h + 0.3 + (i === 3 ? 0.25 : 0), -1.1 + Math.floor(i / 2) * 0.3] })
  },
  torre_fogo: (b, t) => {
    const h = 3.6 + t * 0.3
    towerBase(b, Math.max(2, t), h, 2.4)
    b.cyl(1.35, 0.95, 0.6, 8, { c: '#4b4038', p: [0, h + 0.2, 0] })
    b.cyl(1.2, 1.35, 0.25, 8, { c: '#6a5b4c', metal: 0.4, p: [0, h + 0.55, 0] })
    for (let i = 0; i < 6; i++) b.cyl(0, 0.13, 0.9, 4, { c: '#3a302a', metal: 0.5, p: [Math.sin(i * 1.047) * 1.2, h + 0.95, Math.cos(i * 1.047) * 1.2], r: [Math.cos(i * 1.047) * 0.3, 0, -Math.sin(i * 1.047) * 0.3] })
    b.cyl(1.05, 1.05, 0.1, 8, { c: '#ff6a1f', glow: 2.6, p: [0, h + 0.68, 0] })
    flame(b, [0, h + 0.6, 0], 0.55 + t * 0.05)
    for (let i = 0; i < 4; i++) flame(b, [Math.sin(i * 1.57 + 0.5) * 0.6, h + 0.6, Math.cos(i * 1.57 + 0.5) * 0.6], 0.3)
    for (let i = 0; i < 4; i++) b.box(0.1, h * 0.55, 0.05, { c: '#ff7a2a', glow: 1.4, p: [Math.sin(i * 1.57) * 1.17, h * 0.52, Math.cos(i * 1.57) * 1.17], r: [0, i * 1.57, 0] })
  },
  torre_gelo: (b, t) => {
    const h = 3.4 + t * 0.3
    towerBase(b, Math.max(2, t), h, 2.4)
    b.box(2.7, 0.25, 2.7, { c: '#8fb4c4', p: [0, h, 0] })
    for (let i = 0; i < 7; i++) b.cyl(0, 0.26, 1.2 + (i % 3) * 0.4, 5, { c: '#9fe0f5', c2: '#e6fbff', glow: 0.7, p: [Math.sin(i * 0.9) * 0.9, h + 0.6, Math.cos(i * 0.9) * 0.9], r: [Math.cos(i * 0.9) * 0.35, 0, -Math.sin(i * 0.9) * 0.35] })
    b.bone(BONE.giro, [0, h + 1.9, 0])
    b.cyl(0, 0.52, 1.1, 6, { c: '#bff0ff', glow: 1.8, p: [0, h + 2.35, 0] })
    b.cyl(0.52, 0, 1.1, 6, { c: '#8fdcf5', glow: 1.8, p: [0, h + 1.27, 0] })
    b.bone(BONE.corpo)
    if (b.hi) for (let i = 0; i < 8; i++) b.cyl(0.08, 0, 0.6, 4, { c: '#d5f5ff', glow: 0.4, p: [-1.2 + (i % 4) * 0.8, h - 0.35, i < 4 ? 1.32 : -1.32] })
  },
  torre_eletrica: (b, t) => {
    const h = 3.6 + t * 0.3
    towerBase(b, Math.max(2, t), h, 2.4)
    platform(b, 2, h, 2.8)
    b.cyl(0.18, 0.36, 2.2, 8, { c: '#b9793a', metal: 0.9, p: [0, h + 1.1, 0] })
    for (let i = 0; i < 4; i++) b.torus(0.62 - i * 0.1, 0.075, 12, { c: '#d9904a', metal: 0.95, p: [0, h + 0.6 + i * 0.42, 0], r: [Math.PI / 2, 0, 0] })
    b.ball(0.46, { c: '#8fd0ff', glow: 2.6, p: [0, h + 2.5, 0] })
    b.bone(BONE.giro, [0, h + 2.5, 0])
    b.torus(0.78, 0.05, 14, { c: GOLD, metal: 0.95, p: [0, h + 2.5, 0], r: [0.5, 0, 0] })
    b.torus(0.92, 0.04, 14, { c: GOLD, metal: 0.95, p: [0, h + 2.5, 0], r: [-0.6, 0.9, 0] })
    b.bone(BONE.corpo)
  },
  torre_veneno: (b, t) => {
    const h = 3.2 + t * 0.28
    towerBase(b, Math.max(2, t), h, 2.4)
    b.box(2.6, 0.25, 2.6, { c: '#4a5540', p: [0, h, 0] })
    b.cyl(1.15, 0.75, 1.15, 10, { c: '#3d4038', metal: 0.7, p: [0, h + 0.75, 0] })
    b.torus(1.15, 0.12, 14, { c: '#565b4e', metal: 0.8, p: [0, h + 1.3, 0], r: [Math.PI / 2, 0, 0] })
    b.cyl(1.05, 1.05, 0.08, 10, { c: '#8fe04a', glow: 1.9, p: [0, h + 1.26, 0] })
    for (let i = 0; i < 6; i++) {
      b.bone(BONE.flutua, [i * 1.7, 0, 0])
      b.ball(0.16 + (i % 3) * 0.07, { c: '#a8f05a', glow: 1.7, p: [Math.sin(i * 1.3) * 0.62, h + 1.42 + (i % 2) * 0.22, Math.cos(i * 1.3) * 0.62] }, 0)
    }
    b.bone(BONE.corpo)
    for (const s of [1, -1]) {
      b.box(0.16, 2, 0.16, { c: WOOD2, p: [1.2 * s, h + 1.1, 0] })
      b.ball(0.24, { c: '#e2dcc4', p: [1.2 * s, h + 2.2, 0] }, 0)
    }
  },
  torre_magica: (b, t) => {
    const h = 4.4 + t * 0.3
    b.cyl(1.75, 1.95, 0.5, 12, { c: STONE2, p: [0, 0.25, 0] })
    b.cyl(1.05, 1.5, h, 10, { c: '#8e86a4', p: [0, h / 2 + 0.3, 0], ao: 0.4, jitter: 0.08 })
    for (let i = 0; i < 5; i++) b.box(0.14, 1.3, 0.06, { c: '#b07cff', glow: 1.7, p: [Math.sin(i * 1.257) * 1.27, h * 0.5, Math.cos(i * 1.257) * 1.27], r: [0.09, i * 1.257, 0] })
    b.cyl(1.6, 1.1, 0.55, 10, { c: '#6c6484', p: [0, h + 0.4, 0] })
    b.torus(1.56, 0.09, 16, { c: GOLD, metal: 0.95, p: [0, h + 0.7, 0], r: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 4; i++) b.cyl(0.04, 0.16, 1.7, 5, { c: '#6c6484', p: [Math.sin(i * 1.57) * 1.35, h + 1.45, Math.cos(i * 1.57) * 1.35], r: [-Math.cos(i * 1.57) * 0.3, 0, Math.sin(i * 1.57) * 0.3] })
    b.bone(BONE.giro, [0, h + 2.2, 0])
    b.cyl(0, 0.55, 1.1, 5, { c: '#c79aff', glow: 2.4, p: [0, h + 2.75, 0] })
    b.cyl(0.55, 0, 1.3, 5, { c: '#9a5cff', glow: 2.4, p: [0, h + 1.56, 0] })
    for (let i = 0; i < 3; i++) b.rock(0.17, { c: '#c79aff', glow: 1.8, p: [Math.sin(i * 2.09) * 1.05, h + 2.2, Math.cos(i * 2.09) * 1.05] })
    b.bone(BONE.corpo)
  },
}

/* ------------------------------------------------------------------ barreiras e serviços */

/** Segmento de muralha de 2x2, alinhado ao eixo X. `post` = canto ou peça isolada. */
export function wall(b: MeshBuilder, t: number, post: boolean) {
  if (t <= 1) {
    for (const x of post ? [-0.8, 0, 0.8] : [-0.75, 0.75]) b.cyl(0.13, 0.16, 1.7, 6, { c: WOOD, p: [x, 0.85, 0] })
    for (const y of [0.55, 1.15]) b.box(2.05, 0.17, 0.1, { c: PLANK, p: [0, y, 0.1], r: [0, 0, y > 1 ? 0.03 : -0.02] })
    if (post) for (const y of [0.55, 1.15]) b.box(0.1, 0.17, 2.05, { c: PLANK, p: [0, y, 0] })
    return
  }
  if (t === 2) {
    for (let i = 0; i < 5; i++) {
      const h = 2.5 + ((i * 7) % 3) * 0.14
      b.cyl(0.21, 0.23, h, 6, { c: i % 2 ? WOOD : '#866040', p: [-0.8 + i * 0.4, h / 2, 0], jitter: 0.08 })
      b.cyl(0, 0.21, 0.42, 6, { c: '#b08a5c', p: [-0.8 + i * 0.4, h + 0.2, 0] })
      if (post) {
        b.cyl(0.21, 0.23, h, 6, { c: i % 2 ? WOOD : '#866040', p: [0, h / 2, -0.8 + i * 0.4] })
        b.cyl(0, 0.21, 0.42, 6, { c: '#b08a5c', p: [0, h + 0.2, -0.8 + i * 0.4] })
      }
    }
    b.box(2, 0.17, 0.14, { c: WOOD2, p: [0, 1.7, 0.25] })
    b.box(2, 0.17, 0.14, { c: WOOD2, p: [0, 0.7, 0.25] })
    return
  }
  const c = ['', '', '', STONE, '#9f9d95', '#b6b3a8'][t]!
  const h = [0, 0, 0, 3, 3.6, 4.1][t]!
  const d = 1.5
  if (post) {
    b.loft([{ y: 0, w: 2.35, d: 2.35, b: 0.3 }, { y: 0.5, w: 2.1, d: 2.1, b: 0.3 }, { y: h + 0.6, w: 2, d: 2, b: 0.3 }], { c, ao: 0.35, jitter: 0.08 })
    b.box(2.35, 0.3, 2.35, { c: STONE2, p: [0, h + 0.6, 0] })
    battlements(b, 2.0, h + 0.72, 3, c, 0.38)
    if (t >= 4) torch(b, [0, h + 1.1, 0], 1.3)
    if (t >= 5) b.box(2.42, 0.12, 2.42, { c: GOLD, metal: 0.9, p: [0, h + 0.44, 0] })
    return
  }
  b.box(2, 0.5, d + 0.4, { c: STONE2, p: [0, 0.25, 0] })
  b.box(2, h, d, { c, p: [0, h / 2, 0], ao: 0.4, jitter: 0.05 })
  if (b.hi) for (let i = 0; i < 7; i++) b.box(0.42, 0.2, 0.08, { c: i % 2 ? STONE3 : STONE2, p: [-0.75 + ((i * 0.618) % 1) * 1.5, 0.7 + ((i * 0.41) % 1) * (h - 1), (i % 2 ? 1 : -1) * (d / 2)] })
  b.box(2, 0.22, d + 0.3, { c: STONE2, p: [0, h, 0] })
  for (const x of [-0.5, 0.5]) for (const s of [1, -1]) b.box(0.55, 0.55, 0.28, { c, p: [x, h + 0.35, s * (d / 2)] })
  if (t >= 4) {
    b.box(0.7, 1.6, 0.05, { c: BLUE, p: [0, h - 1.1, d / 2 + 0.03] })
    b.plate([[0, -0.16], [0.13, 0], [0, 0.16], [-0.13, 0]], 0.05, { c: GOLD, metal: 0.8, p: [0, h - 1, d / 2 + 0.06] })
  }
  if (t >= 5) b.box(2, 0.1, d + 0.38, { c: GOLD, metal: 0.9, p: [0, h - 0.16, 0] })
}

const OTHERS: Partial<Record<BuildingId, (b: MeshBuilder, t: number) => void>> = {
  portao: (b, t) => {
    const stone = t >= 3
    const c = t >= 5 ? '#b6b3a8' : t === 4 ? '#9f9d95' : STONE
    const H = stone ? 4.1 + (t - 3) * 0.4 : 3.2
    for (const s of [1, -1]) {
      if (stone) {
        b.loft([{ y: 0, w: 1.9, d: 2.4, b: 0.25 }, { y: 0.5, w: 1.7, d: 2.1, b: 0.25 }, { y: H, w: 1.6, d: 2, b: 0.25 }], { c, p: [3.1 * s, 0, 0], ao: 0.35, jitter: 0.08 })
        b.push([3.1 * s, 0, 0])
        b.box(1.95, 0.3, 2.3, { c: STONE2, p: [0, H, 0] })
        for (const x of [-0.6, 0.6]) for (const z of [-0.85, 0.85]) b.box(0.42, 0.5, 0.42, { c, p: [x, H + 0.35, z] })
        b.pop()
        torch(b, [2.15 * s, 2.3, 1.05], 1.3)
        b.box(0.8, 1.9, 0.05, { c: BLUE, p: [3.1 * s, H * 0.55, 1.07] })
      } else {
        for (const x of [2.5, 3.6]) b.cyl(0.3, 0.34, H, 7, { c: WOOD, p: [x * s, H / 2, 0] })
        b.box(1.5, H * 0.7, 0.3, { c: PLANK, p: [3.05 * s, H * 0.4, 0] })
      }
    }
    // folhas da porta
    for (const s of [1, -1]) {
      b.box(2.05, H * 0.72, 0.28, { c: WOOD, p: [1.03 * s, H * 0.36, 0], jitter: 0.1 })
      for (const y of [0.15, 0.36, 0.58]) b.box(2.05, 0.15, 0.36, { c: '#4a4a50', metal: 0.8, p: [1.03 * s, H * y, 0] })
      if (b.hi) for (let i = 0; i < 4; i++) b.box(0.05, H * 0.72, 0.31, { c: WOOD2, p: [(0.25 + i * 0.5) * s, H * 0.36, 0] })
      b.torus(0.17, 0.035, 8, { c: GOLD, metal: 0.9, p: [0.3 * s, H * 0.36, 0.2] })
    }
    b.box(stone ? 5 : 6.8, stone ? 0.9 : 0.35, stone ? 1.5 : 0.5, { c: stone ? c : WOOD2, p: [0, H * 0.72 + (stone ? 0.45 : 0.17), 0] })
    if (stone) {
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) b.box(0.55, 0.45, 0.28, { c, p: [-1.65 + i * 1.1, H * 0.72 + 1.1, 0.62 * s] })
      flag(b, [0, H * 0.72 + 0.9, 0], 1.7, BLUE, 1.1, 0.6)
    }
  },
  espinhos: (b, t) => {
    b.box(3.8, 0.12, 3.8, { c: '#5b4a35', p: [0, 0.06, 0] })
    const n = 5
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if ((i + j) % 2 && t < 3) continue
      b.cyl(0, 0.13, 0.8 + ((i * 3 + j) % 3) * 0.12, 5, { c: t >= 3 ? '#a7adb8' : '#a88358', metal: t >= 3 ? 0.85 : 0, p: [-1.5 + i * 0.75, 0.45, -1.5 + j * 0.75], r: [((i * 5) % 3 - 1) * 0.18, 0, ((j * 5) % 3 - 1) * 0.18] })
    }
  },
  barricada: (b, t) => {
    b.cyl(0.13, 0.13, 3.7, 6, { c: WOOD2, p: [0, 0.75, 0], r: [0, 0, Math.PI / 2] })
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
      b.cyl(0.05, 0.1, 1.9, 5, { c: i % 2 ? WOOD : PLANK, p: [-1.55 + i * 0.62, 0.75, 0], r: [0.85 * s, 0, 0] })
      b.cyl(0, t >= 3 ? 0.1 : 0.05, 0.3, 5, { c: t >= 3 ? '#a7adb8' : '#c9a874', metal: t >= 3 ? 0.85 : 0, p: [-1.55 + i * 0.62, 0.75 + 0.72, 0.82 * s], r: [0.85 * s, 0, 0] })
    }
  },
  braseiro: (b, t) => {
    b.cyl(0.62, 0.78, 0.3, 10, { c: STONE, p: [0, 0.15, 0], ao: 0.4 })
    b.cyl(0.3, 0.46, 1, 10, { c: STONE2, p: [0, 0.75, 0], ao: 0.3 })
    b.cyl(0.74, 0.36, 0.5, 10, { c: '#4a4744', metal: 0.75, p: [0, 1.45, 0] })
    b.torus(0.74, 0.07, 14, { c: t >= 3 ? GOLD : '#6a655e', metal: 0.9, p: [0, 1.7, 0], r: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 5; i++) b.cyl(0.07, 0.07, 0.9, 5, { c: WOOD2, p: [Math.sin(i * 1.26) * 0.25, 1.75, Math.cos(i * 1.26) * 0.25], r: [Math.cos(i * 1.26) * 0.6, 0, -Math.sin(i * 1.26) * 0.6] })
    flame(b, [0, 1.7, 0], 0.42 + t * 0.03)
    flame(b, [0.26, 1.68, 0.14], 0.24)
    flame(b, [-0.24, 1.68, -0.1], 0.26)
  },
  quartel: (b, t) => {
    house(b, [0, 0, -0.5], 0, 4.4, 3.6, 2 + t * 0.12, roofOf(t), t >= 3)
    for (const s of [1, -1]) {
      b.box(0.9, 1.7, 0.05, { c: BLUE, p: [1.4 * s, 1.5, 1.36] })
      b.plate([[0, -0.2], [0.16, 0], [0, 0.2], [-0.16, 0]], 0.05, { c: GOLD, metal: 0.8, p: [1.4 * s, 1.6, 1.4] })
    }
    // estande de armas e boneco de treino
    b.box(1.7, 0.1, 0.1, { c: WOOD, p: [-1.6, 1, 2.35] })
    for (const x of [-2.35, -0.85]) b.box(0.1, 1.1, 0.1, { c: WOOD2, p: [x, 0.55, 2.35] })
    for (let i = 0; i < 4; i++) b.box(0.07, 1.3, 0.03, { c: '#c9d1dc', metal: 0.95, p: [-2.2 + i * 0.4, 0.75, 2.45], r: [0.18, 0, 0] })
    b.cyl(0.07, 0.07, 1.6, 5, { c: WOOD2, p: [1.8, 0.8, 2.3] })
    b.loft([{ y: 0.6, w: 0.4, d: 0.32 }, { y: 1.2, w: 0.5, d: 0.36 }], { c: THATCH, p: [1.8, 0.1, 2.3] })
    b.ball(0.2, { c: THATCH, p: [1.8, 1.55, 2.3] })
    b.box(1.1, 0.12, 0.12, { c: WOOD, p: [1.8, 1.15, 2.3] })
    flag(b, [0, 4.6, 0.8], 1.6)
    if (t >= 5) for (const s of [1, -1]) roundTower(b, [2.45 * s, 0, -2.1], 0.6, 2.6 + (t - 5) * 0.35, STONE, roofOf(t))
    if (t >= 6) for (const s of [1, -1]) {
      b.box(4.9, 0.16, 0.16, { c: GOLD, metal: 0.92, p: [0, 2.72, s > 0 ? 1.4 : -2.4] })
      flag(b, [2.45 * s, 4.9 + (t - 5) * 0.35, -2.1], 1.1, '#7a2f8a', 0.9, 0.5)
    }
    if (t >= 7) for (const s of [1, -1]) roundTower(b, [2.45 * s, 0, 1.1], 0.52, 2.4 + (t - 7) * 0.3, '#b9b6aa', roofOf(t))
    if (t >= 8) for (const s of [1, -1]) b.ball(0.3, { c: '#ffe6a0', glow: 1.8, p: [2.45 * s, 4.75, 1.1] })
  },
  hospital: (b, t) => {
    house(b, [0, 0, -0.3], 0, 4, 3.8, 2 + t * 0.1, '#b9c4c9', t >= 3)
    b.box(0.34, 1.15, 0.1, { c: '#c23a3a', glow: 0.35, p: [0, 3.15, 1.66] })
    b.box(1.15, 0.34, 0.1, { c: '#c23a3a', glow: 0.35, p: [0, 3.15, 1.66] })
    for (const s of [1, -1]) {
      b.box(0.8, 0.3, 1.5, { c: '#e8e2d2', p: [2.35 * s, 0.35, 1.9] })
      b.cyl(0.28, 0.24, 0.5, 8, { c: WOOD, p: [1.35 * s, 0.25, 2.3] })
      b.bone(BONE.folha, [1.35 * s, 0.4, 2.3])
      b.ball(0.32, { c: '#5b9a4a', p: [1.35 * s, 0.7, 2.3] })
      b.bone(BONE.corpo)
    }
    torch(b, [0.75, 1.5, 1.75], 1.2)
  },
  ferreiro: (b, t) => {
    house(b, [-0.8, 0, -0.35], 0, 3, 2.4, 1.8 + t * 0.1, roofOf(t + 1), true)
    chimney(b, [-1.6, 2.4, -0.8], 2.1)
    b.box(2, 0.12, 2.6, { c: WOOD2, p: [1.75, 2.1, 0], r: [0, 0, -0.16] })
    for (const z of [-1.1, 1.1]) b.cyl(0.08, 0.08, 2, 5, { c: WOOD, p: [2.55, 1, z] })
    b.box(1.1, 0.8, 0.9, { c: STONE2, p: [1.9, 0.4, -0.7] })
    b.box(0.8, 0.12, 0.6, { c: '#ff7a2a', glow: 2.6, p: [1.9, 0.82, -0.7] })
    flame(b, [1.9, 0.8, -0.7], 0.22)
    b.cyl(0.24, 0.28, 0.5, 8, { c: WOOD, p: [1.7, 0.25, 0.75] })
    b.loft([{ y: 0, w: 0.3, d: 0.3 }, { y: 0.12, w: 0.22, d: 0.22 }, { y: 0.24, w: 0.36, d: 0.7 }, { y: 0.36, w: 0.36, d: 0.75 }], { c: '#55575e', metal: 0.9, p: [1.7, 0.5, 0.75] })
  },
  estabulo: (b, t) => {
    house(b, [0, 0, -1], 0, 4.6, 2.8, 1.9 + t * 0.1, THATCH)
    for (let i = 0; i < 5; i++) b.cyl(0.09, 0.1, 1, 5, { c: WOOD, p: [-2.5 + i * 1.25, 0.5, 2.7] })
    for (const y of [0.45, 0.85]) b.box(5.1, 0.1, 0.09, { c: PLANK, p: [0, y, 2.7] })
    for (const s of [1, -1]) for (const y of [0.45, 0.85]) b.box(0.09, 0.1, 2.2, { c: PLANK, p: [2.5 * s, y, 1.6] })
    b.cyl(0.42, 0.42, 0.8, 9, { c: THATCH, p: [-1.8, 0.42, 1.5], r: [Math.PI / 2, 0, 0.3] })
    b.box(1.2, 0.35, 0.5, { c: WOOD, p: [1.4, 0.25, 1.9] })
    b.box(1, 0.1, 0.34, { c: '#5a9ab0', p: [1.4, 0.42, 1.9] })
  },
  mina: (b, t) => {
    b.rock(1.5, { c: STONE2, p: [0, 0.75, -0.5], s: [1.15, 1.1, 0.9] })
    b.rock(0.9, { c: STONE, p: [-1.1, 0.5, 0.4] })
    b.rock(0.75, { c: STONE, p: [1.2, 0.45, 0.3] })
    b.box(1.15, 1.3, 0.3, { c: '#17110c', p: [0, 0.7, 0.85] })
    for (const s of [1, -1]) b.box(0.18, 1.5, 0.25, { c: WOOD, p: [0.62 * s, 0.75, 1] })
    b.box(1.6, 0.2, 0.3, { c: WOOD, p: [0, 1.5, 1] })
    for (let i = 0; i < 4 + t; i++) b.rock(0.13 + (i % 2) * 0.05, { c: '#ffd45a', metal: 0.8, glow: 0.35, p: [Math.sin(i * 2.4) * 1.2, 0.9 + (i % 3) * 0.45, 0.15 + Math.cos(i * 2.4) * 0.5] })
    for (const s of [1, -1]) b.box(0.06, 0.06, 1.1, { c: '#6a6a70', metal: 0.8, p: [0.25 * s, 0.06, 1.4] })
    b.box(0.7, 0.42, 0.6, { c: WOOD2, p: [0, 0.4, 1.5] })
    b.rock(0.28, { c: '#ffd45a', metal: 0.7, glow: 0.3, p: [0, 0.65, 1.5], s: [1, 0.6, 1] })
    if (t >= 3) flag(b, [1.4, 0.6, -0.8], 2)
  },
  fazenda: (b, t) => {
    house(b, [-1.4, 0, -1.3], 0, 2.2, 2.2, 1.4 + t * 0.06, THATCH)
    b.box(5.4, 0.12, 2.6, { c: '#6b4a2c', p: [0, 0.06, 1.4] })
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
      const x = -2.4 + i * 0.6
      const z = 0.4 + j * 0.65
      b.bone(BONE.folha, [x, 0, z])
      b.cyl(0.015, 0.09, 0.75, 4, { c: '#a8963a', c2: '#efcf5a', p: [x, 0.45, z] })
    }
    b.bone(BONE.corpo)
    // moinho
    b.cyl(0.6, 0.9, 2.8, 8, { c: '#d9c9a2', p: [1.6, 1.4, -1.4] })
    b.cyl(0.05, 0.85, 0.9, 8, { c: ROOF_R, p: [1.6, 3.2, -1.4] })
    b.bone(BONE.roda, [1.6, 2.6, -0.6])
    for (let i = 0; i < 4; i++) {
      b.push([1.6, 2.6, -0.6], [0, 0, (i * Math.PI) / 2 + 0.4])
      b.box(0.08, 1.7, 0.06, { c: WOOD2, p: [0, 0.85, 0] })
      b.box(0.42, 1.2, 0.03, { c: '#efe6d0', p: [0.24, 1, 0] })
      b.pop()
    }
    b.bone(BONE.corpo)
  },
  mercado: (b, t) => {
    const stall = (x: number, z: number, r: number, c: string) => {
      b.push([x, 0, z], [0, r, 0])
      for (const sx of [-0.95, 0.95]) for (const sz of [-0.6, 0.6]) b.cyl(0.05, 0.05, 1.9, 5, { c: WOOD2, p: [sx, 0.95, sz] })
      b.box(2, 0.7, 0.7, { c: PLANK, p: [0, 0.35, 0.3] })
      for (let i = 0; i < 5; i++) b.box(0.44, 0.07, 1.6, { c: i % 2 ? '#efe6d0' : c, p: [-0.88 + i * 0.44, 1.98, 0], r: [0.22, 0, 0] })
      const goods = ['#c8452e', '#e0a33a', '#6fa84a']
      for (let i = 0; i < 6; i++) b.ball(0.12, { c: goods[i % 3]!, p: [-0.75 + i * 0.3, 0.8, 0.3 + (i % 2) * 0.12] }, 0)
      b.pop()
    }
    stall(-1.4, 1.3, 0.15, '#2f55b0')
    stall(1.4, 1.2, -0.2, '#a3202c')
    stall(0, -1.5, Math.PI, '#4f8a3a')
    b.cyl(0.6, 0.7, 0.6, 10, { c: STONE, p: [0, 0.3, 0] })
    b.cyl(0.48, 0.48, 0.05, 10, { c: '#4a9ab8', glow: 0.2, p: [0, 0.6, 0] })
    crates(b, 2.3, -1.9)
    if (t >= 3) flag(b, [0, 0.5, 0], 2.8, GOLD)
  },
  templo: (b, t) => {
    for (let i = 0; i < 3; i++) b.box(5.6 - i * 0.5, 0.24, 5.4 - i * 0.5, { c: '#c9c4b4', p: [0, 0.12 + i * 0.24, 0] })
    b.box(2.7, 2.6, 2.9, { c: '#b9b4a4', p: [0, 2, -0.4] })
    for (const x of [-1.9, -0.65, 0.65, 1.9]) for (const z of [1.85, -1.85]) {
      b.cyl(0.21, 0.25, 2.7, 9, { c: '#e2dccb', p: [x, 2.05, z] })
      b.box(0.62, 0.17, 0.62, { c: '#d1cbb8', p: [x, 3.45, z] })
    }
    b.box(5, 0.35, 4.8, { c: '#cfc9b7', p: [0, 3.7, 0] })
    b.gable(5.2, 1.35, 4.9, { c: '#4d74b8', p: [0, 3.87, 0] })
    b.bone(BONE.giro, [0, 2.3, 1.9])
    b.cyl(0, 0.26, 0.5, 5, { c: '#ffe89a', glow: 2.6, p: [0, 2.6, 1.9] })
    b.cyl(0.26, 0, 0.5, 5, { c: '#ffe89a', glow: 2.6, p: [0, 2.1, 1.9] })
    b.bone(BONE.corpo)
    b.torus(0.5, 0.07, 16, { c: GOLD, metal: 0.95, p: [0, 4.5, 2.5] })
    if (t >= 3) for (const s of [1, -1]) torch(b, [2.3 * s, 1.1, 2.3], 1.6)
  },
}

export function buildBuilding(type: BuildingId, tier: number, hi: boolean, post = false): BufferGeometry {
  const b = new MeshBuilder(hi)
  if (type === 'castelo') {
    if (tier > 10) fortress(b, FORT_IDS[tier - 11]!)
    else castle(b, tier)
  }
  else if (type === 'muralha') wall(b, tier, post)
  else (TOWERS[type] ?? OTHERS[type] ?? ADVANCED[type])!(b, tier)
  return b.build()
}
/** Modelo exibido para um nível: 5 aparências, uma a cada dois níveis (muralha: uma por nível até 5; castelo: até 10, e 11 a 15 são as fortalezas; quartel: até o 15). */
export const tierOf = (type: BuildingId, level: number, fort: FortId | null = null) =>
  type === 'castelo' ? (fort ? 11 + FORT_IDS.indexOf(fort) : Math.min(10, level)) : type === 'muralha' || type === 'portao' ? Math.min(5, level) : Math.min(type === 'quartel' ? 8 : 5, 1 + Math.floor(level / 2))
