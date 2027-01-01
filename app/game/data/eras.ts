import { Rng } from '../core/math'
import type { LandId, Weather } from './maps'
import type { StatMods } from './types'

/** Regras que uma era liga. A Ascensão combina duas por dezena. */
export type EraRule = 'obras' | 'reservas' | 'praga' | 'estandartes' | 'inverno' | 'dragoes' | 'fendas' | 'memoria'
export type EraId = 'fundacao' | 'invasao' | 'corrupcao' | 'reinos' | 'inverno' | 'dragoes' | 'apocalipse' | 'cerco' | 'ascensao'
export const RULES: Record<EraRule, { name: string; text: string; icon: string }> = {
  obras: { name: 'Mãos à obra', text: 'Obras ficam prontas 30% mais rápido.', icon: 'hammer-nails' },
  reservas: { name: 'Reservas', text: 'O fim de cada horda entra pelo lado com menos torres.', icon: 'rally-the-troops' },
  praga: { name: 'Terra corrompida', text: 'Inimigos abatidos podem deixar poças que ferem aliados. Luz, fogo e golpes sagrados impedem.', icon: 'poison-bottle' },
  estandartes: { name: 'Estandartes', text: 'Toda horda tem um general. Perto dele os inimigos sofrem 25% menos dano.', icon: 'flying-flag' },
  inverno: { name: 'Frio mortal', text: 'Longe do castelo, de braseiros e de torres de fogo, aliados andam 12% mais devagar e não se recuperam.', icon: 'snowing' },
  dragoes: { name: 'Céu em chamas', text: 'Em combate, dragões passam rasantes e deixam uma faixa de fogo. Saia da marca no chão.', icon: 'dragon-spiral' },
  fendas: { name: 'Fendas do fim', text: 'Parte da horda sai de fendas no vale, que curam quem está perto e soltam mais criaturas. Fique sobre uma delas para fechá-la: a implosão fere a horda, cura você e aumenta seu dano.', icon: 'portal' },
  memoria: { name: 'Os que tombaram', text: 'As oito entradas são atacadas de uma vez, e os caídos do memorial voltam para lutar.', icon: 'angel-wings' },
}
export interface EraDef {
  id: EraId
  name: string
  /** primeira wave */
  from: number
  rule: EraRule | null
  icon: string
  /** cor que tinge luz e neblina, e quanto (0 a 1) */
  tint: string
  k: number
  /** cobertura do chão e da folhagem */
  ground: [color: string, k: number]
  /** tipos de wave que aparecem mais nesta era */
  likes: string[]
}
export const ERAS: EraDef[] = [
  { id: 'fundacao', name: 'Era da Fundação', from: 1, rule: 'obras', icon: 'hill-fort', tint: '#ffe2a8', k: 0, ground: ['#ffffff', 0], likes: [] },
  { id: 'invasao', name: 'Era da Invasão', from: 11, rule: 'reservas', icon: 'crossed-swords', tint: '#ffb27a', k: 0.25, ground: ['#8a7038', 0.3], likes: ['emboscada', 'divisao', 'reconhecimento', 'cavalaria'] },
  { id: 'corrupcao', name: 'Era da Corrupção', from: 21, rule: 'praga', icon: 'poison-bottle', tint: '#a8c04a', k: 0.5, ground: ['#4d5320', 0.62], likes: ['mortos', 'magia', 'portais', 'subterraneo'] },
  { id: 'reinos', name: 'Guerra dos Reinos', from: 31, rule: 'estandartes', icon: 'flying-flag', tint: '#f0a060', k: 0.35, ground: ['#a8833a', 0.42], likes: ['capitaes', 'generais', 'duelo', 'escudos', 'cerco', 'escolta'] },
  { id: 'inverno', name: 'Grande Inverno', from: 41, rule: 'inverno', icon: 'snowing', tint: '#b9d8ff', k: 0.6, ground: ['#eef5ff', 0.85], likes: ['noturno', 'infiltracao', 'elites', 'mortos'] },
  { id: 'dragoes', name: 'Era dos Dragões', from: 51, rule: 'dragoes', icon: 'dragon-spiral', tint: '#ff8a3c', k: 0.55, ground: ['#4a3226', 0.66], likes: ['voo', 'ceu', 'gigantes'] },
  { id: 'apocalipse', name: 'Apocalipse', from: 76, rule: 'fendas', icon: 'daemon-skull', tint: '#d8403a', k: 0.7, ground: ['#4a1f1c', 0.72], likes: ['portais', 'colapso', 'ceu', 'enxame', 'noturno'] },
  { id: 'cerco', name: 'Último Cerco', from: 100, rule: 'memoria', icon: 'castle', tint: '#ffd27a', k: 0.4, ground: ['#b08a3c', 0.5], likes: [] },
  { id: 'ascensao', name: 'Ascensão Infinita', from: 101, rule: null, icon: 'angel-wings', tint: '#c9a8ff', k: 0.34, ground: ['#8f78c0', 0.45], likes: [] },
]
export const eraAt = (wave: number): EraDef => ERAS.findLast(e => Math.max(1, wave) >= e.from)!

