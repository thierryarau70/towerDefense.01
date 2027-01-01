import { SURF } from '../materials'
import { BONE, type MeshBuilder } from '../MeshBuilder'
import * as G from './gear'
import type { GearLook } from './gear'

type V3 = [number, number, number]
export type Helm = 'nenhum' | 'capuz' | 'gorro' | 'chapeu' | 'elmo' | 'grande' | 'chifres' | 'coroa' | 'alado' | 'caveira' | 'mago' | 'mitra' | 'palha'
export type Weapon = 'espada' | 'machado' | 'lanca' | 'arco' | 'cajado' | 'martelo' | 'adagas' | 'alabarda' | 'clava' | 'machadao' | 'forcado' | 'montante' | 'foice' | 'nenhuma'
export type Shield = 'nenhum' | 'redondo' | 'kite' | 'torre'

export interface HumanoidOpts {
  skin?: string
  cloth: string
  cloth2: string
  leather?: string
  metal?: string
  trim?: string
  /** 0 pano, 1 couro, 2 malha com sobreveste, 3 placas, 4 placas ornamentadas */
  armor: 0 | 1 | 2 | 3 | 4
  helm: Helm
  weapon: Weapon
  shield: Shield
  cape?: string
  beard?: string
  hair?: string
  bulk?: number
  hunch?: number
  skeleton?: boolean
  robe?: boolean
  /** peito nu, com peles e correias */
  bare?: boolean
  /** gola e barra de pele */
  fur?: string
  tusks?: boolean
  shoulders?: number
  weaponGlow?: string
  weaponScale?: number
  eyes?: string
  mounted?: boolean
  emblem?: string
  plume?: string
  /** peças de equipamento por cima do modelo base (só o herói) */
  gear?: GearLook
  /** pintura de guerra no rosto e no peito */
  paint?: string
}

const HIP = 0.92
const KNEE = 0.49

/** Estilo de animação de ataque usado no shader. */
export const attackStyle = (w: Weapon) => (w === 'arco' ? 1 : w === 'cajado' || w === 'nenhuma' ? 2 : w === 'lanca' || w === 'forcado' ? 3 : w === 'machadao' || w === 'montante' || w === 'alabarda' || w === 'foice' ? 4 : 0)

const MAIL = '#757c86'

