/** Modificadores dos chefes acima da wave 100. */
export const BOSS_MOD_IDS = ['incendiario', 'glacial', 'vampirico', 'tempestuoso', 'corrompido', 'blindado', 'invocador', 'berserker', 'espectral'] as const
export type BossModId = typeof BOSS_MOD_IDS[number]

export interface BossModDef { name: string; icon: string; color: string; desc: string }

export const BOSS_MODS: Record<BossModId, BossModDef> = {
  incendiario: { name: 'Incendiário', icon: 'flame', color: '#ff8a3c', desc: 'O chão volta a explodir onde um golpe caiu.' },
  glacial: { name: 'Glacial', icon: 'frozen-orb', color: '#8fdcff', desc: 'Os golpes deixam o herói e as tropas lentos.' },
  vampirico: { name: 'Vampírico', icon: 'bleeding-heart', color: '#ff5f7a', desc: 'Recupera vida com o dano que causa.' },
  tempestuoso: { name: 'Tempestuoso', icon: 'lightning-storm', color: '#ffe46a', desc: 'Raios marcam o chão durante a luta.' },
  corrompido: { name: 'Corrompido', icon: 'poison-gas', color: '#9be05a', desc: 'Ficar colado nele consome a vida aos poucos.' },
  blindado: { name: 'Blindado', icon: 'checked-shield', color: '#c3ccd8', desc: 'Recebe menos dano até ter a postura quebrada.' },
  invocador: { name: 'Invocador', icon: 'minions', color: '#d7a0ff', desc: 'Chama reforços de tempos em tempos.' },
  berserker: { name: 'Berserker', icon: 'barbarian', color: '#ff4d3a', desc: 'Quanto menos vida, mais rápido ataca.' },
  espectral: { name: 'Espectral', icon: 'ghost', color: '#b9f3ff', desc: 'Some por instantes e quase não recebe dano.' },
}

/** Duplas que se anulam, confundem a leitura ou alongam a luta sem trazer decisão nova. */
const CLASH: [BossModId, BossModId][] = [
  ['incendiario', 'glacial'], ['blindado', 'espectral'], ['vampirico', 'blindado'], ['vampirico', 'espectral'], ['tempestuoso', 'incendiario'], ['vampirico', 'corrompido'],
]
export const modsMatch = (a: BossModId, b: BossModId) => a !== b && !CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a))

/** um modificador a partir da 101, dois a partir da 151 */
export const modCount = (wave: number) => wave > 150 ? 2 : wave > 100 ? 1 : 0

/** `extra` vem da dificuldade: até dois por chefe, mesmo cedo. */
export function pickMods(wave: number, rng: { pick<T>(a: readonly T[]): T }, extra = 0): BossModId[] {
  const n = Math.min(2, modCount(wave) + extra)
  if (!n) return []
  const a = rng.pick(BOSS_MOD_IDS)
  return n === 1 ? [a] : [a, rng.pick(BOSS_MOD_IDS.filter(b => modsMatch(a, b)))]
}
