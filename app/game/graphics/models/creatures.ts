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
  const hi = b.hi
  const c = o.scale
  b.reg(SURF.malha, c).reg(SURF.couro, o.belly, o.wing)
  b.push([0, 2.6, 0], [0, 0, 0], o.size)
  b.bone(BONE.corpo)
  // tronco: peito fundo, cintura fina e ancas; as medidas correm do rabo ao pescoço
  b.push([0, 0, 0], [Math.PI / 2, 0, 0])
  const S = (z: number, w: number, d: number, y: number) => ({ y: z, w, d, z: -y })
  b.body([S(-1.0, 0.24, 0.26, 0.04), S(-0.72, 0.5, 0.5, 0.02), S(-0.35, 0.54, 0.52, 0), S(0.0, 0.56, 0.6, -0.02), S(0.4, 0.76, 0.84, -0.03), S(0.72, 0.64, 0.7, 0.04), S(0.98, 0.38, 0.42, 0.12)], { c })
  b.pop()
  // escudos do ventre, um sobre o outro
  for (let i = 0; i < (hi ? 9 : 4); i++) {
    const q = i / (hi ? 8 : 3)
    const z = -0.68 + q * 1.5
    const w = 0.17 + Math.sin(q * 2.5) * 0.12
    const y = -0.2 - Math.sin(Math.min(1, q * 1.15) * Math.PI * 0.72) * 0.19 + Math.max(0, q - 0.8) * 0.5
    b.tube([[-w, y + 0.13, z], [-w * 0.55, y, z], [w * 0.55, y, z], [w, y + 0.13, z]], [0.03, 0.095, 0.095, 0.03], hi ? 6 : 4, { c: o.belly })
  }
  // crista: lâminas inclinadas do pescoço à anca
  for (let i = 0; i < (hi ? 9 : 5); i++) {
    const q = i / (hi ? 8 : 4)
    const h = 0.17 + Math.sin(q * Math.PI) * 0.17
    b.push([0, 0.27 + Math.sin((1 - q) * 2.3) * 0.11, 0.85 - q * 1.65], [0, -Math.PI / 2, 0])
    b.plate([[-0.1, 0], [0.09, 0], [0.16, h], [0.02, h * 0.62]], 0.05, { c: o.horn })
    b.pop()
  }
  // pescoço e cabeça
  b.bone(BONE.cabeca, [0, 0.1 + 2.6, 0.8])
  const neck: [number, number, number][] = [[0, 0.06, 0.72], [0, 0.26, 1.02], [0, 0.54, 1.2], [0, 0.74, 1.4]]
  b.tube(neck, [0.27, 0.205, 0.165, 0.16], hi ? 10 : 6, { c })
  for (let i = 0; i < (hi ? 6 : 3); i++) {
    const q = (i + 0.4) / (hi ? 6 : 3) * 2.8
    const n = Math.min(2, Math.floor(q))
    const f = q - n
    const [y, z] = [1, 2].map(a => neck[n]![a]! + (neck[n + 1]![a]! - neck[n]![a]!) * f) as [number, number]
    const r = 0.23 - q * 0.028
    b.tube([[-r * 0.62, y - r * 0.35, z + r * 0.3], [0, y - r * 0.62, z + r * 0.72], [r * 0.62, y - r * 0.35, z + r * 0.3]], [0.02, 0.07, 0.02], hi ? 5 : 4, { c: o.belly })
    b.push([0, y + r * 0.5, z - r * 0.72], [0.75, 0, 0])
    b.push([0, 0, 0], [0, -Math.PI / 2, 0]).plate([[-0.07, 0], [0.07, 0], [0.11, 0.2]], 0.04, { c: o.horn }).pop().pop()
  }
  b.push([0, 0.72, 1.42])
  // crânio largo atrás, focinho em cunha, mandíbula aberta
  b.body([{ y: 0, w: 0.17, d: 0.12 }, { y: 0.05, w: 0.24, d: 0.18 }, { y: 0.2, w: 0.2, d: 0.17 }, { y: 0.38, w: 0.25, d: 0.22 }, { y: 0.56, w: 0.4, d: 0.32, z: 0.01 }, { y: 0.74, w: 0.38, d: 0.32 }, { y: 0.88, w: 0.22, d: 0.2 }], { c, p: [0, 0.05, 0.68], r: [-Math.PI / 2, 0, 0] })
  b.body([{ y: 0, w: 0.12, d: 0.07 }, { y: 0.2, w: 0.17, d: 0.09 }, { y: 0.5, w: 0.3, d: 0.12 }], { c, p: [0, -0.24, 0.5], r: [-Math.PI / 2 - 0.34, 0, 0] })
  b.body([{ y: 0.03, w: 0.07, d: 0.03 }, { y: 0.3, w: 0.13, d: 0.05 }, { y: 0.5, w: 0.2, d: 0.05 }], { c: '#ff9a3c', glow: 1.3, p: [0, -0.18, 0.47], r: [-Math.PI / 2 - 0.34, 0, 0] })
  for (const s of [1, -1]) {
    b.ball(0.05, { c: o.eye, glow: 3, p: [0.172 * s, 0.1, 0.1], s: [0.5, 0.75, 1.1] })
    b.tube([[0.07 * s, 0.17, 0.42], [0.17 * s, 0.185, 0.16], [0.23 * s, 0.22, -0.1]], [0.02, 0.052, 0], 5, { c })
    // chifres em arco para trás e para cima
    b.tube([[0.13 * s, 0.17, -0.1], [0.2 * s, 0.3, -0.34], [0.25 * s, 0.36, -0.62], [0.24 * s, 0.52, -0.84]], [0.07, 0.056, 0.036, 0], hi ? 7 : 4, { c: o.horn })
    if (o.crown) {
      b.tube([[0.19 * s, 0.08, -0.06], [0.34 * s, 0.12, -0.26], [0.42 * s, 0.24, -0.5]], [0.05, 0.036, 0], 5, { c: o.horn })
      b.tube([[0.07 * s, 0.2, -0.02], [0.08 * s, 0.38, -0.16], [0.07 * s, 0.56, -0.24]], [0.038, 0.027, 0], 5, { c: o.horn })
    }
    if (hi) {
      b.ball(0.028, { c: '#1a0d0a', p: [0.062 * s, 0.1, 0.655], s: [1, 0.7, 1] }, 0)
      // leque de espinhos na bochecha
      for (let i = 0; i < 3; i++) b.tube([[0.17 * s, -0.02 - i * 0.05, -0.04], [(0.27 + i * 0.01) * s, -0.02 - i * 0.07, -0.18 - i * 0.02], [(0.32 - i * 0.02) * s, 0 - i * 0.08, -0.34 + i * 0.05]], [0.035, 0.022, 0], 4, { c: o.horn })
      for (let i = 0; i < 5; i++) {
        b.cyl(0, 0.02, i === 0 ? 0.13 : 0.08, 4, { c: '#fff4d6', p: [(0.085 + i * 0.011) * s, -0.055, 0.6 - i * 0.085], r: [Math.PI, 0, 0] })
        if (i < 4) b.cyl(0, 0.018, 0.08, 4, { c: '#fff4d6', p: [(0.055 + i * 0.016) * s, -0.16 + i * 0.022, 0.45 - i * 0.1] })
      }
    }
  }
  b.pop()
  // cauda longa em curva, com lâminas e ferrão
  b.bone(BONE.cauda, [0, 2.6, -0.8])
  const tail: [number, number, number][] = [[0, 0.03, -0.85], [0, -0.06, -1.35], [0, -0.1, -1.9], [0, 0, -2.4], [0, 0.16, -2.8]]
  b.tube(tail, [0.22, 0.165, 0.115, 0.07, 0.03], hi ? 9 : 5, { c })
  for (let i = 0; i < (hi ? 7 : 3); i++) {
    const q = i / (hi ? 7 : 3) * 3.9
    const n = Math.floor(q)
    const y = tail[n]![1] + (tail[n + 1]![1] - tail[n]![1]) * (q - n)
    const z = tail[n]![2] + (tail[n + 1]![2] - tail[n]![2]) * (q - n)
    b.push([0, y + 0.17 - q * 0.036, z], [0, -Math.PI / 2, 0]).plate([[-0.08, 0], [0.07, 0], [0.13, 0.19 - q * 0.02]], 0.035, { c: o.horn }).pop()
  }
  b.plate([[0, 0], [0.24, 0.1], [0.1, 0.24], [0, 0.56], [-0.1, 0.24], [-0.24, 0.1]], 0.06, { c: o.horn, p: [0, 0.13, -2.72], r: [-Math.PI / 2 + 0.3, 0, 0] })
  // patas: coxa, canela e garras abertas
  b.bone(BONE.corpo)
  for (const s of [1, -1]) for (const z of [0.48, -0.52]) {
    const h = z < 0 ? 1.2 : 0.9
    b.ball(0.2 * h, { c, p: [0.3 * s, -0.12, z], s: [0.72, 1.15, 1], r: [0.4, 0, 0.2 * s] })
    b.tube([[0.35 * s, -0.24, z + 0.05], [0.39 * s, -0.42 * h, z + 0.1], [0.41 * s, -0.66 * h, z - 0.1]], [0.11 * h, 0.085 * h, 0.06], hi ? 7 : 4, { c })
    for (let i = -1; i <= 1; i++) b.tube([[0.41 * s, -0.66 * h, z - 0.1], [(0.41 + i * 0.07) * s, -0.72 * h, z + 0.04], [(0.41 + i * 0.1) * s, -0.82 * h, z + 0.08]], [0.045, 0.034, 0], hi ? 5 : 3, { c: o.horn })
  }
  // asas: braço, dedos e pele esticada entre eles, com a borda recortada
  for (const s of [1, -1]) {
    b.bone(s > 0 ? BONE.asaE : BONE.asaD, [0.3 * s * o.size, 2.6 + 0.3, 0.3])
    type V = [number, number, number]
    const root: V = [0.28, 0.26, 0.45]
    const elbow: V = [0.95, 0.72, 0.28]
    const wrist: V = [1.62, 0.98, 0.72]
    const tips: V[] = [[3.25, 0.72, 0.3], [3.0, 0.42, -0.62], [2.25, 0.28, -1.15], [1.3, 0.22, -1.25], [0.3, 0.12, -0.62]]
    const P = (p: V): V => [p[0] * s, p[1], p[2]]
    const mix = (a: V, d: V, q: number): V => [a[0] + (d[0] - a[0]) * q, a[1] + (d[1] - a[1]) * q, a[2] + (d[2] - a[2]) * q]
    const arm = (q: number): V => (q < 0.5 ? mix(root, elbow, q * 2) : mix(elbow, wrist, q * 2 - 1))
    const nx = hi ? 5 : 2
    const ny = hi ? 5 : 2
    for (let i = 0; i < 4; i++) b.cloth(1, 1, nx, ny, { c: o.wing, ao: 0.15, jitter: 0.05 }, (u, v) => {
      const q = s > 0 ? u : 1 - u
      // os dois últimos gomos nascem no braço, os outros no punho
      const from = i < 2 ? wrist : i === 2 ? mix(wrist, elbow, q) : mix(elbow, root, q)
      const to = mix(tips[i]!, tips[i + 1]!, q)
      const bell = Math.sin(q * Math.PI)
      const m = mix(from, to, v * (1 - bell * 0.17 * v))
      return P([m[0], m[1] + bell * v * 0.13, m[2]])
    })
    const n = hi ? 7 : 4
    b.tube([P(root), P(arm(0.25)), P(elbow), P(wrist)], [0.13, 0.11, 0.09, 0.065], n, { c })
    tips.slice(0, 4).forEach((tip, i) => b.tube([P(i < 3 ? wrist : elbow), P(mix(i < 3 ? wrist : elbow, tip, 0.5).map((q, a) => q + (a === 1 ? 0.05 : 0)) as V), P(tip)], [0.05, 0.034, 0.008], hi ? 5 : 3, { c }))
    b.tube([P(wrist), P([1.68, 1.16, 0.92]), P([1.62, 1.24, 1.14])], [0.055, 0.035, 0], 5, { c: o.horn })
  }
  b.pop()
}