/** Personagem de proporção heroica (cerca de seis cabeças e meia), em camadas: corpo, tecido, armadura e adereços. */
export function humanoid(b: MeshBuilder, o: HumanoidOpts) {
  // quem anda com as próprias pernas ganha pé plantado no shader; o cavaleiro não
  b.biped = !o.mounted
  const k = (o.bulk ?? 1) * 1.1
  const skin = o.skin ?? '#c98f68'
  const metal = o.metal ?? '#a2aab5'
  const trim = o.trim ?? '#c9a24a'
  const leather = o.leather ?? '#6a4526'
  const A = o.armor
  const plate = A >= 3
  const sk = o.skeleton
  const bone = '#d8d0b4'
  const my = o.mounted ? 0.56 : 0
  const M = 0.85
  b.reg(SURF.couro, leather, '#2c1c10', '#3a2616').reg(SURF.pano, o.cloth, o.cloth2, o.cape).reg(SURF.pele, skin).reg(SURF.madeira, '#7a5130', '#6b4a2e', '#7a5230').reg(SURF.casca, o.beard, o.hair, o.fur, '#3a271a')
  b.push([0, my, 0])

  /* ------------------------------------------------------------ pernas */
  const legX = 0.105 * (0.55 + k * 0.45)
  for (const s of [1, -1]) {
    const x = legX * s
    // o deslocamento em z avisa o shader que há túnica por cima: passada curta
    const hip: V3 = [x, HIP + my, o.robe ? 0.05 : 0]
    const knee: V3 = [x * 1.06, KNEE + my, 0.012]
    const legC = plate ? metal : sk ? bone : o.bare || A === 0 ? o.cloth2 : A === 1 ? shade(o.cloth2, 0.85) : MAIL
    const lm = plate ? M : 0
    if (o.mounted) {
      // cavaleiro: pernas abertas sobre a sela, sem balanço
      b.bone(BONE.corpo)
      b.push([x * 2.1, 0.86, 0.04], [-1.0, 0, s * 0.42])
      b.body([{ y: -0.4, w: 0.13, d: 0.14 }, { y: -0.18, w: 0.17, d: 0.18 }, { y: 0.04, w: 0.19, d: 0.2 }], { c: legC, metal: lm })
      b.pop()
      b.push([x * 2.95, 0.66, 0.36], [0.22, 0, 0])
      b.body([{ y: -0.44, w: 0.1, d: 0.12 }, { y: -0.2, w: 0.14, d: 0.16 }, { y: 0.03, w: 0.13, d: 0.14 }], { c: plate ? metal : leather, metal: lm })
      if (plate) b.ball(0.085, { c: trim, metal: 0.9, p: [0, 0.03, 0.04], s: [1, 1, 0.8] })
      b.body([{ y: -0.5, w: 0.11, d: 0.27, z: 0.05, b: 0.6 }, { y: -0.45, w: 0.115, d: 0.24, z: 0.04 }, { y: -0.38, w: 0.1, d: 0.12 }], { c: plate ? metal : leather, metal: lm })
      b.pop()
      continue
    }
    if (!o.robe) {
      b.bone(s > 0 ? BONE.pernaE : BONE.pernaD, hip, knee)
      if (sk) {
        b.body([{ y: KNEE, w: 0.075, d: 0.08 }, { y: 0.58, w: 0.05, d: 0.05 }, { y: 0.8, w: 0.055, d: 0.055 }, { y: 0.92, w: 0.1, d: 0.09 }], { c: bone, p: [x, 0, 0] })
      } else {
        b.body([{ y: KNEE - 0.03, w: 0.125 * k, d: 0.135 * k, x: x * 0.06 }, { y: 0.6, w: 0.15 * k, d: 0.165 * k }, { y: 0.78, w: 0.182 * k, d: 0.2 * k, z: 0.006 }, { y: HIP + 0.03, w: 0.18 * k, d: 0.205 * k }], { c: legC, metal: lm * 0.9, surf: A === 2 ? SURF.malha : undefined, p: [x, 0, 0] })
        // tassetas acompanham a coxa
        if (b.hi && plate) {
          for (let i = 0; i < 3; i++) {
            b.push([x * 1.25, 0.87 - i * 0.075, 0.138 * k + i * 0.017], [-0.24, s * 0.34, 0])
            b.curved(0.115, v => (0.084 - i * 0.005) * k * (v < 0.6 ? 1 : 1 - Math.pow((v - 0.6) / 0.4, 2) * 0.55), 0.12, { c: metal, metal: 0.88, ao: 0.35 }, -1, 1, 0, 1, false)
            b.pop()
          }
        }
      }
    }
    b.bone(s > 0 ? BONE.canelaE : BONE.canelaD, knee, hip)
    b.push([x * 1.06, 0, 0], [0, 0.16 * s, 0])
    if (sk) {
      b.body([{ y: 0.08, w: 0.055, d: 0.06 }, { y: 0.24, w: 0.045, d: 0.045 }, { y: KNEE, w: 0.08, d: 0.08 }], { c: bone })
      b.body([{ y: 0, w: 0.1, d: 0.25, z: 0.06, b: 0.6 }, { y: 0.045, w: 0.075, d: 0.2, z: 0.04 }, { y: 0.09, w: 0.06, d: 0.07 }], { c: bone })
      b.pop()
      continue
    }
    const boot = plate ? metal : leather
    if (!o.robe) b.body([{ y: 0.06, w: 0.1 * k, d: 0.115 * k }, { y: 0.2, w: 0.112 * k, d: 0.13 * k, z: -0.004 }, { y: 0.35, w: 0.142 * k, d: 0.165 * k, z: -0.014 }, { y: KNEE + 0.02, w: 0.122 * k, d: 0.135 * k, z: 0.004 }], { c: plate ? metal : A >= 1 ? leather : legC, metal: lm })
    // pé: sola, peito e tornozelo
    b.body([{ y: 0, w: 0.115 * k, d: 0.31, z: 0.06, b: 0.7 }, { y: 0.035, w: 0.12 * k, d: 0.305, z: 0.058, b: 0.75 }, { y: 0.085, w: 0.105 * k, d: 0.22, z: 0.03 }, { y: 0.15, w: 0.104 * k, d: 0.13 * k, z: 0 }], { c: boot, metal: lm })
    if (b.hi) {
      b.body([{ y: -0.004, w: 0.128 * k, d: 0.325, z: 0.06, b: 0.7 }, { y: 0.022, w: 0.128 * k, d: 0.325, z: 0.06, b: 0.7 }], { c: '#21160e' })
      if (plate) {
        // joelheira com aba lateral e friso da greva
        b.ball(0.078 * k, { c: metal, metal: 0.9, p: [0, KNEE, 0.03], s: [1, 1.05, 0.95] })
        b.dome(0.034 * k, 1.5, { c: trim, metal: 0.92, p: [0, KNEE, 0.092 * k], r: [Math.PI / 2, 0, 0] })
        b.ball(0.05 * k, { c: metal, metal: 0.9, p: [0.07 * k * s, KNEE, 0], s: [0.35, 1.1, 1.1] }, 0)
        b.tube([[0, KNEE - 0.07, 0.078 * k], [0, 0.28, 0.074 * k], [0, 0.12, 0.066 * k]], [0.009, 0.007, 0.004], 4, { c: trim, metal: 0.85 })
        for (const z of [0.1, 0.145]) b.body([{ y: 0.03, w: 0.128 * k, d: 0.05, z }, { y: 0.085 - (z - 0.1) * 0.6, w: 0.09 * k, d: 0.04, z }], { c: metal, metal: 0.8 })
      } else if (!o.robe) {
        // cano dobrado e correias da bota
        b.skirt([{ y: 0.37, w: 0.158 * k, d: 0.178 * k, z: -0.012 }, { y: 0.31, w: 0.186 * k, d: 0.206 * k, z: -0.012 }], 5, 0.04, { c: o.fur ?? leather, surf: o.fur ? SURF.casca : SURF.couro })
        for (const y of [0.13, 0.22]) b.torus(0.062 * k, 0.009, 9, { c: '#2c1c10', p: [0, y, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.16, 1] })
        b.box(0.022, 0.026, 0.012, { c: trim, metal: 0.8, p: [0.058 * k * s, 0.22, 0.03] })
      }
    }
    if (o.gear && !o.robe) G.boots(b, o.gear.boots, s, k)
    b.pop()
  }

  /* ------------------------------------------------------------ tronco */
  b.bone(BONE.corpo, [0, HIP + my, 0])
  const lean = o.hunch ?? 0
  b.push([0, HIP, 0], [lean, 0, 0])
  b.push([0, -HIP, 0])
  if (sk) ribs(b, o, bone)
  else {
    const base = o.bare ? skin : A === 1 ? leather : A === 2 ? MAIL : o.cloth
    const grow = o.robe ? 1.03 : 1
    b.body([
      { y: 0.88, w: 0.315 * k, d: 0.225 * k },
      { y: 0.97, w: 0.3 * k, d: 0.21 * k },
      { y: 1.07, w: 0.292 * k * grow, d: 0.2 * k, z: 0.004 },
      { y: 1.21, w: 0.36 * k, d: 0.24 * k, z: 0.012 },
      { y: 1.34, w: 0.415 * k, d: 0.262 * k, z: 0.014 },
      { y: 1.44, w: 0.41 * k, d: 0.228 * k },
      { y: 1.5, w: 0.29 * k, d: 0.18 * k, z: -0.008 },
      { y: 1.555, w: 0.14, d: 0.14, z: -0.004 },
    ], { c: base, surf: A === 2 && !o.bare ? SURF.malha : undefined, metal: A === 2 && !o.bare ? 0.45 : 0, ao: 0.3 })
    // músculo do ombro: liga o braço ao tronco em qualquer pose
    for (const s of [1, -1]) b.ball(0.088 * k, { c: base, surf: A === 2 && !o.bare ? SURF.malha : undefined, metal: A === 2 && !o.bare ? 0.45 : 0, p: [0.176 * s * k, 1.412, -0.002], s: [1.12, 0.86, 0.98], r: [0, 0, -0.35 * s] })
    if (o.bare) bareChest(b, o, k, skin, leather, trim)
    else if (plate) cuirass(b, o, k, metal, trim)
    else if (A === 2) {
      // sobreveste sem mangas por cima da malha
      b.body([{ y: 0.9, w: 0.335 * k, d: 0.245 * k }, { y: 1.07, w: 0.312 * k, d: 0.222 * k }, { y: 1.22, w: 0.372 * k, d: 0.262 * k, z: 0.012 }, { y: 1.35, w: 0.36 * k, d: 0.282 * k, z: 0.014 }, { y: 1.45, w: 0.29 * k, d: 0.24 * k }, { y: 1.5, w: 0.2 * k, d: 0.19 * k }], { c: o.cloth, ao: 0.35 })
      if (b.hi) emblem(b, o, trim, 1.28, 0.147 * k)
    } else if (A === 1) {
      // peitilho de pano com as cores do exército por cima do couro
      for (const s of o.cape ? [1] : [1, -1]) b.cloth(0.2, 0.5, b.hi ? 4 : 2, 4, { c: o.cloth, ao: 0.3 }, (u, v) => {
        const z = [0.088, 0.128, 0.137, 0.118, 0.118][Math.round(v * 4)]!
        return [(u - 0.5) * (0.23 - v * 0.05) * k * s, 1.475 - v * 0.49, (s * (z - Math.abs(u - 0.5) * 0.03) + (s > 0 ? 0.008 : 0.004)) * k + s * 0.012]
      })
      if (b.hi) {
      // gibão de couro: costura, cadarço e ombros de tecido
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) b.tube([[0.028 * s, 1.4 - i * 0.07, 0.14 * k + (i === 0 ? -0.004 : 0.012)], [-0.028 * s, 1.36 - i * 0.07, 0.142 * k + 0.012]], [0.006, 0.006], 4, { c: '#d9c7a0' })
      b.torus(0.17 * k, 0.017, 16, { c: '#2c1c10', p: [0, 1.23, 0.008], r: [Math.PI / 2 - 0.12, 0.72, 0], s: [1.2, 0.8, 1] })
      b.box(0.05, 0.045, 0.018, { c: trim, metal: 0.85, p: [-0.035 * k, 1.24, 0.158 * k], r: [0, 0, 0.7] })
      }
    }
    if (!o.mounted) b.bone(BONE.saia, [0, HIP, 0])
    clothes(b, o, k, metal, trim, leather)
    b.bone(BONE.corpo, [0, HIP + my, 0])
    if (o.gear) G.torso(b, o.gear, k, (plate ? 0.176 : A === 2 ? 0.152 : o.bare ? 0.16 : 0.138) * k)
  }

  /* --------------------------------------------------------- ombreiras */
  const shX = 0.222 * k
  const sh = o.shoulders ?? (plate ? 1 : A === 2 ? 0.8 : A === 1 ? 0.5 : 0)
  if (sh > 0) for (const s of [1, -1]) {
    const c = sk ? '#5a554a' : A === 1 ? leather : metal
    const m = A === 1 ? 0 : 0.88
    const r = 0.118 * Math.sqrt(k) * (0.55 + sh * 0.45)
    b.push([shX * s * 1.06, 1.43, 0], [0, 0, -0.34 * s])
    const lames = b.hi ? (plate ? 3 : 2) : 1
    for (let i = lames - 1; i >= 0; i--) {
      const q = r * (1 - i * 0.07)
      b.dome(q, 1.55, { c, metal: m, p: [0.012 * i * s, -0.042 * i, 0], s: [1, 0.78, 1.12], ao: 0.3 })
      if (b.hi) b.torus(q, 0.0085, 14, { c: A >= 3 ? trim : '#3a2616', metal: A >= 3 ? 0.9 : 0, p: [0.012 * i * s, -0.042 * i + 0.002, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.12, 1] })
    }
    if (b.hi && plate) b.tube([[-0.05 * s, r * 0.74, 0], [0.02 * s, r * 0.8, 0], [r * 0.8 * s, r * 0.45, 0]], [0.008, 0.013, 0.006], 4, { c: trim, metal: 0.9 })
    if (sh > 1.2) {
      // crista em lâminas voltada para fora
      for (const z of b.hi ? [-0.06, 0, 0.06] : [0]) b.tube([[r * 0.45 * s, r * 0.55, z], [r * 0.85 * s, r * 0.95, z * 1.2], [r * 0.98 * s, r * (1.45 - Math.abs(z) * 4), z * 1.4]], [0.03 * sh, 0.02 * sh, 0], 5, { c: trim, metal: 0.9 })
    }
    b.pop()
  }
  if (o.fur) {
    b.fur(1.5, 0.11 * k, 0.085 * k, 13, 0.15 * k, { c: o.fur })
    if (b.hi) b.fur(1.47, 0.16 * k, 0.1 * k, 15, 0.13 * k, { c: o.fur }, 1.2)
  }

  /* ------------------------------------------------------------ cabeça */
  b.bone(BONE.cabeca, [0, 1.53, 0])
  b.push([0, 1.71, 0.012 + lean * 0.3], [-lean * 0.6, 0, 0], 1.17)
  head(b, o, skin, bone)
  helm(b, o, metal, trim, leather)
  if (o.gear && o.helm !== 'nenhum') G.helmet(b, o.gear.helm)
  b.pop()

  /* ------------------------------------------------------------ braços */
  const shY = 1.42
  const elY = 1.15
  const hY = 0.86
  for (const s of [1, -1]) {
    const x = (shX + 0.022 * k) * s
    const hx = x * 1.05
    const sho: V3 = [x, shY + my, lean * 0.45]
    const elb: V3 = [hx, elY + my, lean * 0.45]
    b.push([0, 0, lean * 0.45])
    b.bone(s > 0 ? BONE.bracoE : BONE.bracoD, sho)
    const armC = plate ? metal : o.bare ? skin : A === 2 ? MAIL : o.cloth
    if (sk) b.body([{ y: elY, w: 0.055, d: 0.055 }, { y: 1.28, w: 0.04, d: 0.04 }, { y: 1.44, w: 0.07, d: 0.07 }], { c: bone, p: [x, 0, 0] })
    else b.body([{ y: elY - 0.03, w: 0.096 * k, d: 0.1 * k, x: hx - x }, { y: 1.24, w: 0.115 * k, d: 0.125 * k, z: 0.006 }, { y: 1.35, w: 0.132 * k, d: 0.145 * k }, { y: 1.42, w: 0.128 * k, d: 0.142 * k, x: -0.004 * s }, { y: 1.47, w: 0.1 * k, d: 0.112 * k, x: -0.012 * s }, { y: 1.495, w: 0.045 * k, d: 0.05 * k, x: -0.018 * s }], { c: armC, metal: plate ? M : A === 2 && !o.bare ? 0.45 : 0, surf: A === 2 && !o.bare ? SURF.malha : undefined, p: [x, 0, 0] })
    if (b.hi && o.bare) b.torus(0.062 * k, 0.012, 10, { c: trim, metal: 0.85, p: [x, 1.27, 0.004], r: [Math.PI / 2, 0, 0], s: [1, 1.08, 1.6] })
    b.bone(s > 0 ? BONE.anteE : BONE.anteD, elb, sho)
    if (sk) {
      b.body([{ y: 0.92, w: 0.05, d: 0.045 }, { y: 1.03, w: 0.035, d: 0.035 }, { y: elY + 0.02, w: 0.06, d: 0.06 }], { c: bone, p: [hx, 0, 0] })
      hand(b, hx, hY, s, bone, 0, 0.85)
    } else {
      if (o.robe) {
        // manga larga com forro e barra bordada
        b.skirt([{ y: elY + 0.05, w: 0.115 * k, d: 0.125 * k }, { y: 1.04, w: 0.15 * k, d: 0.17 * k, z: -0.012 }, { y: 0.91, w: 0.2 * k, d: 0.27 * k, z: -0.045 }], 5, 0.05, { c: o.cloth, ao: 0.35, p: [hx, 0, 0] })
        if (b.hi) b.torus(0.1 * k, 0.011, 14, { c: trim, metal: 0.6, p: [hx, 0.912, -0.045], r: [Math.PI / 2, 0, 0], s: [1, 1.35, 1] })
        b.body([{ y: 0.89, w: 0.062 * k, d: 0.065 * k }, { y: elY, w: 0.085 * k, d: 0.09 * k }], { c: skin, p: [hx, 0, 0] })
      } else {
        const guard = plate ? metal : A >= 1 || o.bare ? leather : o.cloth2
        b.body([{ y: 0.9, w: 0.072 * k, d: 0.076 * k }, { y: 0.98, w: 0.088 * k, d: 0.095 * k }, { y: 1.08, w: 0.112 * k, d: 0.118 * k, z: -0.004 }, { y: elY + 0.03, w: 0.11 * k, d: 0.118 * k }], { c: guard, metal: plate ? 0.88 : 0, p: [hx, 0, 0] })
        if (b.hi) {
          if (plate) {
            b.ball(0.058 * k, { c: metal, metal: 0.9, p: [hx, elY, -0.012] })
            b.dome(0.05 * k, 1.4, { c: trim, metal: 0.9, p: [hx + 0.02 * k * s, elY, -0.02], r: [0, 0, -1.4 * s] })
            b.skirt([{ y: 0.95, w: 0.086 * k, d: 0.09 * k }, { y: 1.03, w: 0.15 * k, d: 0.155 * k }], 4, 0, { c: metal, metal: 0.88, surf: SURF.metal, p: [hx, 0, 0] })
            b.torus(0.075 * k, 0.007, 12, { c: trim, metal: 0.9, p: [hx, 1.03, 0], r: [Math.PI / 2, 0, 0] })
          } else for (const y of [0.94, 1.0, 1.06]) b.torus(0.049 * k + (y - 0.94) * 0.07, 0.007, 9, { c: '#2c1c10', p: [hx, y, -0.002], r: [Math.PI / 2, 0, 0], s: [1, 1.06, 1] })
        }
      }
      hand(b, hx, hY, s, plate ? '#6a6660' : A >= 1 ? '#3a2616' : skin, plate ? 0.6 : 0, Math.sqrt(k))
      if (o.gear) {
        G.gloves(b, o.gear.gloves, hx, s, k)
        G.rings(b, o.gear.rings[s > 0 ? 0 : 1], hx, hY, s)
      }
    }
    // o que está na mão gira pelo punho (o shader acha a mão a partir do cotovelo e do ombro)
    b.bone(s < 0 ? BONE.arma : BONE.escudo, elb, sho)
    if (s < 0) weapon(b, o, hx, hY, 1)
    else offhand(b, o, hx, hY, metal, trim)
    b.pop()
  }
  b.pop()
  b.pop()

  /* -------------------------------------------------------------- capa */
  if (o.cape) {
    b.bone(BONE.capa, [0, 1.46 + my, -0.12 * k])
    const W = 0.44 * k
    const len = o.mounted ? 0.85 : 1.2
    const nx = b.hi ? 14 : 4
    b.cloth(W, len, nx, b.hi ? 8 : 4, { c: o.cape, ao: 0.5, jitter: 0.02 }, (u, v) => {
      const wide = 0.82 + v * 0.85
      const wrap = Math.cos((u - 0.5) * Math.PI)
      const fold = Math.sin(u * Math.PI * 7 + v * 1.2) * (0.012 + v * 0.032)
      const hem = v > 0.98 ? (Math.sin(u * 23) + Math.sin(u * 41)) * 0.014 : 0
      return [(u - 0.5) * W * wide, 1.49 - v * len + hem - Math.abs(u - 0.5) * 0.05, -0.1 * k - wrap * 0.055 * k - v * 0.1 + fold]
    })
    b.bone(BONE.corpo, [0, HIP + my, 0])
    // manto preso no pescoço por um broche
    b.push([0, 0, lean * 0.45])
    b.skirt([{ y: 1.545, w: 0.17 * k, d: 0.165 * k, z: -0.01 }, { y: 1.5, w: (plate || A === 2 ? 0.3 : 0.36) * k, d: 0.225 * k, z: -0.008 }, { y: 1.42, w: (plate || A === 2 ? 0.4 : 0.56) * k, d: 0.3 * k, z: -0.012 }], 7, 0.05, { c: o.cape, ao: 0.4 })
    if (b.hi) for (const s of [1, -1]) b.ball(0.022, { c: trim, metal: 0.95, p: [0.075 * s * k, 1.475, 0.118 * k], s: [1, 1, 0.6] }, 0)
    b.pop()
  }
  b.pop()
}

