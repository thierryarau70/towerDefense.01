import { maxFoes } from './CrewSystem'
import type { World } from '../core/World'
import { NIGHT } from '../data/daynight'
import type { EnemyId } from '../data/types'
import { FOE, type Actor } from '../entities/Actor'
import type { Building } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { damage, heal } from './CombatSystem'
import { landRange } from './TerritorySystem'
import { darkened, naturalNight } from './EraSystem'
import { scoutRange } from './PoiSystem'
import { watchRange } from './FortressSystem'
import { BALANCE } from '../data/balance'
import { spawnFoe } from './WaveSystem'

const list: Actor[] = []

/** Torre enxerga normalmente à noite se produz luz ou está perto de uma. */
export function isLit(w: World, b: Building) {
  if (b === w.castle || w.era.lit || b.type === 'torre_fogo' || b.type === 'torre_magica' || b.type === 'torre_draconica' || b.type === 'braseiro') return true
  if (Math.hypot(b.x - w.castle.x, b.z - w.castle.z) < NIGHT.castleLight) return true
  return w.buildings.some(o => o.ready && (o.type === 'braseiro' || o.type === 'posto') && Math.hypot(o.x - b.x, o.z - b.z) < (o.type === 'posto' ? BALANCE.fortress.outpostLight : NIGHT.brazier(o.level)))
}

export function towerRange(w: World, b: Building) {
  let r = (b.def.attack?.range ?? 0) + (b.level - 1) * 0.6
  if (w.night && !isLit(w, b)) r *= NIGHT.darkRange
  if (w.event?.id === 'nevoeiro') r *= 0.8
  return r * landRange(w, b) * scoutRange(w) * watchRange(w)
}

/** Dia e noite: anuncia a virada, solta criaturas noturnas e queima as que sobrarem ao amanhecer. */
export function updateDay(w: World, dt: number) {
  const natural = naturalNight(w)
  const night = natural || darkened(w)
  if (night !== w.night) {
    w.night = night
    const real = night ? natural : !w.era.forced
    if (real) w.emit({ t: 'night', on: night })
    w.era.forced = night && !natural
    if (!real) {
      w.strayT = 10
      w.sfx(night ? 'noite' : 'amanhecer')
    } else if (night) {
      w.strayT = 6
      w.sfx('noite')
    } else {
      w.stats.nights++
      for (const s of w.soldiers) if (s.alive) heal(w, s, s.maxHp * 0.3, false)
      w.each(() => {
        if (w.hero.alive) heal(w, w.hero, w.hero.maxHp * 0.3)
        w.gain({ gold: 30 + w.level * 8 })
      })
      w.sfx('amanhecer')
    }
  }
  // anoiteceu de verdade durante a escuridão forçada: o amanhecer volta a valer
  if (night && natural) w.era.forced = false
  w.dayT -= dt
  const tick = w.dayT <= 0
  if (tick) w.dayT = 0.5
  if (!night) {
    // a luz do sol consome as criaturas que ficaram
    if (tick) for (const e of w.enemies) if (e.stray && e.alive && !e.look) damage(w, e, e.maxHp * 0.09, { type: 'sagrado', dot: true, pure: true })
    return
  }
  if (tick) {
    for (const b of w.buildings) {
      if (b.type !== 'braseiro' || !b.ready) continue
      const n = w.hash.query(b.x, b.z, NIGHT.brazier(b.level), FOE, list)
      for (let i = 0; i < n; i++) {
        const u = list[i] as Unit
        if (!u.stray) continue
        u.slowT = Math.max(u.slowT, 0.8)
        u.slowF = Math.min(u.slowF, 0.7)
      }
    }
  }
  if (w.level < NIGHT.strayFrom) return
  w.strayT -= dt * (w.event?.id === 'lua' ? 2 : 1)
  if (w.strayT > 0) return
  w.strayT = NIGHT.strayEvery
  if (w.enemies.length >= maxFoes(w)) return
  const n = Math.min(7, 2 + Math.floor(w.level / 7))
  const s = w.map.spawns[w.rng.int(4, 7)]!
  for (let i = 0; i < n; i++) {
    const id: EnemyId = w.level >= 9 && i % 3 === 2 ? 'assassino' : 'esqueleto'
    spawnFoe(w, id, s.x + w.rng.range(-4, 4), s.z + w.rng.range(-4, 4)).stray = true
  }
}
