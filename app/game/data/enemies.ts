import type { SfxId } from '../core/events'
import type { BossId, EnemyId, UnitDef } from './types'

export interface EnemyDef extends UnitDef {
  id: EnemyId
  /** custo no orçamento de ameaça da wave */
  threat: number
  minWave: number
  weight: number
  xp: number
  gold: number
  family: 'humano' | 'cavalaria' | 'magico' | 'monstro' | 'cerco'
}
const e = (d: EnemyDef) => d

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  campones: e({ id: 'campones', name: 'Camponês Armado', threat: 0.8, minWave: 1, weight: 6, hp: 38, dmg: 6, armor: 0, speed: 4.6, range: 1.6, interval: 1.2, radius: 0.5, scale: 0.92, ai: 'melee', xp: 5, gold: 3, family: 'humano' }),
  recruta_ini: e({ id: 'recruta_ini', name: 'Recruta Carmesim', threat: 1, minWave: 1, weight: 8, hp: 50, dmg: 8, armor: 2, speed: 4.6, range: 1.7, interval: 1.1, radius: 0.55, scale: 0.95, ai: 'melee', xp: 6, gold: 4, family: 'humano' }),
  espadachim_ini: e({ id: 'espadachim_ini', name: 'Espadachim', threat: 1.4, minWave: 2, weight: 10, hp: 72, dmg: 11, armor: 6, speed: 4.8, range: 1.8, interval: 1, radius: 0.55, scale: 1, ai: 'melee', xp: 8, gold: 5, family: 'humano' }),
  lanceiro_ini: e({ id: 'lanceiro_ini', name: 'Lanceiro', threat: 1.7, minWave: 4, weight: 8, hp: 74, dmg: 14, armor: 5, speed: 4.7, range: 2.8, interval: 1.2, radius: 0.55, scale: 1, ai: 'melee', xp: 9, gold: 6, family: 'humano' }),
  arqueiro_ini: e({ id: 'arqueiro_ini', name: 'Arqueiro', threat: 1.7, minWave: 3, weight: 8, hp: 46, dmg: 9, armor: 1, speed: 4.6, range: 12, interval: 1.7, radius: 0.5, scale: 0.95, ai: 'ranged', projectile: 'flecha', xp: 9, gold: 6, family: 'humano' }),
  escudeiro: e({ id: 'escudeiro', name: 'Cavaleiro com Escudo', threat: 2.8, minWave: 6, weight: 7, hp: 150, dmg: 14, armor: 14, speed: 4, range: 1.8, interval: 1.2, radius: 0.62, scale: 1.06, ai: 'shield', xp: 14, gold: 9, family: 'humano' }),
  cavalaria: e({ id: 'cavalaria', name: 'Cavaleiro Montado', threat: 3.6, minWave: 9, weight: 5, hp: 170, dmg: 22, armor: 10, speed: 8.4, range: 2.3, interval: 1.3, radius: 0.95, scale: 1, ai: 'cavalry', xp: 18, gold: 12, family: 'cavalaria' }),
  assassino: e({ id: 'assassino', name: 'Assassino', threat: 2.6, minWave: 7, weight: 5, hp: 68, dmg: 24, armor: 2, speed: 7.4, range: 1.7, interval: 0.9, radius: 0.5, scale: 0.97, ai: 'assassin', xp: 14, gold: 10, family: 'humano' }),
  barbaro: e({ id: 'barbaro', name: 'Bárbaro', threat: 2.6, minWave: 6, weight: 7, hp: 135, dmg: 21, armor: 3, speed: 5.4, range: 1.9, interval: 0.95, radius: 0.6, scale: 1.1, ai: 'melee', xp: 13, gold: 9, siege: 1.3, family: 'humano' }),
  mago_ini: e({ id: 'mago_ini', name: 'Mago Rubro', threat: 3.4, minWave: 11, weight: 4, hp: 74, dmg: 22, armor: 2, speed: 4.3, range: 13, interval: 2.4, radius: 0.5, scale: 1, ai: 'mage', projectile: 'fogo', splash: 2.2, xp: 18, gold: 12, family: 'magico' }),
  necromante: e({ id: 'necromante', name: 'Necromante', threat: 5, minWave: 14, weight: 3, hp: 120, dmg: 16, armor: 4, speed: 4, range: 12, interval: 2, radius: 0.5, scale: 1.05, ai: 'necro', projectile: 'osso', xp: 26, gold: 18, family: 'magico' }),
  esqueleto: e({ id: 'esqueleto', name: 'Esqueleto', threat: 0.9, minWave: 8, weight: 6, hp: 44, dmg: 10, armor: 0, speed: 5, range: 1.7, interval: 1, radius: 0.5, scale: 0.96, ai: 'melee', xp: 5, gold: 2, family: 'magico' }),
  orc: e({ id: 'orc', name: 'Orc', threat: 3, minWave: 10, weight: 7, hp: 210, dmg: 22, armor: 8, speed: 4.9, range: 2, interval: 1.1, radius: 0.72, scale: 1.2, ai: 'melee', siege: 1.4, xp: 16, gold: 11, family: 'monstro' }),
  troll: e({ id: 'troll', name: 'Troll', threat: 7, minWave: 16, weight: 4, hp: 620, dmg: 42, armor: 10, speed: 4.1, range: 2.6, interval: 1.6, radius: 1.1, scale: 1.6, ai: 'giant', splash: 2.2, siege: 1.5, xp: 38, gold: 26, family: 'monstro' }),
  gigante: e({ id: 'gigante', name: 'Gigante', threat: 14, minWave: 22, weight: 2.2, hp: 1500, dmg: 85, armor: 14, speed: 3.4, range: 3.4, interval: 2.3, radius: 1.6, scale: 2.4, ai: 'giant', splash: 4, siege: 2, xp: 80, gold: 55, family: 'monstro' }),
  dragao: e({ id: 'dragao', name: 'Dragonete', threat: 13, minWave: 28, weight: 1.8, hp: 900, dmg: 46, armor: 12, speed: 6.2, range: 10, interval: 2.2, radius: 1.3, scale: 1, ai: 'dragon', projectile: 'fogo', splash: 3, flying: true, xp: 80, gold: 60, family: 'magico' }),
  ariete: e({ id: 'ariete', name: 'Aríete', threat: 6, minWave: 13, weight: 3, hp: 560, dmg: 60, armor: 26, speed: 3.2, range: 2.6, interval: 2.4, radius: 1.4, scale: 1, ai: 'ram', siege: 2.6, xp: 30, gold: 24, family: 'cerco' }),
  catapulta_ini: e({ id: 'catapulta_ini', name: 'Catapulta Inimiga', threat: 7, minWave: 18, weight: 2.4, hp: 300, dmg: 60, armor: 6, speed: 3.2, range: 25, interval: 4.6, radius: 1.3, scale: 1, ai: 'siege', projectile: 'pedra', splash: 3.4, siege: 1.8, xp: 34, gold: 28, family: 'cerco' }),
}
export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[]

