import type { BufferGeometry } from 'three'
import type { MapDef } from '../../data/maps'
import type { PoiKind } from '../../core/WorldMap'
import { SURF } from '../materials'
import { BONE, MeshBuilder } from '../MeshBuilder'
import { campfire, flag, flame, saddle, torch } from './parts'

/** Telhado de duas águas com oitão fechado e beiral. */
function roofed(b: MeshBuilder, w: number, h: number, d: number, c: string) {
  b.gable(w, h * 0.92, d, { c: '#8f7d60', ao: 0 })
  saddle(b, w, h, d, c, 0.24)
}

type V3 = [number, number, number]
type Pal = MapDef['palette']
const WOOD = '#6b4a2e'
const WOOD2 = '#4a3320'
const STONE = '#8d8b84'
const LIGHT = '#a9a69b'

const nature = (b: MeshBuilder, p: Pal) => b.reg(SURF.folha, p.leafA, p.leafB, p.leafC).reg(SURF.casca, p.trunk).reg(SURF.rocha, p.rock, p.rockTop)
const ring = (n: number, f: (a: number, i: number) => void, from = 0) => { for (let i = 0; i < n; i++) f(from + (i / n) * 6.283, i) }

/* ------------------------------------------------------------------ flora */

/** Árvores próprias de cada bioma; devolve nulo quando vale a mata comum. */
export function landTree(flora: MapDef['land']['flora'], kind: number, p: Pal, hi: boolean, lush = 1): BufferGeometry | null {
  if (flora === 'mata') return null
  const b = nature(new MeshBuilder(hi), p)
  b.lush = lush
  b.bone(BONE.folha, [kind, 0, kind * 1.7])
  ;({ deserto, pantano, lua, ceu, abismo } as const)[flora](b, kind, p, hi)
  return b.build()
}

function deserto(b: MeshBuilder, k: number, p: Pal, hi: boolean) {
  if (k <= 1) {
    // palmeira: tronco curvo e folhas em arco
    const h = 4.6 + k * 0.9
    const bend = k ? -0.9 : 0.8
    b.tube([[0, 0, 0], [bend * 0.25, h * 0.35, 0.1], [bend * 0.65, h * 0.7, 0.1], [bend, h, 0]], [0.3, 0.22, 0.18, 0.16], 7, { c: p.trunk, ao: 0.3 })
    const n = hi ? 9 : 6
    ring(n, (a, i) => {
      const L = 2 + (i % 3) * 0.3
      const X = Math.sin(a)
      const Z = Math.cos(a)
      const w = 0.3
      const pt = (t: number, s: number): V3 => [bend + X * L * t - Z * w * s * (1 - t * 0.7), h + 0.15 + Math.sin(t * 2.3) * 0.7 - t * t * 1.5, Z * L * t + X * w * s * (1 - t * 0.7)]
      for (let j = 0; j < 3; j++) {
        const t0 = j / 3
        const t1 = (j + 1) / 3
        const A = pt(t0, -1)
        const B = pt(t0, 1)
        const C = pt(t1, 1)
        const D = pt(t1, -1)
        b.add([...A, ...B, ...C, ...A, ...C, ...D, ...C, ...B, ...A, ...D, ...C, ...A], { c: i % 2 ? p.leafA : p.leafB, jitter: 0.1, ao: 0 })
      }
    })
    ring(3, a => b.ball(0.16, { c: '#7a4f2a', p: [bend + Math.sin(a) * 0.22, h - 0.12, Math.cos(a) * 0.22] }, 0))
  } else if (k <= 3) {
    // cacto de braços
    const h = 2.4 + (k - 2) * 0.8
    b.loft([{ y: 0, w: 0.52, d: 0.52 }, { y: h * 0.5, w: 0.62, d: 0.62 }, { y: h * 0.92, w: 0.54, d: 0.54 }, { y: h, w: 0.24, d: 0.24 }], { c: p.leafA, c2: p.leafB, ao: 0.3 })
    for (const s of k === 2 ? [1] : [1, -1]) {
      const y = h * (s > 0 ? 0.45 : 0.6)
      b.tube([[0, y, 0], [0.62 * s, y, 0.05], [0.78 * s, y + 0.3, 0.05], [0.78 * s, y + 1, 0.05]], [0.18, 0.18, 0.18, 0.14], 6, { c: p.leafA, c2: p.leafB })
    }
    if (hi) ring(4, (a, i) => b.ball(0.09, { c: '#e2557a', glow: 0.2, p: [Math.sin(a) * 0.16, h + 0.02 + (i % 2) * 0.05, Math.cos(a) * 0.16] }, 0))
  } else if (k === 4) {
    // arbusto seco
    ring(7, (a, i) => b.cyl(0.02, 0.05, 1 + (i % 3) * 0.25, 4, { c: p.trunk, p: [Math.sin(a) * 0.34, 0.45, Math.cos(a) * 0.34], r: [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6] }))
    b.leaves([0, 0.8, 0], [0.8, 0.4, 0.8], 14, 0.2, { c: p.leafC })
  } else {
    // coluna meio enterrada do reino esquecido
    b.cyl(0.42, 0.5, 2.6, 10, { c: p.rockTop, p: [0, 1.1, 0], r: [0.12, 0, 0.1], jitter: 0.08, surf: SURF.pedra })
    b.box(1.2, 0.34, 1.2, { c: p.rockTop, p: [-0.24, 2.42, 0.28], r: [0.12, 0.2, 0.1], surf: SURF.pedra })
    b.rock(0.5, { c: p.rock, p: [0.9, 0.12, 0.4], s: [1.3, 0.6, 1] })
  }
}

