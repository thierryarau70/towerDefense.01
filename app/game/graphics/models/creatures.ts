import { SURF } from '../materials'
import { BONE, type MeshBuilder } from '../MeshBuilder'
import { humanoid, type HumanoidOpts } from './humanoid'

export function horse(b: MeshBuilder, o: { coat: string; mane: string; cloth: string; trim: string; armor?: string }) {
  const c = o.coat
  b.reg(SURF.pele, c).reg(SURF.casca, o.mane).reg(SURF.pano, o.cloth).reg(SURF.couro, '#4a2f1c')
  b.bone(BONE.corpo)
  b.loft([{ y: 0.72, w: 0.4, d: 1.1 }, { y: 0.92, w: 0.56, d: 1.42 }, { y: 1.16, w: 0.52, d: 1.4 }, { y: 1.28, w: 0.3, d: 1.1 }], { c })
  // manta
  b.loft([{ y: 0.66, w: 0.66, d: 0.98 }, { y: 1.0, w: 0.64, d: 1.0 }, { y: 1.31, w: 0.36, d: 0.9 }], { c: o.cloth, p: [0, 0, -0.08] })
  b.loft([{ y: 0.64, w: 0.68, d: 1.0 }, { y: 0.72, w: 0.67, d: 1.0 }], { c: o.trim, metal: 0.6, p: [0, 0, -0.08] })
  b.box(0.34, 0.12, 0.44, { c: '#4a2f1c', p: [0, 1.34, -0.05] })
  b.box(0.32, 0.2, 0.07, { c: '#4a2f1c', p: [0, 1.42, -0.28] })
  // pescoço e cabeça
  b.bone(BONE.cabeca, [0, 1.2, 0.55])
  b.loft([{ y: 0, w: 0.34, d: 0.5 }, { y: 0.35, w: 0.27, d: 0.38 }, { y: 0.68, w: 0.22, d: 0.3 }], { c, p: [0, 1.05, 0.52], r: [0.55, 0, 0] })
  b.loft([{ y: 0, w: 0.19, d: 0.18 }, { y: 0.26, w: 0.2, d: 0.22 }, { y: 0.5, w: 0.25, d: 0.3 }], { c, p: [0, 1.48, 1.32], r: [-1.05, 0, 0] })
  if (o.armor) b.loft([{ y: 0.05, w: 0.2, d: 0.06 }, { y: 0.5, w: 0.24, d: 0.08 }], { c: o.armor, metal: 0.85, p: [0, 1.57, 1.36], r: [-1.05, 0, 0] })
  for (const s of [1, -1]) {
    b.cyl(0, 0.05, 0.15, 4, { c, p: [0.08 * s, 1.86, 0.93] })
    b.box(0.02, 0.05, 0.05, { c: '#15100c', p: [0.125 * s, 1.68, 1.08] })
  }
  for (let i = 0; i < 5; i++) b.box(0.07, 0.24, 0.16, { c: o.mane, p: [0, 1.76 - i * 0.13, 0.72 - i * 0.08], r: [0.55, 0, 0] })
  // cauda
  b.bone(BONE.cauda, [0, 1.15, -0.7])
  b.loft([{ y: -0.72, w: 0.1, d: 0.12 }, { y: -0.3, w: 0.17, d: 0.18 }, { y: 0, w: 0.1, d: 0.1 }], { c: o.mane, p: [0, 1.15, -0.74], r: [0.28, 0, 0] })
  // patas em trote (diagonais em fase)
  const legs: [number, number, boolean][] = [[0.17, 0.48, true], [-0.17, 0.48, false], [0.17, -0.5, false], [-0.17, -0.5, true]]
  for (const [x, z, first] of legs) {
    const hip: [number, number, number] = [x, 0.85, z]
    const knee: [number, number, number] = [x, 0.45, z]
    b.bone(first ? BONE.pernaE : BONE.pernaD, hip)
    b.loft([{ y: 0.42, w: 0.15, d: 0.17 }, { y: 0.9, w: 0.23, d: 0.32 }], { c, p: [x, 0, z] })
    b.bone(first ? BONE.canelaE : BONE.canelaD, knee, hip)
    b.loft([{ y: 0.1, w: 0.1, d: 0.12 }, { y: 0.46, w: 0.14, d: 0.16 }], { c, p: [x, 0, z] })
    b.loft([{ y: 0, w: 0.17, d: 0.2 }, { y: 0.12, w: 0.13, d: 0.15 }], { c: '#2a201a', p: [x, 0, z + 0.02] })
  }
}

