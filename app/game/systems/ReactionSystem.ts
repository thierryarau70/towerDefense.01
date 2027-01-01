import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { FOE, type Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import { damage, explode, type DamageSource } from './CombatSystem'

const UNDEAD = new Set(['esqueleto', 'necromante', 'ossario', 'mordrak'])
export const undead = (u: Unit) => UNDEAD.has(u.def)
/** Molhado: na ponte ou na margem de um rio de água. */
export const wet = (w: World, a: { x: number; z: number }) => w.map.def.riverKind === 'agua' && w.map.riverDist(a.x, a.z) < BALANCE.combat.wetBank

const near: Actor[] = []
function splash(w: World, u: Unit, r: number, v: number, type: DamageSource['type'], hero: boolean) {
  w.emit({ t: 'boom', x: u.x, z: u.z, r, type })
  w.hash.query(u.x, u.z, r, FOE, near)
  for (const a of near.slice()) if (a !== u && a.alive) damage(w, a, v, { type, dot: true, hero, chain: true })
}

/**
 * Interações entre elementos. Devolve o multiplicador do golpe que as provocou.
 * Nunca se encadeiam (`chain`), cada inimigo descansa entre duas, e há um teto por passo.
 */
export function react(w: World, u: Unit, v: number, src: DamageSource): number {
  let k = 1
  if (src.type === 'sagrado' && UNDEAD.has(u.def)) k *= 1.3
  if (src.type === 'arcano' && u.bleedT > 0) k *= 1.15
  if (src.dot || src.chain || u.reactT > 0 || w.reactions <= 0) return k
  const C = BALANCE.combat
  const spend = () => {
    u.reactT = C.reactGap
    w.reactions--
  }
  const hero = !!src.hero
  if (src.type === 'raio' && (wet(w, u) || u.slowT > 0)) {
    spend()
    splash(w, u, 4, v * 0.4, 'raio', hero)
    return k * 1.35
  }
  if (src.type === 'fisico' && u.freezeT > 0 && (src.crit || src.skill || v > u.maxHp * 0.12)) {
    spend()
    if (!u.boss) u.freezeT = 0
    w.sfx('gelo', u.x, u.z)
    splash(w, u, 3, v * 0.5, 'gelo', hero)
    return k * 1.5
  }
  if (src.type === 'fogo' && u.poisonT > 0) {
    spend()
    const rest = u.poisonDps * u.poisonT
    u.poisonT = u.poisonDps = 0
    w.sfx('fogo', u.x, u.z)
    splash(w, u, 3.5, rest * 0.5, 'fogo', hero)
    return k + Math.min(1, rest / Math.max(1, v))
  }
  if (src.type === 'fogo' && u.slowT > 0) {
    spend()
    u.slowT = 0
    u.slowF = 1
    return k * 1.25
  }
  return k
}

/** Corte fundo: dói mais em quem anda. Só golpe físico crítico do herói. */
export function bleed(u: Unit, v: number) {
  u.bleedT = 4
  u.bleedDps = Math.max(u.bleedDps, v * 0.08)
}

/** Choque Térmico: vapor em volta de um inimigo gelado. */
export function steam(w: World, u: Unit) {
  const { x, z } = u
  w.after(0.05, () => explode(w, x, z, 4.2, w.hero.stats.dmg * 2 * w.hero.stats.skill, 'gelo', { hero: true, skill: true, chain: true }))
}
