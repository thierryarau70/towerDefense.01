import type { BossId } from '../data/types'
import { hasRule } from '../systems/EraSystem'
import { waveEnemies } from '../systems/WaveSystem'
import type { World } from './World'

export type MusicId = 'menu' | 'campo' | 'preparo' | 'noite' | 'batalha' | 'cerco' | 'chefe' | 'lenda' | 'ascensao' | 'fim' | 'gloria'
  | 'assalto' | 'tema_brakk' | 'tema_corvo' | 'tema_ossario' | 'tema_galdor' | 'tema_darius' | 'tema_valthor' | 'tema_aetherion'
export type AmbientId = 'ambiente' | 'ambiente_noite' | 'ambiente_gelo' | 'ambiente_cinzas' | 'ambiente_deserto' | 'ambiente_pantano' | 'ambiente_lua' | 'ambiente_celestial' | 'ambiente_abismo' | 'chuva' | 'vendaval'

/** Cada chefe tem a própria música. */
export const THEME: Record<BossId, MusicId> = { brakk: 'tema_brakk', corvo: 'tema_corvo', ossario: 'tema_ossario', mordrak: 'chefe', galdor: 'tema_galdor', darius: 'tema_darius', valthor: 'tema_valthor', ignarys: 'lenda', aetherion: 'tema_aetherion' }

/** Música pedida pelo momento da partida. `now` evita que a do cerco ligue e desligue no limite. */
export function musicFor(w: World, now: MusicId | null = null): MusicId {
  if (w.over) return w.won ? 'gloria' : 'fim'
  let boss: BossId | null = null
  for (const e of w.enemies) if (e.boss && e.alive && (!boss || e.boss.def.tier === 'lenda')) boss = e.def as BossId
  if (boss) return THEME[boss]
  if (w.wave.phase === 'combate') {
    if (w.castle.hp / w.castle.maxHp < (now === 'cerco' ? 0.6 : 0.45)) return 'cerco'
    if (w.level > 100) return 'ascensao'
    // as duas marchas se revezam a cada duas waves: a mesma não cansa numa partida longa
    return w.wave.n > 4 && Math.floor((w.wave.n - 1) / 2) % 2 ? 'assalto' : 'batalha'
  }
  if (w.wave.plan.boss) return 'preparo'
  return w.night ? 'noite' : 'campo'
}

/** Inimigo comum mais perto do castelo, se já entrou na área dele. Serve para avisar de que lado vem. */
export const CASTLE_ZONE = 15
export function intruder(w: World) {
  if (w.over || w.wave.phase !== 'combate') return null
  let best = null as World['enemies'][number] | null
  let d = CASTLE_ZONE ** 2
  for (const e of w.enemies) {
    if (!e.alive || e.camp || e.hid) continue
    const q = (e.x - w.castle.x) ** 2 + (e.z - w.castle.z) ** 2
    if (q < d) { d = q; best = e }
  }
  return best
}

/** Perigo de 0 a 1: abre a camada forte da música. */
export function tension(w: World): number {
  if (w.over || w.wave.phase !== 'combate') return 0
  const h = w.hero
  const hurt = !h.alive ? 0.3 : h.hp < h.maxHp * 0.35 ? 0.35 : 0
  const b = w.enemies.find(e => e.boss && e.alive)?.boss
  // com várias barras, a última sempre toca com tudo
  if (b) return Math.min(1, Math.max([0, 0.55, 1][Math.min(b.phase, 3) - 1]!, b.bars > 1 && b.bar === 1 ? 1 : 0) + hurt)
  return Math.min(1, waveEnemies(w) / 55 + hurt + (w.castle.hp < w.castle.maxHp * 0.7 ? 0.2 : 0))
}

const LAND_AMB = { gelo: 'ambiente_gelo', lava: 'ambiente_cinzas', deserto: 'ambiente_deserto', pantano: 'ambiente_pantano', lua: 'ambiente_lua', ceu: 'ambiente_celestial', abismo: 'ambiente_abismo' } as const
export function ambientFor(w: World): AmbientId[] {
  if (w.over) return []
  const land = w.map.def.land
  const list: AmbientId[] = [land.id === 'mata' ? (w.night ? 'ambiente_noite' : 'ambiente') : LAND_AMB[land.id]]
  if (w.land.on && (land.phase.weather === 'neve' || land.phase.weather === 'areia' || land.id === 'ceu')) list.push('vendaval')
  else if (land.id !== 'lava' && hasRule(w, 'inverno')) list.push('vendaval')
  if (w.event?.id === 'tempestade') list.push('chuva')
  return list
}