/* ------------------------------------------------------------------ Chefes */

export type BossAbilityKind = 'salto' | 'circulo' | 'cone' | 'linha' | 'investida' | 'chuva' | 'invocar' | 'aneis' | 'furia' | 'cura' | 'comando' | 'guarda' | 'pouso' | 'cruz' | 'colapso'
export interface BossAbility {
  kind: BossAbilityKind
  name: string
  cd: number
  windup: number
  /** fase mínima (1..3) em que passa a ser usado */
  phase: number
  dmg: number
  radius?: number
  length?: number
  angle?: number
  count?: number
  summon?: EnemyId
  effect?: 'fogo' | 'gelo' | 'raio' | 'terra' | 'sombra'
  /** a mira acompanha o alvo até faltarem tantos segundos para o golpe; sem isso já nasce travada */
  lock?: number
  /** segundos exposto depois do golpe: a hora de contra-atacar */
  recover?: number
  /** só vale a pena com pelo menos tantos aliados do jogador por perto */
  crowd?: number
  /** derruba soldados atingidos por tantos segundos */
  stun?: number
  /** golpes extras em seguida, cada um com seu aviso */
  chain?: number
  /** última fase em que aparece */
  until?: number
  /** canalização: no preparo a postura sofre o triplo, e quebrá-la interrompe o golpe */
  weak?: boolean
  /** os invocados tomam a aparência do chefe */
  mirror?: boolean
  /** golpe para trás: castiga quem fica nas costas */
  back?: boolean
  /** some quando esta parte do corpo é quebrada */
  part?: BossPartId
}
/** Parte do corpo com vida própria: cada uma, quebrada, tira golpes do chefe. */
export type BossPartId = 'asas' | 'cauda'
export interface BossPhase {
  /** fração da vida em que começa */
  at: number
  name: string
  /** golpe que abre a fase (índice em `abilities`) */
  opens?: number
}
export interface BossDef extends UnitDef {
  id: BossId
  /** mini (waves 5, 15…), chefe (10, 20…) e lenda (50 e 100) */
  tier: 'mini' | 'chefe' | 'lenda'
  title: string
  /** grito de entrada e de mudança de fase */
  voice: SfxId
  xp: number
  gold: number
  crystals: number
  color: string
  abilities: BossAbility[]
  /** partes que quebram: fração da vida máxima do chefe e o que se lê quando cedem */
  parts?: Partial<Record<BossPartId, { hp: number; name: string; broke: string }>>
  /** fases depois da primeira; sem isso valem 70% e 35% */
  phases?: BossPhase[]
  /** em que altura da fila da wave ele entra (0 a 1) */
  enter: number
  /** distância que tenta manter do alvo */
  keep?: number
  /** como vencer, para a página do exército */
  tip: string
}
export const BOSS_PHASES: BossPhase[] = [{ at: 0.7, name: 'muda de postura' }, { at: 0.35, name: 'está em fúria' }]
const b = (d: BossDef) => d