/** Peças de tecido e couro da cintura para baixo. */
function clothes(b: MeshBuilder, o: HumanoidOpts, k: number, metal: string, trim: string, leather: string) {
  const A = o.armor
  if (o.robe) {
    b.skirt([{ y: 1.05, w: 0.305 * k, d: 0.215 * k }, { y: 0.92, w: 0.35 * k, d: 0.265 * k }, { y: 0.5, w: 0.47 * k, d: 0.4 * k }, { y: 0.045, w: 0.64 * k, d: 0.58 * k }], 9, 0.075, { c: o.cloth, ao: 0.5 }, 0.02)
    if (b.hi) {
      b.skirt([{ y: 0.12, w: 0.622 * k, d: 0.562 * k }, { y: 0.05, w: 0.655 * k, d: 0.595 * k }], 9, 0.075, { c: trim, metal: 0.35 })
      // estola frontal e manto sobre os ombros
      for (const s of [1, -1]) b.cloth(0.07, 1, 1, 5, { c: o.cloth2 === o.cloth ? trim : o.cloth2, ao: 0.2 }, (u, v) => [(0.045 + u * 0.055) * s * k * (1 + v * 0.45), 1.46 - v * 1.08, (0.122 + Math.pow(v, 1.4) * 0.15 - (v < 0.15 ? 0.03 : 0)) * k + 0.012])
      for (const s of [1, -1]) b.box(0.05, 0.05, 0.012, { c: trim, metal: 0.8, p: [0.095 * s * k, 0.5, 0.232 * k], r: [-0.12, 0, 0.78] })
      if (!o.cape) b.skirt([{ y: 1.53, w: 0.19 * k, d: 0.18 * k }, { y: 1.485, w: 0.42 * k, d: 0.25 * k }, { y: 1.42, w: 0.58 * k, d: 0.31 * k }, { y: 1.31, w: 0.63 * k, d: 0.36 * k }], 8, 0.05, { c: o.cloth2, ao: 0.3 }, 0.015)
    }
  } else {
    const plate = A >= 3
    const long = A === 0 || o.bare ? 0.6 : 0.64
    b.skirt([{ y: 1.0, w: (plate ? 0.28 : 0.315) * k, d: (plate ? 0.19 : 0.225) * k }, { y: plate ? 0.9 : 0.94, w: (plate ? 0.34 : 0.385) * k, d: (plate ? 0.25 : 0.27) * k }, { y: 0.84, w: (plate ? 0.425 : 0.435) * k, d: 0.32 * k }, { y: long, w: 0.49 * k, d: 0.4 * k }], 9, 0.07, { c: A === 2 ? MAIL : o.cloth, surf: A === 2 ? SURF.malha : undefined, metal: A === 2 ? 0.45 : 0, ao: 0.45 }, A === 0 ? 0.035 : 0.012)
    if (A >= 1 && !o.bare) {
      // tabardo com barra bordada, à frente e atrás
      for (const s of o.cape ? [1] : [1, -1]) {
        const z = (v: number) => s * (0.15 + v * 0.095) * k + s * 0.012
        b.cloth(0.2, 0.5, b.hi ? 5 : 2, 4, { c: o.cloth, ao: 0.35 }, (u, v) => [(u - 0.5) * (0.19 + v * 0.05) * k * s, 0.98 - v * 0.47 + (v > 0.95 ? -Math.cos((u - 0.5) * Math.PI) * 0.045 : 0), z(v) + Math.sin(u * 9) * 0.006 * v])
        if (b.hi) b.cloth(0.2, 0.05, 5, 1, { c: trim, metal: 0.4 }, (u, v) => [(u - 0.5) * 0.246 * k * s, 0.565 - v * 0.03 - Math.cos((u - 0.5) * Math.PI) * 0.045 * (0.6 + v * 0.4), z(0.95) + s * 0.005 + Math.sin(u * 9) * 0.006])
      }
    }
    if (A === 1 && b.hi) {
      // tiras de couro rebitadas
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2
        // abertura para o tabardo com as cores do exército
        if (Math.abs(Math.sin(a)) < 0.45 && (Math.cos(a) > 0 || !o.cape)) continue
        b.push([Math.sin(a) * 0.192 * k, 0.965, Math.cos(a) * 0.137 * k], [0, a, 0])
        b.push([0, 0, 0], [-0.24, 0, 0])
        b.box(0.066 * k, 0.21, 0.012, { c: leather, p: [0, -0.1, 0.012], ao: 0.4 })
        b.ball(0.011, { c: trim, metal: 0.85, p: [0, -0.17, 0.022] }, 0)
        b.pop().pop()
      }
    }
  }
  if (o.bare && o.fur) b.fur(0.99, 0.15 * k, 0.108 * k, 17, 0.17, { c: o.fur }, 1.1)
  // cinto, fivela, bolsa, cantil e bainha
  if (!o.mounted) b.bone(BONE.corpo, [0, HIP, 0])
  b.body([{ y: 0.965, w: 0.33 * k, d: 0.24 * k }, { y: 1.0, w: 0.335 * k, d: 0.245 * k }, { y: 1.035, w: 0.325 * k, d: 0.235 * k }], { c: o.robe ? trim : '#2c1c10', metal: 0 })
  if (!b.hi) return
  b.torus(0.032, 0.0085, 10, { c: trim, metal: 0.95, p: [0, 1, (o.armor >= 3 ? 0.156 : 0.13) * k], s: [1, 1, 1] })
  b.push([0.155 * k, 0.93, 0.05], [0, 0.9, 0])
  b.body([{ y: -0.055, w: 0.075, d: 0.05 }, { y: 0, w: 0.095, d: 0.065 }, { y: 0.045, w: 0.08, d: 0.05 }], { c: leather })
  b.box(0.092, 0.035, 0.012, { c: '#3a2616', p: [0, 0.028, 0.034], r: [0.15, 0, 0] })
  b.pop()
  if (o.weapon === 'espada') b.push([0.175 * k, 0.86, -0.07], [0.5, 0, 0.1]).box(0.032, 0.62, 0.05, { c: '#3a2616', p: [0, -0.18, 0] }).box(0.038, 0.06, 0.056, { c: trim, metal: 0.9, p: [0, -0.48, 0] }).pop()
  if (o.weapon === 'arco') {
    // aljava com flechas emplumadas
    b.push([-0.06, 1.26, -0.17 * k], [0.12, 0, 0.5])
    b.cyl(0.058, 0.048, 0.46, 8, { c: leather })
    b.torus(0.06, 0.009, 10, { c: trim, metal: 0.7, p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 5; i++) {
      const x = Math.sin(i * 2.4) * 0.03
      const z = Math.cos(i * 2.4) * 0.03
      b.cyl(0.005, 0.005, 0.2, 4, { c: '#a98554', p: [x, 0.3, z] })
      for (const r of [0, 1.57]) b.plate([[-0.018, 0], [0.018, 0.02], [0.018, 0.075], [-0.018, 0.055]], 0.003, { c: i % 2 ? '#e9e0c8' : o.cloth, p: [x, 0.34, z], r: [0, r, 0] })
    }
    b.pop()
  }
}

