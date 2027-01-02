import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { TROOPS } from '../data/troops'
import type { Cost, TroopId } from '../data/types'
import type { Unit } from '../entities/Unit'
import { BUILDINGS } from '../data/buildings'
import { scaleCost } from '../entities/Building'
import { applySoldierStats } from '../entities/Soldier'
import { RANKS } from '../data/army'
import { eliteRank } from './FortressSystem'

export function troopLock(w: World, id: TroopId): string | null {
  if (w.rules.mode.noArmy) return 'Neste modo você luta sem exército'
  const r = TROOPS[id].req
  if (r.legacy && !w.opts.legacy[r.legacy]) return 'Libere na árvore de habilidades'
  if (r.castle && w.castle.level < r.castle) return `Requer ${BALANCE.castle.names[r.castle - 1]}`
  if (r.barracks && w.bestLevel('quartel') < r.barracks) return `Requer Quartel nível ${r.barracks}`
  if (r.building && !w.bestLevel(r.building)) return `Requer ${BUILDINGS[r.building].name}`
  return null
}

export function recruitCost(w: World, id: TroopId): Cost {
  // o preço acompanha a força recebida das construções para manter o recrutamento uma decisão
  return scaleCost(TROOPS[id].cost, 1 + Math.max(0, w.level - 5) * 0.012)
}

export function recruit(w: World, id: TroopId): string | null {
  const lock = troopLock(w, id)
  if (lock) return lock
  if (w.popUsed + TROOPS[id].pop > w.popMax) return 'Limite do exército atingido'
  const c = recruitCost(w, id)
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c, 'exercito')
  const from = w.buildings.find(b => b.type === (id === 'montado' ? 'estabulo' : 'quartel') && b.ready) ?? w.castle
  const u = w.addSoldier(id, from.x, from.z + from.hd + 1.5, w.recruitLevel())
  const rank = eliteRank(w)
  if (rank) {
    // já cumpriu as waves que a patente pede
    u.rank = rank
    u.waves = RANKS[rank]!.waves
    applySoldierStats(u, w.army)
    u.hp = u.maxHp
  }
  w.stats.recruited++
  w.sfx('recruta', from.x, from.z)
  return null
}

export function dismiss(w: World, u: Unit) {
  if (!u.alive || u.summoned || u.seat !== w.seat) return
  const c = scaleCost(TROOPS[u.def as TroopId].cost, BALANCE.army.refund)
  for (const k of Object.keys(c) as (keyof Cost)[]) w.res[k] += c[k]!
  u.alive = false
  w.emit({ t: 'dust', x: u.x, z: u.z, n: 5 })
}
