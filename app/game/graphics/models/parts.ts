import { SURF } from '../materials'
import { BONE, type MeshBuilder, registerSurfaces } from '../MeshBuilder'

/* Peças de obra comuns às construções, às fortalezas e aos lugares do mapa. */
export type V3 = [number, number, number]
export const WOOD = '#7d5835'
export const WOOD2 = '#5a3e26'
export const PLANK = '#96704a'
export const STONE = '#8d8b84'
export const STONE2 = '#74726c'
export const STONE3 = '#a6a49b'
export const ROOF_B = '#2f4f8f'
export const ROOF_R = '#8a4a2e'
export const THATCH = '#b39a5c'
export const GOLD = '#d1a848'
export const BLUE = '#2f55b0'
export const DARK = '#2a211a'
const IRON = '#4a4a50'
const ROPE = '#c9b68a'
const PLASTER = '#d9c9a2'

registerSurfaces(SURF.madeira, WOOD, WOOD2, PLANK)
registerSurfaces(SURF.pedra, STONE, STONE2, STONE3, '#b9b6aa', '#a19f97', '#9b978b', '#b3b0a5', '#e2dccb', '#d0cabb', '#9c9a92', '#9f9d95', '#b6b3a8')
registerSurfaces(SURF.telha, ROOF_B, ROOF_R, '#7a2436', '#5b3a8c', '#5f8f97', '#4d74b8')
registerSurfaces(SURF.palha, THATCH)
registerSurfaces(SURF.pano, BLUE, '#d8c79e', '#4a6bb0', '#c9b487')

/** pontos de um círculo: x, z, ângulo e índice */
export const around = (n: number, f: (x: number, z: number, a: number, i: number) => void, r = 1, off = 0) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + off
    f(Math.sin(a) * r, Math.cos(a) * r, a, i)
  }
}
/** as quatro faces de um quadrado: `at(distância ao centro, altura, desvio lateral)` e o giro que encara para fora */
export const faces = (f: (at: (r: number, y: number, o?: number) => V3, r: V3, i: number) => void) => {
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    f((r, y, o = 0) => [Math.sin(a) * r + Math.cos(a) * o, y, Math.cos(a) * r - Math.sin(a) * o], [0, a, 0], i)
  }
}

export function flag(b: MeshBuilder, p: V3, h = 1.8, c = BLUE, w = 0.95, hh = 0.55) {
  b.bone(BONE.corpo)
  b.cyl(0.03, 0.04, h, 5, { c: WOOD2, p: [p[0], p[1] + h / 2, p[2]] })
  b.ball(0.06, { c: GOLD, metal: 0.9, p: [p[0], p[1] + h, p[2]] }, 0)
  b.bone(BONE.bandeira, [p[0], p[1] + h - 0.08, p[2]])
  b.cloth(w, hh, 5, 2, { c, ao: 0.1, p: [p[0] + 0.03, p[1] + h - 0.1, p[2]] })
  b.cloth(w * 0.9, hh * 0.18, 5, 1, { c: GOLD, ao: 0, p: [p[0] + 0.03, p[1] + h - 0.1 - hh * 0.42, p[2] + 0.012] })
  b.bone(BONE.corpo)
}

export function flame(b: MeshBuilder, p: V3, r: number, c = '#ff8a22', c2 = '#ffbf4a') {
  b.fire(p, r * 1.7, r * 4.7, c, c2)
  b.bone(BONE.corpo)
}

export function torch(b: MeshBuilder, p: V3, s = 1) {
  b.cyl(0.05 * s, 0.035 * s, 0.45 * s, 5, { c: WOOD2, p })
  b.cyl(0.09 * s, 0.05 * s, 0.1 * s, 6, { c: '#4a4744', metal: 0.7, p: [p[0], p[1] + 0.24 * s, p[2]] })
  flame(b, [p[0], p[1] + 0.27 * s, p[2]], 0.14 * s)
}

export function campfire(b: MeshBuilder, p: V3, s = 1) {
  for (let i = 0; i < 7; i++) b.rock(0.13 * s, { c: STONE2, p: [p[0] + Math.sin(i * 0.9) * 0.42 * s, p[1] + 0.06, p[2] + Math.cos(i * 0.9) * 0.42 * s] })
  for (let i = 0; i < 3; i++) b.cyl(0.05 * s, 0.05 * s, 0.7 * s, 5, { c: WOOD2, p: [p[0], p[1] + 0.12, p[2]], r: [1.35, i * 1.05, 0] })
  flame(b, [p[0], p[1] + 0.1, p[2]], 0.2 * s)
}