function emblem(b: MeshBuilder, o: HumanoidOpts, trim: string, y: number, z: number) {
  const c = o.emblem ?? trim
  b.push([0, y, z], [-0.06, 0, 0])
  b.plate([[0, -0.085], [0.055, -0.03], [0.06, 0.05], [0, 0.07], [-0.06, 0.05], [-0.055, -0.03]], 0.01, { c, metal: 0.7 }, 0.004)
  b.plate([[0, -0.055], [0.018, 0], [0, 0.045], [-0.018, 0]], 0.022, { c: o.cloth2, p: [0, 0.002, 0] })
  b.pop()
}

/** Peitoral articulado: placa de aço com quilha, gorjal e faldas. */
function cuirass(b: MeshBuilder, o: HumanoidOpts, k: number, metal: string, trim: string) {
  b.body([{ y: 1.03, w: 0.318 * k, d: 0.232 * k }, { y: 1.1, w: 0.33 * k, d: 0.25 * k, z: 0.008 }, { y: 1.24, w: 0.405 * k, d: 0.3 * k, z: 0.018 }, { y: 1.35, w: 0.43 * k, d: 0.305 * k, z: 0.016 }, { y: 1.44, w: 0.36 * k, d: 0.255 * k, z: 0.006 }, { y: 1.485, w: 0.25 * k, d: 0.2 * k }], { c: metal, metal: 0.88, ao: 0.32 })
  if (!b.hi) return
  for (let i = 0; i < 3; i++) b.skirt([{ y: 1.04 - i * 0.045, w: (0.33 + i * 0.022) * k, d: (0.245 + i * 0.022) * k }, { y: 0.975 - i * 0.045, w: (0.365 + i * 0.022) * k, d: (0.28 + i * 0.022) * k }], 4, 0, { c: metal, metal: 0.86, surf: SURF.metal, ao: 0.45 })
  b.tube([[0, 1.46, 0.112 * k], [0, 1.34, 0.176 * k], [0, 1.2, 0.166 * k], [0, 1.06, 0.13 * k]], [0.006, 0.011, 0.011, 0.005], 4, { c: trim, metal: 0.9 })
  for (const s of [1, -1]) b.tube([[0.03 * s * k, 1.2, 0.165 * k], [0.11 * s * k, 1.235, 0.148 * k], [0.175 * s * k, 1.33, 0.085 * k]], [0.005, 0.009, 0.004], 4, { c: o.armor >= 4 ? trim : metal, metal: 0.9 })
  // gorjal
  b.body([{ y: 1.46, w: 0.27 * k, d: 0.23 * k }, { y: 1.52, w: 0.19 * k, d: 0.185 * k }, { y: 1.585, w: 0.175 * k, d: 0.175 * k }], { c: metal, metal: 0.9 })
  b.torus(0.09 * k, 0.0095, 14, { c: trim, metal: 0.95, p: [0, 1.585, 0], r: [Math.PI / 2, 0, 0] })
  if (o.armor >= 4) {
    b.torus(0.17 * k, 0.012, 18, { c: trim, metal: 0.95, p: [0, 1.44, 0.004], r: [Math.PI / 2, 0, 0], s: [1.04, 0.74, 1] })
    emblem(b, o, trim, 1.33, 0.178 * k)
  }
}

function bareChest(b: MeshBuilder, o: HumanoidOpts, k: number, skin: string, leather: string, trim: string) {
  if (!b.hi) return
  for (const s of [1, -1]) {
    b.ball(0.088 * k, { c: skin, p: [0.083 * s * k, 1.345, 0.082 * k], s: [1.08, 0.82, 0.66], r: [0, 0, -0.18 * s], ao: 0.3 })
    for (let i = 0; i < 3; i++) b.ball(0.038 * k, { c: skin, p: [0.038 * s * k, 1.225 - i * 0.068, (0.098 - i * 0.006) * k], s: [1, 0.86, 0.5], ao: 0.3 }, 0)
    b.ball(0.07 * k, { c: skin, p: [0.09 * s * k, 1.46, -0.03], s: [1.1, 0.7, 0.9] })
  }
  // correias cruzadas com argola
  for (const s of [1, -1]) b.torus(0.17 * k, 0.017, 18, { c: leather, p: [0, 1.25, 0.012], r: [Math.PI / 2 - 0.1, 0.8 * s, 0], s: [1.2, 0.82, 1] })
  b.torus(0.036, 0.012, 12, { c: trim, metal: 0.9, p: [0, 1.25, 0.155 * k] })
}

function ribs(b: MeshBuilder, o: HumanoidOpts, bone: string) {
  for (let i = 0; i < 9; i++) b.ball(0.034, { c: bone, p: [0, 0.92 + i * 0.07, -0.045 + Math.sin(i * 0.4) * -0.015], s: [1, 0.8, 1.1] }, 0)
  if (b.hi) {
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
      const w = 0.15 - Math.abs(i - 2) * 0.012
      const y = 1.43 - i * 0.055
      b.tube([[0.01 * s, y + 0.03, -0.06], [w * s, y + 0.012, -0.02], [w * 0.88 * s, y - 0.02, 0.07], [0.02 * s, y - (i < 4 ? 0.02 : 0.05), i < 4 ? 0.105 : 0.075]], [0.013, 0.015, 0.012, 0.009], 5, { c: bone })
    }
    b.body([{ y: 1.22, w: 0.03, d: 0.02, z: 0.108 }, { y: 1.42, w: 0.055, d: 0.024, z: 0.1 }], { c: bone })
  } else for (let i = 0; i < 3; i++) b.torus(0.15, 0.028, 8, { c: bone, p: [0, 1.4 - i * 0.11, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.7, 1] })
  for (const s of [1, -1]) {
    b.tube([[0.02 * s, 1.47, 0.06], [0.13 * s, 1.485, 0.03], [0.225 * s, 1.455, -0.01]], [0.016, 0.015, 0.02], 5, { c: bone })
    b.ball(0.085, { c: bone, p: [0.075 * s, 0.94, -0.01], s: [1, 0.95, 0.6], r: [0, 0.3 * s, 0.3 * s] })
  }
  // trapos presos na cintura
  b.bone(BONE.saia, [0, HIP, 0])
  b.skirt([{ y: 0.98, w: 0.25, d: 0.2 }, { y: 0.82, w: 0.31, d: 0.27 }, { y: 0.62, w: 0.36, d: 0.32 }], 7, 0.12, { c: o.cloth, ao: 0.5 }, 0.09)
  b.bone(BONE.corpo, [0, HIP, 0])
  b.torus(0.115, 0.018, 12, { c: '#3a2616', p: [0, 0.975, 0], r: [Math.PI / 2, 0, 0], s: [1.15, 0.9, 1] })
}

