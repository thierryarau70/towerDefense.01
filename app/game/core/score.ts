import { BOSSES } from '../data/enemies'
import type { BossId } from '../data/types'
import { waveEnemies } from '../systems/WaveSystem'
import type { World } from './World'

export type MusicId = 'menu' | 'campo' | 'preparo' | 'noite' | 'batalha' | 'cerco' | 'chefe' | 'lenda' | 'ascensao' | 'fim'
export type AmbientId = 'ambiente' | 'ambiente_noite' | 'ambiente_gelo' | 'ambiente_cinzas' | 'chuva'

/** Música pedida pelo momento da partida. `now` evita que a do cerco ligue e desligue no limite. */
export function musicFor(w: World, now: MusicId | null = null): MusicId {
  if (w.over) return 'fim'
  let boss: BossId | null = null
  for (const e of w.enemies) if (e.boss && e.alive && (!boss || e.boss.def.tier === 'lenda')) boss = e.def as BossId
  if (boss) return BOSSES[boss].tier === 'lenda' ? 'lenda' : 'chefe'
  if (w.wave.phase === 'combate') {
    if (w.castle.hp / w.castle.maxHp < (now === 'cerco' ? 0.6 : 0.45)) return 'cerco'
    return w.wave.n > 100 ? 'ascensao' : 'batalha'
  }
  if (w.wave.plan.boss) return 'preparo'
  return w.night ? 'noite' : 'campo'
}

/** Perigo de 0 a 1: abre a camada forte da música. */
export function tension(w: World): number {
  if (w.over || w.wave.phase !== 'combate') return 0
  const h = w.hero
  const hurt = !h.alive ? 0.3 : h.hp < h.maxHp * 0.35 ? 0.35 : 0
  const b = w.enemies.find(e => e.boss && e.alive)?.boss
  if (b) return Math.min(1, [0, 0.55, 1][b.phase - 1]! + hurt)
  return Math.min(1, waveEnemies(w) / 55 + hurt + (w.castle.hp < w.castle.maxHp * 0.7 ? 0.2 : 0))
}

export function ambientFor(w: World): AmbientId[] {
  if (w.over) return []
  const k = w.map.def.riverKind
  const list: AmbientId[] = [k === 'gelo' ? 'ambiente_gelo' : k === 'lava' ? 'ambiente_cinzas' : w.night ? 'ambiente_noite' : 'ambiente']
  if (w.event?.id === 'tempestade') list.push('chuva')
  return list
}