/* ------------------------------------------------------------------ vãos */

/** Contorno em ogiva, da base ao topo. */
const ogive = (w: number, h: number, rise = 0.42): [number, number][] => {
  const r = Math.min(h * 0.5, w * (0.5 + rise))
  return [[-w / 2, 0], [w / 2, 0], [w / 2, h - r], [w * 0.36, h - r * 0.42], [0, h], [-w * 0.36, h - r * 0.42], [-w / 2, h - r]]
}
/** Vão em ogiva preenchido; a origem é o meio da soleira. */
export const arch = (b: MeshBuilder, p: V3, r: V3, w: number, h: number, d: number, o: { c: string; glow?: number; metal?: number; ao?: number }) => b.plate(ogive(w, h), d, { ...o, p, r })

/** cor das janelas acesas: a Fortaleza Sombria troca enquanto se constrói */
export const lit = { window: '#ffcf73' }
export function windowLit(b: MeshBuilder, p: V3, r: V3 = [0, 0, 0], w = 0.32, h = 0.46) {
  b.push(p, r)
  b.brick(w + 0.12, h + 0.12, 0.08, { c: WOOD2 })
  b.brick(w, h, 0.1, { c: lit.window, glow: 0.8, ao: 0 })
  b.brick(0.05, h, 0.12, { c: WOOD2 })
  if (b.hi) b.brick(w + 0.24, 0.08, 0.2, { c: WOOD2, p: [0, -h / 2 - 0.06, 0.03] })
  b.pop()
}
/** Janela em ogiva com moldura de pedra, para paredes de castelo; a origem é o meio dela. */
export function windowArch(b: MeshBuilder, p: V3, r: V3 = [0, 0, 0], w = 0.32, h = 0.7, frame = STONE2) {
  b.push(p, r)
  arch(b, [0, -h / 2 - 0.08, 0], [0, 0, 0], w + 0.2, h + 0.22, 0.1, { c: frame })
  arch(b, [0, -h / 2, 0.02], [0, 0, 0], w, h, 0.12, { c: lit.window, glow: 0.8, ao: 0 })
  b.brick(0.045, h * 0.9, 0.15, { c: WOOD2, p: [0, -h * 0.05, 0.02] })
  if (b.hi) b.brick(w + 0.3, 0.1, 0.26, { c: frame, p: [0, -h / 2 - 0.1, 0.05] })
  b.pop()
}

export function door(b: MeshBuilder, p: V3, r: V3 = [0, 0, 0], w = 0.9, h = 1.4) {
  b.push(p, r)
  arch(b, [0, 0, 0], [0, 0, 0], w + 0.3, h + 0.2, 0.14, { c: STONE2 })
  arch(b, [0, 0, 0.03], [0, 0, 0], w, h, 0.16, { c: WOOD2 })
  if (b.hi) {
    for (const y of [0.22, 0.55]) b.brick(w * 0.96, 0.07, 0.2, { c: IRON, metal: 0.7, p: [0, h * y, 0.03] })
    b.ball(0.05, { c: GOLD, metal: 0.9, p: [w * 0.28, h * 0.4, 0.15] }, 0)
    b.brick(w + 0.36, 0.1, 0.34, { c: STONE2, p: [0, 0.03, 0.1] })
  }
  b.pop()
}

/* ------------------------------------------------------------------ alvenaria */

/** Ameias em volta de um quadrado, com capa. */
export function battlements(b: MeshBuilder, w: number, y: number, n: number, c: string, s = 0.34) {
  for (let i = 0; i < n; i++) {
    const t = -w / 2 + (w * (i + 0.5)) / n
    for (const [x, z] of [[t, w / 2], [t, -w / 2], [w / 2, t], [-w / 2, t]] as const) {
      b.brick(s, 0.42, s, { c, p: [x, y + 0.2, z], ao: 0.1 })
      if (b.hi) b.brick(s + 0.08, 0.07, s + 0.08, { c: STONE2, p: [x, y + 0.43, z] })
    }
  }
}

