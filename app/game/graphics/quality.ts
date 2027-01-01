export type QualityId = 'baixa' | 'media' | 'alta'
export interface QualityDef {
  pixelRatio: number; shadow: number; particles: number; grass: number; bloom: boolean; lights: boolean; ground: number; terrainStep: number
  antialias: boolean
  /** distância da câmera até onde os personagens usam a malha completa (0 = sempre a simples) */
  lodNear: number; maxActive: number; weather: number
  /** cicatrizes: marcas no chão, pegadas, objetos largados de cada tipo e duração em segundos */
  scars: { marks: number; steps: number; bits: number; life: number }
  /** bandos, aves por bando e proporção de animais no chão */
  fauna: { flocks: number; birds: number; beasts: number }
}
export const QUALITY: Record<QualityId, QualityDef> = {
  baixa: { pixelRatio: 1, shadow: 0, particles: 0.4, grass: 0, bloom: false, lights: false, ground: 1024, terrainStep: 3.75, antialias: false, lodNear: 0, maxActive: 50, weather: 300, scars: { marks: 20, steps: 0, bits: 14, life: 25 }, fauna: { flocks: 1, birds: 4, beasts: 0 } },
  media: { pixelRatio: 1.5, shadow: 1536, particles: 0.75, grass: 26000, bloom: false, lights: true, ground: 2048, terrainStep: 2.5, antialias: true, lodNear: 48, maxActive: 75, weather: 700, scars: { marks: 64, steps: 260, bits: 60, life: 60 }, fauna: { flocks: 2, birds: 6, beasts: 0.7 } },
  alta: { pixelRatio: 2, shadow: 3072, particles: 1.15, grass: 60000, bloom: true, lights: true, ground: 4096, terrainStep: 2, antialias: true, lodNear: 78, maxActive: 95, weather: 1400, scars: { marks: 130, steps: 600, bits: 140, life: 120 }, fauna: { flocks: 3, birds: 7, beasts: 1 } },
}

/** Estimativa inicial para o modo Automático; depois disso a taxa de quadros medida manda. */
export function guessQuality(): QualityId {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const mobile = matchMedia('(pointer: coarse)').matches
  const cores = nav.hardwareConcurrency || 4
  const mem = nav.deviceMemory ?? (mobile ? 4 : 8)
  if (cores <= 4 && mem <= 4) return mobile ? 'media' : 'baixa'
  if (mobile) return 'media'
  return cores >= 8 && mem >= 8 ? 'alta' : 'media'
}
