import type { Item } from './equipment'
import type { BossId } from './types'

/** Materiais raros: só chefes deixam. Servem para a forja e para a torre dracônica. */
export type MatId = 'po' | 'insignia' | 'coracao' | 'coroa'
export const MATERIALS: Record<MatId, { name: string; icon: string; color: string; desc: string }> = {
  po: { name: 'Pó de Forja', icon: 'powder', color: '#c9b48a', desc: 'Sobra dos itens desmontados. Refina, reforja e grava runas.' },
  insignia: { name: 'Insígnia de Chefe', icon: 'medal', color: '#d9b04a', desc: 'Todo chefe deixa. Reforja itens, grava runas e paga fusões épicas.' },
  coracao: { name: 'Coração de Ignarys', icon: 'heart-wings', color: '#ff7a2e', desc: 'Ainda bate. Ergue a Torre Dracônica.' },
  coroa: { name: 'Fragmento da Coroa', icon: 'crown', color: '#e2455f', desc: 'Um pedaço da coroa de Aetherion. Transforma um item em mítico.' },
}
export type Mats = Partial<Record<MatId, number>>

export const bossMats = (id: BossId, tier: 'mini' | 'chefe' | 'lenda'): Mats => ({
  insignia: tier === 'mini' ? 1 : tier === 'chefe' ? 2 : 4,
  ...(id === 'ignarys' ? { coracao: 1 } : id === 'aetherion' ? { coroa: 1 } : {}),
})

/** Peça única de Ignarys: cai uma vez por partida e muda a aparência do herói. */
export const heartItem = (uid: string, wave: number): Item => ({
  uid, kind: 'colar', name: 'Coração de Ignarys', icon: 'heart-wings', rarity: 'mitico', ilvl: wave, plus: 0, effect: 'flame', unique: 'coracao',
  mods: { dmgPct: 30 + Math.round(wave * 0.2), skillPct: 30, hp: 180 + wave * 4, mana: 60, cdr: 10 },
})