/** Mísulas: os blocos que seguram o passadiço e fazem a sombra embaixo dele. */
export function corbels(b: MeshBuilder, w: number, y: number, n: number, c: string, h = 0.34) {
  if (!b.hi) return
  faces((at, r) => { for (let i = 0; i < n; i++) b.brick(0.17, h, 0.24, { c, p: at(w / 2 + 0.1, y - h / 2, -w / 2 + (w * (i + 0.5)) / n), r, ao: 0.45 }) })
}

/** Cunhais: pedras alternadas que marcam as quinas. */
export function quoins(b: MeshBuilder, w: number, y0: number, y1: number, c: string, s = 0.3) {
  if (!b.hi) return
  const n = Math.max(2, Math.round((y1 - y0) / (s * 1.25)))
  for (let i = 0; i < n; i++) for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const long = (i + (x === z ? 0 : 1)) % 2
    b.brick(long ? s * 1.7 : s, s * 0.92, long ? s : s * 1.7, { c, p: [x * (w / 2 - (long ? s * 0.85 : s * 0.5) + 0.05), y0 + ((i + 0.5) * (y1 - y0)) / n, z * (w / 2 - (long ? s * 0.5 : s * 0.85) + 0.05)], jitter: 0.1 })
  }
}

export function stones(b: MeshBuilder, w: number, y0: number, y1: number, n: number, c: string) {
  if (!b.hi) return
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * 2.7) % 4
    const t = ((i * 0.618) % 1 - 0.5) * w * 0.72
    const y = y0 + ((i * 0.377) % 1) * (y1 - y0)
    const s: V3 = a < 2 ? [0.42, 0.2, 0.06] : [0.06, 0.2, 0.42]
    b.brick(s[0], s[1], s[2], { c, p: a < 2 ? [t, y, (a ? 1 : -1) * w * 0.5] : [(a === 2 ? 1 : -1) * w * 0.5, y, t] })
  }
}

export function roundTower(b: MeshBuilder, p: V3, r: number, h: number, c: string, roof: string | null, glow = true) {
  b.push(p)
  // pé inclinado, corpo, cinta e coroamento em balanço
  b.cyl(r * 1.06, r * 1.42, h * 0.17, 12, { c: STONE2, p: [0, h * 0.085, 0], ao: 0.35 })
  b.cyl(r, r * 1.1, h, 12, { c, p: [0, h / 2, 0], ao: 0.34, jitter: 0.06 })
  if (b.hi) {
    b.cyl(r * 1.12, r * 1.12, 0.13, 12, { c: STONE2, p: [0, h * 0.58, 0] })
    around(10, (x, z, a) => b.brick(r * 0.2, 0.3, r * 0.3, { c: STONE2, p: [x, h - 0.16, z], r: [0, a, 0], ao: 0.45 }), r * 1.08)
  }
  b.cyl(r * 1.28, r * 1.2, 0.26, 12, { c: STONE2, p: [0, h + 0.12, 0] })
  around(8, (x, z, a) => b.brick(r * 0.46, 0.44, 0.24, { c, p: [x, h + 0.44, z], r: [0, a, 0] }), r * 1.14)
  if (roof) {
    b.cyl(r * 0.88, r * 0.88, 0.8, 10, { c, p: [0, h + 0.6, 0] })
    b.spire(12, r * 1.42, r * 2.15, { c: roof, p: [0, h + 0.88, 0] }, 0.34, r > 0.8 ? 5 : 4)
    b.cyl(0.03, 0.06, 0.34, 6, { c: GOLD, metal: 0.95, p: [0, h + 1.05 + r * 2.1, 0] })
    b.ball(0.11, { c: GOLD, metal: 0.95, p: [0, h + 1.2 + r * 2.1, 0] }, 0)
  }
  if (glow) for (let i = 0; i < 3; i++) windowArch(b, [Math.sin(i * 2.1) * r * 1.03, h * (0.4 + i * 0.16), Math.cos(i * 2.1) * r * 1.03], [0, i * 2.1, 0], 0.2, 0.5)
  b.pop()
}

/* ------------------------------------------------------------------ telhado de duas águas e casas */

/** Água inclinada entre dois pontos do perfil (x, y), com `d` de comprimento. */
const slope = (b: MeshBuilder, a: [number, number], e: [number, number], d: number, th: number, c: string, z = 0) =>
  b.box(Math.hypot(e[0] - a[0], e[1] - a[1]), th, d, { c, p: [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2, z], r: [0, 0, Math.atan2(e[1] - a[1], e[0] - a[0])], jitter: 0.06, ao: 0 })