/** Mão fechada no cabo: palma, dedos dobrados e polegar. */
function hand(b: MeshBuilder, x: number, y: number, s: number, c: string, metal: number, k: number) {
  b.body([{ y: y - 0.045, w: 0.05 * k, d: 0.07 * k, z: 0.012 }, { y, w: 0.066 * k, d: 0.092 * k, z: 0.008 }, { y: y + 0.045, w: 0.058 * k, d: 0.07 * k }], { c, metal, p: [x, 0, 0] })
  if (!b.hi) return
  for (let i = 0; i < 4; i++) {
    const z = (-0.024 + i * 0.022) * k + 0.01
    b.tube([[x + 0.022 * s * k, y - 0.006, z], [x + 0.03 * s * k, y - 0.05 * k, z], [x - 0.012 * s * k, y - 0.062 * k, z], [x - 0.03 * s * k, y - 0.034 * k, z]], [0.0125 * k, 0.012 * k, 0.0115 * k, 0.009 * k], 5, { c, metal })
  }
  b.tube([[x - 0.022 * s * k, y + 0.02, 0.034 * k], [x - 0.04 * s * k, y - 0.012, 0.05 * k], [x - 0.02 * s * k, y - 0.045 * k, 0.05 * k]], [0.015 * k, 0.014 * k, 0.01 * k], 5, { c, metal })
}

/* Medidas da cabeça, com a origem no centro do crânio: meia largura 0,095, meia profundidade 0,115, topo 0,145 e queixo -0,16. */
function head(b: MeshBuilder, o: HumanoidOpts, skin: string, bone: string) {
  const orc = o.tusks
  if (o.skeleton) {
    b.body([{ y: -0.06, w: 0.13, d: 0.14, z: 0.02 }, { y: -0.01, w: 0.17, d: 0.2 }, { y: 0.07, w: 0.19, d: 0.23, z: -0.008 }, { y: 0.13, w: 0.13, d: 0.16, z: -0.012 }, { y: 0.15, w: 0.05, d: 0.06, z: -0.012 }], { c: bone })
    b.body([{ y: -0.15, w: 0.07, d: 0.06, z: 0.05 }, { y: -0.12, w: 0.105, d: 0.1, z: 0.035 }, { y: -0.07, w: 0.115, d: 0.1, z: 0.02 }], { c: bone })
    for (const s of [1, -1]) {
      b.ball(0.031, { c: '#0d0a08', p: [0.042 * s, 0.005, 0.088], s: [1.05, 1, 0.6] }, 1)
      if (o.eyes) b.ball(0.014, { c: o.eyes, glow: 2.6, p: [0.042 * s, 0.005, 0.106] }, 0)
      b.ball(0.026, { c: bone, p: [0.066 * s, -0.045, 0.07], s: [0.9, 0.6, 1] }, 0)
    }
    b.plate([[-0.013, -0.02], [0.013, -0.02], [0, 0.018]], 0.02, { c: '#0d0a08', p: [0, -0.043, 0.1] })
    if (b.hi) for (let i = 0; i < 6; i++) b.box(0.0115, 0.026, 0.012, { c: '#efe8d2', p: [(i - 2.5) * 0.0145, -0.088, 0.09 - Math.abs(i - 2.5) * 0.004] })
    return
  }
  // pescoço, crânio, maçãs do rosto e queixo
  b.body([{ y: -0.23, w: 0.125, d: 0.125, z: -0.018 }, { y: -0.15, w: 0.108, d: 0.112, z: -0.018 }, { y: -0.08, w: 0.11, d: 0.115, z: -0.016 }], { c: skin, ao: 0.4 })
  const jaw = orc ? 1.4 : 1
  b.body([
    { y: -0.162, w: 0.052 * jaw, d: 0.055, z: 0.058 },
    { y: -0.142, w: 0.09 * jaw, d: 0.105, z: 0.043 },
    { y: -0.095, w: 0.138 * (orc ? 1.18 : 1), d: 0.165, z: 0.022 },
    { y: -0.035, w: 0.168, d: 0.205, z: 0.008 },
    { y: 0.03, w: 0.18, d: 0.222, z: 0 },
    { y: 0.095, w: 0.17, d: 0.215, z: -0.008 },
    { y: 0.138, w: 0.1, d: 0.135, z: -0.014 },
    { y: 0.15, w: 0.03, d: 0.045, z: -0.014 },
  ], { c: skin, ao: 0.16 })
  const closed = o.helm === 'grande'
  if (closed) return
  const eye = o.eyes
  for (const s of [1, -1]) {
    // órbita funda, globo, íris e pálpebra
    b.ball(0.024, { c: b.hi ? shade(skin, 0.62) : '#221a14', p: [0.038 * s, 0.006, 0.086], s: [1.3, 0.84, 0.6] }, b.hi ? 1 : 0)
    if (b.hi) {
      b.ball(0.0195, { c: eye ?? '#f4eee2', glow: eye ? 2.4 : 0, p: [0.038 * s, 0.004, 0.0945], s: [1.18, 0.78, 0.55] }, 1)
      if (!eye) b.ball(0.0112, { c: '#33261a', p: [0.0365 * s, 0.003, 0.1028], s: [1, 1.12, 0.5] }, 1)
      b.tube([[0.016 * s, 0.03, 0.101], [0.042 * s, 0.037, 0.099], [0.068 * s, 0.026, 0.08]], orc ? [0.013, 0.014, 0.007] : [0.0095, 0.0115, 0.005], 5, { c: orc ? skin : o.hair ?? o.beard ?? '#3a271a' })
      // pálpebra de cima: olhar firme, sem arregalar
      b.ball(0.0215, { c: skin, p: [0.038 * s, 0.0165, 0.0925], s: [1.25, 0.6, 0.62] }, 1)
      if (orc) b.tube([[0.085 * s, 0.01, -0.005], [0.125 * s, 0.035, -0.02], [0.17 * s, 0.07, -0.04]], [0.024, 0.02, 0], 5, { c: skin })
      else b.ball(0.024, { c: skin, p: [0.092 * s, -0.012, -0.005], s: [0.42, 1.15, 0.8] }, 0)
    } else if (eye) b.ball(0.018, { c: eye, glow: 2.2, p: [0.038 * s, 0.004, 0.098] }, 0)
  }
  if (b.hi) {
    // nariz e boca
    b.tube([[0, 0.022, 0.1], [0, -0.012, 0.117], [0, -0.038, orc ? 0.118 : 0.128], [0, -0.048, 0.104]], orc ? [0.013, 0.02, 0.027, 0.018] : [0.009, 0.0115, 0.0165, 0.011], 6, { c: skin })
    b.box(orc ? 0.075 : 0.044, 0.006, 0.01, { c: shade(skin, 0.45), p: [0, -0.083, 0.1], r: [0.1, 0, 0] })
    b.tube([[-0.02, -0.092, 0.099], [0, -0.095, 0.104], [0.02, -0.092, 0.099]], [0.003, 0.008, 0.003], 5, { c: shade(skin, 0.8) })
  }
  if (o.paint) {
    // faixa sobre os olhos e riscos na face
    b.tube([[-0.093, 0.052, 0.02], [-0.066, 0.056, 0.08], [0, 0.06, 0.106], [0.066, 0.056, 0.08], [0.093, 0.052, 0.02]], [0.004, 0.013, 0.013, 0.013, 0.004], 5, { c: o.paint, ao: 0 })
    for (const s of [1, -1]) b.tube([[0.046 * s, -0.022, 0.097], [0.056 * s, -0.055, 0.092], [0.058 * s, -0.09, 0.076]], [0.006, 0.01, 0.002], 4, { c: o.paint, ao: 0 })
  }
  if (orc) for (const s of [1, -1]) b.tube([[0.032 * s, -0.095, 0.096], [0.04 * s, -0.07, 0.116], [0.043 * s, -0.035, 0.116]], [0.0125, 0.01, 0], 5, { c: '#e8dcb8' })
  if (o.beard) {
    const long = o.robe ? 0.24 : 0.12
    b.body([{ y: -0.15 - long, w: 0.03, d: 0.025, z: 0.09 }, { y: -0.14 - long * 0.5, w: 0.085, d: 0.055, z: 0.088 }, { y: -0.13, w: 0.135, d: 0.1, z: 0.065 }, { y: -0.075, w: 0.176, d: 0.13, z: 0.038 }, { y: -0.02, w: 0.18, d: 0.05, z: 0.012 }], { c: o.beard, jitter: 0.1 })
    if (b.hi) {
      for (const s of [1, -1]) b.tube([[0.004 * s, -0.062, 0.116], [0.034 * s, -0.072, 0.112], [0.06 * s, -0.105, 0.092]], [0.0125, 0.012, 0.002], 5, { c: o.beard })
      for (let i = -3; i <= 3; i++) b.tube([[i * 0.02, -0.12, 0.108 - Math.abs(i) * 0.01], [i * 0.019, -0.16 - long * 0.35, 0.118 - Math.abs(i) * 0.008], [i * 0.011, -0.15 - long * (1.05 - Math.abs(i) * 0.12), 0.096]], [0.017, 0.014, 0], 4, { c: o.beard, jitter: 0.16 })
    }
  }
}

/** Escurece ou clareia uma cor em hexadecimal. */
function shade(c: string, f: number) {
  const n = parseInt(c.slice(1), 16)
  const q = (v: number) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')
  return `#${q(n >> 16)}${q((n >> 8) & 255)}${q(n & 255)}`
}

