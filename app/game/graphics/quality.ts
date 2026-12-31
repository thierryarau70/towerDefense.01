export type QualityId = 'baixa' | 'media' | 'alta'
export interface QualityDef {
  pixelRatio: number; shadow: number; particles: number; grass: number; bloom: boolean; lights: boolean; ground: number; terrainStep: number
  antialias: boolean
  /** distância da câmera até onde os personagens usam a malha completa (0 = sempre a simples) */
  lodNear: number; maxActive: number; weather: number
}
export const QUALITY: Record<QualityId, QualityDef> = {
  baixa: { pixelRatio: 1, shadow: 0, particles: 0.4, grass: 0, bloom: false, lights: false, ground: 1024, terrainStep: 3.75, antialias: false, lodNear: 0, maxActive: 50, weather: 300 },
  media: { pixelRatio: 1.5, shadow: 1536, particles: 0.75, grass: 26000, bloom: false, lights: true, ground: 2048, terrainStep: 2.5, antialias: true, lodNear: 48, maxActive: 75, weather: 700 },
  alta: { pixelRatio: 2, shadow: 3072, particles: 1.15, grass: 60000, bloom: true, lights: true, ground: 4096, terrainStep: 2, antialias: true, lodNear: 78, maxActive: 95, weather: 1400 },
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
