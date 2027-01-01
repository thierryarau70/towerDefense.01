import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { BossId, EnemyId, ResourceKey } from '../data/types'
import { planNext } from './ModeSystem'
import { gainXp } from './ProgressionSystem'
import { spawnFoe } from './WaveSystem'

/** Comandos do campo de testes. Só valem nesse modo: em qualquer outro não fazem nada. */
const on = (w: World) => w.rules.mode.id === 'sandbox'
const FULL = 999_999
export function sandboxFill(w: World) {
  if (on(w)) for (const k of ['gold', 'wood', 'stone', 'crystals'] as ResourceKey[]) w.res[k] = FULL
}
/** Um inimigo de cada vez perto do herói, na força da wave atual. */
export function sandboxFoe(w: World, id: EnemyId | BossId, boss: boolean, count = 1) {
  if (!on(w)) return
  for (let i = 0; i < count; i++) {
    const a = w.rng.range(0, 6.283)
    const u = spawnFoe(w, id, w.hero.x + Math.sin(a) * 26, w.hero.z + Math.cos(a) * 26, boss)
    u.stray = !boss
    if (boss) {
      w.emit({ t: 'boss', id: id as BossId, x: u.x, z: u.z, unit: u })
      w.sfx('chefe')
    }
  }
}
export function sandboxClear(w: World) {
  if (!on(w)) return
  for (const e of w.enemies) if (e.alive) { e.alive = false; w.emit({ t: 'dust', x: e.x, z: e.z, n: 4 }) }
  w.telegraphs.length = 0
  if (w.wave.phase === 'combate') w.wave.cursor = w.wave.plan.spawns.length
}
/** Prepara a wave `n`: o que estiver em campo sai. */
export function sandboxWave(w: World, n: number) {
  if (!on(w)) return
  n = Math.max(1, Math.min(300, Math.round(n) || 1))
  sandboxClear(w)
  w.enemies = []
  w.wave.n = n - 1
  w.wave.phase = 'prep'
  w.wave.plan = planNext(w, n)
  w.wave.cursor = 0
  w.wave.timer = 20
  w.recalc()
}
export function sandboxLevel(w: World, n = 5) {
  if (!on(w)) return
  for (let i = 0; i < n; i++) gainXp(w, (BALANCE.hero.xpForLevel(w.hero.level) - w.hero.xp) / (1 + (w.mods.xpPct ?? 0) / 100) / w.rules.xp + 0.001)
}
