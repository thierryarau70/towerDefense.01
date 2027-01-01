import type { FortId } from '../../data/fortress'
import type { BuildingId } from '../../data/types'
import { SURF } from '../materials'
import { BONE, type MeshBuilder, registerSurfaces } from '../MeshBuilder'
import { battlements, castle, type CastleSkin, crates, door, flag, flame, house, lit, roundTower, stones, torch, windowLit } from './buildings'

/* Cinco fortalezas e as construções avançadas. */
type V3 = [number, number, number]
const GOLD = '#d1a848'
const WOOD = '#7d5835'
const WOOD2 = '#5a3e26'
const PLANK = '#96704a'
const STONE = '#8d8b84'
const STONE2 = '#74726c'
const STEEL = '#8b939f'
const IRON = '#4b4f58'

registerSurfaces(SURF.pedra, '#dcd2bb', '#b7b2cf', '#6d727b', '#e6dcc2', '#3d3842', '#57525d', '#c8bfa8')
registerSurfaces(SURF.telha, '#8f2230', '#4d3f9c', '#2f7d62', '#241f2b', '#5d4632')
registerSurfaces(SURF.pano, '#a3303f')

const around = (n: number, f: (x: number, z: number, a: number, i: number) => void, r = 1, off = 0) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + off
    f(Math.sin(a) * r, Math.cos(a) * r, a, i)
  }
}

const SKINS: Record<FortId, CastleSkin> = {
  imperial: { stone: '#dcd2bb', roof: '#8f2230', spire: '#d9a93c', trim: GOLD, banner: '#a3303f', glow: '#ffd76a' },
  arcana: { stone: '#b7b2cf', roof: '#4d3f9c', spire: '#7f6bff', trim: '#c9c2ee', banner: '#5a48c8', glow: '#b49bff' },
  ferro: { stone: '#6d727b', roof: IRON, spire: IRON, trim: STEEL, banner: '#3a5b86', glow: '#ff9a3c' },
  mercantil: { stone: '#e6dcc2', roof: '#2f7d62', spire: '#2f7d62', trim: GOLD, banner: '#2f8f6c', glow: '#ffe6a0' },
  sombria: { stone: '#3d3842', roof: '#241f2b', spire: '#241f2b', trim: '#6b2630', banner: '#a3303f', glow: '#ff3b4e' },
}
/** medidas do castelo de nível 8, sobre o qual as fortalezas crescem */
const H = 5 + 2.4 + 3 * 0.42
const KH = H * 1.32
const R = 7.4 / 2 + 0.35

export function fortress(b: MeshBuilder, id: FortId) {
  if (id === 'sombria') lit.window = '#ff4a4a'
  castle(b, 8, SKINS[id])
  lit.window = '#ffcf73'
  FORT[id](b)
}

