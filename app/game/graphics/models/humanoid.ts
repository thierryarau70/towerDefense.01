import { BONE, type MeshBuilder } from '../MeshBuilder'

type V3 = [number, number, number]
export type Helm = 'nenhum' | 'capuz' | 'gorro' | 'chapeu' | 'elmo' | 'grande' | 'chifres' | 'coroa' | 'alado' | 'caveira' | 'mago' | 'mitra'
export type Weapon = 'espada' | 'machado' | 'lanca' | 'arco' | 'cajado' | 'martelo' | 'adagas' | 'alabarda' | 'clava' | 'machadao' | 'forcado' | 'montante' | 'foice' | 'nenhuma'
export type Shield = 'nenhum' | 'redondo' | 'kite' | 'torre'

export interface HumanoidOpts {
  skin?: string
  cloth: string
  cloth2: string
  leather?: string
  metal?: string
  trim?: string
  /** 0 pano, 1 couro, 2 malha, 3 placas, 4 placas ornamentadas */
  armor: 0 | 1 | 2 | 3 | 4
  helm: Helm
  weapon: Weapon
  shield: Shield
  cape?: string
  beard?: string
  bulk?: number
  hunch?: number
  skeleton?: boolean
  robe?: boolean
  tusks?: boolean
  shoulders?: number
  weaponGlow?: string
  weaponScale?: number
  eyes?: string
  mounted?: boolean
  emblem?: string
  plume?: string
}

const HIP = 0.82
const KNEE = 0.43

/** Estilo de animação de ataque usado no shader. */
export const attackStyle = (w: Weapon) => (w === 'arco' ? 1 : w === 'cajado' || w === 'nenhuma' ? 2 : w === 'lanca' || w === 'forcado' ? 3 : w === 'machadao' || w === 'montante' || w === 'alabarda' || w === 'foice' ? 4 : 0)

