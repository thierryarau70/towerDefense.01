import { EXT, type WorldMap } from '../core/WorldMap'

interface Skin { step: number; n: number; h: Float32Array }
const SKINS = new WeakMap<WorldMap, Skin>()

/** Alturas da malha desenhada, na mesma grade do `PlaneGeometry` do terreno. */
export function makeSkin(map: WorldMap, cells: number): Skin {
  const n = cells + 1
  const step = (EXT * 2) / cells
  const h = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = map.groundHeight(i * step - EXT, j * step - EXT)
  const s = { step, n, h }
  SKINS.set(map, s)
  return s
}

/** Altura do chão como ele aparece. A malha é mais grossa que o relevo, sobretudo na Baixa, e às vezes passa por cima dele. */
export function drawnHeight(map: WorldMap, x: number, z: number): number {
  const s = SKINS.get(map)
  if (!s) return map.groundHeight(x, z)
  const u = Math.min(s.n - 1.001, Math.max(0, (x + EXT) / s.step))
  const v = Math.min(s.n - 1.001, Math.max(0, (z + EXT) / s.step))
  const i = Math.floor(u)
  const j = Math.floor(v)
  const fu = u - i
  const fv = v - j
  const k = j * s.n + i
  const b = s.h[k + s.n]!
  const d = s.h[k + 1]!
  // mesma diagonal dos triângulos do PlaneGeometry
  if (fu + fv <= 1) { const a = s.h[k]!; return a + (d - a) * fu + (b - a) * fv }
  const c = s.h[k + s.n + 1]!
  return c + (b - c) * (1 - fu) + (d - c) * (1 - fv)
}

/** Onde pousar o que fica sobre o chão: nunca abaixo do terreno desenhado, da ponte nem do vau. */
export function surface(map: WorldMap, x: number, z: number): number {
  return Math.max(map.height(x, z), drawnHeight(map, x, z))
}
