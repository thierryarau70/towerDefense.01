import type { ClassId, EffectKey, Rarity, StatMods } from './types'

export const RARITIES: Record<Rarity, { name: string; color: string; weight: number; mult: number }> = {
  comum: { name: 'Comum', color: '#b9b4a6', weight: 46, mult: 1 },
  incomum: { name: 'Incomum', color: '#6fbf5a', weight: 28, mult: 1.35 },
  raro: { name: 'Raro', color: '#5b9bea', weight: 15, mult: 1.8 },
  epico: { name: 'Épico', color: '#b06be8', weight: 7.5, mult: 2.5 },
  lendario: { name: 'Lendário', color: '#f0b93a', weight: 2.8, mult: 3.4 },
  mitico: { name: 'Mítico', color: '#ec4b4b', weight: 0.7, mult: 4.6 },
}
export const RARITY_ORDER: Rarity[] = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico']

export interface UpgradeDef {
  id: string
  name: string
  desc: string
  icon: string
  rarity: Rarity
  max: number
  mods?: StatMods
  effect?: EffectKey
  instant?: 'soldado' | 'soldados3' | 'ouro' | 'cura' | 'reparo' | 'cavaleiros' | 'golem'
  classes?: ClassId[]
}
const u = (d: UpgradeDef) => d

