import { BONE, type MeshBuilder } from '../MeshBuilder'

/** O que cada peça vestida mostra no corpo: 0 vazio, 1 a 6 conforme a raridade. */
export interface GearLook { helm: number; chest: number; gloves: number; boots: number; shield: number; neck: number; cape: number; rings: [number, number]; heart?: boolean }
const METAL = ['', '#8b8f95', '#6f9a66', '#7d9fd4', '#9c7fd6', '#eec25a', '#d8584f']
const GEM = ['', '#a8a294', '#8fe07a', '#6fb4ff', '#b98aff', '#ffcf5a', '#ff6a55']
const DARK = ['', '#3a3630', '#2f4a2c', '#24406e', '#43296e', '#7a5414', '#5c1717']
const glow = (r: number) => (r >= 5 ? 1.6 : r >= 3 ? 0.9 : 0)

/** Manopla: punho de metal; ganha friso, pedra, aba, garras e brilho com a raridade. `x` é o centro do antebraço. */
export function gloves(b: MeshBuilder, r: number, x: number, s: number, k: number) {
  if (!r) return
  b.body([{ y: 0.895, w: 0.088 * k, d: 0.094 * k }, { y: 0.97, w: 0.104 * k, d: 0.112 * k }, { y: 1.06, w: (0.126 + r * 0.004) * k, d: (0.134 + r * 0.004) * k }], { c: METAL[r]!, metal: r === 1 ? 0.3 : 0.85, p: [x, 0, 0] })
  if (!b.hi) return
  if (r >= 2) b.torus(0.066 * k, 0.009, 12, { c: DARK[r]!, metal: 0.6, p: [x, 1.06, 0], r: [Math.PI / 2, 0, 0] })
  if (r >= 3) b.ball(0.02, { c: GEM[r]!, glow: glow(r), p: [x + 0.056 * s * k, 0.99, 0.012], s: [0.6, 1.2, 1] }, 1)
  if (r >= 4) for (const z of [-0.03, 0.03]) b.tube([[x + 0.055 * s * k, 1.04, z], [x + 0.1 * s * k, 1.1, z], [x + 0.115 * s * k, 1.17, z * 1.4]], [0.014, 0.011, 0], 5, { c: METAL[r]!, metal: 0.9 })
  if (r >= 5) b.torus(0.06 * k, 0.005, 14, { c: GEM[r]!, glow: 1.4, p: [x, 0.93, 0], r: [Math.PI / 2, 0, 0] })
  if (r >= 6) for (let i = 0; i < 3; i++) b.tube([[x + 0.03 * s, 0.87, -0.02 + i * 0.03], [x + 0.055 * s, 0.84, -0.02 + i * 0.03], [x + 0.06 * s, 0.79, -0.02 + i * 0.03]], [0.009, 0.007, 0], 4, { c: METAL[r]!, metal: 0.9 })
}

export function rings(b: MeshBuilder, r: number, x: number, y: number, s: number) {
  if (!r || !b.hi) return
  b.torus(0.019, 0.006, 10, { c: METAL[r]!, metal: 0.95, p: [x + 0.03 * s, y - 0.036, 0.02], r: [0, 0, 0] })
  b.ball(0.011 + r * 0.0012, { c: GEM[r]!, glow: glow(r), p: [x + 0.048 * s, y - 0.03, 0.02] }, 0)
}