/** Telhado de duas águas sobre uma parede de largura `w`: beiral aberto, tábuas na empena e cumeeira. Cumeeira em Z. */
export function saddle(b: MeshBuilder, w: number, h: number, d: number, c: string, over = 0.36) {
  const th = c === THATCH ? 0.24 : 0.13
  const k = w / 2
  const len = d + over * 1.5
  for (const s of [1, -1]) {
    const top: [number, number] = [0.02 * s, h + th * 0.55]
    const mid: [number, number] = [k * 0.8 * s, h * 0.2 + th * 0.6]
    const end: [number, number] = [(k + over) * s, -over * 0.42]
    slope(b, top, mid, len, th, c)
    slope(b, [mid[0] - 0.05 * s, mid[1] + 0.03], end, len + 0.04, th, c)
    if (b.hi) for (const z of [1, -1]) {
      slope(b, [top[0], top[1] - 0.02], mid, 0.1, th + 0.14, WOOD2, (len / 2 + 0.01) * z)
      slope(b, mid, end, 0.1, th + 0.14, WOOD2, (len / 2 + 0.03) * z)
    }
  }
  b.box(0.24, 0.17, len + 0.16, { c: c === THATCH ? '#8f7840' : WOOD2, p: [0, h + th + 0.06, 0] })
}

export function house(b: MeshBuilder, p: V3, r: number, w: number, d: number, h: number, roof: string, stone = false) {
  const wall = stone ? STONE : PLASTER
  const H = h + 0.2
  const rise = w * 0.62
  b.push(p, [0, r, 0])
  // alicerce que sai da parede, para a casa nascer do chão
  b.box(w + 0.3, 0.3, d + 0.3, { c: STONE2, p: [0, 0.13, 0], ao: 0.4 })
  b.box(w + 0.14, 0.34, d + 0.14, { c: stone ? STONE2 : STONE, p: [0, 0.4, 0] })
  b.box(w, h, d, { c: wall, p: [0, h / 2 + 0.2, 0], ao: 0.34 })
  b.gable(w, rise, d, { c: wall, p: [0, H, 0], ao: 0 })
  if (stone) quoins(b, w, 0.5, H, STONE3, 0.26)
  else {
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.brick(0.17, h, 0.17, { c: WOOD2, p: [(x * w) / 2, h / 2 + 0.2, (z * d) / 2] })
    if (b.hi) for (const z of [-1, 1]) {
      // enxaimel: travessas, escoras e montante da empena
      for (const y of [H - 0.06, h * 0.56 + 0.2]) b.brick(w, 0.13, 0.1, { c: WOOD2, p: [0, y, (z * d) / 2] })
      for (const s of [1, -1]) b.beam([w * 0.46 * s, h * 0.56 + 0.24, (z * d) / 2], [w * 0.24 * s, H - 0.1, (z * d) / 2], 0.055, { c: WOOD2 }, 0.055, 4)
      b.brick(0.13, rise * 0.8, 0.1, { c: WOOD2, p: [0, H + rise * 0.4, (z * d) / 2] })
      for (const s of [1, -1]) b.beam([w * 0.3 * s, H + 0.02, (z * d) / 2], [0, H + rise * 0.5, (z * d) / 2], 0.05, { c: WOOD2 }, 0.05, 4)
    }
  }
  b.push([0, H, 0])
  saddle(b, w, rise, d, roof, Math.min(0.42, w * 0.13))
  b.pop()
  door(b, [0, 0.14, d / 2 + 0.02], [0, 0, 0], Math.min(0.9, w * 0.3), Math.min(1.35, h * 0.72))
  for (const s of [1, -1]) {
    windowLit(b, [(w / 2 + 0.02) * s, h * 0.6 + 0.24, 0], [0, (Math.PI / 2) * s, 0], 0.36, 0.5)
    // venezianas
    if (b.hi) for (const z of [1, -1]) b.brick(0.06, 0.56, 0.2, { c: PLANK, p: [(w / 2 + 0.05) * s, h * 0.6 + 0.24, 0.36 * z] })
  }
  if (w > 3) for (const s of [1, -1]) windowLit(b, [w * 0.33 * s, h * 0.6 + 0.2, d / 2 + 0.02], [0, 0, 0], 0.34, 0.46)
  b.pop()
}

