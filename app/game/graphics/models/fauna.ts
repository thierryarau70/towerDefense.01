import type { BufferGeometry } from 'three'
import { SURF } from '../materials'
import { BONE, MeshBuilder } from '../MeshBuilder'
import { wolf } from './creatures'

/** Ave (ou borboleta, em escala pequena): corpo fino e asas que o shader bate. */
export function birdGeo(c: string, wing: string, beak: string | null): BufferGeometry {
  const b = new MeshBuilder(true)
  b.bone(BONE.corpo)
  b.body([{ y: -0.3, w: 0.03, d: 0.02 }, { y: -0.12, w: 0.13, d: 0.11 }, { y: 0.1, w: 0.16, d: 0.14 }, { y: 0.26, w: 0.09, d: 0.09 }], { c, r: [Math.PI / 2, 0, 0] })
  b.ball(0.065, { c, p: [0, 0.035, 0.32] })
  if (beak) b.cyl(0, 0.022, 0.1, 4, { c: beak, p: [0, 0.025, 0.41], r: [Math.PI / 2, 0, 0] })
  b.add([-0.09, 0, -0.44, 0.09, 0, -0.44, 0, 0.01, -0.18, 0, 0.01, -0.18, 0.09, 0, -0.44, -0.09, 0, -0.44], { c: wing })
  for (const s of [1, -1]) {
    b.bone(s > 0 ? BONE.asaE : BONE.asaD, [0.05 * s, 0.03, 0.06])
    const v = (x: number, z: number) => [x * s, 0.03, z]
    const tri = (...p: number[][]) => b.add([...p.flat(), ...[...p].reverse().flat()], { c: wing, jitter: 0.08 })
    tri(v(0.05, 0.2), v(0.05, -0.1), v(0.45, -0.06))
    tri(v(0.05, 0.2), v(0.45, -0.06), v(0.42, 0.2))
    tri(v(0.42, 0.2), v(0.45, -0.06), v(0.86, -0.08))
  }
  return b.build()
}

export function deerGeo(o: { coat: string; belly: string; horn: string; glow?: number }): BufferGeometry {
  const b = new MeshBuilder(true)
  const { coat: c, belly } = o
  b.reg(SURF.pele, c, belly)
  b.bone(BONE.corpo)
  b.push([0, 0, 0], [Math.PI / 2, 0, 0])
  const S = (z: number, w: number, d: number, y: number) => ({ y: z, w, d, z: -y })
  b.body([S(-0.58, 0.12, 0.14, 0.98), S(-0.48, 0.27, 0.32, 0.95), S(-0.2, 0.3, 0.36, 0.9), S(0.12, 0.29, 0.36, 0.89), S(0.36, 0.27, 0.38, 0.94), S(0.5, 0.14, 0.2, 1.02)], { c })
  b.pop()
  b.ball(0.1, { c: belly, p: [0, 0.99, -0.58], s: [0.7, 1, 0.6] })
  b.bone(BONE.cabeca, [0, 1.02, 0.44])
  b.body([{ y: 0, w: 0.17, d: 0.22 }, { y: 0.25, w: 0.12, d: 0.16 }, { y: 0.48, w: 0.1, d: 0.13 }], { c, p: [0, 0.98, 0.4], r: [0.5, 0, 0] })
  b.body([{ y: 0, w: 0.13, d: 0.14 }, { y: 0.14, w: 0.11, d: 0.12 }, { y: 0.3, w: 0.06, d: 0.06 }], { c, p: [0, 1.46, 0.6], r: [1.75, 0, 0] })
  b.ball(0.025, { c: '#1a1210', p: [0, 1.42, 0.91] })
  for (const s of [1, -1]) {
    b.cyl(0, 0.045, 0.17, 4, { c, p: [0.13 * s, 1.53, 0.58], r: [0, 0, -1.1 * s] })
    b.ball(0.02, { c: '#120d0a', p: [0.065 * s, 1.48, 0.7] })
    const g = o.glow ?? 0
    b.tube([[0.04 * s, 1.53, 0.6], [0.13 * s, 1.7, 0.52], [0.25 * s, 1.86, 0.56], [0.24 * s, 2.02, 0.66]], [0.022, 0.02, 0.016, 0.004], 5, { c: o.horn, glow: g })
    b.tube([[0.13 * s, 1.7, 0.52], [0.13 * s, 1.84, 0.64]], [0.016, 0.003], 4, { c: o.horn, glow: g })
    b.tube([[0.25 * s, 1.86, 0.56], [0.36 * s, 1.96, 0.5]], [0.015, 0.003], 4, { c: o.horn, glow: g })
  }
  for (const [x, z, first] of [[0.1, 0.34, true], [-0.1, 0.34, false], [0.1, -0.42, false], [-0.1, -0.42, true]] as [number, number, boolean][]) {
    const hip: [number, number, number] = [x, 0.82, z]
    b.bone(first ? BONE.pernaE : BONE.pernaD, hip)
    b.body([{ y: 0.42, w: 0.06, d: 0.07 }, { y: 0.6, w: 0.09, d: 0.13 }, { y: 0.86, w: 0.13, d: 0.24 }], { c, p: [x, 0, z] })
    b.bone(first ? BONE.canelaE : BONE.canelaD, [x, 0.44, z], hip)
    b.body([{ y: 0.06, w: 0.04, d: 0.045 }, { y: 0.3, w: 0.045, d: 0.05 }, { y: 0.45, w: 0.06, d: 0.07 }], { c, p: [x, 0, z] })
    b.body([{ y: 0, w: 0.065, d: 0.085 }, { y: 0.08, w: 0.045, d: 0.05 }], { c: '#2a201a', p: [x, 0, z] })
  }
  return b.build()
}