export function golem(b: MeshBuilder, o: { rock: string; dark: string; glow: string }) {
  const { rock, dark, glow } = o
  const hi = b.hi
  const moss = '#5f8a3f'
  b.reg(SURF.rocha, rock, dark).reg(SURF.erva, moss)
  for (const s of [1, -1]) {
    const x = 0.24 * s
    b.bone(s > 0 ? BONE.pernaE : BONE.pernaD, [x, 0.72, 0])
    b.rock(0.24, { c: rock, p: [x, 0.52, 0], s: [0.9, 1.1, 1] })
    b.bone(s > 0 ? BONE.canelaE : BONE.canelaD, [x, 0.4, 0], [x, 0.72, 0])
    b.rock(0.24, { c: dark, p: [x, 0.17, 0.02], s: [1.05, 0.85, 1.1] })
    if (hi) {
      b.ball(0.05, { c: glow, glow: 1.6, p: [x, 0.37, 0.14] }, 0)
      for (const q of [-1, 0, 1]) b.rock(0.085, { c: rock, p: [x + q * 0.1, 0.07, 0.25], s: [1, 0.8, 1.2] })
    }
  }
  b.bone(BONE.corpo, [0, 0.8, 0])
  b.rock(0.34, { c: dark, p: [0, 0.82, 0], s: [1.1, 0.7, 0.9] })
  b.rock(0.52, { c: rock, p: [0, 1.22, 0], s: [1.15, 0.85, 0.85] })
  // núcleo entre placas de pedra, com veios que correm até os ombros
  b.rock(0.15, { c: glow, glow: 2.2, p: [0, 1.22, 0.42], s: [1, 1.25, 0.5] })
  if (hi) {
    for (const s of [1, -1]) {
      b.rock(0.2, { c: dark, p: [0.25 * s, 1.36, 0.34], s: [1.1, 0.9, 0.55], r: [0, 0.4 * s, 0.3 * s] })
      b.rock(0.16, { c: dark, p: [0.2 * s, 1.05, 0.36], s: [1.1, 0.8, 0.5], r: [0, 0.3 * s, -0.3 * s] })
      b.tube([[0.1 * s, 1.28, 0.46], [0.19 * s, 1.23, 0.45], [0.33 * s, 1.24, 0.37], [0.46 * s, 1.3, 0.22]], [0.02, 0.018, 0.016, 0], 4, { c: glow, glow: 2 })
      // cristais nas costas
      for (let i = 0; i < 3; i++) b.cyl(0, 0.075 - i * 0.012, 0.5 - i * 0.1, 5, { c: glow, glow: 0.9, p: [(0.1 + i * 0.15) * s, 1.62 - i * 0.07, -0.34], r: [-0.55, 0, (-0.15 - i * 0.28) * s] })
      b.ball(0.2, { c: moss, p: [0.3 * s, 1.6, -0.02], s: [1.25, 0.3, 1], jitter: 0.12 }, 1)
    }
  }
  for (const s of [1, -1]) {
    b.rock(0.3, { c: dark, p: [0.56 * s, 1.44, 0], s: [1.05, 1, 1.05] })
    b.ball(0.23, { c: moss, p: [0.57 * s, 1.66, -0.02], s: [1, 0.32, 1.05], jitter: 0.12 }, 1)
    if (hi) for (let i = 0; i < 3; i++) b.leaves([(0.5 + i * 0.07) * s, 1.75, -0.08 + i * 0.07], [0.05, 0.06, 0.05], 3, 0.13, { c: '#6f9c47' })
  }
  b.bone(BONE.cabeca, [0, 1.55, 0])
  b.rock(0.23, { c: rock, p: [0, 1.7, 0.1], s: [1, 0.9, 1] })
  b.rock(0.14, { c: dark, p: [0, 1.57, 0.2], s: [1.25, 0.6, 0.9] })
  b.box(0.36, 0.075, 0.12, { c: dark, p: [0, 1.79, 0.26], r: [0.25, 0, 0] })
  for (const s of [1, -1]) b.box(0.08, 0.045, 0.05, { c: glow, glow: 3, p: [0.085 * s, 1.715, 0.305], r: [0, 0, 0.22 * s] })
  for (const s of [1, -1]) {
    const x = 0.68 * s
    b.bone(s > 0 ? BONE.bracoE : BONE.bracoD, [x, 1.42, 0])
    b.rock(0.21, { c: rock, p: [x, 1.16, 0], s: [0.9, 1.2, 0.9] })
    b.bone(s > 0 ? BONE.anteE : BONE.anteD, [x, 0.98, 0], [x, 1.42, 0])
    b.rock(0.29, { c: dark, p: [x * 1.04, 0.74, 0.04], s: [0.95, 1.15, 1] })
    b.rock(0.06, { c: glow, glow: 2, p: [x * 1.3, 0.85, 0.12] })
    if (hi) {
      b.torus(0.235, 0.022, 12, { c: glow, glow: 1.5, p: [x * 1.03, 0.95, 0.02], r: [Math.PI / 2, 0, 0] })
      // punho: nós de pedra
      for (let i = 0; i < 4; i++) b.rock(0.1, { c: rock, p: [x * 1.04 + (i - 1.5) * 0.11, 0.53, 0.2], s: [0.95, 1.15, 1] })
    }
  }
}