/** Cabelo em mechas; `low` é usado sob elmos e chapéus, só com as pontas aparecendo. */
function hair(b: MeshBuilder, c: string, low = false) {
  if (!low) b.dome(0.126, 1.72, { c, p: [0, 0.032, -0.012], s: [0.92, 1.08, 1.08], r: [-0.2, 0, 0], jitter: 0.04 })
  if (!b.hi) return
  const n = low ? 8 : 13
  for (let i = 0; i < n; i++) {
    const a = Math.PI + ((i / (n - 1)) - 0.5) * 4.1
    const [x, z] = [Math.sin(a), Math.cos(a)]
    const l = low ? 0.13 : 0.15
    b.tube([[x * 0.082, low ? 0.02 : 0.085, z * 0.1 - 0.012], [x * 0.106, -0.01, z * 0.122 - 0.014], [x * 0.098, -l + (i % 3) * 0.022, z * 0.13 - 0.014]], [0.026, 0.025, 0], 4, { c, jitter: 0.16 })
  }
  if (!low) for (let i = 0; i < 6; i++) b.tube([[(i - 2.5) * 0.012, 0.142, 0.02], [(i - 2.5) * 0.028, 0.142, 0.085], [(i - 2.5) * 0.034 + 0.008, 0.09 - (i % 2) * 0.014, 0.108]], [0.021, 0.02, 0], 4, { c, jitter: 0.16 })
}