export function humanoid(b: MeshBuilder, o: HumanoidOpts) {
  const k = o.bulk ?? 1
  const skin = o.skin ?? '#d9a679'
  const metal = o.metal ?? '#a9b0ba'
  const trim = o.trim ?? '#c9a24a'
  const leather = o.leather ?? '#5b3d26'
  const A = o.armor
  const plate = A >= 3
  const sk = o.skeleton
  const bone = '#e2dcc4'
  const my = o.mounted ? 0.62 : 0
  b.push([0, my, 0])

  /* pernas articuladas */
  for (const s of [1, -1]) {
    const x = 0.155 * s * (0.85 + k * 0.15)
    const hip: V3 = [x, HIP + my, 0]
    const knee: V3 = [x, KNEE + my, 0.01]
    const up = s > 0 ? BONE.pernaE : BONE.pernaD
    const lo = s > 0 ? BONE.canelaE : BONE.canelaD
    const legC = plate ? metal : sk ? bone : A >= 1 ? leather : o.cloth2
    if (o.mounted) {
      // cavaleiro: pernas abertas sobre a sela, sem balanço
      b.bone(BONE.corpo)
      b.loft([{ y: 0, w: 0.2, d: 0.22 }, { y: 0.44, w: 0.26, d: 0.28 }], { c: legC, metal: plate ? 0.8 : 0, p: [x * 2.3, 0.42, 0.12], r: [-0.75, 0, s * 0.35] })
      b.loft([{ y: -0.42, w: 0.15, d: 0.17 }, { y: 0, w: 0.2, d: 0.22 }], { c: legC, metal: plate ? 0.8 : 0, p: [x * 2.7, 0.46, 0.18], r: [0.25, 0, 0] })
      b.box(0.17, 0.12, 0.32, { c: leather, p: [x * 2.7, 0.02, 0.14] })
      continue
    }
    if (o.robe) continue
    b.bone(up, hip)
    if (sk) b.cyl(0.045, 0.04, 0.4, 5, { c: bone, p: [x, 0.62, 0] })
    else b.loft([{ y: KNEE - 0.02, w: 0.19 * k, d: 0.2 }, { y: 0.62, w: 0.24 * k, d: 0.25 }, { y: HIP + 0.02, w: 0.25 * k, d: 0.27 }], { c: A >= 3 ? metal : o.cloth2, metal: plate ? 0.75 : 0, p: [x, 0, 0] })
    b.bone(lo, knee, hip)
    if (sk) {
      b.cyl(0.035, 0.03, 0.38, 5, { c: bone, p: [x, 0.24, 0] })
      b.ball(0.06, { c: bone, p: [x, KNEE, 0.01] }, 0)
      b.box(0.11, 0.07, 0.26, { c: bone, p: [x, 0.04, 0.05] })
    } else {
      b.loft([{ y: 0.1, w: 0.16 * k, d: 0.18 }, { y: 0.32, w: 0.2 * k, d: 0.22 }, { y: KNEE + 0.02, w: 0.17 * k, d: 0.19 }], { c: legC, metal: plate ? 0.8 : 0, p: [x, 0, 0] })
      if (plate && b.hi) b.ball(0.105, { c: trim, metal: 0.8, p: [x, KNEE, 0.07], s: [1, 1, 0.7] }, 0)
      // bota
      b.loft([{ y: 0, w: 0.2 * k, d: 0.36, z: 0.05, b: 0.35 }, { y: 0.09, w: 0.19 * k, d: 0.32, z: 0.03, b: 0.4 }, { y: 0.17, w: 0.17 * k, d: 0.2 }], { c: plate ? metal : leather, metal: plate ? 0.7 : 0, p: [x, 0, 0] })
    }
  }

  /* tronco */
  b.bone(BONE.corpo, [0, HIP, 0])
  const lean = o.hunch ?? 0
  b.push([0, HIP, 0], [lean, 0, 0])
  b.push([0, -HIP, 0])
  if (sk) {
    b.cyl(0.05, 0.06, 0.55, 5, { c: bone, p: [0, 1.08, -0.04] })
    for (let i = 0; i < 4; i++) b.torus(0.2 - i * 0.015, 0.026, 8, { c: bone, p: [0, 1.32 - i * 0.1, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.75, 1] })
    b.loft([{ y: 0.76, w: 0.3, d: 0.2 }, { y: 0.86, w: 0.24, d: 0.16 }], { c: bone })
    b.box(0.5, 0.06, 0.1, { c: bone, p: [0, 1.4, 0] })
    b.cloth(0.34, 0.34, 2, 2, { c: o.cloth, p: [-0.17, 0.86, 0.13] })
  } else {
    const chest = plate ? metal : A === 2 ? '#7f868f' : A === 1 ? leather : o.cloth
    b.loft([
      { y: HIP - 0.04, w: 0.44 * k, d: 0.32 * k },
      { y: 1.0, w: 0.42 * k, d: 0.31 * k },
      { y: 1.24, w: 0.56 * k, d: 0.38 * k, z: 0.01 },
      { y: 1.4, w: 0.5 * k, d: 0.32 * k },
      { y: 1.46, w: 0.24 * k, d: 0.22 * k },
    ], { c: chest, metal: plate ? 0.85 : A === 2 ? 0.55 : 0 })
    // saiote / túnica
    const hem = o.robe ? 0.02 : 0.55
    b.loft([{ y: hem, w: (o.robe ? 0.74 : 0.56) * k, d: (o.robe ? 0.66 : 0.46) * k }, { y: 0.98, w: 0.45 * k, d: 0.34 * k }], { c: o.cloth, c2: o.cloth, ao: 0.4 })
    if (o.robe) b.loft([{ y: 0.02, w: 0.76 * k, d: 0.68 * k }, { y: 0.12, w: 0.72 * k, d: 0.64 * k }], { c: trim, metal: 0.3 })
    // tabardo com emblema
    if (A >= 2) {
      b.loft([{ y: 0.5, w: 0.3 * k, d: 0.04 }, { y: 0.95, w: 0.26 * k, d: 0.04 }, { y: 1.3, w: 0.3 * k, d: 0.04 }], { c: o.cloth, p: [0, 0, 0.2 * k], r: [0.02, 0, 0] })
      if (b.hi) b.plate([[0, -0.1], [0.08, 0], [0, 0.1], [-0.08, 0]], 0.02, { c: o.emblem ?? trim, metal: 0.6, p: [0, 1.13, 0.232 * k] })
    }
    // cinto e fivela
    b.loft([{ y: 0.92, w: 0.47 * k, d: 0.36 * k }, { y: 1.0, w: 0.47 * k, d: 0.36 * k }], { c: leather })
    if (b.hi) {
      b.box(0.1, 0.09, 0.03, { c: trim, metal: 0.9, p: [0, 0.96, 0.19 * k] })
      b.box(0.1, 0.13, 0.1, { c: leather, p: [0.2 * k, 0.87, 0.1] })
    }
    if (A >= 4) b.loft([{ y: 1.38, w: 0.52 * k, d: 0.36 * k }, { y: 1.44, w: 0.4 * k, d: 0.3 * k }], { c: trim, metal: 0.9 })
    if (A === 1 && b.hi) b.box(0.08, 0.62, 0.03, { c: '#3d2817', p: [0, 1.18, 0.2 * k], r: [0, 0, 0.62] })
  }

  /* ombreiras */
  const sh = o.shoulders ?? (plate ? 1 : A === 2 ? 0.8 : 0)
  const shX = 0.33 * k
  if (sh > 0) {
    for (const s of [1, -1]) {
      b.ball(0.17 * sh, { c: sk ? '#6b665a' : A === 1 ? leather : metal, metal: A === 1 ? 0 : 0.85, p: [shX * s * 1.08, 1.4, 0], s: [1.05, 0.82, 1.1], r: [0, 0, -0.25 * s] })
      if (b.hi && A >= 3) b.torus(0.15 * sh, 0.022, 10, { c: trim, metal: 0.9, p: [shX * s * 1.12, 1.35, 0], r: [Math.PI / 2, 0.25 * s, 0] })
      if (sh > 1.2) b.cyl(0, 0.05 * sh, 0.24 * sh, 5, { c: trim, metal: 0.8, p: [shX * s * 1.25, 1.55, 0], r: [0, 0, -0.45 * s] })
    }
  }

  /* cabeça */
  const headY = 1.68
  b.bone(BONE.cabeca, [0, 1.46, 0])
  b.push([0, 0, lean * 0.35])
  if (sk) {
    b.loft([{ y: 1.54, w: 0.17, d: 0.18, z: 0.03 }, { y: 1.62, w: 0.26, d: 0.28 }, { y: 1.78, w: 0.29, d: 0.32 }, { y: 1.88, w: 0.18, d: 0.2 }], { c: bone })
    for (const s of [1, -1]) b.box(0.075, 0.075, 0.03, { c: o.eyes ?? '#1a1512', glow: o.eyes ? 2.2 : 0, p: [0.07 * s, 1.72, 0.155] })
    b.box(0.13, 0.035, 0.03, { c: '#3a342b', p: [0, 1.58, 0.12] })
  } else {
    b.cyl(0.085, 0.1, 0.12, 6, { c: skin, p: [0, 1.48, 0] })
    b.loft([{ y: 1.5, w: 0.2, d: 0.22, z: 0.02 }, { y: 1.58, w: 0.29, d: 0.31, z: 0.01 }, { y: 1.74, w: 0.32, d: 0.34 }, { y: 1.88, w: 0.22, d: 0.24 }], { c: skin })
    if (o.helm !== 'grande') {
      for (const s of [1, -1]) b.box(0.05, 0.055, 0.02, { c: o.eyes ?? '#221a14', glow: o.eyes ? 2 : 0, p: [0.075 * s, 1.7, 0.172] })
      if (b.hi) {
        b.box(0.05, 0.08, 0.05, { c: skin, p: [0, 1.655, 0.185] })
        for (const s of [1, -1]) b.box(0.085, 0.022, 0.025, { c: o.beard ?? '#4a3322', p: [0.075 * s, 1.75, 0.172], r: [0, 0, -0.12 * s] })
      }
    }
    if (o.tusks) for (const s of [1, -1]) b.cyl(0, 0.026, 0.13, 4, { c: '#efe6c8', p: [0.075 * s, 1.61, 0.18], r: [0.2, 0, 0] })
    if (o.beard) b.loft([{ y: 1.36, w: 0.1, d: 0.06, z: 0.15 }, { y: 1.52, w: 0.24, d: 0.14, z: 0.11 }, { y: 1.62, w: 0.3, d: 0.16, z: 0.1 }], { c: o.beard })
  }
  helm(b, o, headY, metal, trim)
  b.pop()

  /* braços articulados */
  const shY = 1.36
  const elY = 1.06
  const hY = 0.78
  for (const s of [1, -1]) {
    const x = (shX + 0.05) * s
    const sho: V3 = [x, shY + my, lean * 0.45]
    const elb: V3 = [x * 1.04, elY + my, lean * 0.45]
    b.push([0, 0, lean * 0.45])
    b.bone(s > 0 ? BONE.bracoE : BONE.bracoD, sho)
    const armC = plate ? metal : sk ? bone : A >= 2 ? '#7f868f' : o.cloth
    if (sk) b.cyl(0.035, 0.03, 0.3, 5, { c: bone, p: [x, 1.2, 0] })
    else b.loft([{ y: elY - 0.02, w: 0.15 * k, d: 0.16 * k }, { y: 1.22, w: 0.19 * k, d: 0.2 * k }, { y: shY + 0.05, w: 0.18 * k, d: 0.19 * k }], { c: armC, metal: plate ? 0.8 : A === 2 ? 0.4 : 0, p: [x, 0, 0] })
    b.bone(s > 0 ? BONE.anteE : BONE.anteD, elb, sho)
    const hx = x * 1.04
    if (sk) {
      b.cyl(0.028, 0.026, 0.28, 5, { c: bone, p: [hx, 0.92, 0] })
      b.ball(0.06, { c: bone, p: [hx, hY, 0] }, 0)
    } else {
      b.loft([{ y: 0.84, w: 0.14 * k, d: 0.15 * k }, { y: 0.98, w: 0.17 * k, d: 0.18 * k }, { y: elY + 0.02, w: 0.14 * k, d: 0.15 * k }], { c: plate ? metal : A >= 1 ? leather : o.cloth2, metal: plate ? 0.85 : 0, p: [hx, 0, 0] })
      b.ball(0.095 * Math.sqrt(k), { c: plate ? '#4a4038' : A >= 1 ? '#6b4a30' : skin, p: [hx, hY, 0], s: [0.9, 1, 1.1] }, 1)
    }
    if (s < 0) weapon(b, o, hx, hY, 1)
    else offhand(b, o, hx, hY, metal, trim)
    b.pop()
  }
  b.pop()
  b.pop()

  /* capa */
  if (o.cape) {
    b.bone(BONE.capa, [0, 1.42 + my, -0.14 * k])
    const W = 0.6 * k
    b.cloth(W, 1.1, 4, 5, { c: o.cape, ao: 0.35, jitter: 0.03 }, (u, v) => {
      const wide = 0.72 + v * 0.55
      const curve = Math.cos((u - 0.5) * Math.PI) * 0.09
      return [(u - 0.5) * W * wide, 1.44 - v * 1.08, -0.17 * k - curve - v * 0.05]
    })
    b.bone(BONE.corpo, [0, HIP, 0])
    b.loft([{ y: 1.4, w: 0.54 * k, d: 0.38 * k }, { y: 1.47, w: 0.4 * k, d: 0.3 * k }], { c: o.cape })
  }
  b.pop()
}