const FORT: Record<FortId, (b: MeshBuilder) => void> = {
  imperial: (b) => {
    // estandartes que descem do torreão até o pátio
    around(4, (x, z, a) => {
      b.box(1.5, 5.2, 0.07, { c: '#a3303f', p: [x * 2.12, KH * 0.66, z * 2.12], r: [0, a, 0] })
      b.box(1.5, 0.16, 0.1, { c: GOLD, metal: 0.9, p: [x * 2.14, KH * 0.66 - 2.55, z * 2.14], r: [0, a, 0] })
      b.torus(0.42, 0.08, 14, { c: GOLD, metal: 0.95, p: [x * 2.18, KH * 0.72, z * 2.18], r: [0, a, 0] })
    })
    // arco do triunfo diante do portal
    for (const s of [1, -1]) {
      b.box(1.1, 4.4, 1.1, { c: '#dcd2bb', p: [2.3 * s, 2.2, 5.1], ao: 0.3 })
      b.box(1.3, 0.25, 1.3, { c: GOLD, metal: 0.9, p: [2.3 * s, 4.45, 5.1] })
      b.cyl(0.14, 0.14, 1.8, 7, { c: GOLD, metal: 0.9, p: [2.3 * s, 2.2, 5.72] })
    }
    b.box(6, 0.95, 1.2, { c: '#dcd2bb', p: [0, 5, 5.1] })
    b.box(6.2, 0.16, 1.4, { c: GOLD, metal: 0.9, p: [0, 5.52, 5.1] })
    // águia de ouro sobre o arco
    b.loft([{ y: 0, w: 0.3, d: 0.3 }, { y: 0.5, w: 0.55, d: 0.45 }, { y: 1, w: 0.3, d: 0.3 }], { c: GOLD, metal: 0.95, p: [0, 5.6, 5.1] })
    b.ball(0.2, { c: GOLD, metal: 0.95, p: [0, 6.75, 5.2] })
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) b.box(1.35 - i * 0.3, 0.16, 0.3, { c: GOLD, metal: 0.95, p: [(0.85 - i * 0.05) * s, 6.35 - i * 0.24, 5.1], r: [0, 0, (0.55 - i * 0.16) * s] })
    // legião de estandartes
    around(10, (x, z, _a, i) => { if (i !== 0) flag(b, [x, 0.5, z], 2.6, i % 2 ? '#a3303f' : GOLD, 1, 0.7) }, 5.55)
  },
  arcana: (b) => {
    // agulhas de cristal nos cantos e um coração de luz suspenso
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const p: V3 = [x * (R + 1.15), 0, z * (R + 1.15)]
      for (const [dx, dz, h, r] of [[0, 0, 4.6, 0.5], [0.5, 0.2, 2.8, 0.34], [-0.3, 0.5, 2.1, 0.3]] as const) b.cyl(0, r, h, 6, { c: '#7f6bff', c2: '#d9ccff', glow: 0.9, p: [p[0] + dx, h / 2, p[2] + dz], r: [0.1 * z, 0, -0.1 * x] })
    }
    const y = KH + 7.6
    b.bone(BONE.giro, [0, y, 0])
    b.cyl(0, 0.95, 2.3, 6, { c: '#b49bff', c2: '#f0e8ff', glow: 2.2, p: [0, y + 1.15, 0] })
    b.cyl(0.95, 0, 1.8, 6, { c: '#7f6bff', c2: '#b49bff', glow: 2.2, p: [0, y - 0.9, 0] })
    b.torus(2.3, 0.1, 36, { c: '#c9c2ee', metal: 0.9, p: [0, y, 0], r: [Math.PI / 2 + 0.35, 0, 0] })
    b.torus(2.8, 0.08, 36, { c: '#c9c2ee', metal: 0.9, p: [0, y, 0], r: [Math.PI / 2 - 0.3, 0.4, 0] })
    around(7, (x, z, a) => b.box(0.42, 0.62, 0.06, { c: '#b49bff', glow: 1.9, p: [x, KH * 0.72, z], r: [0, a, 0] }), 4.4)
    b.bone(BONE.corpo)
    // veios de runa nas paredes
    around(4, (x, z, a) => { for (const o of [-1.3, 1.3]) b.box(0.13, H * 0.5, 0.06, { c: '#b49bff', glow: 1.7, p: [x * 3.76 + Math.cos(a) * o, H * 0.34, z * 3.76 - Math.sin(a) * o], r: [0, a, 0] }) })
  },
  ferro: (b) => {
    // contrafortes de aço rebitado
    around(4, (x, z, a) => {
      for (const o of [-2.1, 2.1]) {
        const p = (r: number, y: number): V3 => [x * r + Math.cos(a) * o, y, z * r - Math.sin(a) * o]
        b.box(1.15, H * 0.72, 1.5, { c: IRON, metal: 0.75, p: p(4.3, H * 0.36), r: [0, a, 0], ao: 0.3 })
        b.box(1.25, 0.2, 1.65, { c: STEEL, metal: 0.9, p: p(4.3, H * 0.72), r: [0, a, 0] })
        for (let i = 0; i < 4; i++) b.ball(0.09, { c: STEEL, metal: 0.95, p: p(5.08, 1 + i * 1.25) }, 0)
        b.cyl(0, 0.16, 1.2, 5, { c: STEEL, metal: 0.95, p: p(5.45, 1.5), r: [Math.PI / 2 * Math.cos(a), 0, -Math.PI / 2 * Math.sin(a)] })
      }
      // cintas e canhoneiras do torreão
      b.box(4.3, 0.4, 0.14, { c: STEEL, metal: 0.9, p: [x * 2.08, KH * 0.58, z * 2.08], r: [0, a, 0] })
      b.box(4.3, 0.4, 0.14, { c: STEEL, metal: 0.9, p: [x * 2.08, KH * 0.9, z * 2.08], r: [0, a, 0] })
      b.cyl(0.26, 0.34, 1.6, 9, { c: '#33363d', metal: 0.9, p: [x * 2.7, KH * 0.72, z * 2.7], r: [Math.PI / 2 * Math.cos(a), 0, -Math.PI / 2 * Math.sin(a)] })
    })
    // coroa de lanças e braseiros
    around(12, (x, z) => b.cyl(0, 0.13, 1.7, 5, { c: STEEL, metal: 0.95, p: [x, KH + 1.7, z], r: [z * 0.16, 0, -x * 0.16] }), 2.5)
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      b.cyl(0.62, 0.34, 0.5, 9, { c: IRON, metal: 0.85, p: [x * (R + 1.35), 1.5, z * (R + 1.35)] })
      b.cyl(0.14, 0.2, 1.3, 7, { c: IRON, metal: 0.85, p: [x * (R + 1.35), 0.65, z * (R + 1.35)] })
      flame(b, [x * (R + 1.35), 1.65, z * (R + 1.35)], 0.36)
    }
  },
  mercantil: (b) => {
    // cúpulas no lugar das agulhas
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const y = H * (0.86 + (x === z ? 0.08 : 0)) + 1.6
      b.ball(1.55, { c: '#2f7d62', p: [x * R, y, z * R], s: [1, 0.95, 1] })
      b.torus(1.5, 0.1, 18, { c: GOLD, metal: 0.95, p: [x * R, y, z * R], r: [Math.PI / 2, 0, 0] })
      b.cyl(0, 0.13, 1.1, 6, { c: GOLD, metal: 0.95, p: [x * R, y + 1.9, z * R] })
    }
    b.ball(2.75, { c: GOLD, metal: 0.85, p: [0, KH + 1.35, 0], s: [1, 0.98, 1] })
    b.cyl(0.05, 0.22, 1.8, 7, { c: GOLD, metal: 0.95, p: [0, KH + 4.6, 0] })
    // feira em volta das muralhas
    const stall = (x: number, z: number, r: number, c: string) => {
      b.push([x, 0, z], [0, r, 0])
      for (const sx of [-0.8, 0.8]) for (const sz of [-0.45, 0.45]) b.cyl(0.05, 0.05, 1.7, 5, { c: WOOD2, p: [sx, 0.85, sz] })
      b.box(1.7, 0.6, 0.6, { c: PLANK, p: [0, 0.3, 0.2] })
      for (let i = 0; i < 5; i++) b.box(0.38, 0.07, 1.35, { c: i % 2 ? '#efe6d0' : c, p: [-0.76 + i * 0.38, 1.78, 0], r: [0.24, 0, 0] })
      for (let i = 0; i < 5; i++) b.ball(0.11, { c: ['#c8452e', '#e0a33a', '#6fa84a'][i % 3]!, p: [-0.6 + i * 0.3, 0.68, 0.25] }, 0)
      b.pop()
    }
    stall(3.6, 5.1, 0, '#2f7d62')
    stall(-3.6, 5.1, 0, '#a3202c')
    stall(5.2, -2.3, Math.PI / 2, '#c78a2a')
    stall(-5.2, 2.3, -Math.PI / 2, '#2f55b0')
    // cofres abertos
    for (const s of [1, -1]) {
      b.box(0.9, 0.5, 0.6, { c: WOOD, p: [1.9 * s, 0.25, 5.3] })
      b.ball(0.36, { c: '#ffd45a', metal: 0.85, glow: 0.35, p: [1.9 * s, 0.52, 5.3], s: [1.1, 0.5, 0.75] })
    }
    crates(b, 5.1, 4.3)
    crates(b, -5.2, -4.3)
  },
  sombria: (b) => {
    // garras de pedra que se fecham sobre o torreão
    around(6, (x, z) => b.tube([[x * 4.9, 0.4, z * 4.9], [x * 5.5, 4.5, z * 5.5], [x * 4.5, 9, z * 4.5], [x * 2.4, 12.4, z * 2.4]], [0.62, 0.5, 0.33, 0.04], 6, { c: '#57525d', ao: 0.2 }), 1, Math.PI / 6)
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const y = H * (0.86 + (x === z ? 0.08 : 0))
      b.tube([[x * R, y + 3.2, z * R], [x * (R + 0.3), y + 5, z * (R + 0.3)], [x * (R + 1.3), y + 5.9, z * (R + 1.3)]], [0.3, 0.17, 0.02], 5, { c: '#241f2b' })
    }
    // olho rubro entre chifres
    const y = KH + 5.6
    for (const s of [1, -1]) b.tube([[0.5 * s, KH + 3, 0], [1.7 * s, KH + 4.6, 0], [1.5 * s, KH + 6.7, 0], [0.7 * s, KH + 7.6, 0]], [0.34, 0.28, 0.17, 0.02], 6, { c: '#241f2b' })
    b.ball(0.72, { c: '#ff3b4e', glow: 2.5, p: [0, y, 0] })
    b.bone(BONE.giro, [0, y, 0])
    b.torus(1.15, 0.07, 22, { c: '#6b2630', metal: 0.9, p: [0, y, 0], r: [Math.PI / 2 + 0.5, 0, 0] })
    b.bone(BONE.corpo)
    for (const s of [1, -1]) {
      flame(b, [2.1 * s, 1.3, 5], 0.4, '#ff3b4e', '#ffb0a0')
      b.cyl(0.5, 0.28, 1.2, 7, { c: '#241f2b', p: [2.1 * s, 0.7, 5] })
    }
    // fendas em brasa no chão da base
    around(8, (x, z, a) => b.box(0.14, 0.08, 1.3, { c: '#ff3b4e', glow: 1.8, p: [x * 5.1, 0.54, z * 5.1], r: [0, a, 0] }), 1, 0.2)
  },
}

