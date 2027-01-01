import { SURF } from '../materials'
import { BONE, type MeshBuilder } from '../MeshBuilder'
import { humanoid, type HumanoidOpts } from './humanoid'

export function horse(b: MeshBuilder, o: { coat: string; mane: string; cloth: string; trim: string; armor?: string }) {
  const c = o.coat
  b.reg(SURF.pele, c).reg(SURF.casca, o.mane).reg(SURF.pano, o.cloth).reg(SURF.couro, '#4a2f1c')
  b.bone(BONE.corpo)
  // tronco: seções ao longo do corpo, do rabo ao peito
  b.push([0, 0, 0], [Math.PI / 2, 0, 0])
  const S = (z: number, w: number, d: number, y: number) => ({ y: z, w, d, z: -y })
  b.body([S(-0.79, 0.2, 0.24, 1.08), S(-0.68, 0.42, 0.46, 1.04), S(-0.46, 0.54, 0.58, 1.0), S(-0.12, 0.52, 0.55, 0.96), S(0.2, 0.52, 0.57, 0.96), S(0.46, 0.48, 0.58, 1.0), S(0.64, 0.36, 0.46, 1.04), S(0.73, 0.18, 0.24, 1.06)], { c })
  b.pop()
  // manta com caimento e barra
  for (const s of [1, -1]) {
    const drape = (v: number, z: number): [number, number, number] => {
      const f = Math.max(0, v - 0.5) / 0.5
      const a = Math.min(1, v / 0.5) * (Math.PI / 2)
      return [s * (0.298 * Math.sin(a) + f * (0.035 + Math.sin(z * 19) * 0.018)), 0.965 + 0.345 * Math.cos(a) - f * 0.33 + (v > 0.99 ? Math.sin(z * 19) * 0.012 : 0), z]
    }
    b.cloth(1, 1, b.hi ? 12 : 4, b.hi ? 8 : 4, { c: o.cloth, ao: 0.3 }, (u, v) => drape(v, (0.5 - u) * 0.98 - 0.08))
    b.cloth(1, 0.1, b.hi ? 12 : 4, 1, { c: o.trim, metal: 0.55 }, (u, v) => { const q = drape(0.9 + v * 0.1, (0.5 - u) * 0.99 - 0.08); return [q[0] + 0.007 * s, q[1], q[2]] })
  }
  // sela: assento, arção, patilha e cilha
  b.ball(0.2, { c: '#4a2f1c', p: [0, 1.31, -0.06], s: [0.9, 0.45, 1.2] })
  b.tube([[-0.16, 1.27, -0.24], [-0.11, 1.36, -0.28], [0, 1.4, -0.29], [0.11, 1.36, -0.28], [0.16, 1.27, -0.24]], [0.04, 0.05, 0.054, 0.05, 0.04], 6, { c: '#3a2416' })
  b.tube([[0, 1.32, 0.15], [0, 1.41, 0.19]], [0.045, 0.036], 6, { c: '#3a2416' })
  // pescoço e cabeça
  b.bone(BONE.cabeca, [0, 1.2, 0.55])
  b.body([{ y: -0.12, w: 0.3, d: 0.44 }, { y: 0.1, w: 0.26, d: 0.44 }, { y: 0.36, w: 0.18, d: 0.32 }, { y: 0.6, w: 0.145, d: 0.25 }, { y: 0.74, w: 0.1, d: 0.17 }], { c, p: [0, 1.06, 0.5], r: [0.55, 0, 0] })
  b.body([{ y: -0.03, w: 0.09, d: 0.09 }, { y: 0.02, w: 0.125, d: 0.14 }, { y: 0.14, w: 0.115, d: 0.145 }, { y: 0.28, w: 0.14, d: 0.19 }, { y: 0.42, w: 0.172, d: 0.245 }, { y: 0.54, w: 0.12, d: 0.17 }], { c, p: [0, 1.46, 1.27], r: [-1.02, 0, 0] })
  if (o.armor) b.body([{ y: 0.06, w: 0.07, d: 0.03 }, { y: 0.24, w: 0.13, d: 0.05, z: 0.012 }, { y: 0.42, w: 0.165, d: 0.07, z: 0.03 }, { y: 0.55, w: 0.11, d: 0.05, z: 0.02 }], { c: o.armor, metal: 0.85, p: [0, 1.52, 1.3], r: [-1.02, 0, 0] })
  for (const s of [1, -1]) {
    b.tube([[0.045 * s, 1.75, 0.86], [0.062 * s, 1.84, 0.87], [0.05 * s, 1.92, 0.9]], [0.026, 0.03, 0], 5, { c })
    b.ball(0.024, { c: '#120d0a', p: [0.079 * s, 1.68, 1.0], s: [0.5, 1, 1.15] })
    if (b.hi) {
      b.ball(0.014, { c: '#1c1410', p: [0.045 * s, 1.5, 1.27], s: [0.6, 1, 0.8] }, 0)
      // cabresto e rédea
      b.tube([[0.066 * s, 1.52, 1.15], [0.083 * s, 1.64, 1.02], [0.075 * s, 1.74, 0.89]], [0.008, 0.008, 0.008], 4, { c: '#2c1c10' })
      b.tube([[0.066 * s, 1.5, 1.16], [0.17 * s, 1.36, 0.85], [0.15 * s, 1.36, 0.45], [0.03 * s, 1.42, 0.2]], [0.007, 0.007, 0.007, 0.007], 4, { c: '#2c1c10' })
    }
  }
  if (b.hi) b.torus(0.075, 0.009, 12, { c: '#2c1c10', p: [0, 1.545, 1.13], r: [0.55, 0, 0], s: [0.9, 1.08, 1] })
  // crina caindo para um lado e topete
  const M = b.hi ? 11 : 5
  for (let i = 0; i < M; i++) {
    const t = i / (M - 1)
    const y = 1.16 + t * 0.62
    const z = 0.3 + t * 0.47
    const e = i % 2 ? 0.02 : 0
    b.tube([[-0.01, y, z + 0.05], [0.05, y + 0.045, z], [0.115 - t * 0.02, y - 0.05, z + 0.02], [0.12 - t * 0.03 + e, y - 0.2 - e, z + 0.05]], [0.04, 0.045, 0.036, 0], 5, { c: o.mane, jitter: 0.14 })
  }
  b.tube([[0, 1.8, 0.86], [0.01, 1.82, 0.95], [0.02, 1.71, 1.06]], [0.034, 0.03, 0], 5, { c: o.mane })
  // cauda em mechas
  b.bone(BONE.cauda, [0, 1.15, -0.7])
  for (let i = 0; i < (b.hi ? 5 : 2); i++) {
    const x = (i - 2) * 0.022
    b.tube([[0, 1.17, -0.75], [x * 0.7, 1.13, -0.88], [x * 1.6, 0.86, -0.97], [x * 2, 0.46 + (i % 2) * 0.09, -0.95 + (i % 3) * 0.03]], [0.035, 0.055, 0.058, 0], 5, { c: o.mane, jitter: 0.12 })
  }
  // patas em trote (diagonais em fase)
  const legs: [number, number, boolean][] = [[0.17, 0.48, true], [-0.17, 0.48, false], [0.17, -0.5, false], [-0.17, -0.5, true]]
  for (const [x, z, first] of legs) {
    const hip: [number, number, number] = [x, 0.85, z]
    const knee: [number, number, number] = [x, 0.45, z]
    const hind = z < 0 ? 1.14 : 1
    b.bone(first ? BONE.pernaE : BONE.pernaD, hip)
    b.body([{ y: 0.42, w: 0.11, d: 0.125 }, { y: 0.56, w: 0.13, d: 0.165 * hind }, { y: 0.76, w: 0.19, d: 0.27 * hind }, { y: 0.94, w: 0.2, d: 0.33 * hind }, { y: 1.05, w: 0.12, d: 0.2 * hind }], { c, p: [x, 0, z] })
    b.bone(first ? BONE.canelaE : BONE.canelaD, knee, hip)
    b.body([{ y: 0.08, w: 0.085, d: 0.095, z: 0.012 }, { y: 0.14, w: 0.095, d: 0.11 }, { y: 0.24, w: 0.07, d: 0.082 }, { y: 0.38, w: 0.082, d: 0.095 }, { y: 0.46, w: 0.112, d: 0.125 }], { c, p: [x, 0, z] })
    b.body([{ y: 0, w: 0.135, d: 0.165, z: 0.03 }, { y: 0.05, w: 0.122, d: 0.145, z: 0.024 }, { y: 0.1, w: 0.1, d: 0.11, z: 0.012 }], { c: '#2a201a', p: [x, 0, z] })
  }
}

