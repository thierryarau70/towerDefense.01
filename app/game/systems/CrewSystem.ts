import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { Cost, ResourceKey } from '../data/types'
import type { Hero } from '../entities/Hero'
import type { Unit } from '../entities/Unit'

/** Regras do cooperativo: quanto a horda cresce com o grupo, o que é de cada um e o que acontece com quem sai. Sozinho, tudo aqui vale 1. */
const C = BALANCE.coop

/** Lado do mapa para esta quantidade de jogadores. */
export const mapSize = (players: number) => C.size[Math.min(C.size.length, Math.max(1, players)) - 1]!
/** Jogadores em campo agora. */
export const crewOf = (w: World) => (w.seats.length < 2 ? 1 : Math.max(1, w.seats.reduce((n, s) => n + (s.gone ? 0 : 1), 0)))
const at = (t: readonly number[], n: number) => t[Math.min(t.length, n) - 1]!

const SOLO = { budget: 1, hp: 1, dmg: 1, boss: 1, elite: 0 }
/** Quanto a horda da wave `wave` cresce: quantidade, vida, dano, vida de chefe e elites. */
export function crewFoe(w: World, wave = w.level): typeof SOLO {
  const n = crewOf(w)
  if (n < 2) return SOLO
  const k = Math.min(1, C.ramp + ((1 - C.ramp) * Math.max(0, wave - 1)) / (C.full - 1))
  const late = k + Math.min(C.most, Math.max(0, wave - C.full) * C.later)
  const up = (t: readonly number[], f = late) => 1 + (at(t, n) - 1) * f
  return { budget: up(C.budget, k), hp: up(C.hp), dmg: up(C.dmg), boss: up(C.boss), elite: at(C.elite, n) * k }
}
/** Inimigos em campo ao mesmo tempo. */
export const maxFoes = (w: World, solo: number = BALANCE.waves.maxActive) => Math.round((w.opts.maxActive ?? solo) * at(C.active, crewOf(w)))

/* ------------------------------------------------------------------ o que é de cada um */

/** Parte do limite do exército que cabe a cada jogador. */
export const popShare = (w: World) => at(C.pop, crewOf(w))
/** Teto de soldados por jogador: o total nunca passa do que o jogo aguenta. */
export const popCap = (w: World) => Math.floor(BALANCE.army.hardCap / crewOf(w))
/** Quantas construções deste tipo cada um pode ter. Peça única continua única no reino. */
export const limitFor = (w: World, limit: number) => (crewOf(w) < 2 || limit <= C.unique ? limit : Math.ceil(limit * C.limit))
export const ownLimit = (w: World, limit: number) => crewOf(w) > 1 && limit > C.unique
/** Minas e fazendas de todos somam e a renda é dividida por igual. */
export const workShare = (w: World) => 1 / crewOf(w)

/** Passa recursos a um colega. Devolve o motivo quando não dá. */
export function donate(w: World, to: number, c: Cost): string | null {
  const t = w.seats[to]
  if (!t || t.gone || to === w.seat) return 'Escolha um colega em campo'
  const keys = Object.keys(c) as ResourceKey[]
  if (!keys.length || keys.some(k => !(k in w.res) || !Number.isInteger(c[k]) || c[k]! <= 0)) return 'Quantidade inválida'
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  for (const k of keys) { w.res[k] -= c[k]!; t.res[k] += c[k]! }
  w.sfx('moeda')
  return null
}

/* ------------------------------------------------------------------ heróis em campo */

export const alive = (w: World) => w.heroes.filter(h => h.alive)
/** Algum herói de pé a menos de `r` deste ponto? */
export const heroNear = (w: World, x: number, z: number, r: number) => w.heroes.some(h => h.alive && Math.hypot(h.x - x, h.z - z) < r)
/** O herói de pé mais próximo; com todos caídos, o mais próximo entre os caídos. */
export function nearestHero(w: World, x: number, z: number): Hero {
  let best = w.hero
  let bd = Infinity
  if (w.heroes.length < 2) return best
  for (const h of w.heroes) {
    const d = Math.hypot(h.x - x, h.z - z) + (h.alive ? 0 : 1e6)
    if (d < bd) { bd = d; best = h }
  }
  return best
}
/** Herói que o chefe persegue agora: reveza entre os que estão por perto, para ninguém segurar sozinho. */
export function bossHero(w: World, u: Unit): Hero {
  if (w.heroes.length < 2) return w.hero
  const near = (h: Hero, r: number) => h.alive && Math.hypot(h.x - u.x, h.z - u.z) < r
  if (u.tauntT > 0 && near(w.heroes[u.seat] ?? w.hero, 26)) return w.heroes[u.seat]!
  const list = w.heroes.filter(h => near(h, 20))
  return list.length ? list[(u.boss?.turn ?? 0) % list.length]! : nearestHero(w, u.x, u.z)
}

/** Colega ao lado levanta quem caiu, antes do tempo. Chamado no assento do herói caído. */
export function helpUp(w: World, dt: number): boolean {
  if (w.heroes.length < 2) return false
  const h = w.hero
  const by = w.heroes.some(o => o !== h && o.alive && Math.hypot(o.x - h.x, o.z - h.z) < C.help.r)
  h.helpT = by ? h.helpT + dt : Math.max(0, h.helpT - dt)
  if (h.helpT < C.help.time) return false
  h.helpT = 0
  h.alive = true
  h.hp = h.maxHp * C.help.hp
  h.invulnT = 2
  w.emit({ t: 'pillar', x: h.x, z: h.z, r: 3, color: 0xb8ffb0 })
  w.sfx('cura', h.x, h.z)
  return true
}

/* ------------------------------------------------------------------ quem sai */

/** O jogador saiu de vez: o herói deixa o campo, as obras passam para o grupo e a tropa segue quem ficou. A próxima wave já vem para menos gente. */
export function leaveCrew(w: World, i: number) {
  const s = w.seats[i]
  if (!s || s.gone || crewOf(w) < 2) return
  s.gone = true
  const to = w.seats.findIndex(q => !q.gone)
  w.heroes[i]!.alive = false
  w.heroes[i]!.respawnT = Infinity
  for (const b of w.buildings) if (b.seat === i) { b.seat = to; b.common = true }
  for (const q of w.queue) if ((q.s ?? 0) === i) q.s = to
  for (const u of w.soldiers) if (u.seat === i) { u.seat = to; u.squad = 0; u.target = null }
  for (const l of [w.downed, w.ward, w.fallen]) for (const q of l) if (q.s && (q.s.o ?? 0) === i) q.s.o = to
  const keep = w.seat === i ? to : w.seat
  w.as(i, () => {
    const kit = { ...w.res }
    w.res = { gold: 0, wood: 0, stone: 0, crystals: 0 }
    const n = crewOf(w)
    for (const q of w.seats) if (!q.gone) for (const k of Object.keys(kit) as ResourceKey[]) q.res[k] += Math.floor(kit[k] / n)
  })
  w.focus(keep)
  w.stale = true
}