/** Cantoneira de ferro com rebites. */
function strap(b: MeshBuilder, w: number, h: number, d: number, p: [number, number, number], metal: string) {
  b.box(w, h, d, { c: metal, metal: 0.75, p })
  if (b.hi) for (const s of [1, -1]) b.ball(0.022, { c: '#c9ced6', metal: 0.9, p: [p[0] + (w / 2 + 0.004) * Math.sign(p[0] || 1), p[1], p[2] + s * d * 0.28] }, 0)
}

export function catapult(b: MeshBuilder, o: { wood: string; cloth: string; metal: string }) {
  const hi = b.hi
  const rope = '#c2a874'
  b.reg(SURF.madeira, o.wood, '#6a4a2a', '#7a5230', '#3a2a1c').reg(SURF.rocha, '#7f7b72', '#948f84').reg(SURF.pano, o.cloth, rope)
  b.bone(BONE.corpo)
  for (const s of [1, -1]) {
    b.box(0.18, 0.22, 2.5, { c: o.wood, p: [0.62 * s, 0.6, 0] })
    b.box(0.16, 1.15, 0.18, { c: o.wood, p: [0.56 * s, 1.2, 0.25], r: [-0.12, 0, 0] })
    b.box(0.12, 1.1, 0.13, { c: '#6a4a2a', p: [0.56 * s, 1.1, 0.72], r: [-0.75, 0, 0] })
    if (hi) b.box(0.11, 1.0, 0.12, { c: '#6a4a2a', p: [0.56 * s, 1.08, -0.2], r: [0.68, 0, 0] })
    // pano do exército com barra em pontas
    b.cloth(0.95, 0.5, hi ? 7 : 3, hi ? 3 : 1, { c: o.cloth, ao: 0.3 }, (u, v) => [(0.725 + Math.sin(u * 15) * 0.016 * v) * s, 0.72 - v * 0.42 - (v > 0.95 ? Math.abs(Math.sin(u * Math.PI * 3)) * 0.1 : 0), (0.5 - u) * 0.95 * s - 0.4])
    for (const z of [-1.16, 1.16]) strap(b, 0.2, 0.25, 0.16, [0.62 * s, 0.6, z], o.metal)
    strap(b, 0.18, 0.18, 0.24, [0.56 * s, 1.72, 0.19], o.metal)
    if (hi) {
      b.cyl(0.17, 0.17, 0.07, 10, { c: o.metal, metal: 0.8, p: [0.74 * s, 0.78, 0.1], r: [0, 0, Math.PI / 2] })
      for (let i = 0; i < 4; i++) b.box(0.05, 0.42, 0.05, { c: '#6a4a2a', p: [0.8 * s, 0.78, 0.1], r: [(i * Math.PI) / 4, 0, 0] })
      b.beam([0.62 * s, 0.7, -1.18], [0.62 * s, 1.5, -1.24], 0.022, { c: '#6a4a2a' }, 0.018, 5)
    }
  }
  for (const z of [-1.05, 0, 1.05]) b.box(1.3, 0.16, 0.18, { c: o.wood, p: [0, 0.6, z] })
  b.box(1.3, 0.16, 0.2, { c: o.metal, metal: 0.7, p: [0, 1.75, 0.18] })
  b.cyl(0.13, 0.13, 1.2, 10, { c: rope, p: [0, 0.78, 0.1], r: [0, 0, Math.PI / 2] })
  if (hi) {
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.torus(0.135, 0.022, 10, { c: rope, p: [(0.16 + i * 0.09) * s, 0.78, 0.1], r: [0, Math.PI / 2, 0] })
    // almofada do batente e munição
    b.cyl(0.13, 0.13, 0.7, 9, { c: o.cloth, p: [0, 1.76, 0.02], r: [0, 0, Math.PI / 2] })
    for (const [x, y, z, r] of [[-0.2, 0.78, -0.72, 0.17], [0.18, 0.77, -0.68, 0.16], [0, 0.78, -0.95, 0.15], [0, 1.0, -0.78, 0.15]] as const) b.rock(r, { c: '#948f84', p: [x, y, z] })
    // flâmulas
    for (const s of [1, -1]) b.cloth(0.1, 0.3, 2, 3, { c: o.cloth }, (u, v) => [0.62 * s + Math.sin(v * 4) * 0.02, 1.48 - u * 0.2 * (1 - v), -1.24 - v * 0.34])
  }
  b.bone(BONE.catapulta, [0, 0.8, 0.1])
  b.push([0, 0.8, 0.1], [-1.05, 0, 0])
  b.box(0.17, 2.1, 0.17, { c: o.wood, p: [0, 0.95, 0] })
  if (hi) for (const y of [0.3, 0.75, 1.2, 1.62]) b.box(0.2, 0.09, 0.2, { c: y === 0.75 || y === 1.62 ? o.metal : rope, metal: y === 0.75 || y === 1.62 ? 0.75 : 0, p: [0, y, 0] })
  b.cyl(0.34, 0.2, 0.2, 10, { c: '#6a4a2a', p: [0, 2, 0.1], r: [1.2, 0, 0] })
  if (hi) b.torus(0.33, 0.03, 14, { c: o.metal, metal: 0.8, p: [0, 2.03, 0.19], r: [-0.37, 0, 0] })
  b.rock(0.26, { c: '#7f7b72', p: [0, 2.03, 0.26] })
  b.pop()
  wheels(b, 0.78, [-0.9, 0.9], 0.45, o)
}