function helm(b: MeshBuilder, o: HumanoidOpts, y: number, metal: string, trim: string) {
  const dome = (c: string, m: number, h = 0.22) => b.loft([{ y: y + 0.01, w: 0.37, d: 0.4 }, { y: y + 0.12, w: 0.37, d: 0.4 }, { y: y + 0.12 + h * 0.6, w: 0.27, d: 0.3 }, { y: y + 0.12 + h, w: 0.08, d: 0.1 }], { c, metal: m })
  switch (o.helm) {
    case 'nenhum':
      b.loft([{ y: y + 0.02, w: 0.34, d: 0.33, z: -0.04 }, { y: y + 0.16, w: 0.35, d: 0.37, z: -0.01 }, { y: y + 0.25, w: 0.2, d: 0.24 }], { c: o.beard ?? '#5a3c22' })
      break
    case 'gorro':
      b.loft([{ y: y + 0.07, w: 0.37, d: 0.39 }, { y: y + 0.2, w: 0.36, d: 0.38 }, { y: y + 0.3, w: 0.16, d: 0.2, z: -0.05 }], { c: o.leather ?? '#6b4a30' })
      break
    case 'capuz':
      b.loft([{ y: y - 0.24, w: 0.46, d: 0.42, z: -0.03 }, { y: y - 0.12, w: 0.36, d: 0.34, z: -0.07 }, { y: y + 0.06, w: 0.4, d: 0.34, z: -0.08 }, { y: y + 0.2, w: 0.38, d: 0.42, z: -0.02 }, { y: y + 0.32, w: 0.14, d: 0.2, z: -0.1 }], { c: o.cloth2 })
      b.box(0.34, 0.09, 0.06, { c: o.cloth2, p: [0, y + 0.17, 0.18], r: [0.3, 0, 0] })
      break
    case 'chapeu':
      b.cyl(0.33, 0.35, 0.03, 12, { c: metal, metal: 0.8, p: [0, y + 0.1, 0] })
      dome(metal, 0.8, 0.16)
      break
    case 'elmo':
      dome(metal, 0.85)
      b.box(0.05, 0.2, 0.05, { c: metal, metal: 0.85, p: [0, y + 0.02, 0.205] })
      for (const s of [1, -1]) b.box(0.03, 0.2, 0.2, { c: metal, metal: 0.8, p: [0.18 * s, y - 0.06, 0.02] })
      if (b.hi) b.torus(0.2, 0.018, 12, { c: trim, metal: 0.9, p: [0, y + 0.08, 0], r: [Math.PI / 2, 0, 0], s: [0.95, 1.03, 1] })
      break
    case 'grande':
      b.loft([{ y: y - 0.2, w: 0.3, d: 0.34, z: 0.02 }, { y: y - 0.05, w: 0.4, d: 0.44, z: 0.01 }, { y: y + 0.16, w: 0.38, d: 0.42 }, { y: y + 0.28, w: 0.16, d: 0.2 }], { c: metal, metal: 0.85 })
      b.box(0.27, 0.035, 0.03, { c: o.eyes ?? '#0d0b0a', glow: o.eyes ? 2.5 : 0, p: [0, y + 0.04, 0.222] })
      b.box(0.035, 0.3, 0.03, { c: trim, metal: 0.9, p: [0, y - 0.03, 0.225] })
      break
    case 'chifres':
      dome(metal, 0.7)
      for (const s of [1, -1]) {
        b.cyl(0.045, 0.065, 0.2, 6, { c: '#d9cba6', p: [0.25 * s, y + 0.16, 0], r: [0, 0, -1.1 * s] })
        b.cyl(0, 0.045, 0.24, 6, { c: '#efe6cc', p: [0.38 * s, y + 0.29, 0], r: [0, 0, -0.35 * s] })
      }
      break
    case 'coroa':
      b.cyl(0.21, 0.19, 0.1, 10, { c: trim, metal: 0.95, p: [0, y + 0.16, 0] })
      for (let i = 0; i < 6; i++) b.cyl(0, 0.045, 0.18, 4, { c: trim, metal: 0.95, p: [Math.sin(i * 1.047) * 0.19, y + 0.28, Math.cos(i * 1.047) * 0.19] })
      if (b.hi) b.ball(0.04, { c: o.emblem ?? '#d23b4a', glow: 1.2, p: [0, y + 0.18, 0.2] }, 0)
      break
    case 'alado':
      dome(metal, 0.9)
      b.box(0.05, 0.18, 0.05, { c: trim, metal: 0.9, p: [0, y + 0.03, 0.205] })
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) b.plate([[0, 0], [0.09, 0.02], [0.03, 0.34 - i * 0.07]], 0.03, { c: '#f1ead6', p: [0.19 * s, y + 0.08, -0.02 - i * 0.07], r: [-0.4 - i * 0.25, Math.PI / 2, 0] })
      break
    case 'caveira':
      b.loft([{ y: y + 0.03, w: 0.37, d: 0.4 }, { y: y + 0.2, w: 0.36, d: 0.4 }, { y: y + 0.3, w: 0.16, d: 0.2 }], { c: '#e4dcc3' })
      for (const s of [1, -1]) b.cyl(0, 0.05, 0.3, 5, { c: '#cbbf9c', p: [0.2 * s, y + 0.3, 0], r: [0, 0, -0.5 * s] })
      break
    case 'mago':
      b.cyl(0.36, 0.4, 0.035, 12, { c: o.cloth2, p: [0, y + 0.13, 0], r: [-0.08, 0, 0] })
      b.loft([{ y: y + 0.13, w: 0.38, d: 0.4 }, { y: y + 0.36, w: 0.26, d: 0.26, z: -0.03 }, { y: y + 0.56, w: 0.14, d: 0.14, z: -0.1 }, { y: y + 0.68, w: 0.03, d: 0.03, z: -0.21 }], { c: o.cloth2 })
      b.cyl(0.205, 0.21, 0.05, 10, { c: trim, metal: 0.7, p: [0, y + 0.18, 0] })
      break
    case 'mitra':
      b.loft([{ y: y + 0.05, w: 0.37, d: 0.39 }, { y: y + 0.28, w: 0.4, d: 0.24 }, { y: y + 0.46, w: 0.05, d: 0.12 }], { c: '#efe8d4' })
      b.box(0.05, 0.3, 0.03, { c: trim, metal: 0.8, p: [0, y + 0.22, 0.17], r: [-0.25, 0, 0] })
      break
  }
  if (o.plume) {
    b.loft([{ y: 0, w: 0.05, d: 0.1 }, { y: 0.12, w: 0.09, d: 0.3, z: -0.05 }, { y: 0.24, w: 0.07, d: 0.44, z: -0.16 }, { y: 0.2, w: 0.04, d: 0.2, z: -0.36 }], { c: o.plume, p: [0, y + 0.24, 0.02] })
  }
}