function helm(b: MeshBuilder, o: HumanoidOpts, metal: string, trim: string, leather: string) {
  const H = o.hair ?? (o.beard && !o.robe ? o.beard : '#3a271a')
  const cap = (c: string, m: number, y = 0.03) => {
    b.dome(0.125, 1.57, { c, metal: m, p: [0, y, -0.004], s: [0.93, 1.14, 1.1], ao: 0.25 })
    if (b.hi) b.torus(0.121, 0.0105, 20, { c: trim, metal: 0.9, p: [0, y + 0.004, -0.004], r: [Math.PI / 2, 0, 0], s: [0.95, 1.12, 1] })
  }
  const aventail = () => b.skirt([{ y: 0.03, w: 0.23, d: 0.262, z: -0.018 }, { y: -0.09, w: 0.235, d: 0.255, z: -0.03 }, { y: -0.2, w: 0.31, d: 0.29, z: -0.02 }], 7, 0.03, { c: MAIL, metal: 0.45, surf: SURF.malha, ao: 0.3 })
  /** malha aberta no rosto */
  const coif = () => {
    if (!b.hi) return aventail()
    b.cloth(1, 1, 16, 3, { c: MAIL, metal: 0.45, surf: SURF.malha }, (u, v) => {
      const a = u * 4.5 + 0.89
      const r = 0.108 + v * v * 0.045
      return [Math.sin(a) * r, 0.04 - v * 0.23, Math.cos(a) * (r + 0.014) - 0.012]
    })
    return b.body([{ y: -0.235, w: 0.24, d: 0.23, z: -0.01 }, { y: -0.17, w: 0.165, d: 0.185, z: 0 }], { c: MAIL, metal: 0.45, surf: SURF.malha })
  }
  const wing = (c: string) => {
    for (const s of [1, -1]) {
      for (let i = 0; i < (b.hi ? 5 : 2); i++) {
        const l = 0.27 - i * 0.034
        b.plate([[0, 0], [0.036, 0.03], [0.045, l * 0.6], [0.012, l], [-0.014, l * 0.55]], 0.009, { c, p: [(0.118 + i * 0.004) * s, 0.055 - i * 0.012, -0.004 - i * 0.022], r: [-0.42 - i * 0.24, Math.PI / 2 - 0.22 * s, 0] })
      }
      b.ball(0.03, { c: trim, metal: 0.95, p: [0.12 * s, 0.05, 0.012], s: [0.5, 1, 1] }, 0)
    }
  }
  switch (o.helm) {
    case 'nenhum':
      if (!o.skeleton && !(o.tusks && !o.beard)) {
        if (o.tusks) {
          // moicano dos orcs
          for (let i = 0; i < (b.hi ? 7 : 3); i++) b.tube([[0, 0.12 - Math.abs(i - 2) * 0.012, 0.08 - i * 0.033], [0, 0.19 - Math.abs(i - 2) * 0.012, 0.06 - i * 0.038], [0, 0.2 - i * 0.018, 0.015 - i * 0.045]], [0.026, 0.02, 0], 4, { c: H, jitter: 0.14 })
        } else hair(b, H)
      }
      break
    case 'gorro':
      hair(b, H, true)
      b.dome(0.126, 1.62, { c: leather, p: [0, 0.03, -0.006], s: [0.92, 1.12, 1.08], ao: 0.3 })
      if (b.hi) {
        b.torus(0.12, 0.016, 18, { c: '#2c1c10', p: [0, 0.032, -0.006], r: [Math.PI / 2, 0, 0], s: [0.95, 1.1, 1] })
        b.tube([[0, 0.06, 0.128], [0, 0.17, 0.045], [0, 0.165, -0.06], [0, 0.05, -0.138]], [0.007, 0.008, 0.008, 0.006], 4, { c: '#2c1c10' })
        for (const s of [1, -1]) b.curved(0.13, v => 0.038 * (1 - v * 0.35), 0.02, { c: leather, p: [0.11 * s, -0.04, 0.012], r: [0, (Math.PI / 2) * s, 0] })
      }
      break
    case 'capuz': {
      // pano que nasce na borda do rosto, contorna o crânio e termina em bico na nuca
      const rim = (t: number): V3 => {
        const a = (t - 0.5) * 4.5
        const c = Math.cos(a)
        return [Math.sin(a) * (c > 0 ? 0.112 : 0.116 + c * 0.03), c * (c > 0 ? 0.186 : 0.17) - 0.004, 0.098 + c * 0.022 + Math.max(0, c) * 0.012]
      }
      b.cloth(1, 1, b.hi ? 16 : 8, b.hi ? 7 : 4, { c: o.cloth2, ao: 0.3 }, (u, v) => {
        const [x, y, z] = rim(u)
        const q = Math.sqrt(Math.max(0, 1 - Math.pow(v, 3.4)))
        const fold = 1 + Math.sin(u * 15 + v * 4) * 0.022 * v
        return [x * q * fold * (1 + Math.sin(v * Math.PI) * 0.06), y * q * fold - v * v * v * 0.05, z + (-0.225 - z) * Math.pow(v, 0.9)]
      })
      if (b.hi) b.tube(Array.from({ length: 9 }, (_, n) => rim(n / 8)), [0.013, 0.015, 0.016, 0.018, 0.019, 0.018, 0.016, 0.015, 0.013], 6, { c: o.cloth2 })
      if (!o.cape) b.skirt([{ y: -0.15, w: 0.215, d: 0.22, z: -0.012 }, { y: -0.2, w: 0.33, d: 0.275, z: -0.01 }, { y: -0.3, w: 0.44, d: 0.34, z: -0.012 }], 7, 0.05, { c: o.cloth2, ao: 0.35 }, 0.02)
      else b.skirt([{ y: -0.14, w: 0.21, d: 0.215, z: -0.012 }, { y: -0.21, w: 0.27, d: 0.25, z: -0.012 }], 6, 0.05, { c: o.cloth2 })
      break
    }
    case 'palha':
      hair(b, H, true)
      b.skirt([{ y: 0.17, w: 0.06, d: 0.07 }, { y: 0.13, w: 0.19, d: 0.215 }, { y: 0.055, w: 0.25, d: 0.28 }, { y: 0.02, w: 0.46, d: 0.48, z: 0.01 }], 6, 0.03, { c: '#d9b566', surf: SURF.palha, ao: 0.2 }, 0.02)
      b.dome(0.1, 1.4, { c: '#d9b566', surf: SURF.palha, p: [0, 0.085, 0], s: [1, 0.9, 1.1] })
      if (b.hi) b.torus(0.122, 0.014, 16, { c: o.cloth, p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.12, 1] })
      break
    case 'chapeu':
      hair(b, H, true)
      cap(metal, 0.85, 0.045)
      b.skirt([{ y: 0.07, w: 0.225, d: 0.262 }, { y: 0.045, w: 0.34, d: 0.375 }, { y: 0.02, w: 0.42, d: 0.455 }], 4, 0, { c: metal, metal: 0.85, surf: SURF.metal })
      if (b.hi) b.torus(0.21, 0.008, 22, { c: metal, metal: 0.9, p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.08, 1] })
      break
    case 'elmo':
      cap(metal, 0.88)
      coif()
      b.box(0.024, 0.125, 0.014, { c: metal, metal: 0.9, p: [0, -0.005, 0.138], r: [-0.05, 0, 0] })
      if (b.hi) {
        b.tube([[0, 0.05, 0.135], [0, 0.155, 0.06], [0, 0.17, -0.03], [0, 0.05, -0.145]], [0.011, 0.012, 0.012, 0.008], 4, { c: trim, metal: 0.9 })
        for (const s of [1, -1]) b.curved(0.15, v => 0.04 * (1 - v * 0.45), 0.02, { c: metal, metal: 0.88, p: [0.106 * s, -0.045, 0.04], r: [0, 1.25 * s, 0.1 * s] })
      }
      break
    case 'grande':
      // elmo fechado: calota, viseira em bico, respiros e crista
      b.body([{ y: -0.215, w: 0.17, d: 0.19, z: 0.004 }, { y: -0.14, w: 0.2, d: 0.235, z: 0.018 }, { y: -0.03, w: 0.228, d: 0.268, z: 0.012 }, { y: 0.06, w: 0.236, d: 0.27, z: 0 }, { y: 0.13, w: 0.19, d: 0.22, z: -0.008 }, { y: 0.175, w: 0.07, d: 0.09, z: -0.012 }], { c: metal, metal: 0.9, ao: 0.28 })
      b.body([{ y: -0.15, w: 0.11, d: 0.07, z: 0.105 }, { y: -0.075, w: 0.17, d: 0.11, z: 0.112 }, { y: -0.012, w: 0.215, d: 0.1, z: 0.098 }], { c: metal, metal: 0.92 })
      b.box(0.185, 0.02, 0.03, { c: o.eyes ?? '#0a0807', glow: o.eyes ? 2.6 : 0, p: [0, 0.012, 0.127] })
      if (b.hi) {
        b.body([{ y: 0.026, w: 0.225, d: 0.1, z: 0.09 }, { y: 0.05, w: 0.225, d: 0.095, z: 0.088 }], { c: trim, metal: 0.92 })
        b.tube([[0, 0.05, 0.146], [0, 0.155, 0.085], [0, 0.195, -0.02], [0, 0.09, -0.14]], [0.01, 0.014, 0.015, 0.008], 4, { c: trim, metal: 0.92 })
        for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.box(0.007, 0.032, 0.01, { c: '#0a0807', p: [(0.026 + i * 0.016) * s, -0.075, 0.162 - i * 0.012], r: [0, 0.6 * s, 0] })
        for (const s of [1, -1]) b.cyl(0.021, 0.021, 0.016, 8, { c: trim, metal: 0.95, p: [0.117 * s, 0.015, 0.02], r: [0, 0, Math.PI / 2] })
      }
      break
    case 'chifres':
      hair(b, H, true)
      cap(metal, 0.75)
      if (b.hi) {
        for (const r of [0, 1.57]) b.torus(0.128, 0.011, 16, { c: trim, metal: 0.85, p: [0, 0.03, -0.004], r: [0, r, 0], s: [0.96, 1.14, 1] }, Math.PI)
        b.box(0.024, 0.1, 0.016, { c: metal, metal: 0.85, p: [0, 0, 0.137] })
      }
      for (const s of [1, -1]) {
        b.tube([[0.1 * s, 0.07, 0], [0.19 * s, 0.085, 0.01], [0.255 * s, 0.15, 0.03], [0.25 * s, 0.265, 0.06]], [0.036, 0.033, 0.023, 0], 7, { c: '#cbbb94', c2: '#4a3a28', ao: 0 })
        if (b.hi) b.torus(0.036, 0.009, 9, { c: trim, metal: 0.9, p: [0.115 * s, 0.072, 0], r: [0, Math.PI / 2, 0] })
      }
      break
    case 'coroa':
      hair(b, o.hair ?? (o.beard ?? H))
      b.skirt([{ y: 0.105, w: 0.232, d: 0.262, z: -0.01 }, { y: 0.06, w: 0.222, d: 0.252, z: -0.01 }], 4, 0, { c: trim, metal: 0.95, surf: SURF.metal })
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const h = i % 2 ? 0.07 : 0.12
        b.plate([[-0.026, 0], [0.026, 0], [0.012, h * 0.55], [0, h], [-0.012, h * 0.55]], 0.009, { c: trim, metal: 0.95, p: [Math.sin(a) * 0.115, 0.1, Math.cos(a) * 0.13 - 0.01], r: [0.12, a, 0] })
        if (b.hi && i % 2 === 0) b.ball(0.012, { c: o.emblem ?? '#c22d3c', glow: 0.9, p: [Math.sin(a) * 0.121, 0.085, Math.cos(a) * 0.136 - 0.01] }, 0)
      }
      break
    case 'alado':
      cap(metal, 0.92)
      coif()
      b.box(0.024, 0.125, 0.014, { c: trim, metal: 0.92, p: [0, -0.003, 0.138], r: [-0.05, 0, 0] })
      if (b.hi) {
        b.tube([[0, 0.05, 0.135], [0, 0.155, 0.06], [0, 0.17, -0.03], [0, 0.05, -0.145]], [0.012, 0.015, 0.014, 0.008], 4, { c: trim, metal: 0.92 })
        for (const s of [1, -1]) b.curved(0.16, v => 0.044 * (1 - v * 0.5), 0.02, { c: metal, metal: 0.9, p: [0.106 * s, -0.05, 0.042], r: [0, 1.25 * s, 0.1 * s] })
      }
      wing('#e6dec8')
      break
    case 'caveira': {
      // crânio de fera usado como elmo
      const c = '#d3c8a6'
      b.dome(0.135, 1.75, { c, p: [0, 0.03, -0.012], s: [0.96, 1.1, 1.12] })
      b.body([{ y: -0.01, w: 0.1, d: 0.06, z: 0.165 }, { y: 0.045, w: 0.15, d: 0.1, z: 0.13 }, { y: 0.09, w: 0.17, d: 0.1, z: 0.09 }], { c })
      for (const s of [1, -1]) {
        b.ball(0.026, { c: '#120d0a', p: [0.055 * s, 0.075, 0.13], s: [1, 0.8, 0.6] }, 0)
        b.tube([[0.095 * s, 0.11, -0.01], [0.17 * s, 0.17, -0.02], [0.19 * s, 0.28, 0.01], [0.15 * s, 0.37, 0.05]], [0.028, 0.024, 0.016, 0], 6, { c: '#a89a76', c2: '#3a2f22', ao: 0 })
        if (b.hi) b.tube([[0.035 * s, -0.005, 0.18], [0.037 * s, -0.045, 0.183]], [0.009, 0], 4, { c: '#efe6c8' })
      }
      break
    }
    case 'mago':
      if (!o.robe || o.beard) hair(b, o.beard ?? H, true)
      b.skirt([{ y: 0.075, w: 0.235, d: 0.262, z: -0.004 }, { y: 0.062, w: 0.38, d: 0.41 }, { y: 0.035, w: 0.56, d: 0.58, z: 0.01 }], 5, 0.045, { c: o.cloth2, ao: 0.15 }, 0.03)
      b.tube([[0, 0.05, 0], [0, 0.16, -0.004], [0.01, 0.28, -0.03], [0.02, 0.385, -0.1], [0.04, 0.4, -0.19]], [0.128, 0.105, 0.066, 0.034, 0], 12, { c: o.cloth2, ao: 0.3 })
      b.torus(0.12, 0.018, 18, { c: trim, metal: 0.7, p: [0, 0.092, 0], r: [Math.PI / 2, 0, 0] })
      if (b.hi) b.ball(0.02, { c: o.weaponGlow ?? trim, glow: o.weaponGlow ? 1.4 : 0, metal: 0.5, p: [0, 0.095, 0.132] }, 0)
      break
    case 'mitra':
      hair(b, H, true)
      b.body([{ y: 0.035, w: 0.232, d: 0.265 }, { y: 0.15, w: 0.25, d: 0.2 }, { y: 0.27, w: 0.16, d: 0.1 }, { y: 0.36, w: 0.02, d: 0.03 }], { c: '#e6dfca' })
      b.torus(0.122, 0.014, 18, { c: trim, metal: 0.8, p: [0, 0.045, 0], r: [Math.PI / 2, 0, 0], s: [0.96, 1.1, 1] })
      if (b.hi) b.box(0.03, 0.24, 0.012, { c: trim, metal: 0.8, p: [0, 0.17, 0.098], r: [-0.28, 0, 0] })
      break
  }
  if (o.plume) {
    // penacho em mechas que cai para trás
    for (let i = 0; i < (b.hi ? 7 : 2); i++) {
      const t = i / 6
      b.tube([[0, 0.17, 0.035 - t * 0.075], [0, 0.29 - t * 0.02, 0.02 - t * 0.12], [Math.sin(i * 2) * 0.02, 0.27 - t * 0.09, -0.11 - t * 0.12], [Math.sin(i * 2) * 0.03, 0.1 - t * 0.1, -0.19 - t * 0.08]], [0.012, 0.034, 0.03, 0], 5, { c: o.plume, jitter: 0.12 })
    }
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
      b.tube([[0, 0.135, -0.13], [0, 0.108, -0.06], [0, 0.108, 0.06], [0, 0.135, 0.13]], [0.014, 0.019, 0.019, 0.014], 6, { c: trim, metal: 0.92 })
      b.ball(0.03, { c: o.emblem ?? trim, metal: 0.9, p: [0, 0.11, 0], s: [0.8, 1, 1] }, 0)
      b.blade([[0, 0.046], [0.1, 0.043], [0.62, 0.036], [0.76, 0.026], [0.86, 0]], 0.0125, { c: blade, glow: gl, metal: g ? 0.2 : 1, p: [0, 0.13, 0], r: [0, Math.PI / 2, 0] })
      break
    case 'montante':
      b.cyl(0.028, 0.03, 0.42, 5, { c: '#3a2517', p: [0, 0.04, 0] })
      b.ball(0.06, { c: trim, metal: 0.9, p: [0, -0.2, 0] }, 0)
      b.tube([[0, 0.34, -0.23], [0, 0.275, -0.1], [0, 0.275, 0.1], [0, 0.34, 0.23]], [0.012, 0.026, 0.026, 0.012], 6, { c: trim, metal: 0.92 })
      b.blade([[0, 0.05], [0.07, 0.085], [0.16, 0.066], [1.02, 0.062], [1.2, 0.044], [1.36, 0]], 0.02, { c: g ? '#aeb6c2' : blade, metal: 1, p: [0, 0.3, 0], r: [0, Math.PI / 2, 0] })
      if (g) b.blade([[0, 0.022], [0.85, 0.016], [1.02, 0]], 0.024, { c: g, glow: 2.4, p: [0, 0.34, 0], r: [0, Math.PI / 2, 0] })
      break
    case 'machado':
    case 'machadao': {
      const L = o.weapon === 'machadao' ? 1.25 : 0.75
      const h = o.weapon === 'machadao' ? 1.45 : 1
      b.cyl(0.028, 0.032, L, 6, { c: '#5b3a20', p: [0, L * 0.32, 0] })
      const pts: [number, number][] = [[0.02, -0.05], [0.2, -0.2], [0.27, -0.05], [0.28, 0.08], [0.2, 0.22], [0.02, 0.07]]
      // com brilho, o corpo continua de aço e só o fio acende
      const edge: [number, number][] = [[0.2, -0.2], [0.27, -0.05], [0.28, 0.08], [0.2, 0.22], [0.225, 0.07], [0.215, -0.05]]
      for (const side of o.weapon === 'machadao' ? [-1, 1] : [-1]) {
        const at = { p: [0, L * 0.74, 0] as V3, r: [0, (side * Math.PI) / 2, 0] as V3 }
        b.plate(pts.map(p => [p[0] * h, p[1] * h]), 0.04, { c: g ? '#aeb6c2' : blade, metal: 0.95, ...at }, 0.01)
        if (g) b.plate(edge.map(p => [p[0] * h * 1.02, p[1] * h * 1.02]), 0.05, { c: g, glow: 2, ...at })
      }
      b.box(0.08, 0.16, 0.08, { c: '#7d7468', metal: 0.8, p: [0, L * 0.75, 0] })
      break
    }
    case 'lanca':
      b.cyl(0.024, 0.024, 2, 5, { c: '#6a4526', p: [0, 0.35, 0] })
      b.blade([[0, 0.016], [0.07, 0.056], [0.2, 0.036], [0.36, 0]], 0.016, { c: blade, glow: gl, metal: 1, p: [0, 1.3, 0] })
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
      b.blade([[0, 0.032], [0.08, 0.044], [0.46, 0]], 0.016, { c: blade, glow: gl, metal: 1, p: [0, 1.36, 0] })
      if (b.hi) b.tube([[0, 1.2, -0.02], [0, 1.22, -0.13], [0, 1.14, -0.22]], [0.024, 0.017, 0], 5, { c: blade, metal: 1 })
      b.cyl(0.045, 0.045, 0.1, 6, { c: trim, metal: 0.95, p: [0, 1.32, 0] })
      break
    case 'martelo':
      b.cyl(0.032, 0.034, 1, 6, { c: '#4a2f1c', p: [0, 0.3, 0] })
      b.loft([{ y: -0.2, w: 0.15, d: 0.15 }, { y: -0.15, w: 0.205, d: 0.205 }, { y: -0.08, w: 0.17, d: 0.17 }, { y: 0.08, w: 0.17, d: 0.17 }, { y: 0.15, w: 0.205, d: 0.205 }, { y: 0.2, w: 0.15, d: 0.15 }], { c: blade, glow: gl * 0.6, metal: 0.95, p: [0, 0.84, 0], r: [Math.PI / 2, 0, 0] })
      b.box(0.19, 0.06, 0.1, { c: trim, metal: 0.95, p: [0, 0.84, 0] })
      b.cyl(0, 0.05, 0.14, 5, { c: trim, metal: 0.9, p: [0, 1.04, 0] })
      break
    case 'clava':
      b.loft([{ y: -0.15, w: 0.08, d: 0.08 }, { y: 0.4, w: 0.14, d: 0.14 }, { y: 0.8, w: 0.26, d: 0.26 }, { y: 1, w: 0.18, d: 0.18 }], { c: '#6b4a2b' })
      if (b.hi) for (let i = 0; i < 7; i++) b.cyl(0, 0.03, 0.12, 4, { c: '#b9b2a2', metal: 0.6, p: [Math.sin(i * 2.4) * 0.14, 0.62 + (i % 3) * 0.12, Math.cos(i * 2.4) * 0.14], r: [Math.cos(i * 2.4) * 1.57, 0, -Math.sin(i * 2.4) * 1.57] })
      break
    case 'adagas':
      b.cyl(0.022, 0.024, 0.13, 5, { c: '#2b2018' })
      b.box(0.13, 0.03, 0.04, { c: trim, metal: 0.8, p: [0, 0.075, 0] })
      b.blade([[0, 0.028], [0.24, 0.026], [0.42, 0]], 0.01, { c: blade, glow: gl, metal: 1, p: [0, 0.09, 0], r: [0, Math.PI / 2, 0] })
      break
    case 'foice':
      b.cyl(0.026, 0.028, 1.9, 6, { c: '#2d211a', p: [0, 0.35, 0] })
      b.plate([[0, 0], [0.3, 0.12], [0.66, 0.02], [0.92, -0.26], [0.6, -0.1], [0.28, -0.04], [0, -0.1]], 0.03, { c: blade, glow: gl, metal: 0.9, p: [0, 1.25, 0], r: [0, -Math.PI / 2, 0] })
      break
    case 'cajado':
      b.tube([[0, -0.7, 0], [0.012, -0.2, 0.008], [-0.01, 0.35, -0.008], [0.008, 0.8, 0.006], [0, 1.02, 0]], [0.018, 0.024, 0.027, 0.026, 0.036], 7, { c: '#4a311c' })
      // raízes retorcidas segurando o cristal
      for (let i = 0; i < 4; i++) {
        const a = i * 1.571
        const q = (r: number, y: number, t: number): V3 => [Math.sin(a + t) * r, y, Math.cos(a + t) * r]
        b.tube([q(0.02, 0.98, 0), q(0.105, 1.08, 0.3), q(0.112, 1.21, 0.7), q(0.045, 1.33 + (i % 2) * 0.05, 1.2)], [0.025, 0.018, 0.013, 0], 5, { c: '#4a311c' })
      }
      b.ball(0.072, { c: g ?? '#a56bff', glow: 2.4, p: [0, 1.17, 0], s: [0.8, 1.35, 0.8] }, 0)
      if (b.hi) b.torus(0.032, 0.01, 10, { c: trim, metal: 0.9, p: [0, 0.94, 0], r: [Math.PI / 2, 0, 0] })
      break
  }
  b.pop()
}