/** Lobo de caça: corpo baixo, peito fundo e cauda cheia. */
export function wolf(b: MeshBuilder, o: { coat: string; dark: string; belly: string; eye: string; size?: number }) {
  const c = o.coat
  const k = o.size ?? 1
  b.reg(SURF.casca, c, o.dark, o.belly)
  b.push([0, 0, 0], [0, 0, 0], k)
  b.bone(BONE.corpo)
  b.push([0, 0, 0], [Math.PI / 2, 0, 0])
  const S = (z: number, w: number, d: number, y: number) => ({ y: z, w, d, z: -y })
  b.body([S(-0.6, 0.12, 0.14, 0.74), S(-0.5, 0.26, 0.28, 0.72), S(-0.28, 0.29, 0.3, 0.7), S(-0.02, 0.28, 0.33, 0.69), S(0.24, 0.34, 0.44, 0.7), S(0.42, 0.3, 0.42, 0.76), S(0.52, 0.16, 0.2, 0.82)], { c })
  b.pop()
  // dorso escuro e juba em mechas
  for (let i = 0; i < (b.hi ? 12 : 5); i++) {
    const t = i / (b.hi ? 11 : 4)
    b.cyl(0, 0.075, 0.2, 4, { c: o.dark, p: [(i % 2 ? 0.05 : -0.05), 0.88 + t * 0.12, -0.42 + t * 0.9], r: [-1.05, 0, 0] })
  }
  b.bone(BONE.cabeca, [0, 0.88, 0.48])
  b.body([{ y: -0.06, w: 0.26, d: 0.34 }, { y: 0.14, w: 0.25, d: 0.34 }, { y: 0.3, w: 0.19, d: 0.24 }], { c, p: [0, 0.82, 0.42], r: [0.8, 0, 0] })
  b.ball(0.16, { c, p: [0, 1.06, 0.68], s: [0.95, 0.88, 1.05] })
  b.body([{ y: 0, w: 0.17, d: 0.15 }, { y: 0.14, w: 0.11, d: 0.11 }, { y: 0.26, w: 0.075, d: 0.075 }], { c, p: [0, 1.01, 0.77], r: [1.45, 0, 0] })
  b.body([{ y: 0, w: 0.1, d: 0.05 }, { y: 0.2, w: 0.055, d: 0.035 }], { c: o.belly, p: [0, 0.94, 0.78], r: [1.5, 0, 0] })
  b.ball(0.03, { c: '#15100d', p: [0, 1.0, 1.04] })
  for (const s of [1, -1]) {
    b.cyl(0, 0.06, 0.17, 4, { c: o.dark, p: [0.085 * s, 1.23, 0.64], r: [-0.12, 0, -0.18 * s] })
    b.ball(0.022, { c: o.eye, glow: 1, p: [0.085 * s, 1.09, 0.8] })
    b.cyl(0, 0.014, 0.05, 4, { c: '#f2ead2', p: [0.035 * s, 0.94, 0.98], r: [Math.PI, 0, 0] })
  }
  b.bone(BONE.cauda, [0, 0.78, -0.56])
  b.tube([[0, 0.78, -0.56], [0, 0.72, -0.76], [0, 0.56, -0.94], [0, 0.42, -1.0]], [0.05, 0.085, 0.08, 0], 6, { c: o.dark })
  const legs: [number, number, boolean][] = [[0.12, 0.34, true], [-0.12, 0.34, false], [0.12, -0.42, false], [-0.12, -0.42, true]]
  for (const [x, z, first] of legs) {
    const hip: [number, number, number] = [x, 0.62, z]
    const knee: [number, number, number] = [x, 0.33, z]
    const hind = z < 0 ? 1.3 : 1
    b.bone(first ? BONE.pernaE : BONE.pernaD, hip)
    b.body([{ y: 0.3, w: 0.07, d: 0.08 }, { y: 0.45, w: 0.1, d: 0.14 * hind }, { y: 0.64, w: 0.13, d: 0.22 * hind }, { y: 0.74, w: 0.08, d: 0.13 }], { c, p: [x, 0, z] })
    b.bone(first ? BONE.canelaE : BONE.canelaD, knee, hip)
    b.body([{ y: 0.05, w: 0.05, d: 0.055 }, { y: 0.2, w: 0.05, d: 0.06 }, { y: 0.34, w: 0.07, d: 0.08 }], { c: o.dark, p: [x, 0, z] })
    b.ball(0.055, { c: o.dark, p: [x, 0.035, z + 0.03], s: [0.95, 0.6, 1.35] })
  }
  b.pop()
}