export function rider(b: MeshBuilder, h: Parameters<typeof horse>[1], r: HumanoidOpts) {
  horse(b, h)
  humanoid(b, { ...r, mounted: true })
}

export function dragon(b: MeshBuilder, o: { scale: string; belly: string; wing: string; horn: string; eye: string; size: number; crown?: boolean }) {
  b.reg(SURF.malha, o.scale).reg(SURF.couro, o.belly, o.wing)
  b.push([0, 2.6, 0], [0, 0, 0], o.size)
  b.bone(BONE.corpo)
  b.loft([{ y: -0.95, w: 0.24, d: 0.26 }, { y: -0.4, w: 0.66, d: 0.6 }, { y: 0.35, w: 0.82, d: 0.76 }, { y: 0.9, w: 0.5, d: 0.5 }], { c: o.scale, r: [Math.PI / 2, 0, 0] })
  b.loft([{ y: -0.7, w: 0.3, d: 0.2 }, { y: 0.1, w: 0.52, d: 0.3 }, { y: 0.8, w: 0.34, d: 0.2 }], { c: o.belly, r: [Math.PI / 2, 0, 0], p: [0, -0.28, 0] })
  for (let i = 0; i < 7; i++) b.cyl(0, 0.07, 0.24 - Math.abs(i - 3) * 0.02, 4, { c: o.horn, p: [0, 0.42 - Math.abs(i - 3.4) * 0.045, 0.75 - i * 0.26], r: [-0.4, 0, 0] })
  // pescoço e cabeça
  b.bone(BONE.cabeca, [0, 0.1 + 2.6, 0.8])
  b.loft([{ y: 0, w: 0.46, d: 0.46 }, { y: 0.45, w: 0.32, d: 0.34 }, { y: 0.85, w: 0.27, d: 0.28 }], { c: o.scale, p: [0, 0.08, 0.75], r: [0.75, 0, 0] })
  b.push([0, 0.72, 1.42])
  b.loft([{ y: 0, w: 0.22, d: 0.16 }, { y: 0.34, w: 0.3, d: 0.22 }, { y: 0.62, w: 0.4, d: 0.34 }, { y: 0.8, w: 0.26, d: 0.24 }], { c: o.scale, p: [0, 0.02, 0.62], r: [-Math.PI / 2, 0, 0] })
  b.loft([{ y: 0, w: 0.16, d: 0.07 }, { y: 0.55, w: 0.3, d: 0.1 }], { c: o.belly, p: [0, -0.16, 0.54], r: [-Math.PI / 2 - 0.16, 0, 0] })
  for (const s of [1, -1]) {
    b.box(0.03, 0.075, 0.11, { c: o.eye, glow: 3, p: [0.185 * s, 0.08, 0.06] })
    b.cyl(0, 0.07, 0.55, 5, { c: o.horn, p: [0.15 * s, 0.24, -0.32], r: [-1.15, 0, -0.2 * s] })
    if (o.crown) b.cyl(0, 0.05, 0.36, 5, { c: o.horn, p: [0.24 * s, 0.1, -0.26], r: [-1.3, 0, -0.7 * s] })
    if (b.hi) for (let i = 0; i < 3; i++) b.cyl(0, 0.022, 0.09, 4, { c: '#fff4d6', p: [(0.09 + i * 0.022) * s, -0.09, 0.52 - i * 0.14], r: [Math.PI, 0, 0] })
  }
  b.pop()
  // cauda
  b.bone(BONE.cauda, [0, 2.6, -0.8])
  b.loft([{ y: 0, w: 0.4, d: 0.38 }, { y: 0.9, w: 0.22, d: 0.22, z: 0.12 }, { y: 1.9, w: 0.07, d: 0.08, z: 0.1 }], { c: o.scale, p: [0, 0, -0.8], r: [-Math.PI / 2, 0, 0] })
  b.plate([[0, 0], [0.2, 0.16], [0, 0.5], [-0.2, 0.16]], 0.05, { c: o.horn, p: [0, 0.1, -2.6], r: [-Math.PI / 2, 0, 0] })
  // pernas recolhidas
  b.bone(BONE.corpo)
  for (const s of [1, -1]) for (const z of [0.45, -0.5]) {
    b.loft([{ y: -0.42, w: 0.14, d: 0.16 }, { y: 0, w: 0.27, d: 0.3 }], { c: o.scale, p: [0.34 * s, -0.12, z], r: [0.5, 0, 0.2 * s] })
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
