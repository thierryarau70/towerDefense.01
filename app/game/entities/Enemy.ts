import { BALANCE } from '../data/balance'
import { ENEMIES } from '../data/enemies'
import type { BossId, EnemyId, UnitDef } from '../data/types'
import { FOE } from './Actor'
import { Unit } from './Unit'

export function makeFoeStats(def: UnitDef, id: EnemyId | BossId, wave: number, hpMul: number): Unit {
  const u = new Unit()
  u.kind = 'enemy'
  u.team = FOE
  u.def = id
  u.ai = def.ai
  u.hp = u.maxHp = Math.round(def.hp * BALANCE.waves.hpScale(wave) * hpMul)
  u.dmg = def.dmg * BALANCE.waves.dmgScale(wave)
  u.armor = def.armor * BALANCE.waves.armorScale(wave)
  u.speed = def.speed
  u.range = def.range
  u.interval = def.interval
  u.radius = def.radius
  u.scale = def.scale
  u.splash = def.splash ?? 0
  u.siege = def.siege ?? 1
  u.flying = !!def.flying
  u.projectile = def.projectile
  u.level = wave
  return u
}

export function makeEnemy(id: EnemyId, wave: number, hpMul: number, elite = false): Unit {
  const def = ENEMIES[id]
  const u = makeFoeStats(def, id, wave, hpMul)
  u.xpValue = def.xp * (1 + wave * 0.025)
  u.goldValue = def.gold * BALANCE.waves.goldScale(wave)
  if (elite) {
    u.elite = true
    u.hp = u.maxHp = Math.round(u.maxHp * 2.4)
    u.dmg *= 1.5
    u.scale *= 1.18
    u.xpValue *= 2.5
    u.goldValue *= 3
  }
  return u
}