function offhand(b: MeshBuilder, o: HumanoidOpts, x: number, y: number, metal: string, trim: string) {
  if (o.weapon === 'arco') {
    b.push([x, y, 0.04], [Math.PI / 2, 0, 0])
    const c = o.weaponGlow ?? '#7a4d28'
    for (const s of [1, -1]) b.tube([[0, 0.07, 0.03 * s], [0, 0.075, 0.2 * s], [0, 0.0, 0.42 * s], [0, -0.15, 0.6 * s], [0, -0.16, 0.7 * s]], [0.021, 0.022, 0.018, 0.013, 0.007], 6, { c })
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
  b.push([x + 0.09, y + 0.1, 0.04], [0, Math.PI / 2 - 0.35, 0])
  if (o.shield === 'redondo') {
    // tábuas abauladas, aro de ferro e umbo
    b.dome(0.62, 0.58, { c: '#6b4a2e', p: [0, 0, -0.52], r: [Math.PI / 2, 0, 0] })
    b.dome(0.625, 0.4, { c: o.cloth, p: [0, 0, -0.52], r: [Math.PI / 2, 0, 0] })
    b.cyl(0.335, 0.335, 0.02, 14, { c: '#4a3524', p: [0, 0, -0.008], r: [Math.PI / 2, 0, 0] })
    b.torus(0.337, 0.019, 20, { c: metal, metal: 0.85 })
    b.dome(0.08, 1.5, { c: metal, metal: 0.92, p: [0, 0, 0.098], r: [Math.PI / 2, 0, 0] })
    if (b.hi) {
      b.torus(0.08, 0.012, 12, { c: trim, metal: 0.9, p: [0, 0, 0.1] })
      for (let i = 0; i < 8; i++) b.ball(0.015, { c: metal, metal: 0.9, p: [Math.sin(i * 0.785) * 0.285, Math.cos(i * 0.785) * 0.285, 0.036] }, 0)
    }
  } else {
    const t = o.shield === 'torre'
    const h = t ? 1.02 : 0.92
    const W = t ? 0.29 : 0.27
    const half = t
      ? (v: number) => W * (v < 0.06 ? 0.93 + v : v > 0.88 ? 1 - (v - 0.88) * 2.2 : 1)
      : (v: number) => W * (v < 0.35 ? 1 : Math.sqrt(Math.max(0.0004, 1 - Math.pow((v - 0.35) / 0.65, 1.7))))
    const bend = 0.07
    b.curved(h, half, bend, { c: metal, metal: 0.88 })
    b.push([0, 0, 0.012])
    b.curved(h * 0.9, v => half(v) * 0.86, bend, { c: o.cloth, ao: 0.3 }, -1, 1, 0, 1, false)
    b.push([0, 0, 0.012])
    b.curved(h * 0.9, () => W, bend, { c: trim, metal: 0.9 }, -0.09, 0.09, 0.02, 0.95, false)
    b.curved(h * 0.9, () => W, bend, { c: trim, metal: 0.9 }, -0.8, 0.8, 0.27, 0.34, false)
    b.pop().pop()
    if (b.hi) {
      b.ball(0.05, { c: o.emblem ?? trim, metal: 0.95, p: [0, h * 0.18, 0.03], s: [1, 1, 0.6] })
      b.torus(0.075, 0.011, 14, { c: trim, metal: 0.92, p: [0, h * 0.18, 0.024] })
    }
    if (o.gear) G.shield(b, o.gear.shield, h, W)
  }
  b.pop()
}
