import type { RuneId } from './runes'
import type { EffectKey, Rarity, StatKey, StatMods } from './types'

export type SlotKind = 'capacete' | 'peitoral' | 'luvas' | 'botas' | 'arma' | 'escudo' | 'colar' | 'anel' | 'capa'
export type EquipSlot = 'capacete' | 'peitoral' | 'luvas' | 'botas' | 'arma' | 'escudo' | 'colar' | 'anel1' | 'anel2' | 'capa'
export const EQUIP_SLOTS: { id: EquipSlot; kind: SlotKind; name: string; icon: string }[] = [
  { id: 'capacete', kind: 'capacete', name: 'Capacete', icon: 'visored-helm' },
  { id: 'colar', kind: 'colar', name: 'Colar', icon: 'necklace' },
  { id: 'capa', kind: 'capa', name: 'Capa', icon: 'cape' },
  { id: 'peitoral', kind: 'peitoral', name: 'Peitoral', icon: 'breastplate' },
  { id: 'arma', kind: 'arma', name: 'Arma principal', icon: 'broadsword' },
  { id: 'escudo', kind: 'escudo', name: 'Escudo ou secundária', icon: 'round-shield' },
  { id: 'luvas', kind: 'luvas', name: 'Luvas', icon: 'mailed-fist' },
  { id: 'botas', kind: 'botas', name: 'Botas', icon: 'boots' },
  { id: 'anel1', kind: 'anel', name: 'Anel I', icon: 'ring' },
  { id: 'anel2', kind: 'anel', name: 'Anel II', icon: 'ring' },
]

export interface Item {
  uid: string
  kind: SlotKind
  name: string
  icon: string
  rarity: Rarity
  /** nível do item (ligado à wave em que caiu) */
  ilvl: number
  plus: number
  mods: StatMods
  set?: SetId
  effect?: EffectKey
  /** peça única: nome e aparência próprios */
  unique?: 'coracao' | 'reliquia'
  runes?: RuneId[]
  /** de onde veio: quem deixou e em que wave */
  from?: string
  /** favorito aparece primeiro; travado não pode ser vendido, derretido, desmontado nem fundido */
  fav?: boolean
  lock?: boolean
}

export type SetId = 'leao' | 'corvo' | 'chama' | 'aurora'
export const SETS: Record<SetId, { name: string; color: string; bonus2: StatMods; bonus4: StatMods; effect4?: EffectKey; text2: string; text4: string }> = {
  leao: { name: 'Leão Dourado', color: '#e0a93a', bonus2: { hp: 120, armor: 8 }, bonus4: { armyDmgPct: 25, leadership: 4 }, text2: '+120 de vida, +8 de armadura', text4: '+25% de dano do exército, +4 de liderança' },
  corvo: { name: 'Sombra do Corvo', color: '#6d6f8c', bonus2: { crit: 8, movePct: 6 }, bonus4: { critDmg: 60, atkSpeedPct: 15 }, effect4: 'execute', text2: '+8% de crítico, +6% de movimento', text4: '+60% de dano crítico, +15% de vel. de ataque, Executor' },
  chama: { name: 'Chama Ancestral', color: '#e2602c', bonus2: { dmgPct: 15 }, bonus4: { skillPct: 35 }, effect4: 'explode', text2: '+15% de dano', text4: '+35% de poder de habilidade, Morte Explosiva' },
  aurora: { name: 'Juramento da Aurora', color: '#8fd3e8', bonus2: { regen: 4, manaRegen: 3 }, bonus4: { armyHpPct: 30, armyRegen: 3 }, effect4: 'aura', text2: '+4 de regeneração, +3 de mana/s', text4: '+30% de vida e +3 de regeneração do exército, Aura de Regeneração' },
}

