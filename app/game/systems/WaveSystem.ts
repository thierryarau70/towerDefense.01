import { fortWaveCleared } from './FortressSystem'
import { foeHp } from '../data/maps'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { pickMods } from '../data/bossMods'
import { BOSSES, duoFor } from '../data/enemies'
import type { BossId, EnemyId } from '../data/types'
import { planWave, type WavePlan } from '../data/waves'
import { makeBoss } from '../entities/Boss'
import { makeEnemy } from '../entities/Enemy'
import type { Unit } from '../entities/Unit'
import { arrive, entryPoint, eraWaveEnd, eraWaveStart, waveContext } from './EraSystem'
import { waveSurvived } from './VeteranSystem'
import { landCleared, landWave } from './TerritorySystem'
import { checkCamps, poiWave, refreshCamps } from './PoiSystem'

export interface WaveState {
  /** wave atual (0 antes da primeira) */
  n: number
  phase: 'prep' | 'combate'
  timer: number
  plan: WavePlan
  /** próximo índice da fila de spawn */
  cursor: number
  spawnT: number
  castleHpStart: number
  sinceSpawn: number
  campT: number
}

export function initWaves(w: World): WaveState {
  return { n: 0, phase: 'prep', timer: BALANCE.waves.firstPrep, plan: planWave(1, w.rng), cursor: 0, spawnT: 0, castleHpStart: 0, sinceSpawn: 0, campT: 0 }
}

export const queued = (w: World) => (w.wave.phase === 'combate' ? w.wave.plan.spawns.length - w.wave.cursor : 0)
export function waveEnemies(w: World) {
  let n = 0
  for (const e of w.enemies) if (e.alive && !e.camp && !e.stray) n++
  return n
}
export const remaining = (w: World) => queued(w) + waveEnemies(w)

export function earlyBonus(w: World) {
  return w.wave.phase === 'prep' ? Math.floor(w.wave.timer * BALANCE.waves.earlyBonusPerSecond(w.wave.n + 1)) : 0
}

export function startWave(w: World, early = false) {
  const s = w.wave
  if (s.phase !== 'prep') return
  if (early) {
    const g = earlyBonus(w)
    if (g > 0) {
      w.gain({ gold: g })
      w.stats.earlyWaves++
      w.notice(`+${g} de ouro pela coragem`, 'bom', 'coins')
    }
  }
  s.n = s.plan.wave
  s.phase = 'combate'
  s.cursor = 0
  s.spawnT = 0.6
  s.sinceSpawn = 0
  s.castleHpStart = w.castle.hp / w.castle.maxHp
  // o treinamento do exército avança junto com a wave
  w.recalc()
  landWave(w)
  eraWaveStart(w)
  poiWave(w)
  w.emit({ t: 'wave', wave: s.n, title: s.plan.title, event: s.plan.event })
  w.sfx('wave')
}

function endWave(w: World) {
  const s = w.wave
  const B = BALANCE.waves
  const gold = B.rewardGold(s.n)
  w.gain({ gold, wood: B.rewardWood(s.n), stone: B.rewardStone(s.n) })
  if (w.castle.hp / w.castle.maxHp >= s.castleHpStart - 0.001) w.stats.perfectWaves++
  s.phase = 'prep'
  s.timer = B.prepTime
  landCleared(w, s.n)
  fortWaveCleared(w, s.n)
  waveSurvived(w)
  eraWaveEnd(w)
  s.plan = planWave(s.n + 1, w.rng, waveContext(w, s.n + 1))
  s.cursor = 0
  w.emit({ t: 'waveclear', wave: s.n, gold })
  w.emit({ t: 'checkpoint' })
}

export function spawnFoe(w: World, id: EnemyId | BossId, x: number, z: number, boss = false, elite = false): Unit {
  const lvl = Math.max(1, w.wave.n)
  const u = boss ? makeBoss(id as BossId, lvl, foeHp(w.map.def, lvl)) : makeEnemy(id as EnemyId, lvl, foeHp(w.map.def, lvl), elite)
  if (u.boss) u.boss.mods = pickMods(lvl, w.rng)
  const p = u.flying ? { x, z } : w.nav.nearestFree(x, z, 1)
  u.setPos(p.x + w.rng.range(-0.5, 0.5), p.z + w.rng.range(-0.5, 0.5))
  u.rot = u.prot = Math.atan2(-x, -z)
  u.thinkT = w.rng.range(0, 0.3)
  u.spawnAnim = 1
  w.enemies.push(u)
  return u
}

export function updateWaves(w: World, dt: number) {
  const s = w.wave
  s.campT -= dt
  if (s.campT <= 0) {
    s.campT = 1
    refreshCamps(w)
    checkCamps(w)
  }
  if (s.phase === 'prep') {
    if (w.hold) return
    s.timer -= dt
    if (s.timer <= 0) startWave(w)
    return
  }
  const max = w.opts.maxActive ?? BALANCE.waves.maxActive
  let active = waveEnemies(w)
  s.spawnT -= dt
  while (s.cursor < s.plan.spawns.length && s.spawnT <= 0 && active < max) {
    const e = s.plan.spawns[s.cursor++]!
    const sp = entryPoint(w, e.side, e.from)
    const spread = e.boss ? 0 : sp.spread
    const pair = e.boss && !!s.plan.boss && e.id !== s.plan.boss
    const u = spawnFoe(w, e.id, sp.x + w.rng.range(-spread, spread), sp.z + w.rng.range(-spread, spread), e.boss, e.elite)
    arrive(w, u, e.from, e.mark, e.side)
    active++
    // em dupla cada um tem menos vida: a luta é contra os dois juntos
    if (pair || (e.boss && duoFor(s.n, e.id as BossId))) u.hp = u.maxHp = Math.round(u.maxHp * BALANCE.boss.duo)
    s.sinceSpawn = 0
    s.spawnT += s.plan.spawns[s.cursor]?.delay ?? 0
    if (e.boss) {
      w.emit({ t: 'boss', id: e.id as BossId, x: u.x, z: u.z, unit: u })
      w.sfx('chefe')
    }
  }
  if (s.spawnT < 0) s.spawnT = 0
  s.sinceSpawn += dt
  if (s.cursor >= s.plan.spawns.length) {
    if (active === 0) endWave(w)
    else if (s.sinceSpawn > BALANCE.waves.stallTimeout && !w.enemies.some(e => e.boss)) {
      w.notice('Reforços inimigos não esperam: a próxima wave se aproxima', 'ruim', 'hourglass')
      endWave(w)
    }
  }
}

export const bossName = (id: BossId) => BOSSES[id].name
