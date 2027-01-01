import type { BufferGeometry } from 'three'
import type { MapDef } from '../../data/maps'
import type { PoiKind } from '../../core/WorldMap'
import type { ProjectileKind, ResourceKey } from '../../data/types'
import { SURF } from '../materials'
import { BONE, MeshBuilder, registerSurfaces } from '../MeshBuilder'
import { PIXEL } from '../pixel'
import { campfire, flag, flame, tent, torch } from './parts'
import { landPoi } from './lands'

const WOOD = '#6b4a2e'
const WOOD2 = '#4a3320'
registerSurfaces(SURF.madeira, WOOD, WOOD2, '#8a6540', '#77552f', '#7b5836', '#7a4f2a', '#8a5c33')
registerSurfaces(SURF.casca, '#8a6340', '#75512f')
registerSurfaces(SURF.pedra, '#a9a69b', '#97958c', '#9a988f', '#8d8b84')
registerSurfaces(SURF.rocha, '#6f6d66', '#7b7972', '#a6a49b', '#93918a', '#7f7d76', '#76746c')
registerSurfaces(SURF.pano, '#6f2a28', '#8d7a4e')
const nature = (b: MeshBuilder, p: MapDef['palette']) => b.reg(SURF.folha, p.leafA, p.leafB, p.leafC).reg(SURF.casca, p.trunk).reg(SURF.rocha, p.rock, p.rockTop)

/** Seis variações de árvore; 0-2 coníferas, 3-4 folhosas, 5 seca/bétula. */
export function treeGeo(kind: number, p: MapDef['palette'], hi: boolean, lush = 1): BufferGeometry {
  const b = new MeshBuilder(hi)
  b.lush = lush
  nature(b, p)
  const leaf = [p.leafA, p.leafB, p.leafC]
  b.bone(BONE.folha, [kind, 0, kind * 1.7])
  // raízes e galhos dão peso ao tronco
  const roots = (r: number, n: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + kind; b.tube([[Math.sin(a) * r * 0.5, 0.42, Math.cos(a) * r * 0.5], [Math.sin(a) * r * 1.5, 0.12, Math.cos(a) * r * 1.5], [Math.sin(a) * r * 2.3, -0.08, Math.cos(a) * r * 2.3]], [r * 0.55, r * 0.4, r * 0.12], 5, { c: p.trunk }) } }
  if (kind <= 2) {
    const h = 4.6 + kind * 0.7
    b.cyl(0.1, 0.24, h * 0.5, 6, { c: p.trunk, p: [0, h * 0.25, 0] })
    if (hi) {
      roots(0.2, 4)
      b.fir(0.75, h + 0.3, 1.95, 7 + (kind % 2), leaf[0]!, leaf[1]!)
    } else for (let i = 0; i < 3; i++) {
      const t = i / 2
      b.cyl(0.02, 1.65 * (1 - t * 0.72), 1.7 - t * 0.35, 8, { c: leaf[0]!, c2: i % 2 ? leaf[1] : leaf[0], p: [0, h * 0.3 + t * h * 0.58 + 0.35, 0], r: [0, i * 0.7, 0], jitter: 0.14, ao: 0.45 })
    }
  } else if (kind <= 4) {
    const h = 2.5 + (kind - 3) * 0.4
    const c = kind === 3 ? leaf[1]! : leaf[2]!
    if (hi) {
      roots(0.3, 5)
      b.tube([[0, 0, 0], [0.06, h * 0.4, 0.05], [-0.05, h * 0.75, -0.03], [0.05, h + 0.7, 0]], [0.33, 0.24, 0.19, 0.1], 8, { c: p.trunk, ao: 0.35 })
      b.tube([[0, h * 0.62, 0], [0.5, h * 0.86, 0.15], [0.95, h + 0.35, 0.35]], [0.14, 0.1, 0.05], 6, { c: p.trunk })
      b.tube([[0, h * 0.7, 0], [-0.45, h * 0.92, -0.16], [-0.85, h + 0.4, -0.3]], [0.13, 0.09, 0.05], 6, { c: p.trunk })
      b.crown([0, h + 1.1, 0], [1.45, 1.15, 1.45], 30, 1.25, leaf[0]!, c)
      b.crown([1, h + 0.45, 0.4], [0.92, 0.78, 0.92], 14, 1, leaf[0]!, c)
      b.crown([-0.92, h + 0.55, -0.35], [0.9, 0.78, 0.9], 14, 1, leaf[0]!, leaf[1]!)
      b.crown([-0.15, h + 0.5, 1], [0.78, 0.68, 0.78], 11, 0.95, leaf[0]!, c)
    } else {
      b.cyl(0.17, 0.31, h, 7, { c: p.trunk, p: [0, h / 2, 0] })
      b.rock(1.32, { c, p: [0, h + 0.95, 0], jitter: 0.14, ao: 0.45, s: [1.1, 0.92, 1.1] }, 0.12)
      b.rock(0.92, { c: leaf[1]!, p: [0.95, h + 0.4, 0.35], jitter: 0.14, ao: 0.45 }, 0.14)
      b.rock(0.86, { c: leaf[0]!, p: [-0.85, h + 0.5, -0.3], jitter: 0.14, ao: 0.45 }, 0.14)
    }
  } else {
    b.cyl(0.08, 0.22, 3.4, 6, { c: p.trunk, p: [0, 1.7, 0], r: [0.05, 0, 0.06] })
    for (let i = 0; i < 6; i++) b.cyl(0.02, 0.07, 1.25 - i * 0.1, 4, { c: p.trunk, p: [Math.sin(i * 2.1) * 0.42, 1.6 + i * 0.32, Math.cos(i * 2.1) * 0.42], r: [Math.cos(i * 2.1) * 0.95, 0, -Math.sin(i * 2.1) * 0.95] })
    // em pixel art esta espécie é a árvore morta: só galhos contra o céu
    if (PIXEL) for (let i = 0; i < 5; i++) { const a = i * 2.4; const y = 1.5 + i * 0.38; const L = 1.5 - i * 0.16; b.tube([[0, y, 0], [Math.sin(a) * L * 0.5, y + 0.35, Math.cos(a) * L * 0.5], [Math.sin(a + 0.4) * L, y + 1.05, Math.cos(a + 0.4) * L]], [0.11, 0.07, 0.03], 5, { c: p.trunk }) }
    else if (hi) for (let i = 0; i < 4; i++) b.crown([Math.sin(i * 2.1) * 0.75, 2.5 + i * 0.36, Math.cos(i * 2.1) * 0.75], [0.62 - i * 0.05, 0.46, 0.62 - i * 0.05], 9, 0.8, leaf[1]!, leaf[2]!)
    else for (let i = 0; i < 3; i++) b.rock(0.55 - i * 0.08, { c: leaf[2]!, p: [Math.sin(i * 2.4) * 0.6, 2.9 + i * 0.35, Math.cos(i * 2.4) * 0.6], jitter: 0.15 }, 0.2)
  }
  return b.build()
}

