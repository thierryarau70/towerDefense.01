import type { Cost, TroopId, UnitDef } from './types'

export interface TroopDef extends UnitDef {
  id: TroopId
  cost: Cost
  pop: number
  desc: string
  icon: string
  role: 'frente' | 'distancia' | 'suporte' | 'cerco' | 'cavalaria'
  /** requisitos: nível do castelo, nível do quartel, outra construção, ou nó de legado */
  req: { castle?: number; barracks?: number; building?: 'estabulo' | 'templo' | 'torre_magica' | 'ferreiro'; legacy?: string }
}

const t = (d: TroopDef) => d

export const TROOPS: Record<TroopId, TroopDef> = {
  recruta: t({ id: 'recruta', name: 'Recruta', role: 'frente', hp: 70, dmg: 9, armor: 3, speed: 7.6, range: 1.7, interval: 1, radius: 0.55, scale: 0.95, ai: 'melee', cost: { gold: 30 }, pop: 1, icon: 'pitchfork', desc: 'Barato e corajoso. A base de qualquer exército.', req: {} }),
  espadachim: t({ id: 'espadachim', name: 'Espadachim', role: 'frente', hp: 125, dmg: 16, armor: 10, speed: 7.4, range: 1.8, interval: 0.95, radius: 0.55, scale: 1, ai: 'melee', cost: { gold: 60 }, pop: 1, icon: 'swordman', desc: 'Equilíbrio entre resistência e dano.', req: { barracks: 1 } }),
  lanceiro: t({ id: 'lanceiro', name: 'Lanceiro', role: 'frente', hp: 110, dmg: 20, armor: 7, speed: 7.3, range: 2.9, interval: 1.15, radius: 0.55, scale: 1, ai: 'melee', cost: { gold: 70, wood: 15 }, pop: 1, icon: 'spartan', desc: 'Alcance maior e dano dobrado contra cavalaria.', req: { barracks: 1 } }),
  arqueiro: t({ id: 'arqueiro', name: 'Arqueiro', role: 'distancia', hp: 65, dmg: 14, armor: 3, speed: 7.5, range: 13, interval: 1.15, radius: 0.5, scale: 0.95, ai: 'ranged', projectile: 'flecha', cost: { gold: 65, wood: 20 }, pop: 1, icon: 'high-shot', desc: 'Mantém distância e dispara por cima da linha de frente.', req: { barracks: 1 } }),
  cavaleiro: t({ id: 'cavaleiro', name: 'Cavaleiro', role: 'frente', hp: 260, dmg: 27, armor: 24, speed: 6.9, range: 1.9, interval: 1.05, radius: 0.62, scale: 1.08, ai: 'melee', cost: { gold: 140, stone: 20 }, pop: 2, icon: 'visored-helm', desc: 'Armadura completa. Segura portões sozinho.', req: { barracks: 2 } }),
  berserker: t({ id: 'berserker', name: 'Berserker', role: 'frente', hp: 170, dmg: 36, armor: 4, speed: 8.2, range: 1.9, interval: 0.75, radius: 0.6, scale: 1.08, ai: 'melee', cost: { gold: 150 }, pop: 2, icon: 'barbarian', desc: 'Ataca mais rápido quanto menos vida tiver.', req: { barracks: 2 } }),
  montado: t({ id: 'montado', name: 'Cavaleiro Montado', role: 'cavalaria', hp: 300, dmg: 38, armor: 16, speed: 11, range: 2.3, interval: 1.2, radius: 0.95, scale: 1, ai: 'cavalry', cost: { gold: 210, wood: 40 }, pop: 3, icon: 'mounted-knight', desc: 'Realiza investidas devastadoras.', req: { building: 'estabulo' } }),
  mago: t({ id: 'mago', name: 'Mago de Batalha', role: 'distancia', hp: 80, dmg: 32, armor: 3, speed: 7.1, range: 12, interval: 1.8, radius: 0.5, scale: 1, ai: 'mage', projectile: 'arcano', splash: 2.4, cost: { gold: 190, crystals: 1 }, pop: 2, icon: 'wizard-face', desc: 'Dano arcano em área.', req: { building: 'torre_magica' } }),
  curandeiro: t({ id: 'curandeiro', name: 'Curandeiro', role: 'suporte', hp: 85, dmg: 16, armor: 4, speed: 7.3, range: 10, interval: 1.4, radius: 0.5, scale: 0.98, ai: 'healer', projectile: 'luz', cost: { gold: 150 }, pop: 2, icon: 'monk-face', desc: 'Prioriza o aliado mais ferido por perto.', req: { building: 'templo' } }),
  guarda: t({ id: 'guarda', name: 'Guarda Real', role: 'frente', hp: 420, dmg: 44, armor: 32, speed: 7.2, range: 2.6, interval: 1, radius: 0.65, scale: 1.14, ai: 'melee', cost: { gold: 320, stone: 60, crystals: 1 }, pop: 3, icon: 'royal-love', desc: 'Elite do castelo, com alabarda e armadura dourada.', req: { castle: 5, barracks: 3 } }),
  catapulta: t({ id: 'catapulta', name: 'Catapulta', role: 'cerco', hp: 240, dmg: 95, armor: 8, speed: 4.6, range: 24, interval: 4.2, radius: 1.3, scale: 1, ai: 'siege', projectile: 'pedra', splash: 4, siege: 2, cost: { gold: 300, wood: 180 }, pop: 4, icon: 'catapult', desc: 'Alcance enorme, dano em área. Precisa de escolta.', req: { castle: 4, barracks: 3 } }),
  golem: t({ id: 'golem', name: 'Golem de Pedra', role: 'frente', hp: 1100, dmg: 70, armor: 40, speed: 5.2, range: 2.6, interval: 1.9, radius: 1.25, scale: 1.7, ai: 'giant', splash: 2.6, cost: { gold: 420, stone: 260, crystals: 4 }, pop: 5, icon: 'rock-golem', desc: 'Muralha viva: absorve dano e esmaga grupos.', req: { castle: 3, legacy: 'golem' } }),
}
export const TROOP_IDS = Object.keys(TROOPS) as TroopId[]