function pantano(b: MeshBuilder, k: number, p: Pal, hi: boolean) {
  if (k <= 2) {
    // salgueiro retorcido com barbas de musgo
    const h = 3.2 + k * 0.5
    b.tube([[0, 0, 0], [0.25, h * 0.4, 0.1], [-0.15, h * 0.75, 0], [0.1, h, 0.1]], [0.42, 0.3, 0.24, 0.16], 7, { c: p.trunk, ao: 0.45 })
    ring(4, a => b.tube([[Math.sin(a) * 0.3, 0.4, Math.cos(a) * 0.3], [Math.sin(a) * 0.8, 0.12, Math.cos(a) * 0.8], [Math.sin(a) * 1.1, -0.1, Math.cos(a) * 1.1]], [0.16, 0.1, 0.05], 5, { c: p.trunk }))
    if (hi) b.crown([0, h + 0.5, 0], [1.85, 0.85, 1.85], 38, 1.2, p.leafA, p.leafB)
    else b.rock(1.5, { c: p.leafA, c2: p.leafB, p: [0, h + 0.5, 0], s: [1.2, 0.55, 1.2], jitter: 0.14, ao: 0.5 }, 0.16)
    ring(hi ? 11 : 6, (a, i) => {
      const r = 1.1 + (i % 3) * 0.3
      const l = 1.1 + (i % 4) * 0.35
      const x = Math.sin(a) * r
      const z = Math.cos(a) * r
      const w = 0.14
      b.add([x - w, h + 0.4, z, x + w, h + 0.4, z, x, h + 0.4 - l, z, x + w, h + 0.4, z, x - w, h + 0.4, z, x, h + 0.4 - l, z], { c: p.leafC, c2: p.leafB, ao: 0 })
    })
  } else if (k <= 4) {
    // tronco morto
    const h = 3 + (k - 3)
    b.cyl(0.1, 0.34, h, 7, { c: p.trunk, p: [0, h / 2, 0], r: [0.08, 0, -0.06], ao: 0.5 })
    ring(4, (a, i) => b.cyl(0.02, 0.09, 1.3, 4, { c: p.trunk, p: [Math.sin(a) * 0.5, h * (0.5 + i * 0.12), Math.cos(a) * 0.5], r: [Math.cos(a) * 0.95, 0, -Math.sin(a) * 0.95] }))
    if (hi) ring(3, (a, i) => b.cyl(0.3 - i * 0.05, 0.1, 0.1, 7, { c: '#b98a4a', p: [Math.sin(a) * 0.32, 0.6 + i * 0.4, Math.cos(a) * 0.32] }))
  } else {
    // juncos e cogumelos
    ring(9, (a, i) => b.cyl(0.03, 0.05, 1.5 + (i % 3) * 0.3, 4, { c: p.leafB, p: [Math.sin(a) * 0.5, 0.7, Math.cos(a) * 0.5], r: [Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15] }))
    ring(4, a => b.cyl(0.07, 0.07, 0.36, 5, { c: '#5a3a22', p: [Math.sin(a) * 0.56, 1.45, Math.cos(a) * 0.56] }), 0.3)
  }
}