export function rabbitGeo(c: string, belly: string): BufferGeometry {
  const b = new MeshBuilder(true)
  b.reg(SURF.casca, c)
  b.bone(BONE.corpo)
  b.ball(0.17, { c, p: [0, 0.17, -0.06], s: [0.85, 0.9, 1.25] })
  b.ball(0.1, { c, p: [0, 0.27, 0.17], s: [0.9, 0.95, 1.1] })
  b.ball(0.06, { c: belly, p: [0, 0.2, -0.28] })
  for (const s of [1, -1]) {
    b.body([{ y: 0, w: 0.035, d: 0.02 }, { y: 0.1, w: 0.055, d: 0.025 }, { y: 0.2, w: 0.01, d: 0.01 }], { c, p: [0.04 * s, 0.34, 0.13], r: [-0.25, 0, -0.14 * s] })
    b.ball(0.014, { c: '#120d0a', p: [0.065 * s, 0.29, 0.24] })
    b.ball(0.05, { c, p: [0.08 * s, 0.05, 0.12], s: [0.7, 0.7, 1.5] })
    b.ball(0.07, { c, p: [0.11 * s, 0.07, -0.12], s: [0.7, 0.8, 1.7] })
  }
  return b.build()
}

export function frogGeo(c: string): BufferGeometry {
  const b = new MeshBuilder(true)
  b.bone(BONE.corpo)
  b.ball(0.14, { c, p: [0, 0.1, 0], s: [1, 0.65, 1.2] })
  for (const s of [1, -1]) {
    b.ball(0.035, { c: '#e0c94a', p: [0.065 * s, 0.19, 0.1] })
    b.ball(0.018, { c: '#120d0a', p: [0.08 * s, 0.195, 0.125] })
    b.ball(0.06, { c, p: [0.14 * s, 0.05, -0.08], s: [0.7, 0.6, 1.6] })
  }
  return b.build()
}

export function foxGeo(c: string, dark: string, belly: string): BufferGeometry {
  const b = new MeshBuilder(true)
  wolf(b, { coat: c, dark, belly, eye: '#3a2a14', size: 0.62 })
  return b.build()
}
