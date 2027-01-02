import type { TroopId } from './types'

/** Patentes: o soldado sobe sobrevivendo a waves. Capitão e lenda também precisam de feitos e de vaga. */
export interface RankDef { id: string; name: string; waves: number; kills: number; hp: number; dmg: number; icon: string; color: string }
export const RANKS: RankDef[] = [
  { id: 'recruta', name: 'Recruta', waves: 0, kills: 0, hp: 1, dmg: 1, icon: 'minions', color: '#b9b4a6' },
  { id: 'soldado', name: 'Soldado', waves: 3, kills: 0, hp: 1.06, dmg: 1.05, icon: 'swordman', color: '#d8cba6' },
  { id: 'veterano', name: 'Veterano', waves: 8, kills: 0, hp: 1.13, dmg: 1.1, icon: 'medal', color: '#8fc46a' },
  { id: 'elite', name: 'Elite', waves: 15, kills: 0, hp: 1.22, dmg: 1.17, icon: 'laurels', color: '#7fb0ff' },
  { id: 'capitao', name: 'Capitão', waves: 25, kills: 30, hp: 1.45, dmg: 1.3, icon: 'flying-flag', color: '#ecc868' },
  { id: 'lenda', name: 'Lendário', waves: 45, kills: 120, hp: 1.8, dmg: 1.55, icon: 'laurel-crown', color: '#ff9a5a' },
]
export const CAPTAIN = 4
export const LEGEND = 5
/** um líder a cada doze soldados, no máximo seis; no máximo duas lendas */
export const captainCap = (n: number) => Math.min(6, Math.max(1, Math.floor(n / 12)))
export const LEGEND_CAP = 2

export type TraitId = 'bravo' | 'muralha' | 'cacador' | 'mestre' | 'sombrio' | 'sortudo' | 'medico' | 'veloz'
export interface TraitDef { name: string; desc: string; icon: string; hp?: number; dmg?: number; speed?: number; armor?: number; regen?: number; bossDmg?: number; xp?: number; nightDmg?: number }
/** Traço de capitão. O `aura` dele é igual para todos: o que muda é o que o traço dá a ele e ao esquadrão. */
export const TRAITS: Record<TraitId, TraitDef> = {
  bravo: { name: 'Bravo', desc: 'O esquadrão causa 8% mais dano.', icon: 'strong', dmg: 0.08 },
  muralha: { name: 'Muralha', desc: 'O esquadrão recebe 8% menos dano.', icon: 'shield-opposition', armor: 0.08 },
  cacador: { name: 'Caçador de Chefes', desc: 'O esquadrão causa 20% mais dano a chefes.', icon: 'crowned-skull', bossDmg: 0.2 },
  mestre: { name: 'Mestre de Armas', desc: 'Soldados por perto ganham 40% mais experiência.', icon: 'scroll-unfurled', xp: 0.4 },
  sombrio: { name: 'Filho da Noite', desc: 'O esquadrão causa 15% mais dano à noite.', icon: 'night-sky', nightDmg: 0.15 },
  sortudo: { name: 'Sortudo', desc: 'O esquadrão tem 6% de chance de ignorar um golpe.', icon: 'sparkles' },
  medico: { name: 'Médico de Campo', desc: 'Soldados por perto recuperam 1% da vida por segundo.', icon: 'healing', regen: 0.01 },
  veloz: { name: 'Pés Ligeiros', desc: 'O esquadrão anda 10% mais rápido.', icon: 'sprint', speed: 0.1 },
}
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[]

/** Função do capitão em campo. */
export type DutyId = 'linha' | 'resgate' | 'guarda'
export const DUTIES: Record<DutyId, { name: string; desc: string; icon: string }> = {
  linha: { name: 'Linha de frente', desc: 'A aura dele vale em 12 metros.', icon: 'swords-emblem' },
  resgate: { name: 'Resgate', desc: 'Corre até os feridos e os levanta sozinho.', icon: 'healing' },
  guarda: { name: 'Guarda do herói', desc: 'Fica colado em você e recebe 15% menos dano.', icon: 'guards' },
}

const FIRST = ['Aldo', 'Berta', 'Caio', 'Dalva', 'Elói', 'Flora', 'Guido', 'Hilda', 'Ivo', 'Joana', 'Lino', 'Marta', 'Nuno', 'Olga', 'Pero', 'Rute', 'Simão', 'Teca', 'Urbano', 'Vera', 'Xisto', 'Zélia', 'Brás', 'Inês', 'Tomé', 'Lívia', 'Duarte', 'Aurora', 'Gaspar', 'Rosa']
const LAST = ['da Ponte', 'Mão de Ferro', 'do Vale', 'Três Cicatrizes', 'do Portão', 'Olho Fino', 'da Colina', 'Voz de Trovão', 'do Moinho', 'Pé Leve', 'da Torre', 'Sete Flechas', 'do Rio', 'Peito de Aço', 'das Brasas', 'Sem Medo', 'da Aurora', 'Lança Longa', 'do Norte', 'Riso Largo']
/** Nome fixo para cada soldado: depende só da semente da partida e do número dele. */
export function soldierName(seed: number, sid: number) {
  const h = Math.imul(sid * 7919 + seed, 2654435761) >>> 0
  return `${FIRST[h % FIRST.length]} ${LAST[(h >>> 8) % LAST.length]}`
}
export const soldierTrait = (seed: number, sid: number): TraitId => TRAIT_IDS[(Math.imul(sid * 104729 + seed, 2246822519) >>> 7) % TRAIT_IDS.length]!

/** Tudo o que faz de um soldado ele mesmo. Vive em um lugar só: em campo, caído, no hospital, tombado ou no memorial. */
export interface SoldierData {
  d: TroopId; l: number; xp: number
  /** número estável na partida */
  i: number
  /** waves sobrevividas, abates, chefes, patente */
  w: number; k: number; b: number; r: number
  n?: string; t?: TraitId; f?: boolean; q?: number; du?: DutyId
  /** cooperativo: assento do dono (ausente = 0) */
  o?: number
}
export interface MemorialEntry { n: string; d: TroopId; r: number; w: number; k: number; b: number; wave: number; by: string }