export function chimney(b: MeshBuilder, p: V3, h = 1, w = 0.46) {
  b.box(w, h, w, { c: STONE2, p: [p[0], p[1] + h / 2, p[2]], ao: 0.3 })
  b.box(w + 0.16, 0.16, w + 0.16, { c: STONE, p: [p[0], p[1] + h, p[2]] })
  if (b.hi) for (const s of [1, -1]) b.brick(0.1, 0.18, w + 0.06, { c: STONE2, p: [p[0] + (w / 2 - 0.04) * s, p[1] + h + 0.16, p[2]] })
  b.cyl(w * 0.28, w * 0.28, 0.02, 6, { c: '#15100c', p: [p[0], p[1] + h + 0.085, p[2]] })
}

/* ------------------------------------------------------------------ panos: barracas, pavilhões e bancas */

const shade = (c: string, k: number) => `#${[1, 3, 5].map(i => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`
/** faixa de pano entre duas curvas de pontos, com avesso escuro */
function sheet(b: MeshBuilder, A: V3[], B: V3[], c: string, inner = true) {
  const t: number[] = []
  const u: number[] = []
  for (let i = 1; i < A.length; i++) {
    const [p, q, r, s] = [A[i - 1]!, B[i - 1]!, B[i]!, A[i]!]
    t.push(...p, ...r, ...q, ...p, ...s, ...r)
    u.push(...p, ...q, ...r, ...p, ...r, ...s)
  }
  b.add(t, { c, surf: SURF.pano, ao: 0.2, jitter: 0.02 })
  if (inner && b.hi) b.add(u, { c: shade(c, 0.42), surf: SURF.pano, ao: 0, jitter: 0 })
}

/** Barraca de cumeeira: lona que cede entre os mastros, abas abertas na frente, cordas e estacas. */
export function tent(b: MeshBuilder, p: V3, r: number, c: string, s = 1, trim = GOLD) {
  b.push(p, [0, r, 0], s)
  const W = 1.05
  const H = 1.5
  const L = 1.1
  const n = b.hi ? 6 : 2
  const m = b.hi ? 5 : 2
  // u desce da cumeeira à barra; v corre ao longo dela
  const P = (q: number, i: number, j: number): V3 => {
    const u = i / m
    const v = (j / n) * 2 - 1
    const dip = (1 - v * v) * 0.09
    return [q * (W * u + 0.02 + Math.sin(u * Math.PI) * -0.13), Math.max(0.02, H * (1 - u) - dip * (1 - u) - Math.sin(u * Math.PI) * 0.05), v * (L + u * 0.08)]
  }
  const col = (q: number, j: number) => Array.from({ length: m + 1 }, (_, i) => P(q, i, j))
  for (let j = 0; j < n; j++) {
    const k = j === 0 || j === n - 1 ? shade(c, 1.12) : j % 2 ? c : shade(c, 0.9)
    sheet(b, col(1, j + 1), col(1, j), k)
    sheet(b, col(-1, j), col(-1, j + 1), k)
  }
  // fundo fechado; na frente, duas abas dobradas para os lados
  b.add([...P(-1, m, 0), ...P(1, 0, 0), ...P(1, m, 0)], { c: shade(c, 0.85), surf: SURF.pano, ao: 0.3 })
  b.plate([[-0.62, 0], [0.62, 0], [0, 1.25]], 0.02, { c: DARK, p: [0, 0.02, L * 0.55] })
  for (const q of [1, -1]) {
    const a = P(q, 0, n)
    const e = P(q, m, n)
    sheet(b, q > 0 ? [[a[0], a[1], a[2] + 0.02], [0.5, 0.7, L + 0.16], [0.52, 0.03, L + 0.3]] : [[e[0], e[1], e[2]], [-0.72, 0.55, L + 0.04], [a[0], a[1], a[2] + 0.02]], q > 0 ? [[a[0], a[1], a[2] + 0.02], [0.72, 0.55, L + 0.04], e] : [[-0.52, 0.03, L + 0.3], [-0.5, 0.7, L + 0.16], [a[0], a[1], a[2] + 0.02]], shade(c, 1.05))
  }
  for (const z of [1, -1]) {
    b.cyl(0.045, 0.055, H + 0.34, 6, { c: WOOD2, p: [0, (H + 0.34) / 2, (L + 0.03) * z] })
    b.ball(0.085, { c: trim, metal: 0.85, p: [0, H + 0.38, (L + 0.03) * z] }, 0)
    if (!b.hi) continue
    b.beam([0, H + 0.1, (L + 0.03) * z], [0, 0.06, (L + 1) * z], 0.013, { c: ROPE }, 0.013, 3)
    b.beam([0, -0.04, (L + 0.95) * z], [0, 0.2, (L + 1.08) * z], 0.035, { c: WOOD })
    for (const q of [1, -1]) {
      b.beam([W * 0.62 * q, H * 0.36, L * 0.9 * z], [(W + 0.5) * q, 0.05, (L + 0.1) * z], 0.012, { c: ROPE }, 0.012, 3)
      b.beam([(W + 0.45) * q, -0.04, (L + 0.1) * z], [(W + 0.56) * q, 0.18, (L + 0.1) * z], 0.03, { c: WOOD })
    }
  }
  b.pop()
}