export function rockGeo(kind: number, p: MapDef['palette'], hi: boolean): BufferGeometry {
  const b = nature(new MeshBuilder(hi), p)
  b.rock(1.05, { c: p.rock, c2: p.rockTop, p: [0, 0.42, 0], s: [1.1, 0.8, 0.95], r: [0, kind, 0.1], jitter: 0.1, ao: 0.45 }, 0.22)
  if (kind !== 1) b.rock(0.55, { c: p.rock, c2: p.rockTop, p: [0.95, 0.2, 0.35], jitter: 0.1, ao: 0.4 }, 0.25)
  if (kind === 2) b.rock(0.75, { c: p.rock, c2: p.rockTop, p: [-0.6, 0.85, -0.3], jitter: 0.1 }, 0.25)
  if (hi) for (let i = 0; i < 3; i++) b.rock(0.14, { c: p.leafA, p: [Math.sin(i * 2) * 0.85, 0.12, Math.cos(i * 2) * 0.95], s: [1.5, 0.7, 1.5] })
  return b.build()
}

export function grassGeo(p: MapDef['palette']): BufferGeometry {
  const b = new MeshBuilder(true)
  b.bone(BONE.folha, [0, 0, 0])
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257
    const x = Math.sin(a) * 0.13
    const z = Math.cos(a) * 0.13
    const h = 0.3 + (i % 3) * 0.14
    const w = 0.055
    const cx = Math.cos(a) * w
    const cz = -Math.sin(a) * w
    const tx = x * 2.3
    const tz = z * 2.3
    b.add([x - cx, 0, z - cz, x + cx, 0, z + cz, tx, h, tz, x + cx, 0, z + cz, x - cx, 0, z - cz, tx, h, tz], { c: p.grassB, c2: p.leafC, ao: 0.25 })
  }
  const g = b.build()
  const s = g.getAttribute('aSurf')
  for (let i = 0; i < s.count; i++) s.setZ(i, SURF.erva)
  // normais para cima: a grama recebe a mesma luz do chão
  const n = g.getAttribute('normal')
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
  return g
}

