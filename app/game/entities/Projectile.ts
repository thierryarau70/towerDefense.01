import type { ProjectileKind } from '../data/types'
import type { Actor } from './Actor'

export type DamageType = 'fisico' | 'fogo' | 'gelo' | 'raio' | 'veneno' | 'arcano' | 'sagrado'

/**
 * mode:
 *  - 'homing': segue o alvo (tropas e torres)
 *  - 'line': voa reto e atinge o que tocar (herói)
 *  - 'lob': arco balístico até um ponto fixo (catapultas e canhões)
 */
export class Projectile {
  active = false
  kind: ProjectileKind = 'flecha'
  mode: 'homing' | 'line' | 'lob' = 'homing'
  team = 0
  x = 0
  y = 0
  z = 0
  px = 0
  py = 0
  pz = 0
  sx = 0
  sy = 0
  sz = 0
  tx = 0
  ty = 0
  tz = 0
  vx = 0
  vz = 0
  speed = 20
  t = 0
  dur = 1
  life = 3
  arc = 0
  dmg = 0
  splash = 0
  siege = 1
  pierce = 0
  crit = false
  hero = false
  tower = false
  /** saiu do castelo ou de uma torre que veio com ele: não abre a formação cerrada */
  keep = false
  skill = false
  /** emendada no gelo: faz vapor em quem estiver gelado */
  steam = false
  effect: DamageType | null = null
  effectPower = 1
  /** jogador que disparou */
  seat = 0
  size = 1
  target: Actor | null = null
  source: Actor | null = null
  hit: Set<number> = new Set()
}
