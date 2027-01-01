import { BALANCE } from '../data/balance'
import { TROOPS } from '../data/troops'
import type { TroopId } from '../data/types'
import { RANKS } from '../data/army'
import { ALLY } from './Actor'
import { Unit } from './Unit'

export interface ArmyBonuses { hp: number; dmg: number; armor: number; speed: number }

export function makeSoldier(id: TroopId, bonus: ArmyBonuses): Unit {
  const u = new Unit()
  u.kind = 'soldier'
  u.team = ALLY
  u.def = id
  applySoldierStats(u, bonus)
  u.hp = u.maxHp
  return u
}

/** Recalcula atributos mantendo a proporção de vida. */
export function applySoldierStats(u: Unit, bonus: ArmyBonuses) {
  const d = TROOPS[u.def as TroopId]
  const ratio = u.maxHp > 1 ? u.hp / u.maxHp : 1
  const lvl = 1 + (u.level - 1) * BALANCE.army.levelBonus
  u.ai = d.ai
  const r = RANKS[u.rank] ?? RANKS[0]!
  u.maxHp = Math.round(d.hp * lvl * bonus.hp * r.hp)
  u.hp = Math.min(u.maxHp, u.maxHp * ratio)
  u.dmg = d.dmg * lvl * bonus.dmg * r.dmg
  u.armor = d.armor + bonus.armor
  u.speed = d.speed * bonus.speed
  u.range = d.range
  u.interval = d.interval
  u.radius = d.radius
  u.scale = d.scale * (1 + (u.level - 1) * 0.012 + Math.max(0, u.rank - 2) * 0.03)
  u.splash = d.splash ?? 0
  u.siege = d.siege ?? 1
  u.projectile = d.projectile
}