export function rider(b: MeshBuilder, h: Parameters<typeof horse>[1], r: HumanoidOpts) {
  horse(b, h)
  humanoid(b, { ...r, mounted: true })
}

export function dragon(b: MeshBuilder, o: { scale: string; belly: string; wing: string; horn: string; eye: string; size: number; crown?: boolean }) {
  b.reg(SURF.malha, o.scale).reg(SURF.couro, o.belly, o.wing)
  b.push([0, 2.6, 0], [0, 0, 0], o.size)
  b.bone(BONE.corpo)
  b.body([{ y: -0.95, w: 0.24, d: 0.26 }, { y: -0.4, w: 0.66, d: 0.6 }, { y: 0.35, w: 0.82, d: 0.76 }, { y: 0.9, w: 0.5, d: 0.5 }], { c: o.scale, r: [Math.PI / 2, 0, 0] })
  b.body([{ y: -0.7, w: 0.3, d: 0.2 }, { y: 0.1, w: 0.52, d: 0.3 }, { y: 0.8, w: 0.34, d: 0.2 }], { c: o.belly, r: [Math.PI / 2, 0, 0], p: [0, -0.28, 0] })
  for (let i = 0; i < 7; i++) b.cyl(0, 0.07, 0.24 - Math.abs(i - 3) * 0.02, 4, { c: o.horn, p: [0, 0.42 - Math.abs(i - 3.4) * 0.045, 0.75 - i * 0.26], r: [-0.4, 0, 0] })
  // pescoço e cabeça
  b.bone(BONE.cabeca, [0, 0.1 + 2.6, 0.8])
  b.body([{ y: 0, w: 0.46, d: 0.46 }, { y: 0.45, w: 0.32, d: 0.34 }, { y: 0.85, w: 0.27, d: 0.28 }], { c: o.scale, p: [0, 0.08, 0.75], r: [0.75, 0, 0] })
  b.push([0, 0.72, 1.42])
  b.body([{ y: 0, w: 0.22, d: 0.16 }, { y: 0.34, w: 0.3, d: 0.22 }, { y: 0.62, w: 0.4, d: 0.34 }, { y: 0.8, w: 0.26, d: 0.24 }], { c: o.scale, p: [0, 0.02, 0.62], r: [-Math.PI / 2, 0, 0] })
  b.body([{ y: 0, w: 0.16, d: 0.07 }, { y: 0.55, w: 0.3, d: 0.1 }], { c: o.belly, p: [0, -0.16, 0.54], r: [-Math.PI / 2 - 0.16, 0, 0] })
  for (const s of [1, -1]) {
    b.ball(0.05, { c: o.eye, glow: 3, p: [0.165 * s, 0.09, 0.07], s: [0.5, 0.75, 1.1] })
    if (b.hi) {
      b.tube([[0.1 * s, 0.17, 0.2], [0.18 * s, 0.16, 0.06], [0.2 * s, 0.17, -0.12]], [0.02, 0.045, 0.02], 5, { c: o.scale })
      b.ball(0.025, { c: '#1a0d0a', p: [0.055 * s, 0.075, 0.6], s: [1, 0.7, 1] }, 0)
    }
    b.cyl(0, 0.07, 0.55, 5, { c: o.horn, p: [0.15 * s, 0.24, -0.32], r: [-1.15, 0, -0.2 * s] })
    if (o.crown) b.cyl(0, 0.05, 0.36, 5, { c: o.horn, p: [0.24 * s, 0.1, -0.26], r: [-1.3, 0, -0.7 * s] })
    if (b.hi) for (let i = 0; i < 3; i++) b.cyl(0, 0.022, 0.09, 4, { c: '#fff4d6', p: [(0.09 + i * 0.022) * s, -0.09, 0.52 - i * 0.14], r: [Math.PI, 0, 0] })
  }
  b.pop()
  // cauda
  b.bone(BONE.cauda, [0, 2.6, -0.8])
  b.body([{ y: 0, w: 0.4, d: 0.38 }, { y: 0.9, w: 0.22, d: 0.22, z: 0.12 }, { y: 1.9, w: 0.07, d: 0.08, z: 0.1 }], { c: o.scale, p: [0, 0, -0.8], r: [-Math.PI / 2, 0, 0] })
  b.plate([[0, 0], [0.2, 0.16], [0, 0.5], [-0.2, 0.16]], 0.05, { c: o.horn, p: [0, 0.1, -2.6], r: [-Math.PI / 2, 0, 0] })
  // pernas recolhidas
  b.bone(BONE.corpo)
  for (const s of [1, -1]) for (const z of [0.45, -0.5]) {
    b.body([{ y: -0.42, w: 0.14, d: 0.16 }, { y: 0, w: 0.27, d: 0.3 }], { c: o.scale, p: [0.34 * s, -0.12, z], r: [0.5, 0, 0.2 * s] })
    if (b.hi) for (let i = -1; i <= 1; i++) b.cyl(0, 0.03, 0.13, 4, { c: o.horn, p: [(0.4 + i * 0.05) * s, -0.56, z - 0.16], r: [2.4, 0, 0] })
  }
  // asas
  for (const s of [1, -1]) {
    b.bone(s > 0 ? BONE.asaE : BONE.asaD, [0.3 * s * o.size, 2.6 + 0.3, 0.3])
    const tips: [number, number, number][] = [[0.3, 0.3, 0.55], [1.5, 0.75, 0.85], [2.9, 0.55, 0.35], [2.6, 0.4, -0.5], [1.8, 0.35, -0.75], [1.0, 0.3, -0.85], [0.3, 0.2, -0.45]]
    const t: number[] = []
    const root = tips[0]!
    const fan = tips.slice(1)
    const P = (p: readonly number[]) => [p[0]! * s, p[1]!, p[2]!]
    for (let i = 0; i < fan.length - 1; i++) {
      const mid = [(fan[i]![0] + fan[i + 1]![0]) / 2 * 0.92, (fan[i]![1] + fan[i + 1]![1]) / 2 - 0.1, (fan[i]![2] + fan[i + 1]![2]) / 2 + (i > 1 ? 0.14 : 0)]
      for (const [a, c] of [[fan[i]!, mid], [mid, fan[i + 1]!]] as const) {
        t.push(...P(root), ...P(a), ...P(c), ...P(root), ...P(c), ...P(a))
      }
    }
    b.add(t, { c: o.wing, ao: 0, jitter: 0.09 })
    const strut = (a: readonly number[], c: readonly number[], w: number) => {
      const dx = (c[0]! - a[0]!) * s, dy = c[1]! - a[1]!, dz = c[2]! - a[2]!
      const L = Math.hypot(dx, dy, dz)
      const ry = Math.atan2(dx, dz)
      const rx = Math.acos(dy / L)
      b.push([(a[0]! + c[0]!) / 2 * s, (a[1]! + c[1]!) / 2, (a[2]! + c[2]!) / 2], [0, ry, 0])
      b.cyl(w * 0.5, w, L, 5, { c: o.scale, r: [rx, 0, 0] })
      b.pop()
    }
    strut(root, tips[1]!, 0.09)
    strut(tips[1]!, tips[2]!, 0.06)
    if (b.hi) for (const i of [3, 4, 5]) strut(tips[1]!, tips[i]!, 0.035)
    b.cyl(0, 0.05, 0.25, 4, { c: o.horn, p: [1.5 * s, 0.9, 0.9], r: [0.5, 0, 0] })
  }
  b.pop()
}