function lua(b: MeshBuilder, k: number, p: Pal, hi: boolean) {
  if (k <= 2) {
    // pinheiro escuro, fino e alto
    const h = 6 + k * 0.9
    b.cyl(0.1, 0.26, h * 0.5, 6, { c: p.trunk, p: [0, h * 0.25, 0] })
    if (hi) b.fir(1, h + 0.2, 1.65, 9, p.leafA, p.leafB)
    else for (let i = 0; i < 4; i++) {
      const t = i / 3
      b.cyl(0.02, 1.35 * (1 - t * 0.75), 1.6, 7, { c: i % 2 ? p.leafA : p.leafB, p: [Math.sin(i * 2) * 0.1, h * 0.24 + t * h * 0.66 + 0.3, Math.cos(i * 2) * 0.1], r: [0.06 * Math.sin(i), i, 0.06 * Math.cos(i)], jitter: 0.12, ao: 0.5 })
    }
  } else if (k <= 4) {
    // árvore de copa violeta com frutos de luar
    const h = 2.8 + (k - 3) * 0.5
    b.tube([[0, 0, 0], [0.2, h * 0.5, 0], [-0.1, h, 0.1]], [0.34, 0.22, 0.16], 7, { c: p.trunk, ao: 0.4 })
    if (hi) b.crown([0, h + 0.85, 0], [1.6, 1.15, 1.6], 42, 1.15, p.leafB, p.leafC)
    else b.rock(1.35, { c: p.leafB, c2: p.leafC, p: [0, h + 0.8, 0], s: [1.15, 0.85, 1.15], jitter: 0.12, ao: 0.5 }, 0.14)
    ring(5, (a, i) => b.ball(0.09, { c: '#bfe2ff', glow: 2.2, p: [Math.sin(a) * 1.25, h + 0.1 + (i % 2) * 0.5, Math.cos(a) * 1.25] }, 0))
  } else {
    // cogumelos que brilham
    for (const [x, z, h, r] of [[0, 0, 1.5, 0.75], [0.8, 0.3, 0.9, 0.45], [-0.6, 0.5, 0.7, 0.36]] as const) {
      b.cyl(0.1 * r + 0.05, 0.16 * r + 0.07, h, 6, { c: '#c9c4dc', p: [x, h / 2, z] })
      b.cyl(r * 0.25, r, r * 0.5, 9, { c: '#5a7fe0', c2: '#9fd0ff', glow: 0.9, p: [x, h + r * 0.2, z] })
    }
  }
}

function ceu(b: MeshBuilder, k: number, p: Pal, hi: boolean) {
  if (k <= 3) {
    // árvore dourada de tronco claro
    const h = 2.6 + k * 0.45
    b.tube([[0, 0, 0], [0.18, h * 0.5, 0.05], [0, h, 0]], [0.3, 0.2, 0.14], 7, { c: p.trunk, ao: 0.3 })
    const c = [p.leafA, p.leafB, p.leafC][k % 3]!
    ring(3, (a, i) => {
      const at: V3 = [Math.sin(a) * 0.72, h + 0.45 + i * 0.28, Math.cos(a) * 0.72]
      if (hi) b.crown(at, [1.1 - i * 0.07, 0.9, 1.1 - i * 0.07], 20, 1.05, p.leafB, c)
      else b.rock(0.95 - i * 0.08, { c, c2: p.leafC, p: at, jitter: 0.1, ao: 0.35 }, 0.14)
    })
  } else if (k === 4) {
    // cristal que flutua sobre a pedra
    b.rock(0.6, { c: p.rock, c2: p.rockTop, p: [0, 0.2, 0], s: [1.2, 0.6, 1.2] })
    b.bone(BONE.flutua, [0, 1.7, 0])
    b.cyl(0, 0.38, 1, 6, { c: '#dff4ff', glow: 1.3, p: [0, 2.2, 0] })
    b.cyl(0.38, 0, 0.8, 6, { c: '#9fd8ff', glow: 1.3, p: [0, 1.3, 0] })
  } else {
    // arco partido de mármore
    for (const s of [1, -1]) b.cyl(0.22, 0.27, s > 0 ? 3 : 2, 9, { c: p.rockTop, p: [s * 0.95, s > 0 ? 1.5 : 1, 0], surf: SURF.pedra })
    b.torus(0.95, 0.2, 10, { c: p.rockTop, p: [0, 3, 0], surf: SURF.pedra }, Math.PI * 0.55)
  }
}

function abismo(b: MeshBuilder, k: number, p: Pal, hi: boolean) {
  if (k <= 2) {
    // garras de pedra que saem do chão
    const n = 3 + k
    ring(n, (a, i) => {
      const h = 2.2 + ((i * 7 + k) % 4) * 0.6
      const X = Math.sin(a)
      const Z = Math.cos(a)
      b.tube([[X * 0.55, -0.1, Z * 0.55], [X * 0.8, h * 0.5, Z * 0.8], [X * 0.45, h, Z * 0.45]], [0.32, 0.2, 0.02], 5, { c: p.rock, c2: p.rockTop, ao: 0.4 })
    })
    b.ball(0.2, { c: '#b45cff', glow: 2.4, p: [0, 0.35, 0] }, 0)
  } else if (k <= 4) {
    // árvore sem folhas, de galhos em gancho
    const h = 2.8 + (k - 3) * 0.7
    b.tube([[0, 0, 0], [0.35, h * 0.45, 0], [-0.1, h, 0.1]], [0.36, 0.22, 0.1], 6, { c: p.trunk, ao: 0.4 })
    ring(5, (a, i) => {
      const y = h * (0.5 + i * 0.1)
      b.tube([[0.1, y, 0], [Math.sin(a) * 0.9, y + 0.5, Math.cos(a) * 0.9], [Math.sin(a) * 1.3, y + 0.25, Math.cos(a) * 1.3]], [0.1, 0.06, 0.02], 4, { c: p.trunk })
      if (hi) b.ball(0.08, { c: '#d79bff', glow: 2, p: [Math.sin(a) * 1.3, y + 0.16, Math.cos(a) * 1.3] }, 0)
    })
  } else {
    b.rock(0.5, { c: p.rock, c2: p.rockTop, p: [0, 0.2, 0] })
    ring(4, (a, i) => b.cyl(0, 0.18, 1 + (i % 2) * 0.5, 5, { c: '#9a4fe6', glow: 1.2, p: [Math.sin(a) * 0.3, 0.7, Math.cos(a) * 0.3], r: [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35] }))
  }
}