/** Bases de item: atributo primário por nível de item. */
export const ITEM_BASES: Record<SlotKind, { names: string[]; icons: string[]; main: Partial<Record<StatKey, [number, number]>> }> = {
  capacete: { names: ['Elmo', 'Capacete Alado', 'Bacinete', 'Coroa de Guerra'], icons: ['visored-helm', 'winged-emblem', 'barbute', 'crown'], main: { hp: [18, 3.2], armor: [2, 0.25] } },
  peitoral: { names: ['Peitoral', 'Cota de Malha', 'Couraça', 'Brigantina'], icons: ['breastplate', 'chain-mail', 'chest-armor', 'leather-armor'], main: { hp: [30, 5], armor: [4, 0.45] } },
  luvas: { names: ['Manoplas', 'Luvas de Esgrima', 'Braçadeiras'], icons: ['mailed-fist', 'gloves', 'bracers'], main: { atkSpeedPct: [3, 0.16], dmg: [1, 0.18] } },
  botas: { names: ['Botas', 'Grevas', 'Passos de Couro'], icons: ['boots', 'metal-boot', 'leather-boot'], main: { movePct: [3, 0.08], armor: [1.5, 0.2] } },
  arma: { names: ['Arma do Arsenal', 'Presa de Ferro', 'Promessa', 'Quebra-Cercos', 'Alvorada'], icons: ['broadsword', 'winged-sword', 'relic-blade', 'crossed-swords'], main: { dmg: [4, 0.85] } },
  escudo: { names: ['Broquel', 'Escudo de Torre', 'Tomo Selado', 'Aljava Reforçada'], icons: ['round-shield', 'shield', 'checked-shield', 'templar-shield'], main: { armor: [4, 0.45], hp: [10, 2] } },
  colar: { names: ['Amuleto', 'Colar do Juramento', 'Pingente Rúnico'], icons: ['necklace', 'gem-pendant', 'emerald-necklace'], main: { mana: [12, 1.2], cdr: [2, 0.05] } },
  anel: { names: ['Anel', 'Sinete', 'Aro de Prata'], icons: ['ring', 'diamond-ring', 'skull-ring'], main: { crit: [2, 0.06], dmgPct: [2, 0.22] } },
  capa: { names: ['Capa', 'Manto', 'Capa de Viagem'], icons: ['cape', 'cloak', 'hood'], main: { regen: [0.8, 0.09], hp: [12, 2] } },
}

/** Afixos aleatórios: [mínimo, por nível de item]. */
export const AFFIXES: { key: StatKey; base: number; per: number }[] = [
  { key: 'hp', base: 14, per: 2.6 }, { key: 'armor', base: 2, per: 0.22 }, { key: 'dmg', base: 1.5, per: 0.28 },
  { key: 'dmgPct', base: 3, per: 0.2 }, { key: 'atkSpeedPct', base: 3, per: 0.12 }, { key: 'crit', base: 2, per: 0.05 },
  { key: 'critDmg', base: 8, per: 0.5 }, { key: 'regen', base: 0.6, per: 0.07 }, { key: 'lifesteal', base: 1, per: 0.03 },
  { key: 'movePct', base: 2, per: 0.05 }, { key: 'leadership', base: 1, per: 0.03 }, { key: 'cdr', base: 2, per: 0.05 },
  { key: 'skillPct', base: 4, per: 0.25 }, { key: 'armyDmgPct', base: 3, per: 0.2 }, { key: 'armyHpPct', base: 3, per: 0.2 },
  { key: 'goldPct', base: 4, per: 0.12 }, { key: 'mana', base: 8, per: 0.8 }, { key: 'manaRegen', base: 0.5, per: 0.03 },
]
export const RARITY_AFFIXES: Record<Rarity, number> = { comum: 0, incomum: 1, raro: 2, epico: 3, lendario: 4, mitico: 5 }

export const STAT_LABELS: Record<StatKey, { name: string; pct?: boolean }> = {
  hp: { name: 'Vida' }, hpPct: { name: 'Vida', pct: true }, mana: { name: 'Mana' }, manaRegen: { name: 'Mana por segundo' },
  dmg: { name: 'Dano' }, dmgPct: { name: 'Dano', pct: true }, armor: { name: 'Armadura' }, movePct: { name: 'Velocidade de movimento', pct: true },
  atkSpeedPct: { name: 'Velocidade de ataque', pct: true }, crit: { name: 'Chance crítica', pct: true }, critDmg: { name: 'Dano crítico', pct: true },
  regen: { name: 'Regeneração' }, lifesteal: { name: 'Roubo de vida', pct: true }, range: { name: 'Alcance' }, leadership: { name: 'Liderança' },
  cdr: { name: 'Redução de recarga', pct: true }, skillPct: { name: 'Poder de habilidade', pct: true }, goldPct: { name: 'Ouro recebido', pct: true },
  xpPct: { name: 'Experiência', pct: true }, pickup: { name: 'Raio de coleta' }, resourcePct: { name: 'Produção de recursos', pct: true },
  armyDmgPct: { name: 'Dano do exército', pct: true }, armyHpPct: { name: 'Vida do exército', pct: true }, armyArmor: { name: 'Armadura do exército' },
  armyRegen: { name: 'Regeneração do exército' }, armySpeedPct: { name: 'Velocidade do exército', pct: true }, towerDmgPct: { name: 'Dano das torres', pct: true },
  buildDiscount: { name: 'Desconto em construções', pct: true }, castleHpPct: { name: 'Vida do castelo', pct: true }, luck: { name: 'Sorte' },
}
