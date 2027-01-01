import type { EffectKey, ResourceKey, StatMods } from './types'
import type { PoiKind } from '../core/WorldMap'
import type { SlotKind } from './equipment'

export type Weather = 'limpo' | 'chuva' | 'neve' | 'neblina' | 'cinzas' | 'areia' | 'vazio' | 'polen'
export type RiverKind = 'agua' | 'gelo' | 'lava' | 'areia' | 'lodo' | 'nuvem' | 'vazio'
export type LandId = 'mata' | 'gelo' | 'lava' | 'deserto' | 'pantano' | 'lua' | 'ceu' | 'abismo'

/** O que só existe neste território. A regra vale sempre; a fase vem e vai. */
export interface LandDef {
  id: LandId
  rule: string
  phase: { name: string; desc: string; icon: string; tone: 'bom' | 'ruim' | 'epico'; dur: number; first: number; gap: [number, number]; weather?: Weather; night?: boolean }
  /** multiplicador da produção de minas, fazendas e postos */
  income: Partial<Record<ResourceKey, number>>
  /** peça única entregue ao vencer a wave 20 neste mapa */
  relic: { name: string; icon: string; kind: SlotKind; mods: StatMods; effect?: EffectKey }
  /** pontos que só existem aqui */
  extra: [kind: PoiKind, name: string, n: number][]
  flora: 'mata' | 'deserto' | 'pantano' | 'lua' | 'ceu' | 'abismo'
  /** fração do dia em que escurece (padrão 0,56) */
  night?: number
}
/** Traçado próprio de uma partida. Sem ele, o mapa tem o desenho original. */
export interface LandShape {
  id: 'vale' | 'serpente' | 'abraco' | 'dois_rios' | 'lagos'
  /** rios: giro em radianos, afastamento do castelo, curva geral, e altura e frequência das voltas */
  rivers: { turn: number; off: number; bend: number; amp: number; freq: number }[]
  /** quanto cada estrada (norte, leste, sul, oeste) foge para o lado até a borda */
  exits: number[]
  /** balanço das estradas */
  sway: number
  /** atalhos em arco: da estrada `i` à seguinte, a esta distância do castelo */
  loops: [i: number, r: number][]
  lakes: number
  hills: number
  /** mata: tamanho das manchas, corte do ruído e densidade dentro delas */
  wood: { size: number; cut: number; thick: number }
}
export interface MapDef {
  id: string
  name: string
  desc: string
  seed: number
  riverOffset: number
  shape?: LandShape
  riverKind: RiverKind
  forest: number
  weather: Weather[]
  enemyHp: number
  reward: number
  land: LandDef
  palette: {
    grassA: string; grassB: string; dirt: string; rock: string; rockTop: string; sand: string; water: string
    leafA: string; leafB: string; leafC: string; trunk: string; sky: string; fog: string; sun: string
  }
}
export const MAPS: Record<string, MapDef> = {
  esmeralda: {
    id: 'esmeralda', name: 'Vale Esmeralda', desc: 'Florestas densas, um rio e duas pontes. O lar que restou do reino.', seed: 7341, riverOffset: -42, riverKind: 'agua', forest: 1,
    weather: ['limpo', 'limpo', 'chuva', 'neblina'], enemyHp: 1, reward: 1,
    land: {
      id: 'mata', flora: 'mata', rule: 'Lobos caçam quem se afasta, sapadores derrubam pontes e o fogo corre pela mata.', income: { wood: 1.25 }, extra: [],
      phase: { name: 'Emboscada', desc: 'Algo se move na mata. Fique perto do exército.', icon: 'wolf-head', tone: 'ruim', dur: 30, first: 100, gap: [95, 140] },
      relic: { name: 'Trompa do Vale', icon: 'hunting-horn', kind: 'colar', mods: { leadership: 4, armyHpPct: 18, regen: 4 }, effect: 'bless' },
    },
    palette: { grassA: '#5c7f38', grassB: '#40602c', dirt: '#8a6a43', rock: '#7b7a72', rockTop: '#9a998f', sand: '#a8935f', water: '#2f7f93', leafA: '#3f6f34', leafB: '#5a8a3a', leafC: '#8a9a3c', trunk: '#5c4128', sky: '#a9c4cf', fog: '#a9bcae', sun: '#ffe2b0' },
  },
  gelida: {
    id: 'gelida', name: 'Fronteira Gélida', desc: 'Neve alta e rio congelado. Inimigos 25% mais resistentes, 30% mais legado.', seed: 1187, riverOffset: 44, riverKind: 'gelo', forest: 0.8,
    weather: ['neve', 'neve', 'limpo', 'neblina'], enemyHp: 1.25, reward: 1.3,
    land: {
      id: 'gelo', flora: 'mata', rule: 'O rio congelado abre três rotas que quebram sob peso. A nevasca fere quem fica longe do fogo.', income: { stone: 1.35 }, extra: [['fogueira', 'Fogueira do viajante', 4]],
      phase: { name: 'Nevasca', desc: 'Todos andam devagar e torres no escuro do gelo enxergam menos. Fique perto do castelo ou de uma fogueira.', icon: 'snowing', tone: 'ruim', dur: 26, first: 80, gap: [80, 120], weather: 'neve' },
      relic: { name: 'Fôlego do Norte', icon: 'frozen-orb', kind: 'anel', mods: { dmgPct: 14, hp: 160, cdr: 6 }, effect: 'frost' },
    },
    palette: { grassA: '#d3dde0', grassB: '#b3c4c9', dirt: '#8b7f70', rock: '#6f7d88', rockTop: '#e6eef0', sand: '#b8c6cb', water: '#7fc0d6', leafA: '#3d6259', leafB: '#dfe9ea', leafC: '#5b8177', trunk: '#4b3a2c', sky: '#c3d3de', fog: '#c6d3da', sun: '#ffeede' },
  },
  cinzas: {
    id: 'cinzas', name: 'Terras Cinzentas', desc: 'O rio virou lava. Inimigos 60% mais resistentes, 70% mais legado.', seed: 9043, riverOffset: -38, riverKind: 'lava', forest: 0.55,
    weather: ['cinzas', 'cinzas', 'neblina', 'limpo'], enemyHp: 1.6, reward: 1.7,
    land: {
      id: 'lava', flora: 'mata', rule: 'Depois de cada erupção a lava esfria e forma pontes por pouco tempo.', income: { gold: 1.3, wood: 0.85 }, extra: [],
      phase: { name: 'Erupção', desc: 'Rochas em brasa caem por toda parte e ferem os dois lados. Saia das marcas no chão.', icon: 'volcano', tone: 'ruim', dur: 20, first: 70, gap: [85, 120], weather: 'cinzas' },
      relic: { name: 'Brasa-Mãe', icon: 'fire-gem', kind: 'anel', mods: { dmgPct: 16, skillPct: 20 }, effect: 'flame' },
    },
    palette: { grassA: '#5b5449', grassB: '#46413b', dirt: '#6d5038', rock: '#3f3b3b', rockTop: '#5d5654', sand: '#5a4a40', water: '#ff6a1f', leafA: '#5a4a35', leafB: '#7a4a2a', leafC: '#3f3a34', trunk: '#2f2620', sky: '#8d7468', fog: '#7d685e', sun: '#ffb98a' },
  },
  deserto: {
    id: 'deserto', name: 'Deserto dos Reis Esquecidos', desc: 'Dunas, tumbas e um leito de areia movediça. Inimigos até 80% mais resistentes, o dobro de legado.', seed: 5527, riverOffset: 40, riverKind: 'areia', forest: 0.3,
    weather: ['limpo', 'limpo', 'areia'], enemyHp: 1.8, reward: 2,
    land: {
      id: 'deserto', flora: 'deserto', rule: 'Sob o sol a energia do herói volta devagar, menos perto de um oásis. A areia movediça segura quem atravessa.', income: { gold: 1.5, wood: 0.8 }, extra: [['oasis', 'Oásis', 3], ['tumba', 'Tumba real', 2]],
      phase: { name: 'Tempestade de areia', desc: 'Torres e atiradores dos dois lados enxergam 30% menos.', icon: 'dust-cloud', tone: 'ruim', dur: 24, first: 75, gap: [80, 115], weather: 'areia' },
      relic: { name: 'Máscara do Faraó', icon: 'pharoah', kind: 'capacete', mods: { hp: 260, goldPct: 25, dmgPct: 12 }, effect: 'bounty' },
    },
    palette: { grassA: '#d9b778', grassB: '#c19a5c', dirt: '#a97f4c', rock: '#a9805a', rockTop: '#c9a277', sand: '#e6cb92', water: '#dcb673', leafA: '#5f8048', leafB: '#7c9a50', leafC: '#a3a05a', trunk: '#7c5b3a', sky: '#bcd4df', fog: '#dcc69c', sun: '#ffe2a8' },
  },
  pantano: {
    id: 'pantano', name: 'Pântano dos Condenados', desc: 'Lodo venenoso e mortos que não descansam. Inimigos até 2 vezes mais resistentes, 2,3 vezes o legado.', seed: 3319, riverOffset: -40, riverKind: 'lodo', forest: 0.8,
    weather: ['neblina', 'neblina', 'chuva'], enemyHp: 2, reward: 2.3,
    land: {
      id: 'pantano', flora: 'pantano', rule: 'Quem morre pode voltar como esqueleto. O lodo é raso: dá para atravessar, mas envenena.', income: { wood: 1.2, gold: 0.9 }, extra: [['cemiterio', 'Cemitério afundado', 2]],
      phase: { name: 'Névoa dos condenados', desc: 'Um em cada três inimigos abatidos se levanta de novo. Fogo e luz impedem.', icon: 'raise-zombie', tone: 'ruim', dur: 30, first: 80, gap: [75, 110], weather: 'neblina' },
      relic: { name: 'Lanterna do Barqueiro', icon: 'lantern-flame', kind: 'escudo', mods: { armor: 22, regen: 8, armyRegen: 3 }, effect: 'undeadarmy' },
    },
    palette: { grassA: '#5c6440', grassB: '#414c34', dirt: '#594b34', rock: '#585b50', rockTop: '#777a68', sand: '#5d5a3e', water: '#5d6d2c', leafA: '#3a4a30', leafB: '#4f5c38', leafC: '#6c6a3c', trunk: '#3c3226', sky: '#93a392', fog: '#7f8d78', sun: '#e8e0b0' },
  },
  lua: {
    id: 'lua', name: 'Floresta da Lua Negra', desc: 'A noite ocupa quase todo o dia. Inimigos até 2,2 vezes mais resistentes, 2,6 vezes o legado.', seed: 8087, riverOffset: 38, riverKind: 'agua', forest: 1.25,
    weather: ['limpo', 'neblina', 'limpo'], enemyHp: 2.2, reward: 2.6,
    land: {
      id: 'lua', flora: 'lua', rule: 'Escurece cedo e cada wave vencida rende um cristal. Braseiros valem ouro.', income: { crystals: 1, gold: 0.9 }, extra: [['ninho', 'Toca de lobos', 1]], night: 0.3,
      phase: { name: 'Lua cheia', desc: 'A alcateia sai para caçar, e inimigos longe da luz somem até chegar perto.', icon: 'moon', tone: 'ruim', dur: 28, first: 95, gap: [70, 100], night: true },
      relic: { name: 'Presa da Alcateia', icon: 'fangs', kind: 'arma', mods: { dmg: 40, crit: 10, atkSpeedPct: 12 }, effect: 'nightblade' },
    },
    palette: { grassA: '#3d5552', grassB: '#2c3f44', dirt: '#4d4544', rock: '#4f5664', rockTop: '#727b8c', sand: '#56606a', water: '#1f4164', leafA: '#2c4a55', leafB: '#4a3f74', leafC: '#5d4e92', trunk: '#3a3038', sky: '#9fb0cf', fog: '#75859e', sun: '#dfe6ff' },
  },
  celestial: {
    id: 'celestial', name: 'Reino Celestial', desc: 'Ilhas acima das nuvens. Inimigos até 2,5 vezes mais resistentes, 3 vezes o legado.', seed: 6151, riverOffset: -44, riverKind: 'nuvem', forest: 0.6,
    weather: ['limpo', 'polen'], enemyHp: 2.5, reward: 3,
    land: {
      id: 'ceu', flora: 'ceu', rule: 'Quem é empurrado no vão das nuvens cai. Inimigos alados chegam mais cedo.', income: { stone: 1.3, crystals: 1 }, extra: [['santuario', 'Santuário das nuvens', 2]],
      phase: { name: 'Vento celeste', desc: 'Uma ponte de luz cruza o vão, aliados correm mais e as torres alcançam mais longe.', icon: 'wind-slap', tone: 'epico', dur: 24, first: 60, gap: [70, 100], weather: 'polen' },
      relic: { name: 'Pena do Serafim', icon: 'feather', kind: 'capa', mods: { movePct: 12, cdr: 10, hp: 180 }, effect: 'smite' },
    },
    palette: { grassA: '#8fae72', grassB: '#6d9468', dirt: '#b3a07a', rock: '#a29c90', rockTop: '#d3ccba', sand: '#c4b892', water: '#9fc3ea', leafA: '#b87d28', leafB: '#cf9a3a', leafC: '#dcb45c', trunk: '#8d7458', sky: '#b9dcff', fog: '#d9e6f5', sun: '#fff0c8' },
  },
  abismo: {
    id: 'abismo', name: 'Abismo Eterno', desc: 'Fendas corrompem a terra até serem fechadas. Inimigos até 3 vezes mais resistentes, 4 vezes o legado.', seed: 2777, riverOffset: 42, riverKind: 'vazio', forest: 0.5,
    weather: ['vazio', 'vazio', 'limpo'], enemyHp: 3, reward: 4,
    land: {
      id: 'abismo', flora: 'abismo', rule: 'Fendas se abrem a cada wave, soltam criaturas, ferem aliados e curam inimigos. Fique sobre uma delas para fechá-la: a implosão fere a horda e aumenta seu dano.', income: { crystals: 1, wood: 0.7 }, extra: [['altar', 'Altar profano', 1]],
      phase: { name: 'Pulso do vazio', desc: 'As fendas crescem e soltam criaturas.', icon: 'portal', tone: 'ruim', dur: 18, first: 90, gap: [70, 105], weather: 'vazio' },
      relic: { name: 'Olho do Abismo', icon: 'all-seeing-eye', kind: 'colar', mods: { skillPct: 35, mana: 80, dmgPct: 15 }, effect: 'overload' },
    },
    palette: { grassA: '#4a3f55', grassB: '#342c40', dirt: '#4c3a48', rock: '#3a3442', rockTop: '#5d5070', sand: '#43364c', water: '#7a2fd0', leafA: '#4a2f66', leafB: '#6b3f8c', leafC: '#8a4fae', trunk: '#241c2a', sky: '#7c6a9c', fog: '#4f4264', sun: '#e6c8ff' },
  },
}
export const MAP_IDS = Object.keys(MAPS)

/** Resistência extra dos inimigos: nos mapas mais duros ela cresce até a wave 12, para dar tempo de montar a defesa. */
export const foeHp = (d: MapDef, lvl: number) => {
  const from = Math.min(d.enemyHp, 1.3)
  return d.enemyHp <= 1.6 ? d.enemyHp : from + (d.enemyHp - from) * Math.min(1, lvl / 12)
}