export const BOSSES: Record<BossId, BossDef> = {
  brakk: b({ id: 'brakk', name: 'Brakk', title: 'o Capataz da Horda', voice: 'rugido', tier: 'mini', hp: 620, dmg: 26, armor: 8, speed: 4.4, range: 2.8, interval: 1.5, radius: 1.1, scale: 1.75, ai: 'boss', siege: 1.6, xp: 90, gold: 90, crystals: 1, color: '#8fae4a', abilities: [
    { kind: 'circulo', name: 'Esmagar', cd: 7, windup: 1.2, lock: 0.55, recover: 1.6, phase: 1, dmg: 1.8, radius: 4.5, stun: 0.8, effect: 'terra' },
    { kind: 'comando', name: 'Estalo do Chicote', cd: 15, windup: 1, recover: 1.2, phase: 1, dmg: 0 },
    { kind: 'invocar', name: 'Chamado da Horda', cd: 16, windup: 1.2, recover: 1, phase: 2, dmg: 0, count: 4, summon: 'recruta_ini' },
  ], phases: [{ at: 0.5, name: 'chama reforços', opens: 2 }], enter: 0.35, tip: 'O chicote apressa a horda: derrube-o antes de limpar o resto.' }),
  corvo: b({ id: 'corvo', name: 'Sir Corvo', title: 'o Cavaleiro Perjuro', voice: 'brado', tier: 'mini', hp: 720, dmg: 30, armor: 18, speed: 5.4, range: 2.8, interval: 1.2, radius: 0.95, scale: 1.55, ai: 'boss', siege: 1.4, xp: 100, gold: 100, crystals: 1, color: '#7d8597', abilities: [
    { kind: 'investida', name: 'Carga Sombria', cd: 8, windup: 1, lock: 0.45, recover: 1.5, phase: 1, dmg: 1.7, length: 15, radius: 1.8, effect: 'sombra' },
    { kind: 'salto', name: 'Bote das Sombras', cd: 9, windup: 1.3, lock: 0.5, recover: 1.5, phase: 1, dmg: 1.9, radius: 3.4, length: 18, effect: 'sombra' },
    { kind: 'cone', name: 'Corte Largo', cd: 6, windup: 0.9, lock: 0.45, recover: 1.1, phase: 2, dmg: 1.7, radius: 7, angle: 1.8, effect: 'sombra' },
  ], phases: [{ at: 0.5, name: 'some nas sombras e volta atacando', opens: 1 }], enter: 0.6, tip: 'Ele salta em quem está longe. Guarde a esquiva para o bote e revide enquanto ele se recompõe.' }),
  ossario: b({ id: 'ossario', name: 'Ossário', title: 'a Pilha Inquieta', voice: 'risada', tier: 'mini', hp: 800, dmg: 30, armor: 6, speed: 4.2, range: 3, interval: 1.6, radius: 1.2, scale: 1.8, ai: 'boss', siege: 1.5, xp: 105, gold: 100, crystals: 1, color: '#d8d2b8', abilities: [
    { kind: 'invocar', name: 'Erguer Ossos', cd: 12, windup: 1, recover: 1.2, phase: 1, dmg: 0, count: 5, summon: 'esqueleto' },
    { kind: 'aneis', name: 'Estilhaços', cd: 10, windup: 1.2, recover: 1.7, phase: 1, dmg: 1.5, radius: 9, effect: 'sombra' },
    { kind: 'cura', name: 'Remontar', cd: 14, windup: 2.6, recover: 1, phase: 2, dmg: 0, weak: true },
  ], phases: [{ at: 0.5, name: 'começa a se remontar', opens: 2 }], enter: 0.25, tip: 'Enquanto se remonta a postura dele é frágil: bata forte e interrompa a cura.' }),
  mordrak: b({ id: 'mordrak', name: 'Mordrak', title: 'o Rei Bárbaro', voice: 'rugido', tier: 'chefe', hp: 1700, dmg: 38, armor: 12, speed: 5, range: 3.3, interval: 1.3, radius: 1.3, scale: 2.05, ai: 'boss', siege: 1.25, xp: 220, gold: 240, crystals: 4, color: '#c8542c', abilities: [
    { kind: 'circulo', name: 'Machado Rachador', cd: 6.5, windup: 1.15, lock: 0.55, recover: 1.5, phase: 1, dmg: 2.2, radius: 6, crowd: 3, stun: 1.2, effect: 'terra' },
    { kind: 'salto', name: 'Salto do Rei', cd: 10, windup: 1.6, lock: 0.7, recover: 1.9, phase: 1, dmg: 2.7, radius: 5, length: 22, stun: 1, effect: 'terra' },
    { kind: 'investida', name: 'Fúria Desenfreada', cd: 12, windup: 1.1, lock: 0.5, recover: 1.9, chain: 1, phase: 2, dmg: 2.2, length: 20, radius: 2.2, effect: 'terra' },
    { kind: 'invocar', name: 'Clã do Machado', cd: 26, windup: 1, phase: 2, dmg: 0, count: 3, summon: 'barbaro' },
    { kind: 'aneis', name: 'Terra em Pedaços', cd: 13, windup: 1.3, recover: 2.2, phase: 3, dmg: 2.4, radius: 13, stun: 0.8, effect: 'terra' },
    { kind: 'cone', name: 'Rugido Cortante', cd: 9, windup: 1, lock: 0.5, recover: 1.5, phase: 3, dmg: 2.4, radius: 10, angle: 1.5, effect: 'fogo' },
    { kind: 'furia', name: 'Sangue Fervente', cd: 24, windup: 1.2, phase: 3, dmg: 0 },
  ], phases: [{ at: 0.7, name: 'chama o clã e parte para a corrida', opens: 2 }, { at: 0.35, name: 'racha a terra em fúria', opens: 4 }], enter: 0.45, tip: 'Saia da marca do salto e da corrida: depois de cada um ele fica exposto por quase dois segundos.' }),
  galdor: b({ id: 'galdor', name: 'Galdor', title: 'o Destruidor de Muralhas', voice: 'rugido_pedra', tier: 'chefe', hp: 2300, dmg: 52, armor: 24, speed: 3.6, range: 4, interval: 2, radius: 1.7, scale: 2.5, ai: 'boss', siege: 2.1, xp: 260, gold: 280, crystals: 5, color: '#a08a63', abilities: [
    { kind: 'linha', name: 'Fenda Sísmica', cd: 8, windup: 1.3, lock: 0.6, recover: 1.6, phase: 1, dmg: 1.8, length: 20, radius: 2.4, stun: 0.8, effect: 'terra' },
    { kind: 'chuva', name: 'Pedregulhos', cd: 12, windup: 1.5, recover: 1.5, phase: 1, dmg: 1.2, radius: 3, count: 7, effect: 'terra' },
    { kind: 'investida', name: 'Aríete Vivo', cd: 13, windup: 1.4, lock: 0.6, recover: 2, phase: 2, dmg: 2.2, length: 22, radius: 2.8, effect: 'terra' },
    { kind: 'aneis', name: 'Abalo Total', cd: 14, windup: 1.5, recover: 2.2, phase: 2, dmg: 1.7, radius: 13, stun: 0.8, effect: 'terra' },
    { kind: 'invocar', name: 'Equipe de Cerco', cd: 22, windup: 1, recover: 1, phase: 3, dmg: 0, count: 2, summon: 'ariete' },
  ], phases: [{ at: 0.7, name: 'vira um aríete', opens: 2 }, { at: 0.35, name: 'abala o vale inteiro', opens: 3 }], enter: 0.55, tip: 'Na corrida, se bater numa construção ele perde o equilíbrio por mais tempo.' }),
  darius: b({ id: 'darius', name: 'Darius', title: 'o General de Ferro', voice: 'brado', tier: 'chefe', hp: 2300, dmg: 48, armor: 32, speed: 5, range: 3.4, interval: 1.2, radius: 1.15, scale: 1.95, ai: 'boss', siege: 1.6, xp: 280, gold: 300, crystals: 5, color: '#b9c0cc', abilities: [
    { kind: 'cone', name: 'Varredura de Ferro', cd: 6, windup: 1, lock: 0.5, recover: 1.3, phase: 1, dmg: 1.8, radius: 8, angle: 2, effect: 'raio' },
    { kind: 'invocar', name: 'Legião, em forma!', cd: 18, windup: 1, recover: 1, phase: 1, dmg: 0, count: 5, summon: 'escudeiro' },
    { kind: 'guarda', name: 'Muralha de Ferro', cd: 15, windup: 0.8, recover: 0.2, phase: 1, dmg: 0 },
    { kind: 'investida', name: 'Avanço Blindado', cd: 9, windup: 1, lock: 0.45, recover: 1.7, phase: 2, dmg: 2, length: 20, radius: 2.2, effect: 'raio' },
    { kind: 'chuva', name: 'Salva de Lanças', cd: 11, windup: 1.3, recover: 1.4, phase: 3, dmg: 1.3, radius: 2.6, count: 10, effect: 'raio' },
    { kind: 'comando', name: 'Ordem de Avanço', cd: 20, windup: 1, recover: 1, phase: 3, dmg: 0 },
  ], phases: [{ at: 0.7, name: 'manda a cavalaria de um homem só', opens: 3 }, { at: 0.35, name: 'ordena o ataque total', opens: 4 }], enter: 0.3, tip: 'Com a guarda erguida quase nada passa pela frente. Dê a volta e ataque pelas costas.' }),
  valthor: b({ id: 'valthor', name: 'Valthor', title: 'o Necromante', voice: 'risada', tier: 'chefe', hp: 2200, dmg: 46, armor: 10, speed: 4.2, range: 13, interval: 1.8, radius: 1.05, scale: 1.95, ai: 'boss', projectile: 'osso', splash: 2.4, xp: 300, gold: 320, crystals: 6, color: '#58d6a0', abilities: [
    { kind: 'invocar', name: 'Maré de Ossos', cd: 13, windup: 1, recover: 1.3, phase: 1, dmg: 0, count: 7, summon: 'esqueleto' },
    { kind: 'chuva', name: 'Covas Abertas', cd: 9, windup: 1.3, recover: 1.5, phase: 1, dmg: 1.4, radius: 3, count: 8, effect: 'sombra' },
    { kind: 'invocar', name: 'Mil Rostos', cd: 24, windup: 1.2, recover: 0.8, phase: 2, dmg: 0, count: 3, summon: 'esqueleto', mirror: true },
    { kind: 'cura', name: 'Drenar Almas', cd: 20, windup: 2.8, recover: 1, phase: 2, dmg: 0, weak: true },
    { kind: 'aneis', name: 'Círculo Profano', cd: 12, windup: 1.4, recover: 2, phase: 3, dmg: 1.9, radius: 12, effect: 'sombra' },
    { kind: 'linha', name: 'Lança de Almas', cd: 10, windup: 1.2, lock: 0.55, recover: 1.3, phase: 1, dmg: 1.7, length: 18, radius: 1.8, effect: 'sombra' },
  ], phases: [{ at: 0.7, name: 'se esconde entre ilusões', opens: 2 }, { at: 0.35, name: 'abre o círculo profano', opens: 4 }], enter: 0.5, keep: 7, tip: 'As ilusões caem com um golpe e não têm barra de chefe. Interrompa Drenar Almas quebrando a postura.' }),
  ignarys: b({ id: 'ignarys', name: 'Ignarys', title: 'o Dragão Ancestral', voice: 'rugido_dragao', tier: 'lenda', hp: 4600, dmg: 70, armor: 26, speed: 6, range: 12, interval: 2, radius: 2.4, scale: 2.3, ai: 'boss', projectile: 'fogo', splash: 3.4, siege: 1.6, flying: true, xp: 520, gold: 620, crystals: 14, color: '#ff7a2e', abilities: [
    { kind: 'cone', name: 'Sopro Ancestral', cd: 7, windup: 1.4, lock: 0.65, recover: 1.6, phase: 1, dmg: 2, radius: 15, angle: 1.1, effect: 'fogo' },
    { kind: 'pouso', name: 'Queda do Dragão', cd: 14, windup: 1.8, lock: 0.8, recover: 5, phase: 1, dmg: 2.2, radius: 6, length: 20, stun: 1, effect: 'fogo', part: 'asas' },
    { kind: 'chuva', name: 'Céu em Chamas', cd: 11, windup: 1.5, recover: 1.5, phase: 1, dmg: 1.4, radius: 3.6, count: 10, effect: 'fogo' },
    { kind: 'investida', name: 'Rasante', cd: 13, windup: 1.3, lock: 0.6, recover: 1.5, phase: 2, dmg: 2, length: 30, radius: 3, effect: 'fogo', part: 'asas' },
    { kind: 'invocar', name: 'Ninhada', cd: 26, windup: 1.2, recover: 1, phase: 2, dmg: 0, count: 2, summon: 'dragao' },
    { kind: 'aneis', name: 'Coração de Brasa', cd: 18, windup: 3.2, recover: 2, phase: 3, dmg: 2.2, radius: 16, effect: 'fogo', weak: true },
    { kind: 'cone', name: 'Rabada', cd: 9, windup: 1, recover: 1.1, phase: 1, dmg: 1.6, radius: 9, angle: 1.7, stun: 0.8, effect: 'terra', back: true, part: 'cauda' },
  ], parts: {
    asas: { hp: 0.22, name: 'Asas', broke: 'As asas de Ignarys rasgaram: ele não voa mais' },
    cauda: { hp: 0.1, name: 'Cauda', broke: 'A cauda de Ignarys quebrou: as costas dele estão livres' },
  }, phases: [{ at: 0.7, name: 'chama a ninhada', opens: 4 }, { at: 0.35, name: 'acende o coração de brasa', opens: 5 }], enter: 0.25, tip: 'No ar, todo golpe pega nas asas: rasgadas, ele nunca mais voa. No chão, bata pelos lados nas asas e por trás na cauda, mas fuja quando ela varrer.' }),
  aetherion: b({ id: 'aetherion', name: 'Aetherion', title: 'o Imperador das Cinzas', voice: 'brado', tier: 'lenda', hp: 7200, dmg: 90, armor: 34, speed: 5, range: 4, interval: 1.2, radius: 1.5, scale: 2.5, ai: 'boss', siege: 2, xp: 900, gold: 1200, crystals: 30, color: '#e2455f', abilities: [
    { kind: 'cone', name: 'Lâmina das Cinzas', cd: 6, windup: 1, lock: 0.5, recover: 1.3, chain: 1, phase: 1, dmg: 1.6, radius: 11, angle: 1.9, effect: 'fogo' },
    { kind: 'salto', name: 'Descida do Imperador', cd: 11, windup: 1.5, lock: 0.7, recover: 1.7, phase: 1, dmg: 2.2, radius: 6, length: 22, stun: 1, effect: 'fogo' },
    { kind: 'chuva', name: 'Juízo Final', cd: 10, windup: 1.4, recover: 1.5, phase: 2, dmg: 1.4, radius: 3.4, count: 14, effect: 'sombra' },
    { kind: 'linha', name: 'Rasgo do Vazio', cd: 8, windup: 1.1, lock: 0.55, recover: 1.2, chain: 2, phase: 2, dmg: 1.8, length: 28, radius: 2.6, effect: 'sombra' },
    { kind: 'guarda', name: 'Manto das Cinzas', cd: 20, windup: 0.9, recover: 0.2, phase: 2, dmg: 0, until: 2 },
    { kind: 'invocar', name: 'Guarda das Cinzas', cd: 20, windup: 1, recover: 1, phase: 2, dmg: 0, count: 6, summon: 'orc' },
    { kind: 'aneis', name: 'Coroa Partida', cd: 13, windup: 1.5, recover: 2.2, phase: 3, dmg: 2.3, radius: 18, effect: 'fogo' },
    { kind: 'furia', name: 'Última Majestade', cd: 30, windup: 1.2, recover: 0.8, phase: 3, dmg: 0 },
  ], phases: [{ at: 0.7, name: 'troca a espada pelo vazio', opens: 3 }, { at: 0.35, name: 'parte a própria coroa', opens: 6 }], enter: 0.6, tip: 'Cada fase é um estilo: espada, magia e fúria. Os golpes vêm em sequência, então espere o último antes de revidar.' }),
}
export const MINI_BOSSES: BossId[] = ['brakk', 'corvo', 'ossario']
export const GREAT_BOSSES: BossId[] = ['mordrak', 'galdor', 'darius', 'valthor']

/** Duplas a partir da wave 160, a cada vinte waves. Cada uma foi simulada: os dois nunca preparam golpes ao mesmo tempo. */
export const DUOS: Partial<Record<BossId, BossId>> = { mordrak: 'darius', darius: 'galdor', galdor: 'valthor', valthor: 'mordrak' }
export const duoFor = (wave: number, boss?: BossId): BossId | undefined => (boss && wave >= 160 && wave % 20 === 0 ? DUOS[boss] : undefined)