export function bushGeo(p: MapDef['palette'], k: number, lush = 1): BufferGeometry {
  const b = nature(new MeshBuilder(true), p)
  b.lush = lush
  b.bone(BONE.folha, [k, 0, 0])
  const n = 2 + k
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + k
    const r = 0.52 + (i % 2) * 0.1
    b.crown([Math.sin(a) * 0.42, 0.34 + (i % 2) * 0.12, Math.cos(a) * 0.42], [r, r * 0.85, r], 9, 0.72, p.leafA, [p.leafB, p.leafC, p.leafB][(i + k) % 3]!)
  }
  if (k === 1) for (let i = 0; i < 6; i++) b.ball(0.06, { c: '#c8323a', glow: 0.2, p: [Math.sin(i) * 0.7, 0.55 + (i % 3) * 0.12, Math.cos(i) * 0.7] }, 0)
  return b.build()
}

export function clutterGeo(k: number, p: MapDef['palette']): BufferGeometry {
  const b = nature(new MeshBuilder(true), p)
  if (k === 0) {
    b.cyl(0.3, 0.42, 0.45, 9, { c: p.trunk, p: [0, 0.2, 0] })
    b.cyl(0.28, 0.28, 0.03, 9, { c: '#c79f68', p: [0, 0.44, 0] })
    for (let i = 0; i < 4; i++) b.cyl(0.04, 0.12, 0.5, 5, { c: p.trunk, p: [Math.sin(i * 1.6) * 0.42, 0.06, Math.cos(i * 1.6) * 0.42], r: [Math.cos(i * 1.6) * 1.2, 0, -Math.sin(i * 1.6) * 1.2] })
  } else for (let i = 0; i < 4; i++) b.rock(0.12 + (i % 3) * 0.09, { c: p.rock, c2: p.rockTop, p: [Math.sin(i * 1.9) * 0.42, 0.06, Math.cos(i * 1.9) * 0.42], jitter: 0.1 }, 0.25)
  return b.build()
}

export function flowerGeo(c: string): BufferGeometry {
  const b = new MeshBuilder(true)
  b.bone(BONE.folha, [0, 0, 0])
  for (let i = 0; i < 3; i++) {
    const x = Math.sin(i * 2.1) * 0.2
    const z = Math.cos(i * 2.1) * 0.2
    const h = 0.32 + i * 0.07
    b.cyl(0.012, 0.016, h, 3, { c: '#4a7a34', p: [x, h / 2, z] })
    b.cyl(0.1, 0.03, 0.08, 5, { c, p: [x, h, z] })
    b.ball(0.035, { c: '#f5d565', p: [x, h + 0.05, z] }, 0)
  }
  return b.build()
}

export function bridgeGeo(len: number, width: number): BufferGeometry {
  const b = new MeshBuilder(true)
  const n = Math.round(len / 0.55)
  for (let i = 0; i < n; i++) {
    const z = -len / 2 + (i + 0.5) * (len / n)
    b.box(width + ((i * 7) % 3) * 0.12, 0.17, (len / n) * 0.9, { c: i % 3 ? '#8a6540' : '#77552f', p: [0, -0.08, z], jitter: 0.1 })
  }
  for (const s of [1, -1]) {
    b.box(0.3, 0.34, len, { c: WOOD2, p: [(width / 2 - 0.3) * s, -0.3, 0] })
    for (let i = 0; i <= 5; i++) {
      const z = -len / 2 + (i * len) / 5
      b.cyl(0.13, 0.16, 1.5, 6, { c: WOOD, p: [(width / 2) * s, 0.5, z] })
      b.cyl(0, 0.17, 0.2, 6, { c: '#8f8b80', metal: 0.5, p: [(width / 2) * s, 1.32, z] })
      if (i > 0 && i < 5) b.cyl(0.22, 0.28, 3, 7, { c: '#7b7972', p: [(width / 2 - 0.4) * s, -1.7, z] })
    }
    for (const y of [0.55, 1.02]) b.box(0.1, 0.12, len, { c: '#7b5836', p: [(width / 2) * s, y, 0] })
  }
  for (const s of [1, -1]) for (const z of [1, -1]) torch(b, [(width / 2) * s, 1.55, (z * len) / 2], 1.1)
  return b.build()
}

