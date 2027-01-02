import { crewFoe, maxFoes } from './CrewSystem'
import { LATE_BANDS } from '../data/bossLate'
import { fortWaveCleared } from './FortressSystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { BOSSES, duoFor } from '../data/enemies'
import type { BossId, EnemyId } from '../data/types'
import type { WavePlan } from '../data/waves'
import type { Unit } from '../entities/Unit'
import { newFoe, newMods, planNext, prepFor } from './ModeSystem'
import { arrive, entryPoint, eraWaveEnd, eraWaveStart } from './EraSystem'
import { logWave } from './ReportSystem'
import { ascend, barsFor, bossSeconds, lateLife, setBars } from '../entities/Boss'
import { formationK, garrison } from './PhalanxSystem'
import { furyEnd, furyStart, furyWatch, hasFury } from './FurySystem'
import { waveSurvived } from './VeteranSystem'
import { landCleared, landWave } from './TerritorySystem'
import { journeyPrep, journeyWaveEnd, journeyWaveStart, settleBet } from './JourneySystem'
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
  return { n: 0, phase: 'prep', timer: w.rules.first ?? prepFor(w, 1), plan: planNext(w, 1, true), cursor: 0, spawnT: 0, castleHpStart: 0, sinceSpawn: 0, campT: 0 }
}

export const queued = (w: World) => (w.wave.phase === 'combate' ? w.wave.plan.spawns.length - w.wave.cursor : 0)
export function waveEnemies(w: World) {
  let n = 0
  for (const e of w.enemies) if (e.alive && !e.camp && !e.stray) n++
  return n
}
export const remaining = (w: World) => queued(w) + waveEnemies(w)

export function earlyBonus(w: World) {
  const { wave: s, journey } = w
  if (s.phase !== 'prep') return 0
  const B = BALANCE.waves
  const left = Math.min(1, Math.max(0, s.timer - journey.grace) / prepFor(w, s.plan.wave, !!s.plan.boss))
  return Math.floor(left * B.earlySeconds * Math.min(1, w.rules.prep) * B.earlyBonusPerSecond(w.level + 1))
}

export function startWave(w: World, early = false) {
  const s = w.wave
  if (s.phase !== 'prep') return
  if (early) {
    const g = earlyBonus(w)
    if (g > 0) {
      w.each(() => w.gain({ gold: g }))
      w.stats.earlyWaves++
      w.notice(`+${g} de ouro pela coragem`, 'bom', 'coins')
    }
  }
  // o que ainda estava na mesa fecha antes de a horda sair
  journeyWaveStart(w)
  s.n = s.plan.wave
  s.phase = 'combate'
  s.cursor = 0
  s.spawnT = 0.6
  s.sinceSpawn = 0
  s.castleHpStart = w.castle.hp / w.castle.maxHp
  // o treinamento do exército avança junto com a wave
  w.recalc()
  furyStart(w)
  landWave(w)
  eraWaveStart(w)
  poiWave(w)
  if (formationK(w) && s.n > 1 && w.rules.level(s.n - 1) < BALANCE.formation.from) w.notice('A horda avança em formação cerrada: tropas e torres abrem brechas para os seus golpes', 'ruim', 'shield-opposition')
  w.emit({ t: 'wave', wave: s.n, title: s.plan.title, event: s.plan.event })
  w.sfx('wave')
  if (s.plan.event === 'grande' || s.plan.event === 'mini') w.after(1.7, () => w.sfx('elite'))
}

function endWave(w: World) {
  const s = w.wave
  const B = BALANCE.waves
  const lvl = w.level
  const gold = B.rewardGold(lvl)
  w.each(() => w.gain({ gold, wood: B.rewardWood(lvl), stone: B.rewardStone(lvl) }))
  if (w.castle.hp / w.castle.maxHp >= s.castleHpStart - 0.001) w.stats.perfectWaves++
  s.phase = 'prep'
  landCleared(w, lvl)
  w.each(() => fortWaveCleared(w, s.n))
  waveSurvived(w)
  eraWaveEnd(w)
  furyEnd(w)
  settleBet(w)
  journeyWaveEnd(w)
  s.plan = planNext(w, s.n + 1)
  s.cursor = 0
  s.timer = prepFor(w, s.n + 1, !!s.plan.boss)
  if (B.prep(s.n) === B.prep(1) && B.prep(s.n + 1) < B.prep(1) && w.rules.mode.counts) w.notice('A horda se reagrupa mais depressa: a pausa encurta aos poucos daqui em diante', 'ruim', 'hourglass')
  journeyPrep(w)
  logWave(w)
  w.emit({ t: 'waveclear', wave: s.n, gold })
  w.emit({ t: 'checkpoint' })
}

export function spawnFoe(w: World, id: EnemyId | BossId, x: number, z: number, boss = false, elite = false): Unit {
  const lvl = Math.max(1, w.level)
  const u = newFoe(w, id, lvl, boss, elite)
  if (u.boss) {
    ascend(u, w.most(() => w.hero.level))
    const n = hasFury(w) ? Math.max(u.boss.late.bars, barsFor(u.boss.def.tier, -w.most(() => -bossSeconds(u, w.hero.stats)) / crewFoe(w).boss)) : 1
    u.boss.mods = newMods(w, lvl, BALANCE.boss.traits.filter(t => n >= t).length)
    if (u.boss.late.band) {
      lateLife(u)
      w.notice(`${u.boss.def.name}, ${LATE_BANDS[u.boss.late.band - 1]}: chefe pós-100, mais forte e com golpes novos`, 'ruim', 'crowned-skull')
    }
    setBars(u, n)
  }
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
    w.garrison = garrison(w)
  }
  if (s.phase === 'prep') {
    if (w.hold) return
    const was = s.timer
    s.timer -= dt
    for (const t of BALANCE.waves.prepWarn) if (was > t && s.timer <= t && prepFor(w, s.plan.wave) > t * 1.5) {
      w.notice(s.plan.boss ? `${BOSSES[s.plan.boss].name} chega em ${t} segundos` : `A wave ${s.plan.wave} começa em ${t} segundos`, t > 10 ? 'info' : 'ruim', 'hourglass')
      if (t <= 10) w.sfx('aviso')
    }
    if (s.timer <= 0) startWave(w)
    return
  }
  furyWatch(w)
  const max = maxFoes(w)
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
    if (pair || (e.boss && duoFor(w.level, e.id as BossId))) u.hp = u.maxHp = Math.round(u.maxHp * BALANCE.boss.duo)
    s.sinceSpawn = 0
    s.spawnT += (s.plan.spawns[s.cursor]?.delay ?? 0) / crewFoe(w).budget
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