const STEEL = '#c9d1dc'

/** Arma principal na mão direita. A lâmina aponta para a frente (+Z) com o braço em repouso. */
export function weapon(b: MeshBuilder, o: HumanoidOpts, x: number, y: number, _s: number) {
  const g = o.weaponGlow
  const blade = g ?? STEEL
  const gl = g ? 1.6 : 0
  const trim = o.trim ?? '#c9a24a'
  const k = o.weaponScale ?? 1
  // empunhadura inclinada para cima
  b.push([x, y, 0], [Math.PI / 2 - 0.45, 0, 0], k)
  switch (o.weapon) {
    case 'espada':
      b.cyl(0.025, 0.028, 0.2, 5, { c: '#4a2f1c', p: [0, 0, 0] })
      b.ball(0.045, { c: trim, metal: 0.9, p: [0, -0.12, 0] }, 0)
      b.box(0.26, 0.045, 0.06, { c: trim, metal: 0.9, p: [0, 0.11, 0] })
      b.plate([[-0.05, 0], [0.05, 0], [0.045, 0.66], [0, 0.82], [-0.045, 0.66]], 0.022, { c: blade, glow: gl, metal: g ? 0.2 : 1, p: [0, 0.13, 0], r: [0, Math.PI / 2, 0] }, 0.008)
      break
    case 'montante':
      b.cyl(0.028, 0.03, 0.42, 5, { c: '#3a2517', p: [0, 0.04, 0] })
      b.ball(0.06, { c: trim, metal: 0.9, p: [0, -0.2, 0] }, 0)
      b.box(0.42, 0.055, 0.07, { c: trim, metal: 0.9, p: [0, 0.27, 0] })
      b.plate([[-0.085, 0], [0.085, 0], [0.07, 1.1], [0, 1.34], [-0.07, 1.1]], 0.03, { c: blade, glow: gl, metal: g ? 0.2 : 1, p: [0, 0.3, 0], r: [0, Math.PI / 2, 0] }, 0.012)
      if (b.hi) b.box(0.036, 0.8, 0.03, { c: g ?? '#7d8794', glow: gl * 1.4, metal: 0.5, p: [0, 0.74, 0] })
      break
    case 'machado':
    case 'machadao': {
      const L = o.weapon === 'machadao' ? 1.25 : 0.75
      const h = o.weapon === 'machadao' ? 1.45 : 1
      b.cyl(0.028, 0.032, L, 6, { c: '#5b3a20', p: [0, L * 0.32, 0] })
      const pts: [number, number][] = [[0.02, -0.05], [0.2, -0.2], [0.27, -0.05], [0.28, 0.08], [0.2, 0.22], [0.02, 0.07]]
      b.plate(pts.map(p => [p[0] * h, p[1] * h]), 0.04, { c: blade, glow: gl, metal: 0.95, p: [0, L * 0.74, 0], r: [0, -Math.PI / 2, 0] }, 0.01)
      if (o.weapon === 'machadao') b.plate(pts.map(p => [p[0] * h, p[1] * h]), 0.04, { c: blade, glow: gl, metal: 0.95, p: [0, L * 0.74, 0], r: [0, Math.PI / 2, 0] }, 0.01)
      b.box(0.08, 0.16, 0.08, { c: '#7d7468', metal: 0.8, p: [0, L * 0.75, 0] })
      break
    }
    case 'lanca':
      b.cyl(0.024, 0.024, 2, 5, { c: '#6a4526', p: [0, 0.35, 0] })
      b.plate([[-0.06, 0], [0.06, 0], [0, 0.3]], 0.03, { c: blade, glow: gl, metal: 1, p: [0, 1.36, 0] }, 0.008)
      b.plate([[-0.06, 0], [0, -0.09], [0.06, 0]], 0.03, { c: blade, metal: 1, p: [0, 1.36, 0] })
      b.cyl(0.035, 0.035, 0.06, 6, { c: trim, metal: 0.9, p: [0, 1.28, 0] })
      if (b.hi) b.cloth(0.2, 0.12, 2, 1, { c: o.cloth, p: [0.02, 1.24, 0] })
      break
    case 'forcado':
      b.cyl(0.024, 0.026, 1.6, 5, { c: '#7a5330', p: [0, 0.3, 0] })
      b.box(0.24, 0.035, 0.035, { c: '#6d6a64', metal: 0.6, p: [0, 1.12, 0] })
      for (const s of [-1, 0, 1]) b.cyl(0.008, 0.018, 0.3, 4, { c: '#8d8a83', metal: 0.7, p: [0.1 * s, 1.27, 0] })
      break
    case 'alabarda':
      b.cyl(0.026, 0.028, 2, 6, { c: '#4a2f1c', p: [0, 0.4, 0] })
      b.plate([[0.02, -0.12], [0.24, -0.2], [0.3, 0.02], [0.24, 0.2], [0.02, 0.1]], 0.035, { c: blade, glow: gl, metal: 1, p: [0, 1.2, 0], r: [0, -Math.PI / 2, 0] }, 0.01)
      b.plate([[-0.05, 0], [0.05, 0], [0, 0.42]], 0.03, { c: blade, glow: gl, metal: 1, p: [0, 1.38, 0] }, 0.008)
      b.cyl(0.045, 0.045, 0.1, 6, { c: trim, metal: 0.95, p: [0, 1.32, 0] })
      break
    case 'martelo':
      b.cyl(0.032, 0.034, 1, 6, { c: '#4a2f1c', p: [0, 0.3, 0] })
      b.loft([{ y: -0.26, w: 0.22, d: 0.22 }, { y: -0.18, w: 0.28, d: 0.28 }, { y: 0.18, w: 0.28, d: 0.28 }, { y: 0.26, w: 0.22, d: 0.22 }], { c: blade, glow: gl * 0.6, metal: 0.95, p: [0, 0.84, 0], r: [Math.PI / 2, 0, 0] })
      b.box(0.3, 0.06, 0.12, { c: trim, metal: 0.95, p: [0, 0.84, 0] })
      b.cyl(0, 0.05, 0.14, 5, { c: trim, metal: 0.9, p: [0, 1.04, 0] })
      break
    case 'clava':
      b.loft([{ y: -0.15, w: 0.08, d: 0.08 }, { y: 0.4, w: 0.14, d: 0.14 }, { y: 0.8, w: 0.26, d: 0.26 }, { y: 1, w: 0.18, d: 0.18 }], { c: '#6b4a2b' })
      if (b.hi) for (let i = 0; i < 7; i++) b.cyl(0, 0.03, 0.12, 4, { c: '#b9b2a2', metal: 0.6, p: [Math.sin(i * 2.4) * 0.14, 0.62 + (i % 3) * 0.12, Math.cos(i * 2.4) * 0.14], r: [Math.cos(i * 2.4) * 1.57, 0, -Math.sin(i * 2.4) * 1.57] })
      break
    case 'adagas':
      b.cyl(0.022, 0.024, 0.13, 5, { c: '#2b2018' })
      b.box(0.13, 0.03, 0.04, { c: trim, metal: 0.8, p: [0, 0.075, 0] })
      b.plate([[-0.035, 0], [0.035, 0], [0.02, 0.34], [-0.03, 0.42]], 0.018, { c: blade, glow: gl, metal: 1, p: [0, 0.09, 0], r: [0, Math.PI / 2, 0] })
      break
    case 'foice':
      b.cyl(0.026, 0.028, 1.9, 6, { c: '#2d211a', p: [0, 0.35, 0] })
      b.plate([[0, 0], [0.3, 0.12], [0.66, 0.02], [0.92, -0.26], [0.6, -0.1], [0.28, -0.04], [0, -0.1]], 0.03, { c: blade, glow: gl, metal: 0.9, p: [0, 1.25, 0], r: [0, -Math.PI / 2, 0] })
      break
    case 'cajado':
      b.cyl(0.026, 0.034, 1.7, 6, { c: '#5a3d24', p: [0, 0.18, 0] })
      for (const s of [0, 1, 2]) b.cyl(0.012, 0.03, 0.26, 4, { c: '#5a3d24', p: [Math.sin(s * 2.09) * 0.075, 1.13, Math.cos(s * 2.09) * 0.075], r: [Math.cos(s * 2.09) * 0.35, 0, -Math.sin(s * 2.09) * 0.35] })
      b.ball(0.1, { c: g ?? '#a56bff', glow: 2.4, p: [0, 1.2, 0] }, 0)
      break
  }
  b.pop()
}