export function poiGeo(kind: PoiKind, ally = false): BufferGeometry {
  const own = landPoi(kind, ally)
  if (own) return own
  const b = new MeshBuilder(true)
  const stone = '#8d8b84'
  switch (kind) {
    case 'mina':
      b.rock(2.4, { c: '#6f6d66', c2: '#8c8a80', p: [0, 1, -1.6], s: [1.3, 1.1, 0.9], ao: 0.4 })
      b.rock(1.3, { c: '#7b7972', p: [-2.2, 0.6, -0.4] })
      b.box(1.7, 2, 0.4, { c: '#120d09', p: [0, 1, 0.5] })
      for (const s of [1, -1]) b.box(0.28, 2.2, 0.34, { c: WOOD, p: [0.95 * s, 1.1, 0.7] })
      b.box(2.5, 0.3, 0.42, { c: WOOD, p: [0, 2.25, 0.7] })
      for (let i = 0; i < 7; i++) b.rock(0.18, { c: '#ffd45a', metal: 0.7, glow: 0.5, p: [Math.sin(i * 1.9) * 2, 0.8 + (i % 4) * 0.5, 0.2 + Math.cos(i) * 0.4] })
      b.box(1, 0.6, 0.9, { c: WOOD2, p: [1.7, 0.5, 1.9], r: [0, 0.4, 0] })
      b.rock(0.4, { c: '#ffd45a', metal: 0.7, glow: 0.4, p: [1.7, 0.85, 1.9], s: [1.1, 0.6, 1] })
      torch(b, [-1.4, 1.5, 1], 1.4)
      break
    case 'lenha':
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.cyl(0.32, 0.32, 3, 8, { c: r % 2 ? '#8a6340' : '#75512f', p: [-1.8 + i * 0.66 + r * 0.33, 0.33 + r * 0.56, -0.8], r: [Math.PI / 2, 0, 0] })
      b.cyl(0.45, 0.52, 0.6, 9, { c: '#8a6340', p: [1.6, 0.3, 0.9] })
      b.box(0.08, 0.9, 0.08, { c: WOOD2, p: [1.75, 0.95, 0.9], r: [0, 0, -0.5] })
      b.box(0.34, 0.24, 0.07, { c: '#c9d1dc', metal: 0.9, p: [1.55, 0.72, 0.9], r: [0, 0, -0.5] })
      tent(b, [2, 0, -1.8], 0.6, '#a8905a', 1)
      campfire(b, [0.3, 0, 2], 1)
      break
    case 'pedreira':
      for (let i = 0; i < 7; i++) b.box(0.9, 0.62, 0.62, { c: i % 2 ? '#a6a49b' : '#93918a', p: [-1.5 + (i % 3) * 1, 0.31 + Math.floor(i / 3) * 0.63, -0.6 - Math.floor(i / 3) * 0.2], r: [0, (i % 3) * 0.12, 0] })
      b.rock(1.5, { c: '#7f7d76', p: [1.9, 0.7, -1.5], ao: 0.4 })
      for (const s of [1, -1]) b.box(0.18, 3.2, 0.18, { c: WOOD, p: [1 + 0.7 * s, 1.5, 1], r: [0, 0, 0.24 * s] })
      b.box(0.16, 0.16, 2.4, { c: WOOD, p: [1, 3, 0.4] })
      b.box(0.04, 1.4, 0.04, { c: '#cdbb8d', p: [1, 2.3, -0.5] })
      b.box(0.6, 0.5, 0.5, { c: '#a6a49b', p: [1, 1.5, -0.5] })
      break
    case 'santuario':
      for (let i = 0; i < 3; i++) b.cyl(3 - i * 0.55, 3.15 - i * 0.55, 0.26, 12, { c: i % 2 ? '#9a988f' : stone, p: [0, 0.13 + i * 0.25, 0], jitter: 0.1 })
      for (let i = 0; i < 6; i++) {
        const h = [2.9, 1.3, 2.9, 2.2, 2.9, 0.8][i]!
        const x = Math.sin(i * 1.047) * 2.3
        const z = Math.cos(i * 1.047) * 2.3
        b.cyl(0.25, 0.3, h, 8, { c: '#a9a69b', p: [x, h / 2 + 0.4, z], jitter: 0.1 })
        if (h > 2.5) b.box(0.76, 0.22, 0.76, { c: '#97958c', p: [x, h + 0.5, z] })
        if (i % 2) b.rock(0.3, { c: '#5f8a4a', p: [x + 0.2, 0.55, z], s: [1.2, 0.6, 1.2] })
      }
      b.box(1, 0.9, 1, { c: '#a9a69b', p: [0, 1, 0] })
      b.bone(BONE.giro, [0, 2.2, 0])
      b.cyl(0, 0.36, 0.75, 5, { c: '#aef0ff', glow: 2.6, p: [0, 2.6, 0] })
      b.cyl(0.36, 0, 0.75, 5, { c: '#7fd6f5', glow: 2.6, p: [0, 1.85, 0] })
      break
    case 'bau':
      b.box(1.1, 0.5, 0.72, { c: '#7a4f2a', p: [0, 0.25, 0] })
      b.push([0, 0.5, 0])
      b.cyl(0.36, 0.36, 1.1, 8, { c: '#8a5c33', r: [0, 0, Math.PI / 2] })
      b.pop()
      for (const x of [-0.42, 0, 0.42]) b.box(0.1, 0.9, 0.78, { c: '#d1a848', metal: 0.9, p: [x, 0.43, 0] })
      b.box(0.2, 0.24, 0.1, { c: '#ffe08a', metal: 0.8, glow: 0.8, p: [0, 0.5, 0.4] })
      break
    case 'acampamento':
      for (const [x, z, r] of [[-3, -1.6, 0.9], [2.9, -2, -0.7], [0.4, -3.6, 0.1]] as const) {
        tent(b, [x, 0, z], r, x < 0 ? '#7d2f2b' : x > 1 ? '#8a6a4a' : '#6f2a28', 1.08)
      }
      campfire(b, [0, 0, 0.6], 1.5)
      for (let i = 0; i < 9; i++) {
        const a = 2 + i * 0.27
        b.cyl(0.05, 0.13, 1.7, 5, { c: WOOD, p: [Math.sin(a) * 5, 0.75, Math.cos(a) * 5], r: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3] })
      }
      flag(b, [3.6, 0, 1.4], 3, '#a3202c', 1.2, 0.7)
      b.box(0.8, 0.6, 0.6, { c: '#7a4f2a', p: [-2, 0.3, 1.8], r: [0, 0.5, 0] })
      break
    case 'veio':
      for (let i = 0; i < 6; i++) b.rock(0.55 + (i % 3) * 0.16, { c: '#76746c', c2: '#918f85', p: [Math.sin(i * 1.05) * 1.3, 0.22, Math.cos(i * 1.05) * 1.3], ao: 0.4 })
      for (let i = 0; i < 10; i++) b.rock(0.15 + (i % 3) * 0.05, { c: '#ffd45a', metal: 0.75, glow: 0.6, p: [Math.sin(i * 0.93) * 1.25, 0.55 + (i % 3) * 0.14, Math.cos(i * 0.93) * 1.25] })
      break
    default:
      b.rock(1, { c: stone })
  }
  return b.build()
}