function wheels(b: MeshBuilder, x: number, zs: number[], r: number, o: { wood: string; metal: string }) {
  for (const s of [1, -1]) for (const z of zs) {
    b.bone(BONE.roda, [x * s, r, z])
    b.torus(r - 0.06, 0.07, b.hi ? 18 : 12, { c: o.wood, p: [x * s, r, z], r: [0, Math.PI / 2, 0] })
    // aro de ferro
    if (b.hi) b.torus(r - 0.01, 0.032, 18, { c: o.metal, metal: 0.75, p: [x * s, r, z], r: [0, Math.PI / 2, 0], s: [1, 1, 1.9] })
    for (let i = 0; i < (b.hi ? 4 : 3); i++) b.box(0.07, r * 1.8, 0.07, { c: '#6a4a2a', p: [x * s, r, z], r: [(i * Math.PI) / (b.hi ? 4 : 3), 0, 0] })
    b.cyl(0.1, 0.1, 0.18, 8, { c: o.metal, metal: 0.7, p: [x * s, r, z], r: [0, 0, Math.PI / 2] })
    if (b.hi) b.dome(0.075, 1.5, { c: '#c9ced6', metal: 0.9, p: [(x + 0.08) * s, r, z], r: [0, 0, -Math.PI / 2 * s] })
  }
}