/* ------------------------------------------------------------------ travessias e pontos */

/** Placa que atravessa o rio: gelo, basalto ou luz. */
export function crossingGeo(kind: MapDef['riverKind'], len: number, width: number): BufferGeometry {
  const b = new MeshBuilder(true)
  const c = kind === 'gelo' ? ['#dff3fb', '#b9e2f2'] : kind === 'lava' ? ['#4a4242', '#5d5350'] : ['#f2b632', '#ffd25a']
  const nx = Math.round(width / 1.6)
  const nz = Math.round(len / 1.8)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = (i + 0.5) * (width / nx) - width / 2 + Math.sin(i * 5 + j * 3) * 0.14
    const z = (j + 0.5) * (len / nz) - len / 2 + Math.cos(i * 3 + j * 7) * 0.14
    b.cyl(0.78 + Math.sin(i * 7 + j) * 0.12, 0.92, 0.34, 6, { c: c[(i + j) % 2]!, p: [x, -0.2 + Math.sin(i * 3 + j * 5) * 0.04, z], r: [0, i + j, 0], jitter: 0.06, glow: kind === 'nuvem' ? 0.75 : kind === 'lava' && (i * 3 + j) % 5 === 0 ? 0.25 : 0 })
  }
  return b.build()
}

/** Vigas quebradas que sobram quando a ponte cai. */
export function brokenBridgeGeo(len: number, width: number): BufferGeometry {
  const b = new MeshBuilder(true)
  b.reg(SURF.madeira, WOOD, WOOD2)
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) b.box(width * 0.9 - i * 0.7, 0.16, 0.5, { c: i % 2 ? WOOD : WOOD2, p: [Math.sin(i * 3) * 0.3, 0.1 - i * 0.24, s * (len / 2 - 0.5 - i * 0.55)], r: [s * 0.28, Math.sin(i * 5) * 0.12, 0] })
    for (const x of [1, -1]) b.cyl(0.13, 0.16, 1.7, 6, { c: WOOD2, p: [x * width * 0.46, 0.5, s * (len / 2 - 0.6)], r: [0, 0, x * 0.14] })
  }
  for (let i = 0; i < 5; i++) b.box(0.22, 0.12, 2, { c: WOOD, p: [Math.sin(i * 2.3) * width * 0.4, -0.55, Math.cos(i * 1.7) * 2.4], r: [0.1, i * 1.3, 0.1] })
  return b.build()
}

const house = (b: MeshBuilder, p: V3, r: number, roof: string, s = 1) => {
  b.push(p, [0, r, 0], s)
  b.box(2.2, 1.5, 1.8, { c: '#d8c8a4', p: [0, 0.75, 0], surf: SURF.pedra })
  for (const x of [-1.08, 0, 1.08]) b.box(0.13, 1.5, 1.86, { c: WOOD2, p: [x, 0.75, 0] })
  b.box(0.55, 1, 0.1, { c: WOOD2, p: [0.45, 0.5, 0.92] })
  b.box(0.4, 0.4, 0.1, { c: '#ffcf73', glow: 0.8, p: [-0.5, 0.9, 0.92] })
  b.push([0, 1.5, 0])
  b.gable(2.6, 1.15, 2.3, { c: roof, ao: 0.2, surf: SURF.palha })
  b.pop()
  b.box(0.34, 0.9, 0.34, { c: STONE, p: [-0.7, 2.3, -0.4] })
  b.pop()
}