/** Lâmina das Lâminas Orbitais, deitada e apontada para +Z, no sentido em que gira. */
export function orbitBladeGeo(): BufferGeometry {
  const b = new MeshBuilder(true)
  b.push([0, 0, 0], [Math.PI / 2, 0, 0])
  b.blade([[-0.45, 0.13], [0.1, 0.17], [0.6, 0.12], [0.98, 0]], 0.06, { c: '#eaf2fb', metal: 0.75, glow: 0.7 })
  b.pop()
  b.box(0.5, 0.09, 0.1, { c: '#f0c86a', metal: 0.8, glow: 0.5, p: [0, 0, -0.48] })
  b.cyl(0.05, 0.05, 0.4, 6, { c: '#4a2c1a', p: [0, 0, -0.7], r: [Math.PI / 2, 0, 0] })
  b.ball(0.09, { c: '#f0c86a', metal: 0.8, glow: 0.5, p: [0, 0, -0.92] })
  return b.build()
}
/** O Orbe Familiar: cristal de luz com um aro. */
export function orbGeo(): BufferGeometry {
  const b = new MeshBuilder(true)
  b.ball(0.2, { c: '#e6d0ff', glow: 2.4 })
  b.torus(0.34, 0.035, 14, { c: '#f0c86a', metal: 0.7, glow: 0.8, r: [1.1, 0, 0.4] })
  return b.build()
}