/** O inverno se adapta ao lugar: cinza na lava, geada no deserto, silêncio no abismo. */
const WINTER: Partial<Record<LandId, string>> = { lava: 'Inverno de Cinzas', deserto: 'Inverno das Dunas', pantano: 'Inverno Podre', lua: 'Inverno sem Lua', ceu: 'Inverno das Alturas', abismo: 'Inverno do Vazio' }
export const eraName = (e: EraDef, land: LandId, wave: number) =>
  e.id === 'inverno' ? WINTER[land] ?? e.name : e.id === 'ascensao' ? `Ascensão ${1 + Math.floor((wave - 101) / 10)}` : e.name

/** Clima que acompanha as regras em vigor; sem regra com clima próprio, segue o do mapa. */
export const eraWeather = (rules: EraRule[], land: LandId): Weather | null => {
  if (rules.includes('inverno')) return land === 'lava' ? 'cinzas' : land === 'abismo' ? 'vazio' : 'neve'
  if (rules.includes('dragoes') || rules.includes('fendas')) return 'cinzas'
  return null
}

/** O que cobre o chão. O frio vira cinza na lava; a Ascensão neva quando o inverno é uma das regras. */
export const eraGround = (e: EraDef, rules: EraRule[], land: LandId): [string, number] => {
  if (!rules.includes('inverno')) return e.ground
  return land === 'lava' ? ['#8d8682', 0.7] : land === 'abismo' ? ['#9a86c8', 0.6] : ['#eef5ff', 0.85]
}

const LATE: EraRule[] = ['reservas', 'praga', 'estandartes', 'inverno', 'dragoes', 'fendas']
/** Regras em vigor numa wave. Acima de 100, a dezena e a semente decidem o par. */
export function rulesAt(wave: number, seed: number): EraRule[] {
  const e = eraAt(wave)
  if (e.rule) return [e.rule]
  const rng = new Rng(seed * 31 + Math.floor((wave - 101) / 10) * 977 + 5)
  const a = rng.int(0, LATE.length - 1)
  const b = (a + rng.int(1, LATE.length - 1)) % LATE.length
  return [LATE[a]!, LATE[b]!]
}

/** Efeitos sem prazo: valem até a partida acabar. */
export const FOREVER = 1e6
export type BoonId = 'espada' | 'pacto' | 'foco' | 'bencao_heroi' | 'bencao_tropas' | 'bencao_torres' | 'impeto' | 'engenhos' | 'runas_heroi' | 'runas_pedra' | 'mascara' | 'capitao' | 'divida' | 'sociedade'
/** Efeito de uma decisão que dura algumas waves, ou até o fim com `FOREVER`. */
export interface Boon { id: BoonId; until: number; mods?: StatMods }
/** Sem `text`, a descrição sai dos próprios números. */
export const BOONS: Record<BoonId, { name: string; icon: string; text?: string }> = {
  espada: { name: 'Espada amaldiçoada', icon: 'dripping-blade', text: '+25% de dano, −15% de vida máxima' },
  pacto: { name: 'Pacto do dragão', icon: 'dragon-spiral', text: 'Fogo cai sobre a horda, −30% de ouro' },
  foco: { name: 'Foco de combate', icon: 'crossed-swords' },
  bencao_heroi: { name: 'Bênção da lâmina', icon: 'prayer' },
  bencao_tropas: { name: 'Bênção do estandarte', icon: 'prayer' },
  bencao_torres: { name: 'Bênção da pedra', icon: 'prayer' },
  impeto: { name: 'Ímpeto da vitória', icon: 'sword-brandish' },
  engenhos: { name: 'Engenhos capturados', icon: 'watchtower' },
  runas_heroi: { name: 'Runas de guerra', icon: 'rune-stone' },
  runas_pedra: { name: 'Runas de pedra', icon: 'rune-stone' },
  mascara: { name: 'Máscara do rei morto', icon: 'carnival-mask' },
  capitao: { name: 'Lembrança da ponte', icon: 'captain-hat-profile' },
  divida: { name: 'Dívida com o credor', icon: 'receive-money' },
  sociedade: { name: 'Sócio do credor', icon: 'receive-money' },
}