export function golem(b: MeshBuilder, o: { rock: string; dark: string; glow: string }) {
  const { rock, dark, glow } = o
  b.reg(SURF.rocha, rock, dark)
  for (const s of [1, -1]) {
    const x = 0.24 * s
    b.bone(s > 0 ? BONE.pernaE : BONE.pernaD, [x, 0.72, 0])
    b.rock(0.24, { c: rock, p: [x, 0.52, 0], s: [0.9, 1.1, 1] })
    b.bone(s > 0 ? BONE.canelaE : BONE.canelaD, [x, 0.4, 0], [x, 0.72, 0])
    b.rock(0.24, { c: dark, p: [x, 0.17, 0.04], s: [1, 0.8, 1.2] })
  }
  b.bone(BONE.corpo, [0, 0.8, 0])
  b.rock(0.34, { c: dark, p: [0, 0.82, 0], s: [1.1, 0.7, 0.9] })
  b.rock(0.52, { c: rock, p: [0, 1.22, 0], s: [1.15, 0.85, 0.85] })
  b.rock(0.14, { c: glow, glow: 2.2, p: [0, 1.22, 0.4], s: [1, 1.2, 0.5] })
  for (const s of [1, -1]) {
    b.rock(0.3, { c: dark, p: [0.56 * s, 1.44, 0] })
    if (b.hi) b.cyl(0.02, 0.1, 0.35, 5, { c: '#4f7a3a', p: [0.55 * s, 1.68, -0.05], r: [0, 0, -0.3 * s] })
  }
  b.bone(BONE.cabeca, [0, 1.55, 0])
  b.rock(0.23, { c: rock, p: [0, 1.7, 0.1], s: [1, 0.9, 1] })
  for (const s of [1, -1]) b.box(0.07, 0.05, 0.05, { c: glow, glow: 3, p: [0.08 * s, 1.72, 0.3] })
  for (const s of [1, -1]) {
    const x = 0.68 * s
    b.bone(s > 0 ? BONE.bracoE : BONE.bracoD, [x, 1.42, 0])
    b.rock(0.21, { c: rock, p: [x, 1.16, 0], s: [0.9, 1.2, 0.9] })
    b.bone(s > 0 ? BONE.anteE : BONE.anteD, [x, 0.98, 0], [x, 1.42, 0])
    b.rock(0.29, { c: dark, p: [x * 1.04, 0.72, 0.04], s: [0.95, 1.15, 1] })
    b.rock(0.06, { c: glow, glow: 2, p: [x * 1.3, 0.85, 0.12] })
  }
}