export function projectileGeo(kind: ProjectileKind): BufferGeometry {
  // modelos apontam para +Z
  const b = new MeshBuilder(true)
  switch (kind) {
    case 'flecha':
      b.cyl(0.022, 0.022, 0.95, 4, { c: '#c9a874', glow: 0.25, r: [Math.PI / 2, 0, 0] })
      b.cyl(0, 0.055, 0.2, 4, { c: '#e6ecf4', metal: 0.7, glow: 0.5, p: [0, 0, 0.55], r: [Math.PI / 2, 0, 0] })
      for (const r of [0, 1.05, 2.1]) b.box(0.17, 0.012, 0.2, { c: '#f2ead6', glow: 0.3, p: [0, 0, -0.42], r: [0, 0, r] })
      break
    case 'bala': b.ball(0.24, { c: '#2c2d33', metal: 0.8 }); break
    case 'pedra': b.rock(0.42, { c: '#8b887e' }); break
    case 'fogo':
      b.ball(0.26, { c: '#ffd25a', glow: 3 })
      b.cyl(0.24, 0, 0.8, 6, { c: '#ff7a1f', glow: 2.6, p: [0, 0, -0.42], r: [Math.PI / 2, 0, 0] })
      break
    case 'gelo':
      b.cyl(0, 0.17, 0.6, 5, { c: '#dffaff', glow: 1.7, p: [0, 0, 0.25], r: [Math.PI / 2, 0, 0] })
      b.cyl(0.17, 0, 0.5, 5, { c: '#8fdcf5', glow: 1.7, p: [0, 0, -0.3], r: [Math.PI / 2, 0, 0] })
      break
    case 'veneno': b.ball(0.26, { c: '#8fe04a', glow: 1.7 }); b.ball(0.13, { c: '#c4ff7a', glow: 2, p: [0.1, 0.1, -0.3] }, 0); break
    case 'arcano':
      b.ball(0.2, { c: '#f0dcff', glow: 3 })
      b.torus(0.34, 0.04, 10, { c: '#a86bff', glow: 2.6 })
      b.cyl(0.16, 0, 0.7, 5, { c: '#a86bff', glow: 2.2, p: [0, 0, -0.4], r: [Math.PI / 2, 0, 0] })
      break
    case 'luz': b.ball(0.18, { c: '#fff4c0', glow: 3 }); b.cyl(0.15, 0, 0.6, 5, { c: '#ffe08a', glow: 2.4, p: [0, 0, -0.35], r: [Math.PI / 2, 0, 0] }); break
    case 'osso': b.ball(0.18, { c: '#b8ffd8', glow: 2.6 }); b.cyl(0.17, 0, 0.75, 5, { c: '#3fbf8a', glow: 2, p: [0, 0, -0.4], r: [Math.PI / 2, 0, 0] }); break
    case 'raio': b.ball(0.16, { c: '#bfe6ff', glow: 3 }); break
  }
  return b.build()
}

export function pickupGeo(kind: ResourceKey): BufferGeometry {
  const b = new MeshBuilder(true)
  b.bone(BONE.giro, [0, 0, 0])
  switch (kind) {
    case 'gold':
      for (let i = 0; i < 3; i++) b.cyl(0.2, 0.2, 0.07, 9, { c: '#ffcf4a', metal: 0.7, glow: 0.65, p: [Math.sin(i * 2.1) * 0.15, 0.32 + i * 0.1, Math.cos(i * 2.1) * 0.15], r: [0.5 + i * 0.4, 0, 0.3] })
      break
    case 'wood': for (let i = 0; i < 2; i++) b.cyl(0.12, 0.12, 0.7, 7, { c: '#9a6d42', glow: 0.25, p: [i * 0.18 - 0.09, 0.3 + i * 0.14, 0], r: [Math.PI / 2, i * 0.4, 0] }); break
    case 'stone': b.rock(0.26, { c: '#b9b6ab', glow: 0.25, p: [0, 0.35, 0] }); break
    case 'crystals':
      b.cyl(0, 0.17, 0.42, 5, { c: '#9fe6ff', glow: 2.2, p: [0, 0.66, 0] })
      b.cyl(0.17, 0, 0.32, 5, { c: '#5cc4f0', glow: 2.2, p: [0, 0.29, 0] })
      break
  }
  return b.build()
}