function offhand(b: MeshBuilder, o: HumanoidOpts, x: number, y: number, metal: string, trim: string) {
  if (o.weapon === 'arco') {
    b.push([x, y, 0.04], [Math.PI / 2, 0, 0])
    const c = o.weaponGlow ?? '#7a4d28'
    for (const s of [1, -1]) {
      b.cyl(0.022, 0.03, 0.42, 5, { c, p: [0, 0.03, 0.2 * s], r: [Math.PI / 2 + 0.3 * s, 0, 0] })
      b.cyl(0.012, 0.022, 0.32, 5, { c, p: [0, -0.1, 0.52 * s], r: [Math.PI / 2 + 0.75 * s, 0, 0] })
    }
    b.box(0.008, 0.008, 1.26, { c: '#e9e0c8', p: [0, -0.2, 0] })
    b.box(0.045, 0.06, 0.14, { c: '#3a2517', p: [0, 0.07, 0] })
    b.pop()
    return
  }
  if (o.weapon === 'adagas') {
    weapon(b, { ...o }, x, y, -1)
    return
  }
  if (o.shield === 'nenhum') return
  b.push([x + 0.1, y + 0.1, 0.04], [0, Math.PI / 2 - 0.35, 0])
  if (o.shield === 'redondo') {
    b.cyl(0.34, 0.36, 0.05, 12, { c: '#7a5130', r: [Math.PI / 2, 0, 0] })
    b.torus(0.34, 0.03, 14, { c: metal, metal: 0.85, p: [0, 0, 0.02] })
    b.cyl(0.24, 0.24, 0.055, 10, { c: o.cloth, r: [Math.PI / 2, 0, 0], p: [0, 0, 0.01] })
    b.ball(0.08, { c: metal, metal: 0.9, p: [0, 0, 0.05], s: [1, 1, 0.6] })
  } else {
    const t = o.shield === 'torre'
    const w = t ? 0.32 : 0.29
    const pts: [number, number][] = t
      ? [[-w, 0.5], [0, 0.56], [w, 0.5], [w, -0.42], [0, -0.52], [-w, -0.42]]
      : [[-w, 0.36], [0, 0.42], [w, 0.36], [w * 0.95, 0], [w * 0.55, -0.34], [0, -0.56], [-w * 0.55, -0.34], [-w * 0.95, 0]]
    b.plate(pts, 0.05, { c: metal, metal: 0.85 }, 0.015)
    b.plate(pts.map(p => [p[0] * 0.82, p[1] * 0.84]), 0.09, { c: o.cloth, p: [0, 0, 0.005] })
    b.box(0.05, t ? 0.8 : 0.66, 0.1, { c: trim, metal: 0.9, p: [0, -0.03, 0.008] })
    b.box(w * 1.5, 0.05, 0.1, { c: trim, metal: 0.9, p: [0, 0.1, 0.008] })
    if (b.hi) b.ball(0.065, { c: trim, metal: 0.95, p: [0, 0.1, 0.06] }, 0)
  }
  b.pop()
}