export function catapult(b: MeshBuilder, o: { wood: string; cloth: string; metal: string }) {
  b.reg(SURF.madeira, o.wood, '#6a4a2a', '#7a5230', '#3a2a1c').reg(SURF.rocha, '#7f7b72')
  b.bone(BONE.corpo)
  for (const s of [1, -1]) {
    b.box(0.18, 0.22, 2.5, { c: o.wood, p: [0.62 * s, 0.6, 0] })
    b.box(0.16, 1.15, 0.18, { c: o.wood, p: [0.56 * s, 1.2, 0.25], r: [-0.12, 0, 0] })
    b.box(0.12, 1.1, 0.13, { c: o.wood, p: [0.56 * s, 1.1, 0.72], r: [-0.75, 0, 0] })
    b.box(0.03, 0.4, 0.9, { c: o.cloth, p: [0.73 * s, 0.7, -0.4] })
  }
  for (const z of [-1.05, 0, 1.05]) b.box(1.3, 0.16, 0.18, { c: o.wood, p: [0, 0.6, z] })
  b.box(1.3, 0.16, 0.2, { c: o.metal, metal: 0.7, p: [0, 1.75, 0.18] })
  b.cyl(0.13, 0.13, 1.2, 8, { c: '#b59b6a', p: [0, 0.78, 0.1], r: [0, 0, Math.PI / 2] })
  b.bone(BONE.catapulta, [0, 0.8, 0.1])
  b.push([0, 0.8, 0.1], [1.05, 0, 0])
  b.box(0.15, 2, 0.15, { c: o.wood, p: [0, 0, 0] })
  b.pop()
  b.push([0, 0.8, 0.1], [-1.05, 0, 0])
  b.box(0.17, 2.1, 0.17, { c: o.wood, p: [0, 0.95, 0] })
  b.cyl(0.34, 0.2, 0.2, 8, { c: '#6a4a2a', p: [0, 2, 0.1], r: [1.2, 0, 0] })
  b.rock(0.24, { c: '#7f7b72', p: [0, 2.02, 0.24] })
  b.pop()
  wheels(b, 0.78, [-0.9, 0.9], 0.45, o)
}