export function meteorGeo(): BufferGeometry {
  const b = new MeshBuilder(true)
  b.rock(0.75, { c: '#5a2a1a', c2: '#ff7a2a', glow: 1.2 })
  b.bone(BONE.chama, [0, 0, 0])
  b.cyl(0, 0.8, 3.4, 6, { c: '#ff6a1a', c2: '#ffe27a', glow: 2.8, p: [0, 1.7, 0], ao: 0 })
  return b.build()
}
export { flame }

/** Carroça coberta do mercador, com caixas, tapete e lampiões. */
export function caravanGeo(): BufferGeometry {
  const b = new MeshBuilder(true)
  b.box(1.9, 0.16, 3.2, { c: WOOD, p: [0, 0.85, 0], ao: 0.3 })
  for (const s of [1, -1]) {
    b.box(0.1, 0.55, 3.2, { c: WOOD2, p: [0.95 * s, 1.15, 0] })
    for (const z of [-1.05, 1.05]) {
      b.torus(0.58, 0.09, 16, { c: WOOD2, p: [1.12 * s, 0.6, z], r: [0, Math.PI / 2, 0] })
      for (let i = 0; i < 4; i++) b.box(0.07, 1.08, 0.07, { c: WOOD, p: [1.12 * s, 0.6, z], r: [(i * Math.PI) / 4, 0, 0] })
      b.ball(0.12, { c: '#c9962e', metal: 0.8, p: [1.16 * s, 0.6, z] })
    }
  }
  // toldo listrado em arcos
  const n = 9
  for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * (Math.PI / n)
    b.box(0.42, 0.06, 0.56, { c: k % 2 ? '#e8dcc0' : '#8c2f38', p: [Math.sin(a) * 1.05, 1.4 + Math.cos(a) * 1.15, -1.38 + k * 0.55], r: [0, 0, -a] })
  }
  // mercadorias
  b.box(2.6, 0.04, 1.7, { c: '#8c2f38', p: [2.1, 0.03, 0.6], r: [0, 0.2, 0] })
  b.box(2.3, 0.05, 1.4, { c: '#c9962e', p: [2.1, 0.035, 0.6], r: [0, 0.2, 0] })
  b.box(0.8, 0.6, 0.6, { c: '#7a4f2a', p: [2.8, 0.3, -0.5], r: [0, 0.4, 0] })
  b.box(0.86, 0.1, 0.66, { c: '#d1a848', metal: 0.9, p: [2.8, 0.42, -0.5], r: [0, 0.4, 0] })
  b.cyl(0.32, 0.28, 0.8, 9, { c: '#8a6340', p: [1.6, 0.4, -1] })
  for (let i = 0; i < 5; i++) b.ball(0.13, { c: ['#5fc8ff', '#ff7a5a', '#8fe06a', '#c98aff', '#ffd45a'][i]!, glow: 0.9, p: [1.4 + i * 0.36, 0.16, 0.45 + (i % 2) * 0.35] })
  for (const s of [1, -1]) torch(b, [1.05 * s, 1.9, 1.7], 1.2)
  return b.build()
}

/** Entulho solto: lasca de pedra ou tábua quebrada. */
export function bitGeo(kind: 'pedra' | 'madeira'): BufferGeometry {
  const b = new MeshBuilder(true)
  if (kind === 'pedra') {
    b.rock(0.24, { c: '#8d8b84', c2: '#a9a69b', p: [0, 0.1, 0], s: [1.2, 0.8, 1], jitter: 0.1 }, 0.2)
    b.rock(0.13, { c: '#76746c', p: [0.34, 0.05, 0.12], jitter: 0.1 }, 0.25)
  } else {
    b.box(0.14, 0.05, 0.9, { c: WOOD, p: [0, 0.05, 0], jitter: 0.1 })
    b.box(0.12, 0.045, 0.5, { c: WOOD2, p: [0.2, 0.08, 0.1], r: [0, 0.9, 0.1], jitter: 0.1 })
  }
  return b.build()
}

