import type { Cost, StatMods } from './types'

/** Rumo da fortaleza, escolhido uma vez por partida a partir do nível 10 do castelo. */
export type FortId = 'imperial' | 'arcana' | 'ferro' | 'mercantil' | 'sombria'
export interface FortDef {
  id: FortId
  name: string
  icon: string
  desc: string
  good: string[]
  bad: string
  cost: Cost
  mods: StatMods
  /** somado a cada nível do castelo acima do 10, sem limite */
  grow: StatMods
  growText: string
  /** vida das construções (porcentagem): muros e portões, torres */
  wallHp?: number
  towerHp?: number
  /** custo de evoluir o castelo */
  castleCost?: number
  /** dano das torres mágicas e das torres à noite */
  arcaneDmg?: number
  nightDmg?: number
  noRegen?: boolean
  color: string
}
export const FORT_LEVEL = 10
export const FORTS: Record<FortId, FortDef> = {
  imperial: {
    id: 'imperial', name: 'Fortaleza Imperial', icon: 'imperial-crown', color: '#d9a93c', desc: 'Estandartes até o horizonte. O exército é a muralha.',
    good: ['+8 vagas no exército', '+25% de vida do castelo', '+12% de vida das tropas'], bad: 'Evoluir o castelo custa 20% a mais',
    cost: { gold: 9000, wood: 4000, stone: 4000, crystals: 30 }, mods: { leadership: 8, castleHpPct: 25, armyHpPct: 12 }, grow: { leadership: 1, armyHpPct: 2 }, growText: '+1 vaga e +2% de vida das tropas', castleCost: 20,
  },
  arcana: {
    id: 'arcana', name: 'Cidadela Arcana', icon: 'crystal-ball', color: '#7f6bff', desc: 'Torres de cristal movidas a magia.',
    good: ['+30% de dano das torres de fogo, gelo, raio, veneno e magia', '+15% de poder das habilidades', '8% de redução de recarga'], bad: 'Tropas com 12% a menos de vida',
    cost: { gold: 8000, wood: 2000, stone: 4500, crystals: 50 }, mods: { skillPct: 15, cdr: 8, mana: 40, armyHpPct: -12 }, grow: { skillPct: 2, towerDmgPct: 1.5 }, growText: '+2% de habilidades e +1,5% de dano das torres', arcaneDmg: 30,
  },
  ferro: {
    id: 'ferro', name: 'Bastião de Ferro', icon: 'metal-bar', color: '#8c96a6', desc: 'Placas de aço sobre pedra. Feito para não cair.',
    good: ['+60% de vida de muros e portões', '+40% de vida das torres', '+8 de armadura do exército'], bad: 'Herói e tropas 8% mais lentos',
    cost: { gold: 8000, wood: 1500, stone: 8000, crystals: 25 }, mods: { armyArmor: 8, armor: 15, castleHpPct: 15, movePct: -8, armySpeedPct: -8 }, grow: { castleHpPct: 3, armyArmor: 1 }, growText: '+3% de vida do castelo e +1 de armadura das tropas', wallHp: 60, towerHp: 40,
  },
  mercantil: {
    id: 'mercantil', name: 'Reino Mercantil', icon: 'coins', color: '#3fa37a', desc: 'Armazéns, bandeiras de caravana e cofres cheios.',
    good: ['+40% de produção', '+15% de ouro recebido', 'Obras 12% mais baratas'], bad: 'Torres causam 12% a menos de dano',
    cost: { gold: 12000, wood: 5000, stone: 2500, crystals: 20 }, mods: { resourcePct: 40, goldPct: 15, buildDiscount: 12, towerDmgPct: -12 }, grow: { resourcePct: 3, luck: 0.5 }, growText: '+3% de produção e um pouco de sorte',
  },
  sombria: {
    id: 'sombria', name: 'Fortaleza Sombria', icon: 'evil-tower', color: '#a3303f', desc: 'Torres em gancho e fogo rubro. A noite trabalha para você.',
    good: ['+25% de dano das torres e das tropas à noite', '+4% de roubo de vida', '+10% de dano do herói'], bad: 'O castelo não se regenera sozinho',
    cost: { gold: 8500, wood: 2500, stone: 4000, crystals: 40 }, mods: { lifesteal: 4, dmgPct: 10 }, grow: { dmgPct: 2, armyDmgPct: 2 }, growText: '+2% de dano do herói e das tropas', nightDmg: 25, noRegen: true,
  },
}
export const FORT_IDS = Object.keys(FORTS) as FortId[]

/** Ordem de preferência dos construtores. */
export type RepairPriority = 'perigo' | 'castelo' | 'muros' | 'torres'
export const REPAIR: Record<RepairPriority, string> = { perigo: 'Mais danificado', castelo: 'Castelo', muros: 'Muros e portões', torres: 'Torres' }

/** Obra à espera de recursos. Construções são achadas pela célula, que não muda com o salvamento. */
/** `s`: assento de quem pediu e vai pagar, no cooperativo */
export type QueueItem =
  | { k: 'nivel'; cx: number; cz: number; to: number; s?: number }
  | { k: 'obra'; type: import('./types').BuildingId; cx: number; cz: number; turn: number; level: number; ring?: boolean; s?: number }
export const QUEUE_MAX = 24
