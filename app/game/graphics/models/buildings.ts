import type { BufferGeometry } from 'three'
import type { BuildingId } from '../../data/types'
import { FORT_IDS, type FortId } from '../../data/fortress'
import { ADVANCED, fortress } from './forts'
import { SURF } from '../materials'
import { BONE, MeshBuilder, registerSurfaces } from '../MeshBuilder'
import { KEEP, PIXEL } from '../pixel'
import {
  arch, around, battlements, BLUE, campfire, chimney, corbels, crates, door, faces, fence, flag, flame, GOLD, house, PLANK, pavilion, quoins,
  ROOF_B, ROOF_R, roundTower, saddle, stall, STONE, STONE2, STONE3, stones, tent, THATCH, torch, type V3, windowArch, windowLit, WOOD, WOOD2, yard,
} from './parts'

if (PIXEL) {
  registerSurfaces(SURF.pedra, ...KEEP.map(k => k.stone))
  registerSurfaces(SURF.telha, ...KEEP.map(k => k.roof))
}
const IRON = '#4a4a50'
const roofOf = (t: number) => (t <= 1 ? THATCH : t === 2 ? ROOF_R : ROOF_B)

/* ------------------------------------------------------------------ castelo: cinco modelos */

/** Cores de uma fortaleza: a mesma planta real, com outra pedra, outros telhados e outros metais. */
export interface CastleSkin { stone: string; roof: string; spire: string; trim: string; banner: string; glow: string }
export function castle(b: MeshBuilder, tier: number, skin?: CastleSkin) {
  if (tier === 1) {
    // Acampamento: torre de toras, pavilhão do comando e barracas em volta do fogo
    yard(b, 5.9, '#86693f')
    b.box(3.5, 0.5, 3.5, { c: STONE2, p: [0, 0.18, 0], ao: 0.4 })
    for (const x of [-1.35, 1.35]) for (const z of [-1.35, 1.35]) b.beam([x * 1.12, 0, z * 1.12], [x, 4.9, z], 0.2, { c: WOOD }, 0.15, 6)
    b.box(2.75, 2.4, 2.75, { c: PLANK, p: [0, 1.6, 0], ao: 0.35, jitter: 0.08 })
    if (b.hi) faces((at, r) => {
      for (let i = 0; i < 5; i++) b.brick(0.07, 2.4, 0.05, { c: WOOD2, p: at(1.39, 1.6, -1 + i * 0.5), r })
      b.brick(2.8, 0.16, 0.12, { c: WOOD2, p: at(1.4, 2.72), r })
      for (const o of [1, -1]) b.beam(at(1.5, 2.9, 1.28 * o), at(1.5, 3.8, 0.35 * o), 0.07, { c: WOOD2 })
      for (const o of [-1.2, -0.4, 0.4, 1.2]) b.beam(at(1.4, 3.75, o), at(1.95, 3.85, o), 0.08, { c: WOOD })
    })
    b.box(3.7, 0.2, 3.7, { c: WOOD2, p: [0, 3.92, 0] })
    faces((at, r) => {
      for (let i = 0; i < 6; i++) b.brick(0.5, 0.62 + (i % 2) * 0.1, 0.1, { c: i % 2 ? PLANK : WOOD, p: at(1.78, 4.32, -1.48 + i * 0.59), r })
      b.brick(3.6, 0.1, 0.16, { c: WOOD2, p: at(1.8, 4.5), r })
    })
    b.spire(4, 2.15, 1.95, { c: THATCH, p: [0, 5.05, 0] }, 0.2, 4)
    if (b.hi) b.box(3.5, 0.14, 3.5, { c: WOOD2, p: [0, 4.98, 0] })
    door(b, [0, 0.4, 1.44], [0, 0, 0], 1, 1.6)
    windowLit(b, [0.95, 2, 1.44])
    windowLit(b, [-0.95, 2, 1.44])
    flag(b, [0, 6.8, 0], 1.7)
    pavilion(b, [4, 0.08, 1.3], -0.5, '#4a6bb0', '#d8c79e', 1, GOLD)
    tent(b, [-4, 0.08, 1.9], 0.7, '#d8c79e')
    tent(b, [-3.7, 0.08, -2.6], 2.3, '#c9b487', 0.95, WOOD)
    crates(b, 3, -3.4)
    campfire(b, [1.7, 0.1, 4.1])
    // tora para sentar e estante de armas
    b.beam([0.5, 0.22, 4.9], [1.7, 0.22, 5.2], 0.16, { c: WOOD }, 0.15, 7)
    for (const x of [-2, -0.9]) b.beam([x, 0, 4.5], [x, 1, 4.4], 0.05, { c: WOOD2 })
    b.beam([-2.1, 0.86, 4.42], [-0.8, 0.86, 4.42], 0.045, { c: WOOD })
    if (b.hi) for (let i = 0; i < 3; i++) b.beam([-1.85 + i * 0.4, 0.06, 4.72], [-1.8 + i * 0.4, 1.5, 4.3], 0.025, { c: i % 2 ? WOOD2 : '#c9d1dc', metal: i % 2 ? 0 : 0.9 }, 0.02, 4)
    for (const s of [1, -1]) torch(b, [1.15 * s, 1.15, 2.05], 1)
    return
  }
  if (tier === 2) {
    // Vila: solar de madeira e pedra cercado por casas
    yard(b, 6, '#8f7a55')
    b.box(4.9, 0.5, 4.3, { c: STONE2, p: [0, 0.2, 0], ao: 0.4 })
    b.box(4.4, 2.4, 3.8, { c: STONE, p: [0, 1.2, 0], jitter: 0.07, ao: 0.35 })
    quoins(b, 4.1, 0.4, 2.2, STONE3, 0.3)
    stones(b, 3.8, 0.5, 2.1, 10, STONE3)
    b.push([0, 2.4, 0])
    b.box(4.7, 2.1, 4.1, { c: '#ddceaa', p: [0, 1.05, 0] })
    // andar de cima em balanço, com vigas à mostra
    if (b.hi) for (let i = 0; i < 7; i++) b.brick(0.2, 0.2, 4.6, { c: WOOD2, p: [-2.1 + i * 0.7, -0.05, 0] })
    for (const s of [1, -1]) {
      for (const x of [-2.3, -0.8, 0.8, 2.3]) b.brick(0.18, 2.1, 0.12, { c: WOOD2, p: [x, 1.05, 2.05 * s] })
      if (b.hi) for (const q of [1, -1]) {
        b.beam([2.2 * q, 0.15, 2.07 * s], [0.9 * q, 1.95, 2.07 * s], 0.06, { c: WOOD2 }, 0.06, 4)
        b.beam([1.5 * q, 2.15, 2.07 * s], [0, 3.6, 2.07 * s], 0.07, { c: WOOD2 }, 0.07, 4)
      }
      b.brick(0.16, 2.3, 0.12, { c: WOOD2, p: [0, 3.2, 2.05 * s] })
    }
    for (const y of [0.08, 2.05]) b.box(4.9, 0.18, 4.3, { c: WOOD2, p: [0, y, 0] })
    b.gable(4.7, 2.5, 4.1, { c: '#ddceaa', p: [0, 2.1, 0], ao: 0 })
    b.push([0, 2.1, 0])
    saddle(b, 4.7, 2.55, 4.1, ROOF_R, 0.5)
    b.pop()
    for (const x of [-1.5, 0, 1.5]) windowLit(b, [x, 1.1, 2.07], [0, 0, 0], 0.42, 0.66)
    for (const s of [1, -1]) for (const z of [-1, 1]) windowLit(b, [2.37 * s, 1.1, z], [0, (Math.PI / 2) * s, 0], 0.42, 0.66)
    // floreiras
    if (b.hi) for (const x of [-1.5, 1.5]) for (let i = 0; i < 4; i++) b.ball(0.1, { c: i % 2 ? '#c8452e' : '#5b9a4a', p: [x - 0.24 + i * 0.16, 0.72, 2.24] }, 0)
    b.pop()
    chimney(b, [1.5, 5.2, -0.9], 2.1, 0.55)
    door(b, [0, 0.1, 1.95], [0, 0, 0], 1.25, 1.8)
    for (let i = 0; i < 2; i++) b.box(1.9 + i * 0.4, 0.2, 0.5, { c: STONE3, p: [0, 0.24 - i * 0.14, 2.3 + i * 0.35] })
    roundTower(b, [-2.9, 0, -1.7], 0.95, 5.6, STONE, ROOF_R)
    flag(b, [0, 7.1, 1.9], 1.8)
    house(b, [-4.4, 0, 2.6], 0.9, 1.7, 2, 1.3, THATCH)
    house(b, [4.5, 0, 2.2], -0.8, 1.8, 2.1, 1.3, ROOF_R)
    house(b, [4, 0, -3.2], -2.3, 1.7, 1.9, 1.2, THATCH)
    fence(b, [-5.3, -0.2], [-4.7, -3.2])
    fence(b, [-4.7, -3.2], [-2.6, -4.9])
    crates(b, 2.6, 3.8)
    for (const s of [1, -1]) torch(b, [1.05 * s, 1.4, 2.15], 1.2)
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
  b.box(11.4, 0.5, 11.4, { c: STONE2, p: [0, 0.2, 0], ao: 0.45 })
  b.box(10.6, 0.34, 10.6, { c: '#9b978b', p: [0, 0.6, 0] })
  // corpo baixo: pé inclinado, cunhais, cinta, mísulas e ameias
  const W = 7.4
  const top = H * 0.62 + 0.7
  b.loft([{ y: 0, w: W + 0.9, d: W + 0.9 }, { y: 0.95, w: W + 0.16, d: W + 0.16 }], { c: STONE2, p: [0, 0.7, 0], ao: 0.3 })
  b.box(W, H * 0.62, W, { c, p: [0, H * 0.31 + 0.6, 0], ao: 0.35, jitter: 0.05 })
  stones(b, W, 1.8, H * 0.58, 26, STONE3)
  b.box(W + 0.2, 0.16, W + 0.2, { c: STONE2, p: [0, H * 0.3 + 0.6, 0] })
  corbels(b, W, top - 0.16, 9, STONE2)
  b.box(W + 0.55, 0.35, W + 0.55, { c: STONE2, p: [0, top, 0] })
  battlements(b, W + 0.2, top + 0.15, 8, c, 0.44)
  // torreão
  const kw = 4.2 - G * 0.1
  const kh = H * 1.32
  b.box(kw, kh, kw, { c, p: [0, kh / 2 + 0.6, 0], ao: 0.3, jitter: 0.05 })
  quoins(b, kw, top + 0.3, kh + 0.45, STONE3, 0.36)
  b.box(kw + 0.16, 0.14, kw + 0.16, { c: STONE2, p: [0, kh * 0.7 + 0.2, 0] })
  corbels(b, kw, kh + 0.54, 6, STONE2, 0.4)
  b.box(kw + 0.55, 0.35, kw + 0.55, { c: STONE2, p: [0, kh + 0.7, 0] })
  battlements(b, kw + 0.25, kh + 0.85, 5, c, 0.42)
  // o telhado nasce de um corpo menor, atrás das ameias
  b.box(kw * 0.8, 0.8, kw * 0.8, { c, p: [0, kh + 1.15, 0] })
  b.spire(4, kw * 0.5, 2.05 + G * 0.9, { c: spire, metal: X >= 3 && !skin ? 0.8 : 0, p: [0, kh + 1.4, 0] }, 0.32, 6)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    windowArch(b, [Math.sin(a) * (kw / 2 + 0.03), kh * 0.83, Math.cos(a) * (kw / 2 + 0.03)], [0, a, 0], 0.5, 1.05)
    for (const s of [-1, 1]) windowArch(b, [Math.sin(a) * (W / 2 + 0.03) + Math.cos(a) * 2.35 * s, H * 0.43, Math.cos(a) * (W / 2 + 0.03) - Math.sin(a) * 2.35 * s], [0, a, 0], 0.36, 0.8)
    // contrafortes nos lados sem portal
    if (i && X < 1) for (const s of b.hi ? [-1, 1] : []) b.loft([{ y: 0, w: 0.55, d: 1 }, { y: H * 0.36, w: 0.5, d: 0.6 }, { y: H * 0.46, w: 0.45, d: 0.08 }], { c: STONE2, p: [Math.sin(a) * (W / 2 + 0.1) + Math.cos(a) * 1.15 * s, 0.7, Math.cos(a) * (W / 2 + 0.1) - Math.sin(a) * 1.15 * s], r: [0, a, 0], ao: 0.25 })
  }
  // quatro torres de canto
  for (const x of [-1, 1]) for (const z of [-1, 1]) roundTower(b, [x * (W / 2 + 0.35), 0.4, z * (W / 2 + 0.35)], 1.1 + G * 0.08, H * (0.86 + (x === z ? 0.08 : 0)), c, roof)
  // portal: casa do portão, arco, grade suspensa e escada
  b.box(2.9, 3.1, 0.8, { c: STONE2, p: [0, 2.05, W / 2 + 0.25] })
  if (b.hi) for (const s of [1, -1]) for (let i = 0; i < 5; i++) b.brick(i % 2 ? 0.34 : 0.5, 0.52, 0.16, { c: STONE3, p: [1.3 * s, 0.95 + i * 0.58, W / 2 + 0.62] })
  for (const s of [1, 0, -1]) b.brick(0.5, 0.42, 0.7, { c, p: [0.95 * s, 3.78, W / 2 + 0.28] })
  door(b, [0, 0.6, W / 2 + 0.62], [0, 0, 0], 1.7, 2.45)
  if (b.hi) for (let i = 0; i < 5; i++) b.brick(0.08, 0.5, 0.06, { c: IRON, metal: 0.8, p: [-0.5 + i * 0.25, 2.5 - Math.abs(i - 2) * 0.12, W / 2 + 0.76] })
  for (let i = 0; i < 3; i++) b.box(2.8 + i * 0.4, 0.2, 0.5, { c: STONE3, p: [0, 0.6 - i * 0.2, W / 2 + 0.95 + i * 0.42] })
  for (const s of [1, -1]) torch(b, [1.2 * s, 2.3, W / 2 + 0.78], 1.5)
  // estandartes na fachada
  for (const s of [1, -1]) {
    b.plate([[-0.42, 1.15], [-0.42, -0.95], [0, -1.3], [0.42, -0.95], [0.42, 1.15]], 0.05, { c: BN, p: [2.25 * s, H * 0.5 + 0.3, W / 2 + 0.22] })
    b.brick(1, 0.09, 0.14, { c: TR, metal: 0.8, p: [2.25 * s, H * 0.5 + 1.48, W / 2 + 0.2] })
    b.plate([[0, -0.22], [0.18, 0], [0, 0.22], [-0.18, 0]], 0.05, { c: TR, metal: 0.7, p: [2.25 * s, H * 0.5 + 0.4, W / 2 + 0.26] })
  }
  flag(b, [0, kh + 3.2 + G * 0.9, 0], 2.1, BN, 1.5, 0.85)
  if (L >= 1) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) flag(b, [x * (W / 2 + 0.35), H * 0.9 + 3.6, z * (W / 2 + 0.35)], 1.4, x === z || skin ? BN : '#7a2f8a')
    for (const s of [1, -1]) {
      b.box(1.4, H * 0.95, 1.4, { c, p: [s * (kw / 2 + 0.2), H * 0.72, -1.2], ao: 0.25 })
      b.box(1.62, 0.18, 1.62, { c: STONE2, p: [s * (kw / 2 + 0.2), H * 1.195, -1.2] })
      b.spire(4, 0.95, 1.9, { c: roof, p: [s * (kw / 2 + 0.2), H * 1.195 + 0.08, -1.2] }, 0.3, 4)
    }
  }
  if (L >= 2) {
    // ornamentos reais: domos dourados, coroa flutuante de cristal e estátuas
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(1.32, 1.42, 0.2, 12, { c: TR, metal: 0.9, p: [x * (W / 2 + 0.35), H * (0.86 + (x === z ? 0.08 : 0)) + 0.95, z * (W / 2 + 0.35)] })
    b.box(kw + 0.62, 0.16, kw + 0.62, { c: TR, metal: 0.9, p: [0, kh + 0.95, 0] })
    b.box(W + 0.62, 0.14, W + 0.62, { c: TR, metal: 0.9, p: [0, H * 0.62 + 0.95, 0] })
    b.bone(BONE.giro, [0, kh + 5.2, 0])
    b.torus(1.3, 0.09, 18, { c: TR, metal: 0.95, p: [0, kh + 4.05, 0], r: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 6; i++) b.cyl(0, 0.16, 0.7, 4, { c: CR, glow: 2.2, p: [Math.sin(i * 1.047) * 1.3, kh + 4.45, Math.cos(i * 1.047) * 1.3] })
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

/* ------------------------------------------------------------------ torres */

const towerStone = (t: number) => (t >= 4 ? '#b3b0a5' : t === 3 ? '#9c9a92' : STONE)
/** Marcas de evolução, iguais em toda torre: estandartes do 3º modelo em diante, cinta de ouro do 4º e flâmulas no 5º. `r` é o raio na altura `y`; `top` e `rim`, a altura e o raio do topo. */
function ranks(b: MeshBuilder, t: number, y: number, r: number, top: number, rim: number) {
  if (t >= 3) for (const s of [1, -1]) {
    b.plate([[-0.3, 0.7], [-0.3, -0.5], [0, -0.78], [0.3, -0.5], [0.3, 0.7]], 0.05, { c: BLUE, p: [(r + 0.06) * s, y, 0], r: [0, (Math.PI / 2) * s, 0] })
    b.brick(0.08, 0.08, 0.74, { c: t >= 4 ? GOLD : WOOD2, metal: t >= 4 ? 0.9 : 0, p: [(r + 0.08) * s, y + 0.72, 0] })
  }
  if (t >= 5) for (const s of [1, -1]) flag(b, [rim * 0.66 * s, top, -rim * 0.66], 1.35, GOLD, 0.62, 0.32)
}

/** Torre quadrada dos arqueiros: armação de madeira no começo, pedra depois. */
function squareTower(b: MeshBuilder, t: number, h: number, w = 2.6) {
  if (t <= 1) {
    b.box(w + 0.5, 0.35, w + 0.5, { c: STONE2, p: [0, 0.15, 0], ao: 0.4 })
    const q = w / 2 - 0.15
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.beam([x * (q + 0.16), 0, z * (q + 0.16)], [x * q * 0.96, h, z * q * 0.96], 0.19, { c: WOOD }, 0.14, 6)
    faces((at) => {
      for (const [y0, y1] of [[0.12, 0.5], [0.52, 0.94]] as const) for (const o of b.hi ? [1, -1] : [1]) b.beam(at(q + 0.05, h * y0, q * 0.95 * o), at(q, h * y1, -q * 0.95 * o), 0.06, { c: WOOD2 }, 0.06, 4)
      b.beam(at(q + 0.05, h * 0.51, q), at(q + 0.05, h * 0.51, -q), 0.08, { c: WOOD }, 0.08, 5)
    })
    b.box(w * 0.6, h * 0.94, w * 0.6, { c: PLANK, p: [0, h * 0.47, 0], ao: 0.45, jitter: 0.08 })
    // escada de mão até a plataforma
    if (b.hi) {
      for (const s of [1, -1]) b.beam([0.24 * s, 0.1, w / 2 + 0.55], [0.24 * s, h, w / 2 + 0.06], 0.04, { c: WOOD }, 0.04, 4)
      for (let i = 1; i < 9; i++) b.brick(0.5, 0.05, 0.06, { c: PLANK, p: [0, (h * i) / 9, w / 2 + 0.55 - (0.49 * i) / 9] })
    }
    return
  }
  const c = towerStone(t)
  b.loft([{ y: 0, w: w + 0.95, d: w + 0.95, b: 0.3 }, { y: 0.7, w: w + 0.3, d: w + 0.3, b: 0.3 }], { c: STONE2, ao: 0.35 })
  b.loft([{ y: 0.5, w: w + 0.2, d: w + 0.2, b: 0.2 }, { y: h * 0.35, w: w - 0.1, d: w - 0.1, b: 0.2 }, { y: h, w: w - 0.25, d: w - 0.25, b: 0.2 }], { c, ao: 0.35, jitter: 0.06 })
  quoins(b, w - 0.1, h * 0.36, h * 0.92, STONE3, 0.27)
  b.box(w + 0.04, 0.14, w + 0.04, { c: STONE2, p: [0, h * 0.35, 0] })
  door(b, [0, 0.35, w / 2 + 0.1], [0, 0, 0], 0.7, 1.15)
  windowArch(b, [0, h * 0.62, w / 2 - 0.06], [0, 0, 0], 0.26, 0.62)
  corbels(b, w - 0.2, h - 0.1, 4, STONE2, 0.32)
  if (t >= 4) b.box(w + 0.02, 0.14, w + 0.02, { c: GOLD, metal: 0.9, p: [0, h * 0.84, 0] })
  ranks(b, t, h * 0.6, w / 2 - 0.1, h, 1.7)
}

function platform(b: MeshBuilder, t: number, y: number, w = 3) {
  b.box(w, 0.25, w, { c: t <= 1 ? WOOD2 : STONE2, p: [0, y, 0] })
  if (t > 1) return battlements(b, w - 0.3, y + 0.12, 4, towerStone(t), 0.38)
  faces((at, r) => {
    for (let i = 0; i < 5; i++) b.brick(0.5, 0.5 + (i % 2) * 0.08, 0.1, { c: i % 2 ? PLANK : WOOD, p: at(w / 2 - 0.06, y + 0.36, -w / 2 + 0.33 + i * ((w - 0.66) / 4)), r })
    for (const o of b.hi ? [1, -1] : []) b.beam(at(w / 2 - 0.55, y - 0.75, o), at(w / 2 - 0.1, y - 0.1, o), 0.06, { c: WOOD2 })
  })
}

const TOWERS: Partial<Record<BuildingId, (b: MeshBuilder, t: number) => void>> = {
  // alta, quadrada e com telhado
  torre_arqueiros: (b, t) => {
    const h = 4.2 + t * 0.35
    squareTower(b, t, h)
    platform(b, t, h)
    // arqueiros girando com a mira
    b.bone(BONE.torreta, [0, h, 0])
    for (const s of t >= 3 ? [-0.6, 0.6] : [0]) {
      b.loft([{ y: 0, w: 0.4, d: 0.32 }, { y: 0.5, w: 0.44, d: 0.32 }, { y: 0.85, w: 0.48, d: 0.32 }], { c: BLUE, p: [s, h + 0.12, 0.2] })
      b.ball(0.2, { c: '#d9a679', p: [s, h + 1.15, 0.22] })
      b.cyl(0.05, 0.25, 0.3, 7, { c: '#24386e', p: [s, h + 1.32, 0.2] })
      b.torus(0.42, 0.03, 8, { c: WOOD2, p: [s, h + 0.75, 0.62], r: [0, Math.PI / 2, 0] }, 3.1)
      b.cyl(0.015, 0.015, 0.8, 4, { c: '#e9dfc4', p: [s, h + 0.78, 0.7], r: [Math.PI / 2, 0, 0] })
    }
    b.bone(BONE.corpo)
    for (const x of [-1.22, 1.22]) for (const z of [-1.22, 1.22]) {
      b.cyl(0.08, 0.09, 1.95, 5, { c: WOOD2, p: [x, h + 1.05, z] })
      if (b.hi) b.beam([x, h + 1.55, z], [x * 0.55, h + 1.98, z], 0.05, { c: WOOD2 })
    }
    b.box(2.75, 0.13, 2.75, { c: WOOD2, p: [0, h + 2.02, 0] })
    b.spire(4, 1.78, 1.45 + t * 0.12, { c: roofOf(t), p: [0, h + 2.05, 0] }, 0.24, 4)
    flag(b, [0, h + 3.2, 0], 1.1, BLUE, 0.8, 0.42)
  },
  // baixa, larga e redonda, com canhoneiras e aros de ferro
  torre_canhao: (b, t) => {
    const h = 2.7 + t * 0.3
    const c = towerStone(t)
    b.cyl(1.72, 2.02, 0.8, 14, { c: STONE2, p: [0, 0.4, 0], ao: 0.4 })
    b.cyl(1.55, 1.72, h - 0.5, 14, { c, p: [0, h / 2 + 0.2, 0], ao: 0.3, jitter: 0.06 })
    for (const y of t >= 2 ? [0.42, 0.72] : [0.58]) b.cyl(1.66, 1.68, 0.16, 14, { c: t >= 4 ? GOLD : IRON, metal: 0.85, p: [0, h * y, 0] })
    if (b.hi) around(10, (x, z, a) => b.brick(0.2, 0.32, 0.26, { c: STONE2, p: [x, h - 0.16, z], r: [0, a, 0], ao: 0.4 }), 1.64)
    b.cyl(1.86, 1.8, 0.28, 14, { c: STONE2, p: [0, h, 0] })
    around(8, (x, z, a) => b.box(0.86, 0.5, 0.34, { c, p: [x, h + 0.38, z], r: [0, a, 0] }), 1.66, Math.PI / 8)
    door(b, [0, 0.25, 1.68], [0, 0, 0], 0.75, 1.15)
    for (const s of [1, -1]) arch(b, [1.64 * s, h * 0.44, 0], [0, (Math.PI / 2) * s, 0], 0.5, 0.5, 0.12, { c: '#1d1812' })
    ranks(b, t, h * 0.56, 1.66, h, 2.1)
    b.bone(BONE.torreta, [0, h, 0])
    b.box(1.1, 0.5, 1.3, { c: WOOD, p: [0, h + 0.38, -0.1] })
    for (const x of t >= 4 ? [-0.36, 0.36] : [0]) {
      b.cyl(0.24 + t * 0.012, 0.36 + t * 0.015, 2.1, 12, { c: '#3e4046', metal: 0.85, p: [x, h + 0.87, 0.6], r: [Math.PI / 2 - 0.1, 0, 0] })
      b.ball(0.2, { c: '#3e4046', metal: 0.85, p: [x, h + 0.76, -0.55] })
      for (const [z, r] of [[1.58, 0.28], [1, 0.29], [0.3, 0.34]] as const) b.torus(r + t * 0.012, 0.055, 12, { c: t >= 3 ? GOLD : '#55575e', metal: 0.9, p: [x, h + 0.77 + z * 0.1, z], r: [-0.1, 0, 0] })
    }
    for (const s of [1, -1]) {
      b.cyl(0.44, 0.44, 0.14, 12, { c: WOOD2, p: [0.66 * s, h + 0.46, 0], r: [0, 0, Math.PI / 2] })
      b.cyl(0.12, 0.12, 0.18, 8, { c: IRON, metal: 0.8, p: [0.66 * s, h + 0.46, 0], r: [0, 0, Math.PI / 2] })
    }
    b.bone(BONE.corpo)
    if (b.hi) for (let i = 0; i < 4; i++) b.ball(0.16, { c: '#2f3035', metal: 0.7, p: [-0.95 + (i % 2) * 0.3, h + 0.3 + (i === 3 ? 0.25 : 0), -0.95 + Math.floor(i / 2) * 0.3] })
  },
  // fornalha de oito lados, com garras de ferro e bocas em brasa
  torre_fogo: (b, t) => {
    const h = 3.6 + t * 0.3
    const c = t >= 4 ? '#8f8078' : t === 3 ? '#83756e' : '#786a64'
    b.cyl(1.55, 1.85, 0.6, 8, { c: STONE2, p: [0, 0.3, 0], ao: 0.4, r: [0, Math.PI / 8, 0] })
    b.cyl(0.98, 1.5, h - 0.3, 8, { c, p: [0, h / 2 + 0.1, 0], ao: 0.35, jitter: 0.06, r: [0, Math.PI / 8, 0] })
    around(4, (x, z, a) => {
      arch(b, [x * 1.28, 0.75, z * 1.28], [0, a, 0], 0.85, 1.25, 0.3, { c: STONE2 })
      arch(b, [x * 1.35, 0.8, z * 1.35], [0, a, 0], 0.58, 0.98, 0.3, { c: '#ff7a2a', glow: 1.5 })
      if (b.hi) for (const o of [-0.16, 0.16]) b.brick(0.05, 0.9, 0.05, { c: IRON, metal: 0.8, p: [x * 1.52 + Math.cos(a) * o, 1.2, z * 1.52 - Math.sin(a) * o], r: [0, a, 0] })
      b.brick(0.1, h * 0.28, 0.06, { c: '#ff7a2a', glow: 1.4, p: [x * 1.1, h * 0.7, z * 1.1], r: [-0.11 * Math.cos(a), a, 0.11 * Math.sin(a)] })
      // garras que sobem pelas quinas e seguram a bacia
      const q = a + Math.PI / 4
      const g = (r: number, y: number): V3 => [Math.sin(q) * r, y, Math.cos(q) * r]
      b.tube([g(1.72, 0.3), g(1.35, h * 0.5), g(1.15, h * 0.85), g(1.5, h + 0.45), g(1.28, h + 1.25)], [0.15, 0.13, 0.13, 0.12, 0.02], 5, { c: '#3a302a', metal: 0.5 })
    })
    if (t >= 4) b.cyl(1.17, 1.19, 0.16, 8, { c: GOLD, metal: 0.9, p: [0, h * 0.84, 0], r: [0, Math.PI / 8, 0] })
    ranks(b, t, h * 0.66, 1.16, h + 0.3, 1.75)
    b.cyl(1.38, 0.9, 0.62, 12, { c: '#4b4038', metal: 0.4, p: [0, h + 0.22, 0] })
    b.torus(1.36, 0.09, 16, { c: '#6a5b4c', metal: 0.6, p: [0, h + 0.55, 0], r: [Math.PI / 2, 0, 0] })
    b.cyl(1.22, 1.22, 0.1, 12, { c: '#ff6a1f', glow: 2.6, p: [0, h + 0.52, 0] })
    flame(b, [0, h + 0.55, 0], 0.55 + t * 0.05)
    for (let i = 0; i < 4; i++) flame(b, [Math.sin(i * 1.57 + 0.5) * 0.65, h + 0.55, Math.cos(i * 1.57 + 0.5) * 0.65], 0.3)
  },
  // ruína de pedra tomada por lâminas de gelo que nascem do chão
  torre_gelo: (b, t) => {
    const h = 3.4 + t * 0.3
    const ice = { c: '#4fa9d6', c2: '#c9f1ff', glow: 0.35 }
    b.rock(1.75, { c: '#9cc8dc', p: [0, 0.1, 0], s: [1.08, 0.35, 1.08] })
    b.cyl(1.0, 1.35, h * 0.9, 6, { c: t >= 4 ? '#9fb4c0' : '#8799a6', p: [0, h * 0.45, 0], ao: 0.3, jitter: 0.08 })
    around(6, (x, z, a, i) => {
      const H = h * (0.62 + ((i * 5) % 4) * 0.13)
      b.cyl(0, 0.46 - (i % 2) * 0.08, H, 5, { ...ice, p: [x, H / 2, z], r: [-Math.cos(a) * 0.16, i, Math.sin(a) * 0.16] })
      if (b.hi) b.cyl(0, 0.22, H * 0.4, 5, { ...ice, p: [x * 1.25 + z * 0.3, H * 0.2, z * 1.25 - x * 0.3], r: [Math.cos(a) * 0.3, i, -Math.sin(a) * 0.3] })
    }, 1.22, 0.3)
    door(b, [0, 0.2, 1.3], [0, 0, 0], 0.62, 1.1)
    ranks(b, t, h * 0.66, 1.15, h, 1.6)
    if (t >= 4) b.cyl(1.14, 1.15, 0.14, 6, { c: GOLD, metal: 0.9, p: [0, h * 0.86, 0] })
    // prato de gelo com coroa aberta
    b.cyl(1.55, 0.95, 0.5, 6, { c: '#6fb2d0', c2: '#bfe6f5', p: [0, h, 0] })
    around(7, (x, z, a, i) => b.cyl(0, 0.24, 1.15 + (i % 3) * 0.35, 5, { ...ice, glow: 0.7, p: [x, h + 0.65, z], r: [Math.cos(a) * 0.38, 0, -Math.sin(a) * 0.38] }), 1.1)
    if (b.hi) around(9, (x, z, _a, i) => b.cyl(0.08, 0, 0.45 + (i % 3) * 0.18, 4, { ...ice, p: [x, h - 0.25, z] }), 1.32)
    b.bone(BONE.giro, [0, h + 1.9, 0])
    b.cyl(0, 0.52, 1.1, 6, { c: '#bff0ff', glow: 1.8, p: [0, h + 2.35, 0] })
    b.cyl(0.52, 0, 1.1, 6, { c: '#8fdcf5', glow: 1.8, p: [0, h + 1.27, 0] })
    b.bone(BONE.corpo)
  },
  // pilão vazado: quatro pernas de pedra presas por anéis de cobre
  torre_eletrica: (b, t) => {
    const h = 3.6 + t * 0.3
    const c = towerStone(t)
    const CU = '#b9793a'
    b.cyl(1.75, 1.95, 0.5, 8, { c: STONE2, p: [0, 0.25, 0], ao: 0.4, r: [0, Math.PI / 8, 0] })
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      b.tube([[x * 1.25, 0.3, z * 1.25], [x * 0.95, h * 0.45, z * 0.95], [x * 0.62, h * 0.92, z * 0.62]], [0.36, 0.28, 0.24], b.hi ? 7 : 5, { c, ao: 0.25, jitter: 0.06 })
      b.box(0.78, 0.5, 0.78, { c: STONE2, p: [x * 1.24, 0.55, z * 1.24] })
    }
    b.cyl(0.2, 0.3, h, 8, { c: CU, metal: 0.9, p: [0, h / 2 + 0.2, 0] })
    for (const [y, r] of [[0.3, 1.52], [0.56, 1.27], [0.8, 1.05]] as const) b.torus(r, 0.085, b.hi ? 20 : 10, { c: t >= 4 && y > 0.7 ? GOLD : CU, metal: b.hi ? 0.95 : 0.4, p: [0, h * y, 0], r: [Math.PI / 2, 0, 0] })
    if (b.hi) for (let i = 0; i < 5; i++) b.torus(0.36, 0.06, 10, { c: '#d9904a', metal: 0.95, p: [0, h * (0.24 + i * 0.13), 0], r: [Math.PI / 2, 0, 0] })
    b.ball(0.3, { c: '#8fd0ff', glow: 2, p: [0, 0.75, 0] })
    ranks(b, t, h * 0.62, 1.12, h, 1.5)
    b.cyl(1.35, 1.05, 0.34, 8, { c: STONE2, p: [0, h, 0], r: [0, Math.PI / 8, 0] })
    around(4, (x, z, a) => b.cyl(0.02, 0.12, 1, 5, { c: CU, metal: 0.9, p: [x, h + 0.6, z], r: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3] }), 1.15, Math.PI / 4)
    b.cyl(0.18, 0.36, 2.2, 8, { c: CU, metal: 0.9, p: [0, h + 1.1, 0] })
    for (let i = 0; i < 4; i++) b.torus(0.66 - i * 0.1, 0.085, 14, { c: '#d9904a', metal: 0.95, p: [0, h + 0.6 + i * 0.42, 0], r: [Math.PI / 2, 0, 0] })
    b.ball(0.46, { c: '#8fd0ff', glow: 2.6, p: [0, h + 2.5, 0] })
    b.bone(BONE.giro, [0, h + 2.5, 0])
    b.torus(0.78, 0.05, 14, { c: GOLD, metal: 0.95, p: [0, h + 2.5, 0], r: [0.5, 0, 0] })
    b.torus(0.92, 0.04, 14, { c: GOLD, metal: 0.95, p: [0, h + 2.5, 0], r: [-0.6, 0.9, 0] })
    b.bone(BONE.corpo)
  },
  // tonel bojudo de madeira que transborda, com o caldeirão em cima
  torre_veneno: (b, t) => {
    const h = 3.2 + t * 0.28
    const GOO = '#8fe04a'
    b.cyl(1.7, 1.9, 0.45, 12, { c: STONE2, p: [0, 0.22, 0], ao: 0.4 })
    const R = (y: number) => 1.12 + Math.sin(y * Math.PI) * 0.42
    const prof = [0, 0.18, 0.4, 0.62, 0.82, 1]
    for (let i = 1; i < prof.length; i++) {
      const [a, e] = [prof[i - 1]!, prof[i]!]
      b.cyl(R(e), R(a), (e - a) * (h - 0.35), 12, { c: i % 2 ? WOOD : '#74522f', p: [0, 0.35 + ((a + e) / 2) * (h - 0.35), 0], ao: i === 1 ? 0.35 : 0.06, jitter: 0.09, surf: 2 })
    }
    for (const y of [0.18, 0.5, 0.82]) b.cyl(R(y) + 0.045, R(y) + 0.045, 0.15, 12, { c: t >= 4 && y === 0.82 ? GOLD : '#565b4e', metal: 0.8, p: [0, 0.35 + y * (h - 0.35), 0] })
    // escorridos brilhantes e torneira
    around(5, (x, z, a, i) => {
      const l = 0.7 + (i % 3) * 0.45
      b.loft([{ y: 0, w: 0.1, d: 0.1 }, { y: 0.16, w: 0.3, d: 0.16 }, { y: l, w: 0.17, d: 0.13 }], { c: GOO, glow: 1, p: [x * 1.42, h - l, z * 1.42], r: [Math.cos(a) * 0.12, a, -Math.sin(a) * 0.12] })
    }, 1, 0.75)
    b.cyl(0.13, 0.13, 0.5, 7, { c: '#565b4e', metal: 0.8, p: [0, h * 0.34, 1.62], r: [Math.PI / 2, 0, 0] })
    b.cyl(0.42, 0.34, 0.45, 9, { c: WOOD2, p: [0, 0.6, 1.85] })
    b.cyl(0.36, 0.36, 0.05, 9, { c: GOO, glow: 1.5, p: [0, 0.82, 1.85] })
    ranks(b, t, h * 0.62, 1.52, h, 1.75)
    b.cyl(1.38, 1.22, 0.24, 12, { c: '#4a5540', p: [0, h, 0] })
    b.cyl(1.2, 0.75, 1.1, 12, { c: '#3d4038', metal: 0.7, p: [0, h + 0.72, 0] })
    b.torus(1.19, 0.12, 16, { c: '#565b4e', metal: 0.8, p: [0, h + 1.26, 0], r: [Math.PI / 2, 0, 0] })
    b.cyl(1.1, 1.1, 0.08, 12, { c: GOO, glow: 1.9, p: [0, h + 1.24, 0] })
    for (let i = 0; i < 6; i++) {
      b.bone(BONE.flutua, [i * 1.7, 0, 0])
      b.ball(0.16 + (i % 3) * 0.07, { c: '#a8f05a', glow: 1.7, p: [Math.sin(i * 1.3) * 0.62, h + 1.42 + (i % 2) * 0.22, Math.cos(i * 1.3) * 0.62] }, 0)
    }
    b.bone(BONE.corpo)
    for (const s of [1, -1]) {
      b.beam([1.25 * s, h, -0.1], [1.42 * s, h + 2, 0], 0.1, { c: WOOD2 }, 0.07)
      b.ball(0.25, { c: '#e2dcc4', p: [1.43 * s, h + 2.12, 0.02] })
      for (const q of b.hi ? [1, -1] : []) b.ball(0.065, { c: '#15100c', p: [1.43 * s + 0.1 * q, h + 2.14, 0.22] }, 0)
    }
  },
  // agulha de mago: fina, com raiz aberta, escada em espiral e coroa de garras
  torre_magica: (b, t) => {
    const h = 4.4 + t * 0.3
    const c = t >= 4 ? '#a79dc2' : '#8e86a4'
    b.cyl(1.8, 2, 0.45, 12, { c: STONE2, p: [0, 0.22, 0], ao: 0.4 })
    for (const [y, e, r, q] of [[0.3, 0.26, 1.7, 1.24], [0.26 * h + 0.3, 0.44, 1.24, 1.02], [0.7 * h + 0.3, 0.3, 1.02, 1.08]] as const) b.cyl(q, r, h * e, 12, { c, p: [0, y + (h * e) / 2, 0], ao: y < 1 ? 0.35 : 0.1, jitter: 0.06, surf: 1 })
    for (const y of [0.27, 0.7]) b.cyl(1.28 - y * 0.24, 1.28 - y * 0.24, 0.16, 12, { c: y > 0.5 && t >= 4 ? GOLD : '#6c6484', metal: y > 0.5 && t >= 4 ? 0.9 : 0, p: [0, h * y + 0.3, 0] })
    door(b, [0, 0.35, 1.5], [-0.12, 0, 0], 0.7, 1.2)
    if (b.hi) for (let i = 0; i < 13; i++) {
      const a = 0.75 + i * 0.4
      const y = 0.62 + (i * h * 0.7) / 13
      const r = y < 0.26 * h + 0.3 ? 1.7 - (0.46 * (y - 0.3)) / (0.26 * h) : 1.24 - (0.22 * (y - 0.3 - 0.26 * h)) / (0.44 * h)
      b.brick(0.58, 0.13, 0.46, { c: '#6c6484', p: [Math.sin(a) * (r + 0.12), y, Math.cos(a) * (r + 0.12)], r: [0, a, 0] })
    }
    for (let i = 0; i < 5; i++) b.box(0.14, 1.3, 0.06, { c: '#b07cff', glow: 1.7, p: [Math.sin(i * 1.257 + 0.5) * 1.12, h * 0.56, Math.cos(i * 1.257 + 0.5) * 1.12], r: [0, i * 1.257 + 0.5, 0] })
    ranks(b, t, h * 0.82, 1.08, h + 0.5, 1.9)
    b.cyl(1.6, 1.08, 0.6, 12, { c: '#6c6484', p: [0, h + 0.38, 0] })
    b.torus(1.56, 0.1, 20, { c: GOLD, metal: 0.95, p: [0, h + 0.7, 0], r: [Math.PI / 2, 0, 0] })
    around(4, (x, z) => b.tube([[x * 1.4, h + 0.55, z * 1.4], [x * 1.85, h + 1.4, z * 1.85], [x * 1.45, h + 2.5, z * 1.45]], [0.17, 0.13, 0.02], 5, { c: '#6c6484' }))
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
    b.loft([{ y: 0, w: 2.5, d: 2.5, b: 0.3 }, { y: 0.7, w: 2.12, d: 2.12, b: 0.3 }, { y: h + 0.5, w: 2, d: 2, b: 0.3 }], { c, ao: 0.35, jitter: 0.07 })
    corbels(b, 1.9, h + 0.48, 3, STONE2, 0.3)
    b.box(2.4, 0.3, 2.4, { c: STONE2, p: [0, h + 0.6, 0] })
    battlements(b, 2.0, h + 0.72, 3, c, 0.4)
    if (b.hi && t < 4) faces((at, r) => b.brick(0.13, 0.75, 0.05, { c: '#1d1812', p: at(1.03, h * 0.62), r }))
    if (t >= 4) torch(b, [0, h + 1.1, 0], 1.3)
    // o estandarte fica só nas colunas: um por trecho viraria ruído ao longo da muralha
    if (t >= 4) faces((at, r) => {
      b.plate([[-0.36, 0.75], [-0.36, -0.6], [0, -0.88], [0.36, -0.6], [0.36, 0.75]], 0.05, { c: BLUE, p: at(1.07, h * 0.5), r })
      b.plate([[0, -0.16], [0.13, 0], [0, 0.16], [-0.13, 0]], 0.05, { c: GOLD, metal: 0.8, p: at(1.1, h * 0.5 + 0.15), r })
    })
    if (t >= 5) b.box(2.16, 0.12, 2.16, { c: GOLD, metal: 0.9, p: [0, h * 0.84, 0] })
    return
  }
  b.loft([{ y: 0, w: 2, d: d + 0.75 }, { y: 0.75, w: 2, d: d + 0.06 }], { c: STONE2, ao: 0.3 })
  b.box(2, h, d, { c, p: [0, h / 2, 0], ao: 0.4, jitter: 0.05 })
  for (const s of [1, -1]) {
    // contraforte, seteira e mísulas sob o passadiço
    b.loft([{ y: 0, w: 0.5, d: 0.5 }, { y: h * 0.62, w: 0.42, d: 0.26 }, { y: h * 0.72, w: 0.38, d: 0.04 }], { c: STONE2, p: [-0.98, 0.1, s * (d / 2 + 0.06)], ao: 0.3 })
    if (b.hi) {
      b.brick(0.11, 0.7, 0.05, { c: '#1d1812', p: [0.2, h * 0.52, s * (d / 2 + 0.01)] })
      for (const x of [-0.7, -0.2, 0.3, 0.8]) b.brick(0.16, 0.26, 0.2, { c: STONE2, p: [x, h - 0.22, s * (d / 2 + 0.08)], ao: 0.4 })
      for (let i = 0; i < 3; i++) b.brick(0.42, 0.2, 0.08, { c: STONE3, p: [-0.5 + ((i * 0.618 + 0.3) % 1) * 1.2, 0.9 + ((i * 0.41) % 1) * (h - 1.6), s * (d / 2)] })
    }
  }
  b.box(2, 0.22, d + 0.38, { c: STONE2, p: [0, h, 0] })
  for (const x of [-0.5, 0.5]) for (const s of [1, -1]) {
    b.brick(0.58, 0.55, 0.3, { c, p: [x, h + 0.36, s * (d / 2)] })
    if (b.hi) b.brick(0.66, 0.08, 0.38, { c: STONE2, p: [x, h + 0.66, s * (d / 2)] })
  }
  if (t >= 4) b.box(2, 0.12, d + 0.1, { c: STONE3, p: [0, h * 0.72, 0] })
  if (t >= 5) b.box(2, 0.1, d + 0.44, { c: GOLD, metal: 0.9, p: [0, h - 0.02, 0] })
}