function wheels(b: MeshBuilder, x: number, zs: number[], r: number, o: { wood: string; metal: string }) {
  for (const s of [1, -1]) for (const z of zs) {
    b.bone(BONE.roda, [x * s, r, z])
    b.torus(r - 0.06, 0.07, 12, { c: o.wood, p: [x * s, r, z], r: [0, Math.PI / 2, 0] })
    for (let i = 0; i < 3; i++) b.box(0.07, r * 1.8, 0.07, { c: o.wood, p: [x * s, r, z], r: [(i * Math.PI) / 3, 0, 0] })
    b.cyl(0.1, 0.1, 0.18, 8, { c: o.metal, metal: 0.7, p: [x * s, r, z], r: [0, 0, Math.PI / 2] })
  }
}

export function ram(b: MeshBuilder, o: { wood: string; roof: string; metal: string }) {
  b.reg(SURF.madeira, o.wood, '#6a4a2a', '#7a5230', '#3a2a1c').reg(SURF.rocha, '#7f7b72')
  b.bone(BONE.corpo)
  for (const s of [1, -1]) {
    b.box(0.16, 0.18, 3, { c: o.wood, p: [0.8 * s, 0.6, 0] })
    for (const z of [-1.2, 0, 1.2]) b.box(0.14, 1.3, 0.14, { c: o.wood, p: [0.78 * s, 1.2, z] })
    b.box(1.35, 0.09, 3.3, { c: o.roof, p: [0.52 * s, 2.02, 0], r: [0, 0, -0.72 * s] })
    if (b.hi) for (let i = 0; i < 5; i++) b.box(1.38, 0.05, 0.1, { c: '#3a2a1c', p: [0.53 * s, 2.07, -1.3 + i * 0.65], r: [0, 0, -0.72 * s] })
  }
  b.box(0.14, 0.14, 3.3, { c: '#3a2a1c', p: [0, 2.45, 0] })
  // tronco oscilante com cabeça de carneiro de ferro
  b.bone(BONE.tronco, [0, 1.1, 0])
  b.cyl(0.24, 0.24, 3.4, 9, { c: '#7a5230', p: [0, 1.1, 0.25], r: [Math.PI / 2, 0, 0] })
  b.loft([{ y: 0, w: 0.6, d: 0.6 }, { y: 0.4, w: 0.5, d: 0.5 }, { y: 0.7, w: 0.24, d: 0.3 }], { c: o.metal, metal: 0.85, p: [0, 1.1, 1.85], r: [Math.PI / 2, 0, 0] })
  for (const s of [1, -1]) b.torus(0.22, 0.07, 8, { c: '#d6c9a4', p: [0.34 * s, 1.22, 2.05], r: [0, Math.PI / 2, 0] }, 4.6)
  wheels(b, 0.95, [-1.05, 1.05], 0.48, o)
}
