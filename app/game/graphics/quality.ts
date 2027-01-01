export type QualityId = 'baixa' | 'media' | 'alta'
export interface QualityDef {
  pixelRatio: number; shadow: number; particles: number; grass: number; bloom: boolean
  /** acabamento de tela: sombra de contato, brilho e cor. O leve usa menos amostras e um quarto do tamanho */
  post: 'nao' | 'leve' | 'cheio'
  /** proporção de ramos nas copas */
  lush: number
  lights: boolean; ground: number; terrainStep: number
  antialias: boolean
  /** distância da câmera até onde os personagens usam a malha completa (0 = sempre a simples) */
  lodNear: number; maxActive: number; weather: number
  /** cicatrizes: marcas no chão, pegadas, objetos largados de cada tipo e duração em segundos */
  scars: { marks: number; steps: number; bits: number; life: number }
  /** bandos, aves por bando e proporção de animais no chão */
  fauna: { flocks: number; birds: number; beasts: number }
}
export const QUALITY: Record<QualityId, QualityDef> = {
  baixa: { post: 'nao', lush: 0.6, pixelRatio: 1, shadow: 0, particles: 0.4, grass: 0, bloom: false, lights: false, ground: 1024, terrainStep: 3.75, antialias: false, lodNear: 0, maxActive: 50, weather: 300, scars: { marks: 48, steps: 90, bits: 14, life: 40 }, fauna: { flocks: 1, birds: 4, beasts: 0 } },
  media: { post: 'leve', lush: 0.68, pixelRatio: 1.5, shadow: 2048, particles: 0.75, grass: 26000, bloom: false, lights: true, ground: 2048, terrainStep: 2.5, antialias: true, lodNear: 48, maxActive: 75, weather: 700, scars: { marks: 64, steps: 260, bits: 60, life: 60 }, fauna: { flocks: 2, birds: 6, beasts: 0.7 } },
  alta: { post: 'cheio', lush: 1, pixelRatio: 2, shadow: 3072, particles: 1.15, grass: 60000, bloom: true, lights: true, ground: 4096, terrainStep: 2, antialias: true, lodNear: 78, maxActive: 95, weather: 1400, scars: { marks: 130, steps: 600, bits: 140, life: 120 }, fauna: { flocks: 3, birds: 7, beasts: 1 } },
}

/** pixels que cada qualidade se permite desenhar antes de ficar só na densidade mínima dela */
const BUDGET: Record<QualityId, [pixels: number, max: number]> = { baixa: [0.9e6, 1.5], media: [1.7e6, 2.25], alta: [1.8e6, 2.25] }

/**
 * Densidade mais alta que vale a pena. Tela de celular tem poucos pontos e muitos pixels: ali sobra orçamento para
 * chegar perto da nitidez do aparelho, o que num monitor grande custaria caro demais.
 */
export function densityFor(q: QualityId, w: number, h: number, dpr: number) {
  const [px, max] = BUDGET[q]
  return Math.min(dpr || 1, Math.max(QUALITY[q].pixelRatio, Math.min(max, Math.sqrt(px / Math.max(1, w * h)))))
}

/** Densidade em que a partida começa (`base`) e quantas vezes ela pode subir se sobrar folga (`peak`). */
export function sharpness(q: QualityId, w: number, h: number, dpr: number) {
  const base = Math.min(dpr || 1, QUALITY[q].pixelRatio)
  return { base, peak: Math.max(1, densityFor(q, w, h, dpr) / base) }
}

/** Celular ou tablet: a placa de vídeo divide calor e memória com o resto do aparelho. */
export const handheld = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

/**
 * Até onde a resolução pode cair quando o aparelho não acompanha. No Automático o limite baixa mais, porque depois dele
 * vem a troca de qualidade; na escolhida à mão, cai só um quarto, o bastante para voltar a ficar fluido.
 */
export const scaleFloor = (q: QualityId, auto: boolean, far: boolean) => (!auto ? 0.75 : far || q === 'baixa' ? 0.6 : 0.8)

/** Estimativa inicial para o modo Automático; depois disso a taxa de quadros medida manda. */
export function guessQuality(): QualityId {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const mobile = handheld()
  const cores = nav.hardwareConcurrency || 4
  const mem = nav.deviceMemory ?? (mobile ? 4 : 8)
  if (cores <= 4 && mem <= 4) return mobile ? 'media' : 'baixa'
  if (mobile) return 'media'
  return cores >= 8 && mem >= 8 ? 'alta' : 'media'
}