export const UPGRADES: UpgradeDef[] = [
  // comuns
  u({ id: 'forca', name: 'Braço Firme', desc: '+15% de dano do herói', icon: 'biceps', rarity: 'comum', max: 8, mods: { dmgPct: 15 } }),
  u({ id: 'ritmo', name: 'Ritmo de Batalha', desc: '+10% de velocidade de ataque', icon: 'sprint', rarity: 'comum', max: 8, mods: { atkSpeedPct: 10 } }),
  u({ id: 'vigor', name: 'Vigor', desc: '+100 pontos de vida', icon: 'heart-plus', rarity: 'comum', max: 10, mods: { hp: 100 } }),
  u({ id: 'recrutas', name: 'Alistamento', desc: 'Um soldado se junta a você agora', icon: 'minions', rarity: 'comum', max: 20, instant: 'soldado' }),
  u({ id: 'passos', name: 'Passos Leves', desc: '+8% de velocidade de movimento', icon: 'wingfoot', rarity: 'comum', max: 5, mods: { movePct: 8 } }),
  u({ id: 'couro', name: 'Placas Extras', desc: '+8 de armadura', icon: 'breastplate', rarity: 'comum', max: 8, mods: { armor: 8 } }),
  u({ id: 'bolsa', name: 'Bolsa Pesada', desc: 'Receba ouro imediato conforme a wave', icon: 'coins', rarity: 'comum', max: 99, instant: 'ouro' }),
  u({ id: 'pedreiros', name: 'Mutirão', desc: 'Repara 35% do castelo e das construções', icon: 'hammer-nails', rarity: 'comum', max: 99, instant: 'reparo' }),
  u({ id: 'foco', name: 'Foco Arcano', desc: '+30 de mana e +1,5 de mana por segundo', icon: 'sparkles', rarity: 'comum', max: 6, mods: { mana: 30, manaRegen: 1.5 } }),
  // incomuns
  u({ id: 'olho', name: 'Olho Clínico', desc: '+8% de chance crítica', icon: 'sheikah-eye', rarity: 'incomum', max: 6, mods: { crit: 8 } }),
  u({ id: 'vampiro', name: 'Sede de Sangue', desc: '+5% de roubo de vida', icon: 'dripping-blade', rarity: 'incomum', max: 5, mods: { lifesteal: 5 } }),
  u({ id: 'lideranca', name: 'Voz de Comando', desc: '+2 no limite do exército', icon: 'rally-the-troops', rarity: 'incomum', max: 8, mods: { leadership: 2 } }),
  u({ id: 'tropa_dano', name: 'Aço Compartilhado', desc: '+14% de dano do exército', icon: 'crossed-swords', rarity: 'incomum', max: 8, mods: { armyDmgPct: 14 } }),
  u({ id: 'tropa_vida', name: 'Homens de Ferro', desc: '+16% de vida do exército', icon: 'guards', rarity: 'incomum', max: 8, mods: { armyHpPct: 16 } }),
  u({ id: 'torres', name: 'Mestre Artilheiro', desc: '+15% de dano das torres', icon: 'watchtower', rarity: 'incomum', max: 8, mods: { towerDmgPct: 15 } }),
  u({ id: 'cobica', name: 'Cobiça', desc: '+15% de ouro e coleta mais ampla', icon: 'two-coins', rarity: 'incomum', max: 5, mods: { goldPct: 15, pickup: 1.5 } }),
  u({ id: 'mente', name: 'Mente Ágil', desc: '10% de redução de recarga', icon: 'hourglass', rarity: 'incomum', max: 5, mods: { cdr: 10 } }),
  u({ id: 'gelo', name: 'Toque Gélido', desc: 'Seus ataques reduzem a velocidade do alvo', icon: 'snowflake-1', rarity: 'incomum', max: 3, effect: 'frost' }),
  u({ id: 'espinhos', name: 'Armadura de Espinhos', desc: 'Devolve 25% do dano corpo a corpo', icon: 'thorny-vine', rarity: 'incomum', max: 4, effect: 'thorns' }),
  // raras
  u({ id: 'flamejante', name: 'Arma Flamejante', desc: 'Ataques incendeiam por 3 s', icon: 'flame', rarity: 'raro', max: 4, effect: 'flame' }),
  u({ id: 'eletrico', name: 'Ataques Elétricos', desc: '25% de chance de um raio saltar para outro alvo', icon: 'lightning-arc', rarity: 'raro', max: 4, effect: 'shock' }),
  u({ id: 'veneno', name: 'Lâmina Envenenada', desc: 'Veneno acumulativo que ignora armadura', icon: 'poison-bottle', rarity: 'raro', max: 4, effect: 'poison' }),
  u({ id: 'flechas', name: 'Projéteis Adicionais', desc: '+1 projétil por ataque', icon: 'striking-arrows', rarity: 'raro', max: 4, effect: 'multishot', classes: ['arqueiro', 'mago'] }),
  u({ id: 'giro', name: 'Lâmina Giratória', desc: 'A cada 4 golpes, um ataque atinge tudo ao redor', icon: 'blade-bite', rarity: 'raro', max: 3, effect: 'whirl', classes: ['guerreiro', 'paladino'] }),
  u({ id: 'aura', name: 'Aura de Regeneração', desc: 'Você e soldados próximos se regeneram', icon: 'aura', rarity: 'raro', max: 4, effect: 'aura' }),
  u({ id: 'perfurar', name: 'Golpe Trespassante', desc: 'Ataques atravessam mais um inimigo', icon: 'spear-hook', rarity: 'raro', max: 4, effect: 'pierce' }),
  u({ id: 'cacador', name: 'Caçador de Recompensas', desc: 'Inimigos têm 8% de chance de soltar ouro triplo', icon: 'open-treasure-chest', rarity: 'raro', max: 3, effect: 'bounty' }),
  u({ id: 'esquiva', name: 'Esquiva Explosiva', desc: 'Esquivar fere e empurra inimigos próximos', icon: 'dodging', rarity: 'raro', max: 3, effect: 'dodgeblast' }),
  // épicas
  u({ id: 'explosao', name: 'Morte Explosiva', desc: 'Inimigos eliminados por você explodem', icon: 'explosion-rays', rarity: 'epico', max: 3, effect: 'explode' }),
  u({ id: 'escudo', name: 'Escudo Mágico', desc: 'Um escudo de 20% da vida se recompõe a cada 10 s', icon: 'magic-shield', rarity: 'epico', max: 3, effect: 'shield' }),
  u({ id: 'invocar', name: 'Trombeta Ancestral', desc: 'A cada 18 s, um espadachim espectral luta por você', icon: 'three-friends', rarity: 'epico', max: 3, effect: 'summon' }),
  u({ id: 'executor', name: 'Executor', desc: 'Elimina na hora inimigos comuns com pouca vida', icon: 'bloody-sword', rarity: 'epico', max: 3, effect: 'execute' }),
  u({ id: 'furia', name: 'Fúria Crítica', desc: '+60% de dano crítico e +5% de chance', icon: 'sword-clash', rarity: 'epico', max: 4, mods: { critDmg: 60, crit: 5 } }),
  u({ id: 'comitiva', name: 'Comitiva', desc: 'Três espadachins se juntam a você', icon: 'knight-banner', rarity: 'epico', max: 9, instant: 'soldados3' }),
  // lendárias
  u({ id: 'meteoro', name: 'Ira Celeste', desc: 'Um meteoro cai sobre os inimigos a cada 7 s', icon: 'meteor-impact', rarity: 'lendario', max: 3, effect: 'meteor' }),
  u({ id: 'segundo', name: 'Segundo Fôlego', desc: 'Ao morrer, volte com 50% da vida (recarga de 120 s)', icon: 'angel-wings', rarity: 'lendario', max: 1, effect: 'secondwind' }),
  u({ id: 'ordem', name: 'Ordem dos Cavaleiros', desc: 'Dois cavaleiros e +4 no limite do exército', icon: 'visored-helm', rarity: 'lendario', max: 4, mods: { leadership: 4 }, instant: 'cavaleiros' }),
  u({ id: 'estandarte', name: 'Estandarte Real', desc: '+30% de dano e vida do exército', icon: 'flying-flag', rarity: 'lendario', max: 3, mods: { armyDmgPct: 30, armyHpPct: 30 }, effect: 'warcry' }),
  // míticas
  u({ id: 'avatar', name: 'Avatar da Guerra', desc: '+60% de dano, +25% de velocidade de ataque e +300 de vida', icon: 'crowned-skull', rarity: 'mitico', max: 2, mods: { dmgPct: 60, atkSpeedPct: 25, hp: 300 } }),
  u({ id: 'colosso', name: 'Coração de Pedra', desc: 'Um Golem jura lealdade. +20 de armadura', icon: 'rock-golem', rarity: 'mitico', max: 2, mods: { armor: 20 }, instant: 'golem' }),
]
export const UPGRADE_MAP = Object.fromEntries(UPGRADES.map(x => [x.id, x])) as Record<string, UpgradeDef>