export function ram(b: MeshBuilder, o: { wood: string; roof: string; metal: string }) {
  const hi = b.hi
  const rope = '#c2a874'
  b.reg(SURF.madeira, o.wood, '#6a4a2a', '#7a5230', '#3a2a1c').reg(SURF.rocha, '#7f7b72').reg(SURF.pano, o.roof, rope)
  b.bone(BONE.corpo)
  for (const s of [1, -1]) {
    b.box(0.16, 0.18, 3, { c: o.wood, p: [0.8 * s, 0.6, 0] })
    for (const z of [-1.2, 0, 1.2]) {
      b.box(0.14, 1.3, 0.14, { c: o.wood, p: [0.78 * s, 1.2, z] })
      strap(b, 0.17, 0.14, 0.2, [0.79 * s, 1.72, z], o.metal)
    }
    if (hi) for (const z of [-0.6, 0.6]) for (const q of [1, -1]) b.beam([0.78 * s, 0.68, z - q * 0.52], [0.78 * s, 1.7, z + q * 0.52], 0.045, { c: '#6a4a2a' }, 0.045, 4)
    // telhado: tábuas sobrepostas cobertas por um pano de guerra
    if (hi) for (let r = 0; r < 4; r++) b.push([(0.13 + r * 0.26) * s, 2.37 - r * 0.228, 0], [0, 0, (-0.72 + 0.09) * s]).box(0.4, 0.06, 3.3 - (r % 2) * 0.07, { c: r % 2 ? '#6a4a2a' : '#7a5230' }).pop()
    else b.box(1.35, 0.09, 3.3, { c: o.roof, p: [0.52 * s, 2.02, 0], r: [0, 0, -0.72 * s] })
    if (hi) for (const z of [-0.95, 0.1, 1.15]) b.cloth(0.62, 1.1, 3, 6, { c: o.roof, ao: 0.1 }, (u, v) => {
      const q = Math.min(1, v / 0.86) * 1.06
      const f = Math.max(0, v - 0.86) / 0.14
      return [(0.02 + q * 1.0) * s, 2.53 - q * 0.875 - f * 0.26 - (v > 0.97 ? (1 - Math.abs(u - 0.5) * 2) * 0.1 : 0), z + (0.5 - u) * 0.62 * s]
    })
    // escudos pendurados na lateral
    if (hi) for (const z of [-0.6, 0.6]) {
      b.cyl(0.26, 0.26, 0.05, 12, { c: o.roof, p: [0.9 * s, 1.16, z], r: [0, 0, Math.PI / 2] })
      b.torus(0.26, 0.025, 14, { c: o.metal, metal: 0.8, p: [0.91 * s, 1.16, z], r: [0, Math.PI / 2, 0] })
      b.dome(0.075, 1.5, { c: o.metal, metal: 0.9, p: [0.92 * s, 1.16, z], r: [0, 0, -Math.PI / 2 * s] })
    }
  }
  b.box(0.14, 0.14, 3.3, { c: '#3a2a1c', p: [0, 2.45, 0] })
  for (const z of hi ? [-1.5, -0.75, 0, 0.75, 1.5] : [0]) b.cyl(0, 0.055, 0.26, 5, { c: o.metal, metal: 0.8, p: [0, 2.62, z] })
  for (const z of [-1.55, 1.55]) b.box(1.4, 0.13, 0.13, { c: o.wood, p: [0, 1.72, z] })
  // tronco oscilante com cabeça de carneiro de ferro
  b.bone(BONE.tronco, [0, 1.1, 0])
  b.cyl(0.24, 0.24, 3.4, hi ? 12 : 9, { c: '#7a5230', p: [0, 1.1, 0.25], r: [Math.PI / 2, 0, 0] })
  if (hi) {
    for (const z of [-1.1, -0.2, 0.7, 1.4]) b.torus(0.25, 0.035, 14, { c: o.metal, metal: 0.8, p: [0, 1.1, z], s: [1, 1, 1.8] })
    for (const z of [-0.8, 1.0]) for (const s of [1, -1]) b.tube([[0.2 * s, 1.2, z], [0.28 * s, 1.5, z], [0.1 * s, 2.3, z]], [0.028, 0.028, 0.028], 5, { c: rope })
  }
  const m = { c: o.metal, metal: 0.85 }
  b.body([{ y: 0, w: 0.6, d: 0.58 }, { y: 0.14, w: 0.6, d: 0.6 }, { y: 0.36, w: 0.46, d: 0.5 }, { y: 0.6, w: 0.34, d: 0.38, z: 0.05 }, { y: 0.74, w: 0.26, d: 0.24, z: 0.07 }], { ...m, p: [0, 1.1, 1.85], r: [Math.PI / 2, 0, 0] })
  for (const s of [1, -1]) {
    // chifres em caracol
    const n = hi ? 9 : 6
    b.tube(Array.from({ length: n }, (_, i) => {
      const a = 0.6 + (i / (n - 1)) * 5
      const r = 0.25 - (i / (n - 1)) * 0.13
      return [(0.24 + (i / (n - 1)) * 0.2) * s, 1.22 + Math.sin(a) * r, 2.02 - Math.cos(a) * r] as [number, number, number]
    }), Array.from({ length: n }, (_, i) => 0.085 * (1 - i / (n - 1))), hi ? 7 : 5, { c: '#d6c9a4' })
    b.ball(0.045, { c: '#ff8a3c', glow: 1.6, p: [0.185 * s, 1.22, 2.3], s: [0.6, 0.8, 1] }, 0)
    if (hi) b.ball(0.025, { c: '#15100d', p: [0.07 * s, 1.06, 2.59] }, 0)
  }
  wheels(b, 0.95, [-1.05, 1.05], 0.48, o)
}