/** Pavilhão redondo listrado, de teto côncavo e barrado recortado. */
export function pavilion(b: MeshBuilder, p: V3, r: number, c: string, c2: string, s = 1, banner = c) {
  b.push(p, [0, r, 0], s)
  const n = b.hi ? 12 : 8
  const R = 1.35
  const wall = 1.15
  const top = 2.5
  const at = (i: number, q: number, y: number): V3 => { const a = ((i - 0.5) / n) * Math.PI * 2; return [Math.sin(a) * q, y, Math.cos(a) * q] }
  const prof: [number, number][] = [[0.04, top], [0.3, top - 0.55], [0.78, top - 1], [R + 0.16, wall]]
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? c2 : c
    sheet(b, prof.map(([q, y]) => at(i, q, y)), prof.map(([q, y]) => at(i + 1, q, y)), k, false)
    // barrado em ponta
    const A = at(i, R + 0.17, wall)
    const B = at(i + 1, R + 0.17, wall)
    const T = at(i + 0.5, R + 0.2, wall - 0.26)
    b.add([...A, ...T, ...B], { c: GOLD, surf: SURF.pano, ao: 0 })
    if (i === 0) continue // entrada, virada para +Z
    sheet(b, [at(i, R, wall), at(i, R + 0.1, 0)], [at(i + 1, R, wall), at(i + 1, R + 0.1, 0)], k)
  }
  b.cyl(R * 0.94, R * 0.98, wall, n, { c: DARK, p: [0, wall / 2, 0], s: [1, 1, 1] })
  for (const q of [1, -1]) b.beam([0.34 * q, 0, R + 0.12], [0.34 * q, wall + 0.04, R + 0.02], 0.045, { c: WOOD2 })
  if (b.hi) around(6, (x, z) => {
    b.beam([x * (R + 0.15), wall, z * (R + 0.15)], [x * (R + 0.85), 0.05, z * (R + 0.85)], 0.012, { c: ROPE }, 0.012, 3)
    b.beam([x * (R + 0.8), -0.03, z * (R + 0.8)], [x * (R + 0.9), 0.18, z * (R + 0.9)], 0.03, { c: WOOD })
  }, 1, 0.52)
  b.pop()
  flag(b, [p[0], p[1] + (top - 0.1) * s, p[2]], 0.95 * s, banner, 0.7 * s, 0.34 * s)
}

