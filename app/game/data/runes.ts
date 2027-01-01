import type { Rarity, StatMods } from './types'

/** Runas removíveis: gravadas na forja, encaixadas em itens raros ou melhores. */
export type RuneId = 'brasa' | 'vida' | 'pedra' | 'vento' | 'olho' | 'sangue' | 'mente' | 'rei' | 'torre'
export const RUNES: Record<RuneId, { name: string; icon: string; color: string; mods: StatMods; text: string }> = {
  brasa: { name: 'Runa da Brasa', icon: 'flame', color: '#ff8a3a', mods: { dmgPct: 10 }, text: '+10% de dano' },
  vida: { name: 'Runa da Vida', icon: 'heart-plus', color: '#e2556a', mods: { hpPct: 6 }, text: '+6% de vida' },
  pedra: { name: 'Runa da Pedra', icon: 'stone-block', color: '#b9b4a6', mods: { armor: 14 }, text: '+14 de armadura' },
  vento: { name: 'Runa do Vento', icon: 'wingfoot', color: '#9fe6c8', mods: { atkSpeedPct: 8, movePct: 3 }, text: '+8% de velocidade de ataque, +3% de movimento' },
  olho: { name: 'Runa do Olho', icon: 'sheikah-eye', color: '#f0cf72', mods: { crit: 5, critDmg: 15 }, text: '+5% de crítico, +15% de dano crítico' },
  sangue: { name: 'Runa do Sangue', icon: 'dripping-blade', color: '#c83a3a', mods: { lifesteal: 2 }, text: '+2% de roubo de vida' },
  mente: { name: 'Runa da Mente', icon: 'hourglass', color: '#7cc4ff', mods: { cdr: 4, mana: 30 }, text: '4% de redução de recarga, +30 de mana' },
  rei: { name: 'Runa do Rei', icon: 'crown', color: '#e4bd55', mods: { leadership: 1, armyDmgPct: 8 }, text: '+1 de liderança, +8% de dano do exército' },
  torre: { name: 'Runa da Torre', icon: 'watchtower', color: '#a8b6d8', mods: { towerDmgPct: 10 }, text: '+10% de dano das torres' },
}
export const SOCKETS: Record<Rarity, number> = { comum: 0, incomum: 0, raro: 1, epico: 1, lendario: 2, mitico: 3 }

/** Nível do Ferreiro que libera cada serviço. */
export const FORGE_NEEDS = { runas: 2, refinar: 3, reforjar: 4, fundir: 5, coroar: 6 } as const
export const RUNE_COST = { insignia: 1, po: 4 }
