import { BOSSES, type BossDef } from '../data/enemies'
import type { BossId } from '../data/types'
import { BALANCE } from '../data/balance'
import { makeFoeStats } from './Enemy'
import type { Unit } from './Unit'

export interface BossState {
  def: BossDef
  phase: number
  cds: number[]
  /** tempo restante do lançamento atual */
  castT: number
  castName: string
  dash: { t: number; vx: number; vz: number; dmg: number; hit: Set<number>; radius: number } | null
  rageT: number
}

export function makeBoss(id: BossId, wave: number, hpMul: number): Unit {
  const def = BOSSES[id]
  const u = makeFoeStats(def, id, wave, hpMul)
  // chefes crescem um pouco mais devagar que a horda porque a vida base já é alta
  const k = Math.pow(BALANCE.waves.hpScale(wave), 0.93)
  u.hp = u.maxHp = Math.round(def.hp * k * hpMul)
  u.xpValue = Math.round(def.xp * (1 + wave * 0.03))
  u.goldValue = Math.round(def.gold * BALANCE.waves.goldScale(wave))
  u.boss = {
    def, phase: 1, cds: def.abilities.map((a, i) => a.cd * (0.35 + i * 0.25)), castT: 0, castName: '', dash: null, rageT: 0,
  }
  return u
}