export interface SynergyDef { id: string; name: string; desc: string; needs: [string, string]; icon: string }
/** Combinações: ativadas quando as duas cartas estão presentes. */
export const SYNERGIES: SynergyDef[] = [
  { id: 'incendio', name: 'Explosão Incendiária', needs: ['flamejante', 'explosao'], icon: 'fire-flower', desc: 'As explosões incendeiam e têm o dobro do raio.' },
  { id: 'corrente', name: 'Raio em Cadeia', needs: ['eletrico', 'ritmo'], icon: 'chain-lightning', desc: 'O raio salta por até cinco alvos.' },
  { id: 'legiao', name: 'Legião Eterna', needs: ['aura', 'lideranca'], icon: 'laurel-crown', desc: 'A regeneração alcança o exército inteiro, em dobro.' },
  { id: 'estilhaco', name: 'Estilhaço Glacial', needs: ['gelo', 'olho'], icon: 'ice-spell-cast', desc: 'Críticos em alvos lentos causam +50% de dano.' },
  { id: 'praga', name: 'Praga', needs: ['veneno', 'explosao'], icon: 'poison-gas', desc: 'Explosões espalham veneno.' },
  { id: 'tempestade', name: 'Tempestade Viva', needs: ['eletrico', 'flechas'], icon: 'lightning-storm', desc: 'Projéteis extras têm o dobro da chance de raio.' },
  { id: 'ceifador', name: 'Ceifador', needs: ['executor', 'vampiro'], icon: 'scythe', desc: 'Execuções curam 6% da vida.' },
  { id: 'bastiao', name: 'Bastião Vivo', needs: ['escudo', 'espinhos'], icon: 'shield-reflect', desc: 'O escudo explode ao quebrar.' },
  { id: 'apocalipse', name: 'Apocalipse', needs: ['meteoro', 'flamejante'], icon: 'burning-meteor', desc: 'Cai mais um meteoro por vez, sempre incendiário.' },
  { id: 'redemoinho', name: 'Redemoinho', needs: ['giro', 'ritmo'], icon: 'tornado', desc: 'O giro acontece a cada 3 golpes.' },
]