/** Ruínas baixas, sem colisão: base de coluna, canto de muro e lápides. */
export function ruinGeo(k: number, p: MapDef['palette']): BufferGeometry {
  const b = nature(new MeshBuilder(true), p)
  const st = '#9a988f'
  if (k === 0) {
    b.box(1.1, 0.18, 1.1, { c: '#8d8b84', p: [0, 0.06, 0], ao: 0.3 })
    b.cyl(0.36, 0.42, 0.62, 10, { c: st, p: [0, 0.44, 0], r: [0.03, 0, 0.04], ao: 0.3 })
    b.cyl(0.35, 0.36, 1.2, 10, { c: st, p: [1.25, 0.3, 0.5], r: [Math.PI / 2, 0, 0.7], ao: 0.3 })
  } else if (k === 1) {
    for (let i = 0; i < 4; i++) b.box(0.62, 0.34 + ((i * 7) % 3) * 0.2, 0.42, { c: i % 2 ? st : '#8d8b84', p: [i * 0.66 - 1, 0.18 + ((i * 7) % 3) * 0.1, 0], jitter: 0.08, ao: 0.35 })
    for (let i = 1; i < 3; i++) b.box(0.42, 0.5 - i * 0.14, 0.62, { c: st, p: [-1.1, 0.2, i * 0.66], jitter: 0.08, ao: 0.35 })
  } else {
    for (let i = 0; i < 3; i++) {
      b.box(0.5, 0.62 - i * 0.12, 0.14, { c: st, p: [i * 0.85 - 0.8, 0.26, (i % 2) * 0.4], r: [-0.12 + i * 0.1, 0.2 * i, 0.08 * (i - 1)], ao: 0.35 })
      b.cyl(0.25, 0.25, 0.14, 10, { c: st, p: [i * 0.85 - 0.8, 0.56 - i * 0.12, (i % 2) * 0.4], r: [Math.PI / 2 - 0.12 + i * 0.1, 0, 0] })
    }
  }
  for (let i = 0; i < 4; i++) b.rock(0.13, { c: p.leafA, p: [Math.sin(i * 1.9) * 0.8, 0.07, Math.cos(i * 1.9) * 0.55], s: [1.5, 0.6, 1.5] })
  return b.build()
}

/** Margem: juncos na água e no lodo, lascas de gelo, pedra incandescente junto à lava. */
export function shoreGeo(kind: string, p: MapDef['palette']): BufferGeometry | null {
  const b = nature(new MeshBuilder(true), p)
  if (kind === 'agua' || kind === 'lodo') {
    b.bone(BONE.folha, [0, 0, 0])
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4
      const r = 0.08 + i * 0.05
      const h = 0.9 + (i % 3) * 0.3
      const q: [number, number, number] = [Math.sin(a) * r, h / 2, Math.cos(a) * r]
      b.cyl(0.008, 0.02, h, 3, { c: p.leafB, p: q, r: [Math.cos(a) * 0.14, 0, -Math.sin(a) * 0.14] })
      if (i % 2) b.cyl(0.04, 0.04, 0.2, 5, { c: '#6b4426', p: [q[0] * 1.9, h * 0.97, q[2] * 1.9] })
    }
  } else if (kind === 'gelo') for (let i = 0; i < 4; i++) b.cyl(0, 0.14 + (i % 2) * 0.08, 0.5 + (i % 3) * 0.28, 5, { c: '#9fd4ee', c2: '#eefaff', glow: 0.12, p: [Math.sin(i * 1.9) * 0.3, 0.2, Math.cos(i * 1.9) * 0.3], r: [Math.cos(i * 2) * 0.35, 0, Math.sin(i * 2) * 0.35] })
  else if (kind === 'lava') for (let i = 0; i < 4; i++) {
    b.rock(0.3 - i * 0.04, { c: '#2c2422', c2: '#4a3a34', p: [Math.sin(i * 1.9) * 0.42, 0.1, Math.cos(i * 1.9) * 0.42], jitter: 0.1 }, 0.25)
    b.ball(0.05, { c: '#ff6a1f', glow: 1.4, p: [Math.sin(i * 1.9 + 0.9) * 0.34, 0.04, Math.cos(i * 1.9 + 0.9) * 0.34] }, 0)
  }
  else return null
  return b.build()
}

/** Poste com tocha da beira da estrada (prova em pixel art). */
export function postGeo(): BufferGeometry {
  const b = new MeshBuilder(true)
  for (let i = 0; i < 4; i++) b.rock(0.2, { c: '#55506a', p: [Math.sin(i * 1.6) * 0.2, 0.08, Math.cos(i * 1.6) * 0.2] })
  b.beam([0, 0, 0], [0.04, 2.1, 0], 0.09, { c: '#4a3326' }, 0.07, 6)
  b.beam([0, 1.75, 0], [0.34, 2, 0], 0.05, { c: '#4a3326' }, 0.04, 5)
  torch(b, [0.04, 2.2, 0], 2.1)
  return b.build()
}