/** Greva e biqueira. Origem no tornozelo, já girada com o pé. */
export function boots(b: MeshBuilder, r: number, s: number, k: number) {
  if (!r) return
  const m = r === 1 ? 0.3 : 0.85
  b.body([{ y: 0.12, w: 0.118 * k, d: 0.136 * k }, { y: 0.24, w: 0.134 * k, d: 0.15 * k }, { y: 0.39 + r * 0.006, w: 0.16 * k, d: 0.184 * k, z: -0.008 }], { c: METAL[r]!, metal: m })
  if (!b.hi) return
  b.body([{ y: 0.01, w: 0.124 * k, d: 0.12, z: 0.155, b: 0.6 }, { y: 0.075, w: 0.1 * k, d: 0.1, z: 0.14 }], { c: METAL[r]!, metal: m })
  if (r >= 2) b.torus(0.084 * k, 0.009, 12, { c: DARK[r]!, metal: 0.6, p: [0, 0.39, -0.008], r: [Math.PI / 2, 0, 0], s: [1, 1.14, 1] })
  if (r >= 3) b.ball(0.022, { c: GEM[r]!, glow: glow(r), p: [0, 0.34, 0.088 * k], s: [0.8, 1.4, 0.6] }, 1)
  if (r >= 4) b.tube([[0.07 * s * k, 0.2, -0.02], [0.115 * s * k, 0.28, -0.06], [0.125 * s * k, 0.38, -0.11]], [0.016, 0.014, 0], 5, { c: METAL[r]!, metal: 0.9 })
  if (r >= 5) b.tube([[0, 0.3, 0.084 * k], [0, 0.2, 0.078 * k], [0, 0.13, 0.072 * k]], [0.005, 0.006, 0.003], 4, { c: GEM[r]!, glow: 1.4 })
  if (r >= 6) for (const z of [-0.06, -0.1]) b.tube([[0.03 * s, 0.1, z], [0.05 * s, 0.13, z - 0.05], [0.05 * s, 0.17, z - 0.09]], [0.012, 0.009, 0], 4, { c: GEM[r]!, glow: 0.8 })
}

/** Testa: pedra, diadema, pontas e halo. Origem no centro do crânio. */
export function helmet(b: MeshBuilder, r: number) {
  if (r < 2 || !b.hi) return
  b.torus(0.118, 0.008 + r * 0.0008, 20, { c: METAL[r]!, metal: 0.92, p: [0, 0.062, -0.004], r: [Math.PI / 2 + 0.1, 0, 0], s: [0.96, 1.14, 1] })
  b.ball(0.016 + r * 0.0012, { c: GEM[r]!, glow: glow(r), p: [0, 0.072, 0.136], s: [0.8, 1.3, 0.6] }, 1)
  if (r >= 4) for (const s of [1, -1]) b.plate([[0, 0], [0.03, 0.02], [0.05, 0.13], [0.014, 0.08]], 0.008, { c: METAL[r]!, metal: 0.92, p: [0.12 * s, 0.05, 0], r: [-0.3, Math.PI / 2 - 0.3 * s, 0] })
  if (r >= 5) for (let i = -2; i <= 2; i++) b.cyl(0, 0.012, 0.07 - Math.abs(i) * 0.012, 4, { c: METAL[r]!, metal: 0.95, p: [Math.sin(i * 0.42) * 0.116, 0.1, Math.cos(i * 0.42) * 0.134] })
  if (r >= 6) b.torus(0.15, 0.006, 24, { c: GEM[r]!, glow: 1.5, p: [0, 0.27, -0.02], r: [Math.PI / 2 - 0.15, 0, 0] })
}

