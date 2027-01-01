import type { ClassId, StatMods } from './types'

export interface LegacyNode {
  id: string
  name: string
  desc: string
  icon: string
  branch: 'heroi' | 'exercito' | 'reino'
  row: number
  max: number
  cost: (lvl: number) => number
  needs?: string
  mods?: StatMods
  start?: { gold?: number; wood?: number; stone?: number; crystals?: number; soldiers?: number }
  unlockClass?: ClassId
  unlockMap?: string
}
const n = (d: LegacyNode) => d

/** Progressão permanente da conta (não se perde entre partidas). */
export const LEGACY: LegacyNode[] = [
  n({ id: 'vida', branch: 'heroi', row: 0, name: 'Sangue Antigo', desc: '+25 de vida inicial', icon: 'heart-plus', max: 10, cost: l => 4 + l * 3, mods: { hp: 25 } }),
  n({ id: 'dano', branch: 'heroi', row: 1, name: 'Lição do Mestre', desc: '+4% de dano', icon: 'sword-clash', max: 10, cost: l => 6 + l * 4, needs: 'vida', mods: { dmgPct: 4 } }),
  n({ id: 'paladino', branch: 'heroi', row: 2, name: 'Juramento da Aurora', desc: 'Libera a classe Paladino', icon: 'winged-sword', max: 1, cost: () => 25, needs: 'vida', unlockClass: 'paladino' }),
  n({ id: 'mago', branch: 'heroi', row: 3, name: 'Voz das Brasas', desc: 'Libera a classe Mago', icon: 'wizard-staff', max: 1, cost: () => 35, needs: 'dano', unlockClass: 'mago' }),
  n({ id: 'sabedoria', branch: 'heroi', row: 4, name: 'Sabedoria', desc: '+5% de experiência', icon: 'scroll-unfurled', max: 6, cost: l => 10 + l * 6, needs: 'dano', mods: { xpPct: 5 } }),
  n({ id: 'relicario', branch: 'heroi', row: 5, name: 'Relicário', desc: '+1 de sorte: equipamentos e cartas melhores', icon: 'open-treasure-chest', max: 5, cost: l => 15 + l * 10, needs: 'sabedoria', mods: { luck: 1 } }),

  n({ id: 'soldados', branch: 'exercito', row: 0, name: 'Velhos Companheiros', desc: '+1 soldado inicial', icon: 'minions', max: 5, cost: l => 8 + l * 7, start: { soldiers: 1 } }),
  n({ id: 'lideranca', branch: 'exercito', row: 1, name: 'Linhagem de Comando', desc: '+1 de liderança', icon: 'rally-the-troops', max: 8, cost: l => 8 + l * 6, needs: 'soldados', mods: { leadership: 1 } }),
  n({ id: 'treino', branch: 'exercito', row: 2, name: 'Treino Diário', desc: '+4% de dano e vida do exército', icon: 'crossed-swords', max: 8, cost: l => 9 + l * 6, needs: 'soldados', mods: { armyDmgPct: 4, armyHpPct: 4 } }),
  n({ id: 'medicos', branch: 'exercito', row: 3, name: 'Médicos de Campo', desc: '+0,8 de regeneração do exército', icon: 'healing', max: 5, cost: l => 10 + l * 7, needs: 'treino', mods: { armyRegen: 0.8 } }),
  n({ id: 'golem', branch: 'exercito', row: 4, name: 'Pacto da Pedra', desc: 'Libera o recrutamento de Golens', icon: 'rock-golem', max: 1, cost: () => 60, needs: 'treino' }),

  n({ id: 'ouro', branch: 'reino', row: 0, name: 'Cofre Real', desc: '+40 de ouro inicial', icon: 'coins', max: 8, cost: l => 4 + l * 3, start: { gold: 40 } }),
  n({ id: 'suprimentos', branch: 'reino', row: 1, name: 'Suprimentos', desc: '+40 de madeira e +25 de pedra iniciais', icon: 'wood-pile', max: 6, cost: l => 5 + l * 4, needs: 'ouro', start: { wood: 40, stone: 25 } }),
  n({ id: 'arquitetos', branch: 'reino', row: 2, name: 'Guilda de Arquitetos', desc: '4% de desconto em construções', icon: 'hammer-nails', max: 6, cost: l => 8 + l * 6, needs: 'suprimentos', mods: { buildDiscount: 4 } }),
  n({ id: 'producao', branch: 'reino', row: 3, name: 'Terras Férteis', desc: '+8% de produção de recursos', icon: 'wheat', max: 6, cost: l => 8 + l * 6, needs: 'suprimentos', mods: { resourcePct: 8 } }),
  n({ id: 'muralhas', branch: 'reino', row: 4, name: 'Pedra Fundamental', desc: '+6% de vida do castelo e +4% de dano das torres', icon: 'stone-tower', max: 8, cost: l => 10 + l * 7, needs: 'arquitetos', mods: { castleHpPct: 6, towerDmgPct: 4 } }),
  n({ id: 'mapa_gelo', branch: 'reino', row: 5, name: 'Rota do Norte', desc: 'Libera o mapa Fronteira Gélida', icon: 'mountaintop', max: 1, cost: () => 40, needs: 'ouro', unlockMap: 'gelida' }),
  n({ id: 'mapa_cinzas', branch: 'reino', row: 6, name: 'Estrada das Cinzas', desc: 'Libera o mapa Terras Cinzentas', icon: 'volcano', max: 1, cost: () => 80, needs: 'mapa_gelo', unlockMap: 'cinzas' }),
  n({ id: 'mapa_deserto', branch: 'reino', row: 7, name: 'Caravana do Sul', desc: 'Libera o mapa Deserto dos Reis Esquecidos', icon: 'egyptian-temple', max: 1, cost: () => 110, needs: 'mapa_cinzas', unlockMap: 'deserto' }),
  n({ id: 'mapa_pantano', branch: 'reino', row: 8, name: 'Trilha Afundada', desc: 'Libera o mapa Pântano dos Condenados', icon: 'swamp', max: 1, cost: () => 140, needs: 'mapa_deserto', unlockMap: 'pantano' }),
  n({ id: 'mapa_lua', branch: 'reino', row: 9, name: 'Passo da Lua Negra', desc: 'Libera o mapa Floresta da Lua Negra', icon: 'moon', max: 1, cost: () => 170, needs: 'mapa_pantano', unlockMap: 'lua' }),
  n({ id: 'mapa_celestial', branch: 'reino', row: 10, name: 'Escada das Nuvens', desc: 'Libera o mapa Reino Celestial', icon: 'sun-radiations', max: 1, cost: () => 210, needs: 'mapa_lua', unlockMap: 'celestial' }),
  n({ id: 'mapa_abismo', branch: 'reino', row: 11, name: 'Chave do Abismo', desc: 'Libera o mapa Abismo Eterno', icon: 'portal', max: 1, cost: () => 260, needs: 'mapa_celestial', unlockMap: 'abismo' }),
]
export const LEGACY_MAP = Object.fromEntries(LEGACY.map(x => [x.id, x])) as Record<string, LegacyNode>
export const FREE_CLASSES: ClassId[] = ['guerreiro', 'arqueiro']