/** Pontos de exploração da versão 2.0. `ally` é a aparência depois de tomado. */
export function landPoi(kind: PoiKind, ally = false): BufferGeometry | null {
  const b = new MeshBuilder(true)
  b.reg(SURF.madeira, WOOD, WOOD2).reg(SURF.pedra, STONE, LIGHT, '#c9c2ae', '#97958c').reg(SURF.pano, '#a3202c', '#2f55b0')
  switch (kind) {
    case 'vila':
      house(b, [-2.6, 0, -1.4], 0.5, '#b39a5c')
      house(b, [2.4, 0, -2], -0.5, '#a5573a', 0.9)
      house(b, [0.2, 0, -4.2], 0.05, '#b39a5c', 1.05)
      // poço
      b.cyl(0.62, 0.66, 0.6, 10, { c: STONE, p: [0.2, 0.3, 1.2] })
      b.cyl(0.48, 0.48, 0.04, 10, { c: '#2c5f72', p: [0.2, 0.56, 1.2] })
      for (const s of [1, -1]) b.box(0.1, 1.3, 0.1, { c: WOOD, p: [0.2 + s * 0.55, 1, 1.2] })
      b.push([0.2, 1.6, 1.2]); roofed(b, 1, 0.45, 0.6, '#a5573a'); b.pop()
      for (let i = 0; i < 6; i++) b.box(0.08, 0.7, 0.08, { c: WOOD, p: [-4.4 + i * 0.55, 0.35, 1.9] })
      b.box(3, 0.08, 0.06, { c: WOOD, p: [-3, 0.5, 1.9] })
      if (ally) flag(b, [3.8, 0, 1], 3.2)
      break
    case 'forja':
      b.box(3.4, 0.24, 2.8, { c: STONE, p: [0, 0.12, 0] })
      for (const [x, z] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]] as const) b.box(0.2, 2.4, 0.2, { c: WOOD, p: [x, 1.3, z] })
      b.push([0, 2.45, 0], [0, 0, 0.06]); roofed(b, 3.5, 1, 2.8, '#5f4a38'); b.pop()
      b.box(1.3, 1.3, 1, { c: '#74726c', p: [-0.8, 0.85, -0.8], surf: SURF.pedra })
      b.box(0.8, 0.5, 0.1, { c: '#ff7a2e', glow: 2, p: [-0.8, 0.85, -0.28] })
      b.cyl(0.24, 0.34, 2.2, 7, { c: '#74726c', p: [-0.8, 2.4, -0.9], surf: SURF.pedra })
      b.cyl(0.2, 0.26, 0.5, 7, { c: WOOD2, p: [0.7, 0.5, 0.4] })
      b.box(0.9, 0.2, 0.34, { c: '#4c5058', metal: 0.8, p: [0.7, 0.86, 0.4] })
      b.cyl(0, 0.13, 0.4, 6, { c: '#4c5058', metal: 0.8, p: [1.3, 0.88, 0.4], r: [0, 0, -1.57] })
      break
    case 'altar':
      for (let i = 0; i < 2; i++) b.cyl(2.3 - i * 0.6, 2.45 - i * 0.6, 0.26, 8, { c: i ? '#4a4450' : '#3b3640', p: [0, 0.13 + i * 0.26, 0], surf: SURF.pedra })
      b.box(1.7, 0.9, 0.9, { c: '#4f4756', p: [0, 0.95, 0], surf: SURF.pedra })
      b.box(1.9, 0.14, 1.05, { c: '#5d5466', p: [0, 1.45, 0], surf: SURF.pedra })
      b.box(0.5, 0.03, 0.6, { c: '#a01828', glow: 0.6, p: [0, 1.53, 0] })
      ring(5, (a) => {
        b.tube([[Math.sin(a) * 2, 0.4, Math.cos(a) * 2], [Math.sin(a) * 2.3, 1.4, Math.cos(a) * 2.3], [Math.sin(a) * 1.9, 2.3, Math.cos(a) * 1.9]], [0.2, 0.14, 0.02], 5, { c: '#3b3640' })
      })
      for (const x of [-0.72, 0.72]) flame(b, [x, 1.52, 0], 0.1, '#e2304a', '#ff9aa8')
      break
    case 'observatorio':
      b.cyl(1.7, 1.95, 3.2, 12, { c: STONE, p: [0, 1.6, 0], jitter: 0.06, ao: 0.3 })
      b.cyl(1.95, 1.9, 0.3, 12, { c: LIGHT, p: [0, 3.3, 0] })
      b.push([0, 3.4, 0]); b.dome(1.65, 1.5, { c: ally ? '#3f7f9c' : '#6d6a5c', metal: 0.5 }); b.pop()
      b.cyl(0.24, 0.32, 2.5, 9, { c: '#c79a45', metal: 0.8, p: [0.35, 4.9, 0.9], r: [0.9, 0, 0] })
      b.cyl(0.34, 0.34, 0.16, 9, { c: '#e8c470', metal: 0.8, p: [0.35, 5.65, 1.85], r: [0.9, 0, 0] })
      b.box(0.8, 1.4, 0.2, { c: WOOD2, p: [0, 0.7, 1.84] })
      ring(3, a => b.box(0.3, 0.6, 0.14, { c: '#ffcf73', glow: ally ? 1 : 0.1, p: [Math.sin(a) * 1.78, 2.2, Math.cos(a) * 1.78], r: [0, a, 0] }), 1)
      if (!ally) for (let i = 0; i < 5; i++) b.rock(0.34, { c: STONE, p: [2.1 + Math.sin(i * 2) * 0.5, 0.15, Math.cos(i * 2) * 1.4] })
      break
    case 'templo':
      for (let i = 0; i < 3; i++) b.box(6 - i * 0.6, 0.24, 4.6 - i * 0.6, { c: i % 2 ? '#c9c2ae' : LIGHT, p: [0, 0.12 + i * 0.24, 0] })
      for (const z of [-1.5, 1.5]) for (const x of [-2.1, -0.7, 0.7, 2.1]) {
        const h = x === 2.1 && z > 0 ? 1.3 : 2.6
        b.cyl(0.22, 0.27, h, 9, { c: '#c9c2ae', p: [x, 0.72 + h / 2, z] })
        if (h > 2) b.box(0.62, 0.18, 0.62, { c: LIGHT, p: [x, 3.4, z] })
      }
      b.box(4.4, 0.3, 3.9, { c: '#c9c2ae', p: [-0.4, 3.62, 0] })
      b.push([-0.4, 3.77, 0]); roofed(b, 4.1, 1, 3.6, '#b5553c'); b.pop()
      b.cyl(0.34, 0.42, 0.7, 8, { c: LIGHT, p: [0, 1.05, 0] })
      flame(b, [0, 1.4, 0], 0.24, '#ffd76a', '#fff3c0')
      break
    case 'cemiterio':
      for (let i = 0; i < 9; i++) {
        const x = -2.4 + (i % 3) * 2.2 + Math.sin(i * 3) * 0.3
        const z = -2 + Math.floor(i / 3) * 1.9
        b.push([x, 0, z], [Math.sin(i * 5) * 0.14, Math.sin(i) * 0.2, Math.cos(i * 4) * 0.12])
        if (i % 4 === 1) { b.box(0.16, 1.2, 0.14, { c: STONE, p: [0, 0.6, 0] }); b.box(0.7, 0.16, 0.14, { c: STONE, p: [0, 0.85, 0] }) }
        else { b.box(0.62, 0.7, 0.16, { c: i % 2 ? STONE : '#97958c', p: [0, 0.35, 0] }); b.cyl(0.31, 0.31, 0.16, 10, { c: i % 2 ? STONE : '#97958c', p: [0, 0.7, 0], r: [1.571, 0, 0] }) }
        b.rock(0.5, { c: '#5a4a36', p: [0, 0.02, 0.75], s: [0.8, 0.28, 1.3] })
        b.pop()
      }
      b.box(1.9, 1.8, 1.7, { c: STONE, p: [3.3, 0.9, -2.6] })
      b.push([3.3, 1.8, -2.6]); roofed(b, 1.7, 0.8, 1.5, '#55525c'); b.pop()
      b.box(0.7, 1.2, 0.1, { c: ally ? '#ffe9a8' : '#3fe08a', glow: ally ? 0.9 : 0.5, p: [3.3, 0.6, -1.72] })
      for (let i = 0; i < 11; i++) if (i !== 5) b.cyl(0.02, 0.04, 1, 4, { c: '#2c2d33', metal: 0.6, p: [-3.4 + i * 0.68, 0.5, 3.2] })
      b.box(6.8, 0.05, 0.05, { c: '#2c2d33', metal: 0.6, p: [0, 0.8, 3.2] })
      break
    case 'caverna':
      b.rock(3, { c: '#5f5c56', c2: '#827f75', p: [0, 0.9, -2], s: [1.35, 1, 1], ao: 0.4 })
      b.rock(1.7, { c: '#6a675f', p: [-3, 0.6, -0.3], ao: 0.4 })
      b.rock(1.5, { c: '#6a675f', p: [2.9, 0.5, -0.1], ao: 0.4 })
      b.push([0, 0, 0.55]); b.dome(1.35, 1.57, { c: '#0c0908' }); b.pop()
      ring(5, (a, i) => b.cyl(0.18, 0, 0.7, 5, { c: '#827f75', p: [-1 + i * 0.5, 1.5 - Math.abs(i - 2) * 0.24, 1.5], r: [0.1, 0, 0] }))
      torch(b, [-1.9, 1.3, 1.2], 1.3)
      torch(b, [1.9, 1.3, 1.2], 1.3)
      for (let i = 0; i < 5; i++) b.cyl(0.04, 0.05, 0.5, 4, { c: '#e0d8c0', p: [Math.sin(i * 2) * 1.4, 0.05, 2.1 + Math.cos(i * 3) * 0.5], r: [1.57, i, 0] })
      break
    case 'ninho':
      b.rock(2, { c: '#6b6455', c2: '#87806c', p: [0, 0.5, -1.4], s: [1.4, 0.9, 1], ao: 0.4 })
      b.push([0, 0, 0.1]); b.dome(0.95, 1.57, { c: '#120d09' }); b.pop()
      ring(12, (a, i) => b.cyl(0.05, 0.09, 1.1, 5, { c: i % 2 ? WOOD : WOOD2, p: [Math.sin(a) * 1.5, 0.14, 2 + Math.cos(a) * 1.1], r: [1.3, a + 1.2, 0.2] }))
      ring(7, a => b.cyl(0.05, 0.06, 0.6, 4, { c: '#e0d8c0', p: [Math.sin(a * 2) * 2.4, 0.06, 1 + Math.cos(a) * 1.8], r: [1.57, a, 0] }))
      for (const x of [-2.3, 2.3]) b.rock(0.8, { c: '#6b6455', p: [x, 0.3, 0.4] })
      break
    case 'portal':
      b.cyl(2.6, 2.8, 0.3, 12, { c: '#4a4450', p: [0, 0.15, 0], surf: SURF.pedra })
      b.push([0, 2.5, 0])
      b.torus(1.85, 0.32, 18, { c: '#5d5466', surf: SURF.pedra })
      b.pop()
      b.bone(BONE.giro, [0, 2.5, 0])
      b.cyl(1.62, 1.62, 0.06, 18, { c: ally ? '#2f5fe0' : '#c01f2a', c2: ally ? '#6f9dff' : '#ff6a3a', glow: 0.7, p: [0, 2.5, 0], r: [1.571, 0, 0] })
      b.bone(BONE.corpo)
      ring(6, (a) => b.ball(0.16, { c: ally ? '#a8c6ff' : '#ff8a5a', glow: 2, p: [Math.sin(a) * 1.85, 2.5 + Math.cos(a) * 1.85, 0.34] }, 0))
      for (const x of [-2.1, 2.1]) b.box(0.6, 1.2, 0.9, { c: '#4a4450', p: [x, 0.8, 0], surf: SURF.pedra })
      break
    case 'fortaleza': {
      const cloth = ally ? '#2f55b0' : '#a3202c'
      for (const [x, z] of [[-3.6, -3.4], [3.6, -3.4], [-3.6, 2.6], [3.6, 2.6]] as const) {
        b.cyl(1, 1.2, 4, 10, { c: STONE, p: [x, 2, z], ao: 0.35, jitter: 0.06 })
        ring(7, a => b.box(0.34, 0.5, 0.34, { c: LIGHT, p: [x + Math.sin(a) * 0.95, 4.2, z + Math.cos(a) * 0.95], r: [0, a, 0] }))
        torch(b, [x, 2.6, z + 1.25], 1.2)
      }
      for (const z of [-3.4]) b.box(5.4, 2.7, 0.7, { c: '#97958c', p: [0, 1.35, z] })
      for (const x of [-3.6, 3.6]) b.box(0.7, 2.7, 4.2, { c: '#97958c', p: [x, 1.35, -0.4] })
      for (const x of [-2, 2]) b.box(1.7, 2.7, 0.7, { c: '#97958c', p: [x, 1.35, 2.6] })
      b.box(2.4, 0.6, 0.8, { c: LIGHT, p: [0, 2.9, 2.6] })
      for (let i = 0; i < 6; i++) b.box(0.4, 0.4, 0.4, { c: LIGHT, p: [-2.3 + i * 0.92, 2.9, -3.4] })
      b.box(2.6, 3.6, 2.2, { c: STONE, p: [0, 1.8, -1.5] })
      b.push([0, 3.6, -1.5]); roofed(b, 2.5, 1.4, 2.1, ally ? '#2f4f8f' : '#7a2436'); b.pop()
      for (const x of [-1, 1]) b.push([x * 1.7, 2.4, 2.98]).cloth(0.9, 1.5, 2, 4, { c: cloth, p: [-0.45, 0, 0] }).pop()
      flag(b, [0, 4.6, -1.5], 2.2, cloth, 1.5, 0.85)
      break
    }
    case 'fogueira':
      ring(8, a => b.rock(0.26, { c: '#76746c', p: [Math.sin(a) * 0.95, 0.1, Math.cos(a) * 0.95] }))
      if (ally) campfire(b, [0, 0, 0], 2)
      else for (let i = 0; i < 4; i++) b.cyl(0.11, 0.13, 1.3, 6, { c: WOOD2, p: [0, 0.16 + i * 0.1, 0], r: [1.57, i * 0.8, 0] })
      for (const a of [0.8, 2.6, 4.6]) b.cyl(0.24, 0.24, 1.5, 7, { c: WOOD, p: [Math.sin(a) * 2, 0.22, Math.cos(a) * 2], r: [0, a + 1.57, 1.57] })
      break
    case 'oasis':
      b.cyl(3, 3.3, 0.14, 18, { c: '#c9ab6a', p: [0, 0.05, 0] })
      b.cyl(2.5, 2.5, 0.06, 18, { c: '#2f9fb0', glow: 0.25, metal: 0.5, p: [0, 0.14, 0] })
      for (const [x, z, h] of [[-2.9, -1, 4], [2.6, -1.9, 4.8], [1, 2.9, 3.6]] as const) {
        b.tube([[x, 0, z], [x + 0.3, h * 0.5, z], [x + 0.8, h, z]], [0.24, 0.17, 0.13], 6, { c: '#7c5b3a' })
        ring(7, (a) => b.tube([[x + 0.8, h, z], [x + 0.8 + Math.sin(a) * 1, h + 0.35, z + Math.cos(a) * 1], [x + 0.8 + Math.sin(a) * 1.9, h - 0.5, z + Math.cos(a) * 1.9]], [0.1, 0.16, 0.03], 4, { c: '#5f8048', c2: '#7c9a50' }))
      }
      ring(9, (a, i) => i % 3 && b.cyl(0.02, 0.05, 0.9, 4, { c: '#5f8048', p: [Math.sin(a) * 2.7, 0.45, Math.cos(a) * 2.7] }))
      break
    case 'tumba':
      for (let i = 0; i < 5; i++) b.box(6 - i * 1.15, 0.8, 6 - i * 1.15, { c: i % 2 ? '#cfa86a' : '#dcb97c', p: [0, 0.4 + i * 0.8, -0.8], surf: SURF.pedra, ao: 0.2 })
      b.cyl(0, 0.75, 0.9, 4, { c: '#e8c04a', metal: 0.9, glow: 0.3, p: [0, 4.45, -0.8], r: [0, 0.785, 0] })
      b.box(1.5, 1.8, 1.2, { c: '#cfa86a', p: [0, 0.9, 2.3], surf: SURF.pedra })
      b.box(0.8, 1.3, 0.1, { c: '#120d09', p: [0, 0.65, 2.92] })
      for (const x of [-1.5, 1.5]) { b.box(0.5, 2.1, 0.5, { c: '#dcb97c', p: [x, 1.05, 2.8], surf: SURF.pedra }); b.cyl(0, 0.36, 0.5, 4, { c: '#e8c04a', metal: 0.8, p: [x, 2.35, 2.8], r: [0, 0.785, 0] }) }
      break
    default: return null
  }
  return b.build()
}