/** Peitoral, fecho da capa, colar e o Coração de Ignarys. `z` é a frente do peito. */
export function torso(b: MeshBuilder, g: GearLook, k: number, z: number) {
  const r = g.chest
  if (b.hi && r) {
    // placa central que cresce com a raridade
    const w = 0.05 + r * 0.008
    b.push([0, 1.235, z], [-0.05, 0, 0])
    b.plate([[0, -0.07 - r * 0.006], [w, -0.01], [w * 1.1, 0.045], [0, 0.03], [-w * 1.1, 0.045], [-w, -0.01]], 0.012, { c: METAL[r]!, metal: r === 1 ? 0.3 : 0.9 }, 0.004)
    if (r >= 3) b.ball(0.021, { c: GEM[r]!, glow: glow(r), p: [0, -0.01, 0.014], s: [0.9, 1.3, 0.5] }, 1)
    b.pop()
    if (r >= 4) for (const s of [1, -1]) b.tube([[w * s, 1.25, z - 0.002], [0.13 * s * k, 1.3, z - 0.035 * k], [0.19 * s * k, 1.39, z - 0.09 * k]], [0.006, 0.01, 0.004], 5, { c: METAL[r]!, metal: 0.9 })
    if (r >= 5) for (const s of [1, -1]) b.tube([[0.03 * s, 1.19, z], [0.09 * s * k, 1.15, z - 0.02 * k], [0.13 * s * k, 1.09, z - 0.06 * k]], [0.004, 0.006, 0.003], 4, { c: GEM[r]!, glow: 1.3 })
    if (r >= 6) b.torus(0.05, 0.005, 16, { c: GEM[r]!, glow: 1.6, p: [0, 1.225, z + 0.012] })
  }
  if (b.hi && g.cape >= 3) for (const s of [1, -1]) b.ball(0.024, { c: GEM[g.cape]!, glow: glow(g.cape), p: [0.082 * s * k, 1.475, 0.13 * k], s: [1, 1, 0.6] }, 1)
  const n = g.neck
  if (!n && !g.heart) return
  if (b.hi) b.tube([[-0.075 * k, 1.53, 0.07 * k], [-0.045 * k, 1.44, z - 0.012], [0, 1.395, z + 0.008], [0.045 * k, 1.44, z - 0.012], [0.075 * k, 1.53, 0.07 * k]], [0.005, 0.006, 0.007, 0.006, 0.005], 5, { c: METAL[n || 6]!, metal: 0.95 })
  if (!g.heart) {
    b.ball(0.02 + n * 0.0025, { c: GEM[n]!, glow: glow(n), p: [0, 1.375, z + 0.018], s: [0.85, 1.2, 0.6] }, 1)
    if (b.hi && n >= 4) b.torus(0.034, 0.006, 12, { c: METAL[n]!, metal: 0.95, p: [0, 1.375, z + 0.014] })
    return
  }
  // o coração do dragão: duas câmaras em brasa, garras que o prendem e chamas que não apagam
  for (const s of [1, -1]) b.ball(0.042, { c: '#ff5a1e', glow: 2.4, p: [0.02 * s, 1.372, z + 0.03], s: [0.95, 1.25, 0.8], r: [0, 0, 0.45 * s] }, 1)
  b.ball(0.022, { c: '#ffe08a', glow: 3, p: [0, 1.36, z + 0.056] }, 1)
  if (b.hi) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + 0.5
    b.tube([[Math.sin(a) * 0.075, 1.37 + Math.cos(a) * 0.075, z + 0.004], [Math.sin(a) * 0.07, 1.37 + Math.cos(a) * 0.07, z + 0.04], [Math.sin(a) * 0.036, 1.37 + Math.cos(a) * 0.036, z + 0.062]], [0.011, 0.009, 0], 4, { c: '#2a1512', metal: 0.5 })
  }
  b.bone(BONE.chama, [0, 1.4, z + 0.02])
  for (const [x, h] of [[0, 0.13], [0.03, 0.09], [-0.03, 0.1]] as const) b.cyl(0, 0.018, h, 5, { c: '#ffb04a', glow: 2, p: [x, 1.42 + h / 2, z + 0.03] })
}

/** Rebites e pedra no escudo, na origem do escudo. */
export function shield(b: MeshBuilder, r: number, h: number, W: number) {
  if (!r || !b.hi) return
  for (const s of [1, -1]) for (const y of [0.34, -0.02]) b.ball(0.02 + r * 0.002, { c: METAL[r]!, metal: 0.95, p: [W * 0.72 * s, h * y, 0.005], s: [1, 1, 0.6] }, 0)
  if (r >= 3) b.ball(0.036 + r * 0.002, { c: GEM[r]!, glow: glow(r), p: [0, h * 0.18, 0.062], s: [0.9, 1.25, 0.5] }, 1)
  if (r >= 5) for (const s of [1, -1]) b.tube([[W * 0.95 * s, h * 0.3, -0.03], [W * 1.15 * s, h * 0.42, -0.02], [W * 1.12 * s, h * 0.58, 0]], [0.02, 0.016, 0], 5, { c: METAL[r]!, metal: 0.92 })
}