const GOODS = ['#c8452e', '#e0a33a', '#6fa84a']
/** Banca de feira: balcão de tábuas, toldo listrado que cede e barrado recortado. */
export function stall(b: MeshBuilder, p: V3, r: number, c: string, w = 2, goods = GOODS) {
  b.push(p, [0, r, 0])
  const d = 0.72
  for (const x of [-1, 1]) {
    b.cyl(0.055, 0.065, 2.15, 6, { c: WOOD2, p: [x * (w / 2 - 0.06), 1.07, -d + 0.08] })
    b.cyl(0.055, 0.065, 1.75, 6, { c: WOOD2, p: [x * (w / 2 - 0.06), 0.87, d - 0.04] })
  }
  const n = b.hi ? 8 : 4
  const row = (i: number): V3[] => [[-w / 2 - 0.1 + ((w + 0.2) * i) / n, 2.16, -d], [-w / 2 - 0.1 + ((w + 0.2) * i) / n, 1.86, -0.05], [-w / 2 - 0.1 + ((w + 0.2) * i) / n, 1.74, d + 0.16]]
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? '#efe6d0' : c
    sheet(b, row(i), row(i + 1), k)
    const [A, B] = [row(i)[2]!, row(i + 1)[2]!]
    b.add([...A, (A[0] + B[0]) / 2, A[1] - 0.24, A[2] + 0.03, ...B], { c: k, surf: SURF.pano, ao: 0 })
  }
  b.box(w, 0.1, 0.8, { c: PLANK, p: [0, 0.78, 0.25] })
  b.box(w - 0.14, 0.7, 0.62, { c: WOOD, p: [0, 0.38, 0.25], ao: 0.35 })
  if (b.hi) for (let i = 0; i < 3; i++) b.brick((w - 0.3) / 3 - 0.06, 0.13, 0.66, { c: WOOD2, p: [-w / 3 + (i * w) / 3, 0.88, 0.25] })
  for (let i = 0; i < (b.hi ? 9 : 5); i++) b.ball(0.11, { c: goods[Math.floor(i / 3) % goods.length]!, p: [-w * 0.38 + i * w * 0.095, 0.99, 0.2 + (i % 2) * 0.17] }, 0)
  b.pop()
}

export function crates(b: MeshBuilder, x: number, z: number) {
  const crate = (s: number, p: V3, r: number) => {
    b.push(p, [0, r, 0])
    b.brick(s * 0.92, s * 0.92, s * 0.92, { c: PLANK, p: [0, s / 2, 0] })
    for (const y of [0.1, 0.9]) b.brick(s, s * 0.16, s, { c: WOOD2, p: [0, s * y, 0] })
    b.pop()
  }
  crate(0.52, [x, 0, z], 0.3)
  crate(0.4, [x + 0.52, 0, z + 0.12], -0.2)
  // barril com aros
  b.push([x - 0.08, 0, z + 0.62])
  b.cyl(0.18, 0.22, 0.28, 9, { c: WOOD, p: [0, 0.42, 0] })
  b.cyl(0.22, 0.18, 0.28, 9, { c: WOOD, p: [0, 0.14, 0] })
  if (b.hi) for (const y of [0.12, 0.44]) b.cyl(0.215, 0.215, 0.05, 9, { c: IRON, metal: 0.7, p: [0, y, 0] })
  b.pop()
}

/** Cerca baixa de varas entre dois pontos do chão. */
export function fence(b: MeshBuilder, a: [number, number], e: [number, number], h = 0.62) {
  const L = Math.hypot(e[0] - a[0], e[1] - a[1])
  const n = Math.max(1, Math.round(L / 0.95))
  const at = (t: number): [number, number] => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t]
  for (let i = 0; i <= n; i++) { const [x, z] = at(i / n); b.cyl(0.045, 0.06, h + (i % 2) * 0.08, 5, { c: WOOD, p: [x, h / 2, z] }) }
  for (const y of [0.42, 0.82]) b.beam([a[0], h * y, a[1]], [e[0], h * y + 0.03, e[1]], 0.035, { c: PLANK }, 0.035, 4)
}

/** Chão batido de contorno irregular, que desce até encostar na grama em vez de terminar num disco. */
export function yard(b: MeshBuilder, r: number, c: string) {
  const n = b.hi ? 30 : 16
  const R = (i: number) => r * (0.93 + Math.sin(i * 1.9) * 0.045 + Math.sin(i * 3.7 + 1) * 0.035)
  const at = (i: number, k: number, y: number): V3 => { const a = ((i % n) / n) * Math.PI * 2; return [Math.sin(a) * R(i % n) * k, y, Math.cos(a) * R(i % n) * k] }
  const t: number[] = []
  for (let i = 0; i < n; i++) t.push(0, 0.09, 0, ...at(i, 0.9, 0.09), ...at(i + 1, 0.9, 0.09), ...at(i, 0.9, 0.09), ...at(i, 1.04, -0.05), ...at(i + 1, 1.04, -0.05), ...at(i, 0.9, 0.09), ...at(i + 1, 1.04, -0.05), ...at(i + 1, 0.9, 0.09))
  b.add(t, { c, ao: 0, jitter: 0.03 })
  if (b.hi) for (let i = 0; i < 16; i++) b.rock(0.1 + (i % 3) * 0.035, { c: STONE2, p: at(i * 1.87, 0.96, 0.03), s: [1.2, 0.6, 1] })
}