/** Fenda: rasgo vertical em brasa, com borda escura, pedras arrancadas do chão e lascas no ar. */
export function riftGeo(): BufferGeometry {
  const b = new MeshBuilder(true)
  const edge = (k: number, o: number): [number, number][] => {
    const w = [0.25, 0.8, 1.15, 0.85, 1.2, 0.7, 0.9, 0.35]
    const l = w.map((v, i): [number, number] => [-(v * k + (i % 2) * o), 0.1 + i * 0.62 * (0.9 + k * 0.1)])
    const r = w.map((v, i): [number, number] => [(w[(i + 3) % 8]! * 0.3 + v * 0.7) * k + ((i + 1) % 2) * o, 0.1 + i * 0.62 * (0.9 + k * 0.1)])
    return [...l, [0.1, 5.2 * (0.9 + k * 0.1)], ...r.reverse()]
  }
  for (const r of [0, Math.PI / 2]) {
    b.plate(edge(1.3, 0.12), 0.1, { c: '#2a0d1c', r: [0, r, 0] })
    b.plate(edge(1, 0.08), 0.16, { c: '#ff2f6a', glow: 2, r: [0, r, 0] })
    b.plate(edge(0.55, 0.05), 0.22, { c: '#ffd0e0', glow: 3, r: [0, r, 0] })
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698
    b.rock(0.45 + (i % 3) * 0.2, { c: '#3a2f38', c2: '#5c4a58', p: [Math.sin(a) * 2.5, 0.15, Math.cos(a) * 2.5], s: [1, 1.3, 0.8], r: [Math.cos(a) * 0.4, a, -Math.sin(a) * 0.4] })
    // rachaduras em brasa saindo do centro
    b.box(0.16, 0.06, 1.7 + (i % 2) * 0.9, { c: '#ff2f6a', glow: 1.8, p: [Math.sin(a + 0.35) * 2, 0.1, Math.cos(a + 0.35) * 2], r: [0, a + 0.35, 0] })
  }
  b.bone(BONE.giro, [0, 2.4, 0])
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898
    b.rock(0.16 + (i % 3) * 0.08, { c: '#4a3a46', c2: '#8a6a7c', p: [Math.sin(a) * 1.9, 1.1 + (i * 0.53) % 3, Math.cos(a) * 1.9] })
  }
  return b.build()
}