const OTHERS: Partial<Record<BuildingId, (b: MeshBuilder, t: number) => void>> = {
  portao: (b, t) => {
    const stone = t >= 3
    const c = t >= 5 ? '#b6b3a8' : t === 4 ? '#9f9d95' : STONE
    const H = stone ? 4.1 + (t - 3) * 0.4 : 3.2
    const D = H * 0.72
    for (const s of [1, -1]) {
      if (stone) {
        b.push([3.1 * s, 0, 0])
        b.loft([{ y: 0, w: 2, d: 2.6, b: 0.25 }, { y: 0.7, w: 1.72, d: 2.14, b: 0.25 }, { y: H, w: 1.6, d: 2, b: 0.25 }], { c, ao: 0.35, jitter: 0.07 })
        if (b.hi) for (const z of [1, -1]) for (const x of [-0.5, 0, 0.5]) b.brick(0.18, 0.3, 0.24, { c: STONE2, p: [x, H - 0.28, 1.06 * z], ao: 0.4 })
        b.box(1.95, 0.3, 2.34, { c: STONE2, p: [0, H, 0] })
        for (const x of [-0.72, 0, 0.72]) for (const z of [-0.95, 0.95]) b.brick(0.42, 0.5, 0.34, { c, p: [x, H + 0.38, z] })
        for (const x of [-0.74, 0.74]) b.brick(0.34, 0.5, 0.42, { c, p: [x, H + 0.38, 0] })
        b.plate([[-0.38, 0.9], [-0.38, -0.75], [0, -1.05], [0.38, -0.75], [0.38, 0.9]], 0.05, { c: BLUE, p: [0, H * 0.6, 1.1] })
        if (t >= 4) b.box(1.72, 0.12, 2.12, { c: GOLD, metal: 0.9, p: [0, H * 0.86, 0] })
        b.pop()
        torch(b, [2.15 * s, 2.3, 1.05], 1.3)
      } else {
        for (const [x, z] of [[2.5, 0.45], [2.5, -0.45], [3.6, 0.45], [3.6, -0.45]] as const) {
          b.cyl(0.2, 0.24, H, 7, { c: WOOD, p: [x * s, H / 2, z] })
          b.cyl(0, 0.2, 0.36, 7, { c: '#b08a5c', p: [x * s, H + 0.18, z] })
        }
        b.box(1.3, H * 0.72, 0.5, { c: PLANK, p: [3.05 * s, H * 0.38, 0], ao: 0.35 })
        b.box(1.5, 0.14, 1.3, { c: WOOD2, p: [3.05 * s, H * 0.76, 0] })
        for (const z of [1, -1]) b.beam([2.55 * s, 0.5, 0.48 * z], [3.55 * s, H * 0.66, 0.48 * z], 0.07, { c: WOOD2 })
      }
    }
    // folhas da porta: tábuas, ferragens e pregos
    for (const s of [1, -1]) {
      b.box(2.05, D, 0.26, { c: WOOD, p: [1.03 * s, D / 2, 0], jitter: 0.08, ao: 0.3 })
      for (const y of [0.15, 0.36, 0.58]) b.brick(2.05, 0.15, 0.36, { c: IRON, metal: 0.8, p: [1.03 * s, H * y, 0] })
      if (b.hi) for (let i = 0; i < 4; i++) {
        b.brick(0.05, D, 0.31, { c: WOOD2, p: [(0.25 + i * 0.5) * s, D / 2, 0] })
        for (const y of [0.15, 0.58]) b.ball(0.055, { c: '#8b8f98', metal: 0.9, p: [(0.5 + i * 0.45) * s, H * y, 0.2] }, 0)
      }
      b.torus(0.17, 0.035, 8, { c: GOLD, metal: 0.9, p: [0.3 * s, H * 0.36, 0.22] })
    }
    if (stone) {
      b.box(5, 0.9, 1.5, { c, p: [0, D + 0.45, 0] })
      // arco de aduelas e pontas da grade suspensa
      if (b.hi) for (const z of [1, -1]) for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.3
        b.brick(0.5, 0.46, 0.14, { c: i === 3 ? STONE3 : STONE2, p: [Math.sin(a) * 2.25, D + 0.12 + Math.cos(a) * 0.3, 0.78 * z], r: [0, 0, -a * 0.35] })
      }
      for (let i = 0; i < 9; i++) b.cyl(0.05, 0, 0.5, 4, { c: IRON, metal: 0.85, p: [-1.8 + i * 0.45, D - 0.12, 0.45] })
      b.box(4.4, 0.16, 1.72, { c: STONE2, p: [0, D + 0.92, 0] })
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) b.brick(0.55, 0.45, 0.28, { c, p: [-1.65 + i * 1.1, D + 1.2, 0.68 * s] })
      flag(b, [0, D + 0.9, 0], 1.7, BLUE, 1.1, 0.6)
    } else {
      b.beam([-3.7, D + 0.2, 0], [3.7, D + 0.24, 0], 0.2, { c: WOOD2 }, 0.2, 7)
      for (let i = 0; i < 7; i++) b.cyl(0, 0.1, 0.5, 5, { c: '#b08a5c', p: [-1.8 + i * 0.6, D + 0.55, 0] })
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
      b.plate([[-0.4, 0.8], [-0.4, -0.6], [0, -0.9], [0.4, -0.6], [0.4, 0.8]], 0.05, { c: BLUE, p: [0.95 * s, 1.62, 1.42] })
      b.plate([[0, -0.2], [0.16, 0], [0, 0.2], [-0.16, 0]], 0.05, { c: GOLD, metal: 0.8, p: [0.95 * s, 1.72, 1.46] })
    }
    // barraca de campanha, estante de armas e boneco de treino
    tent(b, [-2, 0, 2.15], Math.PI / 2 - 0.2, t >= 3 ? '#4a6bb0' : '#d8c79e', 0.62)
    for (const x of [-0.75, 0.35]) b.brick(0.09, 1.1, 0.09, { c: WOOD2, p: [x, 0.55, 2.35] })
    b.brick(1.3, 0.09, 0.09, { c: WOOD, p: [-0.2, 1, 2.35] })
    for (let i = 0; i < 4; i++) b.brick(0.07, 1.3, 0.03, { c: '#c9d1dc', metal: 0.95, p: [-0.62 + i * 0.28, 0.75, 2.45], r: [0.18, 0, 0] })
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
    b.box(2.1, 0.13, 2.8, { c: roofOf(t + 1), p: [1.72, 2.12, 0], r: [0, 0, -0.2] })
    if (b.hi) for (const z of [-1.1, 1.1]) b.beam([2.55, 1.45, z], [2.05, 1.95, z], 0.05, { c: WOOD2 })
    for (const z of [-1.1, 1.1]) b.cyl(0.08, 0.08, 2, 5, { c: WOOD, p: [2.55, 1, z] })
    b.box(1.1, 0.8, 0.9, { c: STONE2, p: [1.9, 0.4, -0.7] })
    b.box(0.8, 0.12, 0.6, { c: '#ff7a2a', glow: 2.6, p: [1.9, 0.82, -0.7] })
    flame(b, [1.9, 0.8, -0.7], 0.22)
    b.cyl(0.24, 0.28, 0.5, 8, { c: WOOD, p: [1.7, 0.25, 0.75] })
    b.loft([{ y: 0, w: 0.3, d: 0.3 }, { y: 0.12, w: 0.22, d: 0.22 }, { y: 0.24, w: 0.36, d: 0.7 }, { y: 0.36, w: 0.36, d: 0.75 }], { c: '#55575e', metal: 0.9, p: [1.7, 0.5, 0.75] })
  },
  estabulo: (b, t) => {
    house(b, [0, 0, -1], 0, 4.6, 2.8, 1.9 + t * 0.1, THATCH)
    fence(b, [-2.55, 2.7], [2.55, 2.7], 0.95)
    for (const s of [1, -1]) fence(b, [2.55 * s, 0.6], [2.55 * s, 2.7], 0.95)
    // portas em X da baia
    for (const s of [1, -1]) {
      b.brick(1, 1.25, 0.1, { c: PLANK, p: [1.35 * s, 0.9, 0.46] })
      for (const q of [1, -1]) b.beam([(1.35 - 0.45 * q) * s, 0.35, 0.53], [(1.35 + 0.45 * q) * s, 1.45, 0.53], 0.05, { c: WOOD2 }, 0.05, 4)
    }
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
    if (b.hi) {
      for (const s of [1, -1]) b.beam([0.6 * s, 1.1, 1.08], [0.25 * s, 1.42, 1.08], 0.05, { c: WOOD2 })
      for (let i = 0; i < 4; i++) b.brick(0.8, 0.05, 0.12, { c: WOOD2, p: [0, 0.03, 1 + i * 0.28] })
      b.ball(0.11, { c: '#ffcf73', glow: 2, p: [0.62, 1.3, 1.2] }, 0)
    }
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
    if (b.hi) {
      fence(b, [-2.75, 2.72], [2.75, 2.72], 0.5)
      fence(b, [2.75, 0.2], [2.75, 2.72], 0.5)
    }
    // moinho
    b.cyl(0.6, 0.9, 2.8, 8, { c: '#d9c9a2', p: [1.6, 1.4, -1.4] })
    b.cyl(0.98, 1.05, 0.4, 10, { c: STONE2, p: [1.6, 0.18, -1.4] })
    b.cyl(0.74, 0.74, 0.12, 10, { c: WOOD2, p: [1.6, 2.72, -1.4] })
    b.spire(8, 0.92, 1.05, { c: ROOF_R, p: [1.6, 2.76, -1.4] }, 0.3, 4)
    windowLit(b, [1.6, 1.35, -0.62], [0, 0, 0], 0.24, 0.34)
    b.cyl(0.07, 0.07, 0.5, 6, { c: WOOD2, p: [1.6, 2.6, -0.75], r: [Math.PI / 2, 0, 0] })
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
    stall(b, [-1.4, 0, 1.3], 0.15, '#2f55b0')
    stall(b, [1.4, 0, 1.2], -0.2, '#a3202c', 2, ['#e0a33a', '#8a5a2a', '#c8452e'])
    stall(b, [0, 0, -1.5], Math.PI, '#4f8a3a', 2, ['#6fa84a', '#d8c79e', '#7a5bb0'])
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
    b.gable(5, 1.3, 4.7, { c: '#d0cabb', p: [0, 3.87, 0], ao: 0 })
    b.push([0, 3.87, 0])
    saddle(b, 5, 1.35, 4.7, '#4d74b8', 0.24)
    b.pop()
    for (const s of [1, -1]) b.ball(0.16, { c: GOLD, metal: 0.95, p: [0, 5.5, 2.5 * s] }, 0)
    b.bone(BONE.giro, [0, 2.3, 1.9])
    b.cyl(0, 0.26, 0.5, 5, { c: '#ffe89a', glow: 2.6, p: [0, 2.6, 1.9] })
    b.cyl(0.26, 0, 0.5, 5, { c: '#ffe89a', glow: 2.6, p: [0, 2.1, 1.9] })
    b.bone(BONE.corpo)
    b.torus(0.5, 0.07, 16, { c: GOLD, metal: 0.95, p: [0, 4.42, 2.38] })
    if (t >= 3) for (const s of [1, -1]) torch(b, [2.3 * s, 1.1, 2.3], 1.6)
  },
}

export function buildBuilding(type: BuildingId, tier: number, hi: boolean, post = false): BufferGeometry {
  const b = new MeshBuilder(hi)
  if (type === 'castelo') {
    if (tier > 10) fortress(b, FORT_IDS[tier - 11]!)
    else castle(b, tier, PIXEL ? KEEP[tier - 3] : undefined)
  }
  else if (type === 'muralha') wall(b, tier, post)
  else (TOWERS[type] ?? OTHERS[type] ?? ADVANCED[type])!(b, tier)
  return b.build()
}
/** Modelo exibido para um nível: 5 aparências, uma a cada dois níveis (muralha: uma por nível até 5; castelo: até 10, e 11 a 15 são as fortalezas; quartel: até o 15). */
export const tierOf = (type: BuildingId, level: number, fort: FortId | null = null) =>
  type === 'castelo' ? (fort ? 11 + FORT_IDS.indexOf(fort) : Math.min(10, level)) : type === 'muralha' || type === 'portao' ? Math.min(5, level) : Math.min(type === 'quartel' ? 8 : 5, 1 + Math.floor(level / 2))
