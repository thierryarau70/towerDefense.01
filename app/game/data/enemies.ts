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

export type BossAbilityKind = 'salto' | 'circulo' | 'cone' | 'linha' | 'investida' | 'chuva' | 'invocar' | 'aneis' | 'furia' | 'cura'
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
}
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
  xp: number
  gold: number
  crystals: number
  color: string
  abilities: BossAbility[]
  /** fases depois da primeira; sem isso valem 70% e 35% */
  phases?: BossPhase[]
}
export const BOSS_PHASES: BossPhase[] = [{ at: 0.7, name: 'muda de postura' }, { at: 0.35, name: 'está em fúria' }]
const b = (d: BossDef) => d

export const BOSSES: Record<BossId, BossDef> = {
  brakk: b({ id: 'brakk', name: 'Brakk', title: 'o Capataz da Horda', tier: 'mini', hp: 620, dmg: 26, armor: 8, speed: 4.4, range: 2.8, interval: 1.5, radius: 1.1, scale: 1.75, ai: 'boss', siege: 1.6, xp: 90, gold: 90, crystals: 1, color: '#8fae4a', abilities: [
    { kind: 'circulo', name: 'Esmagar', cd: 7, windup: 1.1, phase: 1, dmg: 1.8, radius: 4.5, effect: 'terra' },
    { kind: 'invocar', name: 'Chamado da Horda', cd: 16, windup: 1, phase: 2, dmg: 0, count: 4, summon: 'recruta_ini' },
  ] }),
  corvo: b({ id: 'corvo', name: 'Sir Corvo', title: 'o Cavaleiro Perjuro', tier: 'mini', hp: 720, dmg: 30, armor: 18, speed: 5.4, range: 2.8, interval: 1.2, radius: 0.95, scale: 1.55, ai: 'boss', siege: 1.4, xp: 100, gold: 100, crystals: 1, color: '#7d8597', abilities: [
    { kind: 'investida', name: 'Carga Sombria', cd: 8, windup: 0.9, phase: 1, dmg: 1.7, length: 15, radius: 1.8, effect: 'sombra' },
    { kind: 'cone', name: 'Corte Largo', cd: 6, windup: 0.8, phase: 2, dmg: 1.7, radius: 7, angle: 1.8, effect: 'sombra' },
  ] }),
  ossario: b({ id: 'ossario', name: 'Ossário', title: 'a Pilha Inquieta', tier: 'mini', hp: 800, dmg: 30, armor: 6, speed: 4.2, range: 3, interval: 1.6, radius: 1.2, scale: 1.8, ai: 'boss', siege: 1.5, xp: 105, gold: 100, crystals: 1, color: '#d8d2b8', abilities: [
    { kind: 'invocar', name: 'Erguer Ossos', cd: 12, windup: 1, phase: 1, dmg: 0, count: 5, summon: 'esqueleto' },
    { kind: 'aneis', name: 'Estilhaços', cd: 10, windup: 1.1, phase: 2, dmg: 1.5, radius: 9, effect: 'sombra' },
  ] }),
  mordrak: b({ id: 'mordrak', name: 'Mordrak', title: 'o Rei Bárbaro', tier: 'chefe', hp: 1700, dmg: 38, armor: 12, speed: 5, range: 3.3, interval: 1.3, radius: 1.3, scale: 2.05, ai: 'boss', siege: 1.25, xp: 220, gold: 240, crystals: 4, color: '#c8542c', abilities: [
    { kind: 'circulo', name: 'Machado Rachador', cd: 6.5, windup: 1.15, lock: 0.55, recover: 1.5, phase: 1, dmg: 2.2, radius: 6, crowd: 3, stun: 1.2, effect: 'terra' },
    { kind: 'salto', name: 'Salto do Rei', cd: 10, windup: 1.6, lock: 0.7, recover: 1.9, phase: 1, dmg: 2.7, radius: 5, length: 22, stun: 1, effect: 'terra' },
    { kind: 'investida', name: 'Fúria Desenfreada', cd: 12, windup: 1.1, lock: 0.5, recover: 1.9, chain: 1, phase: 2, dmg: 2.2, length: 20, radius: 2.2, effect: 'terra' },
    { kind: 'invocar', name: 'Clã do Machado', cd: 26, windup: 1, phase: 2, dmg: 0, count: 3, summon: 'barbaro' },
    { kind: 'aneis', name: 'Terra em Pedaços', cd: 13, windup: 1.3, recover: 2.2, phase: 3, dmg: 2.4, radius: 13, stun: 0.8, effect: 'terra' },
    { kind: 'cone', name: 'Rugido Cortante', cd: 9, windup: 1, lock: 0.5, recover: 1.5, phase: 3, dmg: 2.4, radius: 10, angle: 1.5, effect: 'fogo' },
    { kind: 'furia', name: 'Sangue Fervente', cd: 24, windup: 1.2, phase: 3, dmg: 0 },
  ], phases: [{ at: 0.7, name: 'chama o clã e parte para a corrida', opens: 2 }, { at: 0.35, name: 'racha a terra em fúria', opens: 4 }] }),
  galdor: b({ id: 'galdor', name: 'Galdor', title: 'o Destruidor de Muralhas', tier: 'chefe', hp: 2300, dmg: 52, armor: 24, speed: 3.6, range: 4, interval: 2, radius: 1.7, scale: 2.5, ai: 'boss', siege: 2.1, xp: 260, gold: 280, crystals: 5, color: '#a08a63', abilities: [
    { kind: 'linha', name: 'Fenda Sísmica', cd: 8, windup: 1.2, phase: 1, dmg: 1.8, length: 20, radius: 2.4, effect: 'terra' },
    { kind: 'chuva', name: 'Pedregulhos', cd: 12, windup: 1.4, phase: 1, dmg: 1.2, radius: 3, count: 7, effect: 'terra' },
    { kind: 'aneis', name: 'Abalo Total', cd: 14, windup: 1.4, phase: 2, dmg: 1.7, radius: 13, effect: 'terra' },
    { kind: 'invocar', name: 'Equipe de Cerco', cd: 22, windup: 1, phase: 3, dmg: 0, count: 2, summon: 'ariete' },
  ] }),
  darius: b({ id: 'darius', name: 'Darius', title: 'o General de Ferro', tier: 'chefe', hp: 2300, dmg: 48, armor: 32, speed: 5, range: 3.4, interval: 1.2, radius: 1.15, scale: 1.95, ai: 'boss', siege: 1.6, xp: 280, gold: 300, crystals: 5, color: '#b9c0cc', abilities: [
    { kind: 'cone', name: 'Varredura de Ferro', cd: 6, windup: 0.9, phase: 1, dmg: 1.8, radius: 8, angle: 2, effect: 'raio' },
    { kind: 'invocar', name: 'Legião, em forma!', cd: 18, windup: 1, phase: 1, dmg: 0, count: 5, summon: 'escudeiro' },
    { kind: 'investida', name: 'Avanço Blindado', cd: 9, windup: 0.9, phase: 2, dmg: 2, length: 20, radius: 2.2, effect: 'raio' },
    { kind: 'chuva', name: 'Salva de Lanças', cd: 11, windup: 1.2, phase: 3, dmg: 1.3, radius: 2.6, count: 10, effect: 'raio' },
  ] }),
  valthor: b({ id: 'valthor', name: 'Valthor', title: 'o Necromante', tier: 'chefe', hp: 2200, dmg: 46, armor: 10, speed: 4.2, range: 13, interval: 1.8, radius: 1.05, scale: 1.95, ai: 'boss', projectile: 'osso', splash: 2.4, xp: 300, gold: 320, crystals: 6, color: '#58d6a0', abilities: [
    { kind: 'invocar', name: 'Maré de Ossos', cd: 11, windup: 1, phase: 1, dmg: 0, count: 7, summon: 'esqueleto' },
    { kind: 'chuva', name: 'Covas Abertas', cd: 9, windup: 1.2, phase: 1, dmg: 1.4, radius: 3, count: 8, effect: 'sombra' },
    { kind: 'cura', name: 'Drenar Almas', cd: 20, windup: 1.6, phase: 2, dmg: 0 },
    { kind: 'aneis', name: 'Círculo Profano', cd: 12, windup: 1.3, phase: 3, dmg: 1.9, radius: 12, effect: 'sombra' },
  ] }),
  ignarys: b({ id: 'ignarys', name: 'Ignarys', title: 'o Dragão Ancestral', tier: 'lenda', hp: 4600, dmg: 70, armor: 26, speed: 6, range: 12, interval: 2, radius: 2.4, scale: 2.3, ai: 'boss', projectile: 'fogo', splash: 3.4, siege: 1.6, flying: true, xp: 520, gold: 620, crystals: 14, color: '#ff7a2e', abilities: [
    { kind: 'cone', name: 'Sopro Ancestral', cd: 7, windup: 1.3, phase: 1, dmg: 2, radius: 15, angle: 1.1, effect: 'fogo' },
    { kind: 'chuva', name: 'Céu em Chamas', cd: 11, windup: 1.4, phase: 1, dmg: 1.4, radius: 3.6, count: 10, effect: 'fogo' },
    { kind: 'investida', name: 'Rasante', cd: 13, windup: 1.2, phase: 2, dmg: 2, length: 30, radius: 3, effect: 'fogo' },
    { kind: 'aneis', name: 'Coração de Brasa', cd: 15, windup: 1.5, phase: 3, dmg: 2.2, radius: 16, effect: 'fogo' },
  ] }),
  aetherion: b({ id: 'aetherion', name: 'Aetherion', title: 'o Imperador das Cinzas', tier: 'lenda', hp: 7200, dmg: 90, armor: 34, speed: 5, range: 4, interval: 1.2, radius: 1.5, scale: 2.5, ai: 'boss', siege: 2, xp: 900, gold: 1200, crystals: 30, color: '#e2455f', abilities: [
    { kind: 'cone', name: 'Lâmina das Cinzas', cd: 5.5, windup: 0.9, phase: 1, dmg: 1.8, radius: 11, angle: 1.9, effect: 'fogo' },
    { kind: 'chuva', name: 'Juízo Final', cd: 10, windup: 1.3, phase: 1, dmg: 1.4, radius: 3.4, count: 14, effect: 'sombra' },
    { kind: 'linha', name: 'Rasgo do Vazio', cd: 8, windup: 1, phase: 2, dmg: 2, length: 28, radius: 2.6, effect: 'sombra' },
    { kind: 'invocar', name: 'Guarda das Cinzas', cd: 20, windup: 1, phase: 2, dmg: 0, count: 6, summon: 'orc' },
    { kind: 'aneis', name: 'Coroa Partida', cd: 13, windup: 1.4, phase: 3, dmg: 2.3, radius: 18, effect: 'fogo' },
    { kind: 'furia', name: 'Última Majestade', cd: 30, windup: 1.2, phase: 3, dmg: 0 },
  ] }),
}
export const MINI_BOSSES: BossId[] = ['brakk', 'corvo', 'ossario']
export const GREAT_BOSSES: BossId[] = ['mordrak', 'galdor', 'darius', 'valthor']