/* ------------------------------------------------------------------ construções avançadas */

const book = (b: MeshBuilder, x: number, y: number, z: number, c: string, r = 0) => b.box(0.34, 0.08, 0.26, { c, p: [x, y, z], r: [0, r, 0] })

export const ADVANCED: Partial<Record<BuildingId, (b: MeshBuilder, t: number) => void>> = {
  academia: (b, t) => {
    // pátio de treino cercado, arquibancada e sala de armas
    b.box(5.5, 0.14, 5.4, { c: '#b79a68', p: [0, 0.07, 0] })
    house(b, [0, 0, -1.6], 0, 4.6, 1.9, 1.9 + t * 0.1, t >= 3 ? '#2f4f8f' : '#8a4a2e', t >= 2)
    for (const s of [1, -1]) {
      b.box(0.14, 0.5, 3, { c: PLANK, p: [2.65 * s, 0.35, 1.1] })
      for (const z of [-0.3, 1.1, 2.5]) b.cyl(0.09, 0.1, 1, 5, { c: WOOD, p: [2.65 * s, 0.5, z] })
      b.push([1.45 * s, 0, 1.3], [0, -0.5 * s, 0])
      b.cyl(0.08, 0.08, 1.7, 5, { c: WOOD2, p: [0, 0.85, 0] })
      b.loft([{ y: 0.65, w: 0.42, d: 0.34 }, { y: 1.3, w: 0.52, d: 0.36 }], { c: '#b39a5c' })
      b.ball(0.2, { c: '#b39a5c', p: [0, 1.62, 0] })
      b.box(1.1, 0.12, 0.12, { c: WOOD, p: [0, 1.15, 0] })
      b.pop()
    }
    // alvo de arco
    b.cyl(0.62, 0.62, 0.14, 16, { c: '#efe6d0', p: [0, 1.05, 2.45], r: [Math.PI / 2, 0, 0] })
    b.cyl(0.42, 0.42, 0.16, 14, { c: '#a3303f', p: [0, 1.05, 2.45], r: [Math.PI / 2, 0, 0] })
    b.cyl(0.2, 0.2, 0.18, 10, { c: GOLD, p: [0, 1.05, 2.45], r: [Math.PI / 2, 0, 0] })
    for (const s of [1, -1]) b.box(0.09, 1.3, 0.09, { c: WOOD2, p: [0.5 * s, 0.6, 2.35], r: [0.15, 0, 0.18 * s] })
    // espadas cruzadas na fachada
    for (const s of [1, -1]) b.box(0.13, 1.5, 0.05, { c: '#c9d1dc', metal: 0.95, p: [0, 2.9, -0.58], r: [0, 0, 0.75 * s] })
    b.ball(0.2, { c: GOLD, metal: 0.95, p: [0, 2.9, -0.5], s: [1, 1, 0.5] })
    flag(b, [2.2, 2.4 + t * 0.1, -1.6], 2)
    flag(b, [-2.2, 2.4 + t * 0.1, -1.6], 2, '#a3303f')
  },
  quartel_elite: (b, t) => {
    const c = t >= 4 ? '#dcd2bb' : STONE
    const h = 2.9 + t * 0.15
    b.box(5.4, 0.35, 5.2, { c: STONE2, p: [0, 0.17, 0] })
    b.box(4.2, h, 3.6, { c, p: [0, h / 2 + 0.3, -0.4], ao: 0.35, jitter: 0.07 })
    stones(b, 4.1, 0.8, h, 12, '#a6a49b')
    battlements(b, 4, h + 0.35, 5, c, 0.4)
    for (const x of [-1, 1]) for (const z of [-1, 1]) roundTower(b, [2.1 * x, 0.2, -0.4 + 1.8 * z], 0.62, h + 0.7, c, t >= 3 ? '#8f2230' : '#2f4f8f')
    door(b, [0, 0.3, 1.43], [0, 0, 0], 1.3, 1.9)
    b.box(4.4, 0.18, 3.8, { c: GOLD, metal: 0.92, p: [0, h + 0.2, -0.4] })
    for (const s of [1, -1]) {
      b.box(0.75, 2, 0.05, { c: '#a3303f', p: [1.25 * s, 2.1, 1.44] })
      // guardas de armadura
      b.push([0.95 * s, 0.35, 2.25])
      b.loft([{ y: 0, w: 0.36, d: 0.3 }, { y: 0.7, w: 0.42, d: 0.32 }, { y: 1.15, w: 0.55, d: 0.34 }, { y: 1.28, w: 0.25, d: 0.25 }], { c: STEEL, metal: 0.9 })
      b.ball(0.19, { c: STEEL, metal: 0.9, p: [0, 1.48, 0] })
      b.cyl(0, 0.07, 0.34, 5, { c: '#a3303f', p: [0, 1.8, 0] })
      b.cyl(0.03, 0.03, 2.3, 5, { c: WOOD2, p: [0.36 * s, 1.1, 0.1] })
      b.cyl(0, 0.07, 0.35, 5, { c: '#c9d1dc', metal: 0.95, p: [0.36 * s, 2.4, 0.1] })
      b.pop()
    }
    flag(b, [0, h + 0.6, -0.4], 2.5, '#a3303f', 1.5, 0.85)
  },
  posto: (b, t) => {
    const h = 3.6 + t * 0.2
    b.cyl(1.9, 2, 0.16, 12, { c: '#8c6f48', p: [0, 0.08, 0] })
    // estacas em volta
    around(14, (x, z, _a, i) => { if (i % 14 > 0) b.cyl(0, 0.13, 1.25 + (i % 3) * 0.12, 5, { c: i % 2 ? WOOD : '#866040', p: [x, 0.6, z], r: [z * 0.05, 0, -x * 0.05] }) }, 1.82)
    for (const x of [-0.85, 0.85]) for (const z of [-0.85, 0.85]) b.cyl(0.11, 0.15, h, 6, { c: WOOD, p: [x, h / 2, z], r: [-z * 0.05, 0, x * 0.05] })
    for (const y of [h * 0.35, h * 0.68]) for (const s of [1, -1]) {
      b.box(1.9, 0.11, 0.09, { c: WOOD2, p: [0, y, 0.82 * s], r: [0, 0, 0.32 * s] })
      b.box(0.09, 0.11, 1.9, { c: WOOD2, p: [0.82 * s, y, 0], r: [0.32 * s, 0, 0] })
    }
    b.box(2.2, 0.16, 2.2, { c: PLANK, p: [0, h, 0] })
    for (const s of [1, -1]) {
      b.box(2.2, 0.45, 0.1, { c: PLANK, p: [0, h + 0.35, 1.05 * s] })
      b.box(0.1, 0.45, 2.2, { c: PLANK, p: [1.05 * s, h + 0.35, 0] })
      for (const x of [-0.95, 0.95]) b.cyl(0.06, 0.06, 1.5, 5, { c: WOOD2, p: [x, h + 0.85, 0.95 * s] })
    }
    b.cyl(0.04, 1.75, 0.95, 4, { c: t >= 3 ? '#2f4f8f' : '#b39a5c', p: [0, h + 2.05, 0], r: [0, Math.PI / 4, 0] })
    // lampião que ilumina o lugar
    b.ball(0.24, { c: '#ffcf73', glow: 2.3, p: [0, h + 1.2, 0] })
    b.box(0.1, 0.5, 0.1, { c: WOOD2, p: [0, h + 1.55, 0] })
    flag(b, [0, h + 2.4, 0], 1.3)
    for (let i = 0; i < 6; i++) b.box(0.5, 0.06, 0.08, { c: WOOD2, p: [0, 0.5 + i * (h / 6.4), 1.04] })
    crates(b, -1.1, -0.1)
  },
  oficina: (b, t) => {
    house(b, [-0.7, 0, -0.3], 0, 3.2, 2.6, 2 + t * 0.1, t >= 3 ? '#2f4f8f' : '#8a4a2e', true)
    // roda dentada girando na parede
    b.bone(BONE.roda, [1.15, 2, 0.6])
    b.torus(0.62, 0.13, 16, { c: '#b9793a', metal: 0.9, p: [1.15, 2, 0.6] })
    for (let i = 0; i < 8; i++) b.box(0.22, 0.26, 0.24, { c: '#b9793a', metal: 0.9, p: [1.15 + Math.sin(i * 0.785) * 0.8, 2 + Math.cos(i * 0.785) * 0.8, 0.6], r: [0, 0, -i * 0.785] })
    for (const a of [0, 1.57]) b.box(0.1, 1.2, 0.12, { c: '#8a5a2a', metal: 0.8, p: [1.15, 2, 0.6], r: [0, 0, a] })
    b.bone(BONE.corpo)
    b.cyl(0.11, 0.11, 1, 7, { c: IRON, metal: 0.8, p: [1.15, 2, 0.2], r: [Math.PI / 2, 0, 0] })
    // guindaste e balista em montagem
    b.cyl(0.13, 0.17, 3.9, 6, { c: WOOD, p: [2.35, 1.95, -1.2] })
    b.box(2, 0.14, 0.14, { c: WOOD, p: [1.6, 3.8, -1.2], r: [0, 0, 0.14] })
    b.cyl(0.02, 0.02, 1.7, 4, { c: '#d8cba6', p: [0.85, 2.85, -1.2] })
    b.box(0.5, 0.42, 0.5, { c: STONE, p: [0.85, 1.85, -1.2] })
    b.box(1.5, 0.14, 0.6, { c: PLANK, p: [1.75, 0.75, 1.3] })
    for (const x of [1.15, 2.35]) b.box(0.12, 0.75, 0.5, { c: WOOD2, p: [x, 0.37, 1.3] })
    b.box(0.13, 0.13, 1.4, { c: WOOD2, p: [1.75, 0.95, 1.3] })
    b.torus(0.6, 0.05, 10, { c: WOOD, p: [1.75, 0.95, 1.75], r: [Math.PI / 2, 0, 0] }, 3.1)
    b.box(0.5, 3, 0.5, { c: STONE2, p: [-1.7, 3.1, -1] })
  },
  observatorio: (b, t) => {
    const h = 4.1 + t * 0.25
    b.box(3.4, 0.4, 3.4, { c: STONE2, p: [0, 0.2, 0] })
    b.cyl(1.2, 1.5, h, 14, { c: t >= 3 ? '#dcd2bb' : '#a19f97', p: [0, h / 2 + 0.3, 0], ao: 0.35, jitter: 0.07 })
    door(b, [0, 0.3, 1.42], [0, 0, 0], 0.75, 1.3)
    for (let i = 0; i < 3; i++) windowLit(b, [Math.sin(1 + i * 2.1) * 1.3, h * 0.6, Math.cos(1 + i * 2.1) * 1.3], [0, 1 + i * 2.1, 0], 0.26, 0.6)
    b.cyl(1.62, 1.3, 0.35, 14, { c: STONE2, p: [0, h + 0.4, 0] })
    b.torus(1.58, 0.08, 20, { c: GOLD, metal: 0.95, p: [0, h + 0.58, 0], r: [Math.PI / 2, 0, 0] })
    b.ball(1.42, { c: '#3a5b86', metal: 0.35, p: [0, h + 0.65, 0] })
    // fenda da cúpula e luneta
    b.box(0.5, 1.5, 1.2, { c: '#1b2436', p: [0, h + 1.35, 0.65], r: [-0.5, 0, 0] })
    b.cyl(0.21, 0.27, 2.3, 10, { c: '#b9793a', metal: 0.9, p: [0, h + 1.75, 1], r: [0.85, 0, 0] })
    b.torus(0.23, 0.05, 12, { c: GOLD, metal: 0.95, p: [0, h + 2.5, 1.86], r: [0.85 - Math.PI / 2, 0, 0] })
    b.cyl(0.19, 0.19, 0.05, 10, { c: '#9fe0ff', glow: 1.3, p: [0, h + 2.53, 1.88], r: [0.85, 0, 0] })
    // esfera armilar
    b.bone(BONE.giro, [0, h + 2.9, 0])
    for (const r of [[0, 0, 0], [0.9, 0, 0], [-0.9, 0.6, 0]] as V3[]) b.torus(0.52, 0.035, 18, { c: GOLD, metal: 0.95, p: [0, h + 2.9, 0], r })
    b.ball(0.15, { c: '#ffe6a0', glow: 2, p: [0, h + 2.9, 0] })
    b.bone(BONE.corpo)
  },
  biblioteca: (b, t) => {
    b.box(5.2, 0.35, 3.6, { c: STONE2, p: [0, 0.17, 0] })
    const h = 2.7 + t * 0.12
    b.box(4.3, h, 2.7, { c: t >= 3 ? '#dcd2bb' : '#c8bfa8', p: [0, h / 2 + 0.3, -0.25], ao: 0.3 })
    b.gable(4.6, 1.3, 2.9, { c: '#c8bfa8', p: [0, h + 0.3, -0.25] })
    for (const s of [1, -1]) b.box(2.75, 0.14, 3.3, { c: '#4d3f9c', p: [1.2 * s, h + 0.98, -0.25], r: [0, 0, -0.515 * s], jitter: 0.08 })
    for (const x of [-1.8, -0.75, 0.75, 1.8]) {
      b.cyl(0.14, 0.17, h - 0.1, 9, { c: '#e2dccb', p: [x, h / 2 + 0.3, 1.4] })
      b.box(0.4, 0.14, 0.4, { c: '#d0cabb', p: [x, h + 0.25, 1.4] })
    }
    b.box(4.4, 0.25, 0.8, { c: '#e2dccb', p: [0, h + 0.4, 1.3] })
    door(b, [0, 0.3, 1.12], [0, 0, 0], 0.9, 1.6)
    for (const s of [1, -1]) windowLit(b, [1.28 * s, 1.7, 1.12], [0, 0, 0], 0.5, 1.2)
    // vitral redondo e livro aberto sobre a porta
    b.torus(0.42, 0.07, 18, { c: GOLD, metal: 0.95, p: [0, h + 0.95, 1.23] })
    b.cyl(0.38, 0.38, 0.06, 14, { c: '#8fb6ff', glow: 1.1, p: [0, h + 0.95, 1.22], r: [Math.PI / 2, 0, 0] })
    const cs = ['#a3303f', '#2f55b0', '#2f7d62', '#c78a2a']
    for (let i = 0; i < 9; i++) book(b, -2.05 + (i % 3) * 0.05, 0.42 + Math.floor(i / 1.5) * 0.09, 1.7 - (i % 2) * 0.05, cs[i % 4]!, i * 0.35)
    for (let i = 0; i < 5; i++) book(b, 2.05, 0.42 + i * 0.09, 1.68, cs[(i + 2) % 4]!, i * 0.5)
    for (const s of [1, -1]) torch(b, [0.72 * s, 1.5, 1.25], 1.1)
  },
  monumento: (b, t) => {
    for (let i = 0; i < 3; i++) b.box(3.5 - i * 0.65, 0.34, 3.5 - i * 0.65, { c: i % 2 ? '#c8bfa8' : STONE2, p: [0, 0.17 + i * 0.34, 0] })
    const h = 4.4 + t * 0.3
    b.loft([{ y: 0, w: 1.25, d: 1.25 }, { y: h, w: 0.75, d: 0.75 }], { c: '#dcd2bb', p: [0, 1, 0], ao: 0.3 })
    b.cyl(0, 0.56, 0.9, 4, { c: GOLD, metal: 0.95, p: [0, h + 1.45, 0], r: [0, Math.PI / 4, 0] })
    around(4, (x, z, a) => {
      for (let i = 0; i < 4; i++) b.box(0.55 - i * 0.05, 0.08, 0.05, { c: GOLD, metal: 0.9, p: [x * (0.58 - i * 0.045), 1.7 + i * 0.75, z * (0.58 - i * 0.045)], r: [0, a, 0] })
      // espadas cravadas em homenagem aos caídos
      const q = a + Math.PI / 4
      b.box(0.11, 1.15, 0.035, { c: '#c9d1dc', metal: 0.95, p: [Math.sin(q) * 1.55, 1.05, Math.cos(q) * 1.55], r: [0, q, 0.12] })
      b.box(0.42, 0.08, 0.09, { c: GOLD, metal: 0.9, p: [Math.sin(q) * 1.55, 1.5, Math.cos(q) * 1.55], r: [0, q, 0.12] })
      if (t >= 3) flame(b, [Math.sin(q) * 1.1, 1, Math.cos(q) * 1.1], 0.17)
    })
    b.torus(0.4, 0.075, 16, { c: '#5b9a4a', p: [0, 1.95, 0.66], r: [-0.06, 0, 0] })
  },
  altar_runas: (b, t) => {
    b.cyl(1.85, 2, 0.35, 8, { c: STONE2, p: [0, 0.17, 0] })
    b.cyl(1.35, 1.5, 0.3, 8, { c: STONE, p: [0, 0.5, 0] })
    b.torus(1.3, 0.05, 24, { c: '#7cd8ff', glow: 2, p: [0, 0.68, 0], r: [Math.PI / 2, 0, 0] })
    // pedras rúnicas em pé
    around(5, (x, z, a, i) => {
      const h = 2 + (i % 2) * 0.4 + t * 0.08
      b.loft([{ y: 0, w: 0.55, d: 0.3 }, { y: h * 0.7, w: 0.5, d: 0.26 }, { y: h, w: 0.24, d: 0.18 }], { c: '#6d727b', p: [x, 0.3, z], r: [0, a, 0], jitter: 0.1 })
      const o = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]
      b.box(0.07, 0.75, 0.04, { c: '#7cd8ff', glow: 2, p: o(1.4, 1.35), r: [0, a, 0] })
      b.box(0.28, 0.07, 0.04, { c: '#7cd8ff', glow: 2, p: o(1.4, 1.5 - (i % 3) * 0.14), r: [0, a, 0.6 - i * 0.3] })
    }, 1.55)
    b.box(0.95, 0.75, 0.95, { c: '#57525d', p: [0, 1, 0], ao: 0.3 })
    b.box(1.15, 0.14, 1.15, { c: STONE, p: [0, 1.42, 0] })
    b.bone(BONE.giro, [0, 2.45, 0])
    b.cyl(0, 0.38, 0.75, 5, { c: '#7cd8ff', c2: '#e0f7ff', glow: 2.1, p: [0, 2.82, 0] })
    b.cyl(0.38, 0, 0.6, 5, { c: '#3f9ad0', c2: '#7cd8ff', glow: 2.1, p: [0, 2.15, 0] })
    for (let i = 0; i < 3; i++) b.box(0.24, 0.32, 0.07, { c: '#b9b4a6', p: [Math.sin(i * 2.09) * 0.95, 2.4 + i * 0.16, Math.cos(i * 2.09) * 0.95], r: [0, i * 2.09, 0.2] })
    b.bone(BONE.corpo)
  },
  torre_draconica: (b, t) => {
    const h = 5.4 + t * 0.35
    b.box(5.2, 0.4, 5.2, { c: '#3d3842', p: [0, 0.2, 0] })
    b.loft([{ y: 0, w: 4.1, d: 4.1, b: 0.5 }, { y: h * 0.35, w: 3, d: 3, b: 0.5 }, { y: h, w: 2.5, d: 2.5, b: 0.5 }], { c: '#57525d', p: [0, 0.35, 0], ao: 0.35, jitter: 0.08 })
    // brasas nas juntas
    around(4, (x, z, a) => {
      b.box(0.16, h * 0.55, 0.08, { c: '#ff6a1f', glow: 2.1, p: [x * 1.5, h * 0.5, z * 1.5], r: [0, a, 0] })
      const q = a + Math.PI / 4
      b.tube([[Math.sin(q) * 2.3, 0.3, Math.cos(q) * 2.3], [Math.sin(q) * 2.7, h * 0.45, Math.cos(q) * 2.7], [Math.sin(q) * 2, h * 0.85, Math.cos(q) * 2], [Math.sin(q) * 2.35, h * 1.16, Math.cos(q) * 2.35]], [0.46, 0.34, 0.22, 0.03], 6, { c: '#2c2833', ao: 0.2 })
    })
    door(b, [0, 0.4, 2.02], [0, 0, 0], 1, 1.7)
    b.cyl(1.75, 1.3, 0.5, 10, { c: '#2c2833', p: [0, h + 0.5, 0] })
    b.cyl(1.3, 1.3, 0.12, 10, { c: '#ff6a1f', glow: 2.3, p: [0, h + 0.78, 0] })
    // cabeça do dragão sobre o pescoço, virada para o alvo
    b.bone(BONE.torreta, [0, h, 0])
    const y = h + 0.7
    b.tube([[0, y, -0.3], [0, y + 1.1, -0.55], [0, y + 2, -0.1], [0, y + 2.3, 0.6]], [0.75, 0.62, 0.5, 0.48], 9, { c: '#7d2a22', jitter: 0.08 })
    for (let i = 0; i < 5; i++) b.cyl(0, 0.13, 0.5, 4, { c: '#2c2833', p: [0, y + 0.6 + i * 0.46, -1.15 + i * 0.16 + (i > 2 ? 0.25 : 0)], r: [-0.9, 0, 0] })
    b.loft([{ y: 0, w: 0.95, d: 0.85, b: 0.2 }, { y: 0.75, w: 1, d: 0.85, b: 0.2 }, { y: 1.5, w: 0.66, d: 0.5, b: 0.15 }, { y: 2, w: 0.5, d: 0.36, b: 0.12 }], { c: '#8f3226', p: [0, y + 2.45, 0.35], r: [Math.PI / 2, 0, 0] })
    b.loft([{ y: 0, w: 0.8, d: 0.3, b: 0.1 }, { y: 1.3, w: 0.55, d: 0.22, b: 0.08 }], { c: '#5f1f1a', p: [0, y + 1.9, 0.6], r: [Math.PI / 2 + 0.32, 0, 0] })
    b.ball(0.36, { c: '#ff9a2e', glow: 2.8, p: [0, y + 2.08, 1.45] })
    for (const s of [1, -1]) {
      b.ball(0.13, { c: '#ffd76a', glow: 2.6, p: [0.43 * s, y + 2.72, 1.15] }, 0)
      b.tube([[0.36 * s, y + 2.8, 0.5], [0.62 * s, y + 3.3, -0.2], [0.55 * s, y + 3.9, -0.7]], [0.17, 0.11, 0.01], 6, { c: '#dccfa8' })
      for (let i = 0; i < 4; i++) b.cyl(0.06, 0, 0.24, 4, { c: '#f0e6c8', p: [(0.32 - i * 0.03) * s, y + 2.12, 1.25 + i * 0.3] })
    }
    b.bone(BONE.corpo)
  },
}
