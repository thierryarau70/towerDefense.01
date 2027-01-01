import type { World } from '../core/World'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { Building } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { addZone, applyEffect, chainLightning, control, damage, type DamageSource, explode, launch } from './CombatSystem'
import { summon } from './SpecSystem'

/* Cartas de regra e ramos de evolução. Cada função é consultada em um único ponto do combate. */
const list: Actor[] = []
const clamp = (v: number) => Math.max(0, Math.min(1, v))

/** 1 sem exército, 0 com dez soldados ou mais. */
export const lonely = (w: World) => (w.effect('lonely') ? clamp(1 - w.soldiers.reduce((t, s) => t + (s.alive && !s.summoned ? 1 : 0), 0) / 10) : 0)
export const besieged = (w: World) => w.effect('laststand') > 0 && w.castle.hp < w.castle.maxHp * 0.5
export const lastStand = (w: World) => (besieged(w) ? 1 + 0.4 * w.effect('laststand') : 1)
/** Cadência das torres perto do Mestre Engenheiro. */
export const tuned = (w: World, b: Building) => (w.effect('engineer') && w.hero.alive && Math.hypot(b.x - w.hero.x, b.z - w.hero.z) < 14 ? 1 + 0.3 * w.effect('engineer') : 1)

/** Irmandade de Ferro: vale para o herói e para os soldados ao redor dele. */
export function brothers(w: World, a: Actor) {
  const k = w.effect('brotherhood')
  const h = w.hero
  if (!k || !h.alive || Math.hypot(a.x - h.x, a.z - h.z) > 10) return 1
  const n = w.soldiers.reduce((t, s) => t + (s.alive && Math.hypot(s.x - h.x, s.z - h.z) < 10 ? 1 : 0), 0)
  return 1 - Math.min(0.3, 0.03 * n) * Math.min(1.5, 0.5 + 0.5 * k)
}

/** Multiplicador por quem bate: o inimigo enfraquecido por gelo ou veneno, e o último esforço do castelo. */
export function cardTeam(w: World, a: Actor, src: DamageSource) {
  const f = src.from as Unit | null | undefined
  if (f?.kind === 'enemy') {
    let k = 1
    if (w.effect('rime')) {
      if (f.slowT > 0) k *= 0.75
      if (src.melee && a.kind === 'hero') applyEffect(w, f, 'gelo', 1, 1)
    }
    if (w.effect('paralytic') && f.poisonT > 0) k *= 0.75
    return k
  }
  if (f?.kind === 'soldier') {
    if (!src.dot && w.effect('stormhost') && w.rng.chance(0.15)) chainLightning(w, { x: f.x, y: 1.4, z: f.z }, a, 1, src.pure ? 0 : w.hero.stats.dmg * 0.5, { dot: true })
    return lastStand(w)
  }
  return src.hero && !src.dot ? lastStand(w) : 1
}

/** Depois de um acerto do herói. `proc` separa golpe de dano em área. */
export function cardHit(w: World, u: Unit, crit: boolean, proc: number) {
  const h = w.hero
  if (crit && w.effect('skywrath') && proc >= 1) {
    w.emit({ t: 'beam', pts: [u.x + 0.6, 11, u.z, u.x, 0.4, u.z], color: 0x9fd8ff })
    w.hash.query(u.x, u.z, 3, FOE, list)
    for (const a of [...list]) damage(w, a, h.stats.dmg * 0.5, { type: 'raio', hero: true, dot: true })
  }
  if (!u.alive) return
  if (w.effect('embers') && u.burnT > 0 && h.emberCd <= 0) {
    h.emberCd = 2.5
    addZone(w, 'meteoro', u.x, u.z, 3, 0.7, 9, 1.4, 'fogo')
  }
  if (w.effect('deepwinter') && proc >= 1) {
    h.chillN = h.chillId === u.id ? h.chillN + 1 : 1
    h.chillId = u.id
    if (h.chillN >= 5) {
      h.chillN = 0
      control(u, 'freezeT', 1.5)
    }
  }
  if (w.effect('paralytic') && u.poisonT > 0 && !u.boss) {
    u.slowT = Math.max(u.slowT, 2)
    u.slowF = Math.min(u.slowF, 0.8)
  }
}

/** Inimigo eliminado pelo herói. */
export function cardKill(w: World, u: Unit, chained: boolean) {
  const h = w.hero
  const { x, z } = u
  const sc = w.effect('scorch')
  if (sc && w.zones.filter(q => q.kind === 'chamas').length < 14) addZone(w, 'chamas', x, z, 2.4, w.synergies.has('cinzas') ? 6 : 3, 0.5, 0.18 + 0.1 * sc, 'fogo')
  // as explosões não se alimentam: `chain` corta a reação em cadeia
  if (chained) return
  const src = { hero: true, dot: true, chain: true }
  if (w.effect('fireburst') && u.burnT > 0) w.after(0.1, () => explode(w, x, z, 3, h.stats.dmg, 'fogo', src))
  if (w.effect('shards') && u.slowT > 0) w.after(0.1, () => explode(w, x, z, 3.5, h.stats.dmg * 0.8, 'gelo', src))
  if (w.effect('toxic') && u.poisonT > 0) {
    w.emit({ t: 'boom', x, z, r: 4, type: 'veneno' })
    w.hash.query(x, z, 4, FOE, list)
    for (const a of list) if (a !== u) applyEffect(w, a, 'veneno', 2 * w.effect('poison'), h.stats.dmg)
  }
}

/** Soldado que caiu: volta como esqueleto. */
export function cardFallen(w: World, u: Unit) {
  const k = w.effect('undeadarmy')
  if (!k || u.summoned || w.soldiers.reduce((t, s) => t + (s.alive && s.look === 'servo' ? 1 : 0), 0) >= 14) return
  summon(w, 'espadachim', 'servo', 1, u.x, u.z, (12 + 4 * k) * (w.synergies.has('cripta') ? 2 : 1))
}

export function cardTick(w: World, dt: number) {
  const h = w.hero
  h.emberCd -= dt
  const awake = (a: Actor) => !(a as Unit).camp || !!(a as Unit).target
  const wk = w.effect('walker')
  if (wk && (h.walkCd -= dt) <= 0) {
    h.walkCd = 0.2
    const many = w.synergies.has('baluarte') ? 3 : 1
    w.hash.query(h.x, h.z, 16, FOE, list)
    const foes = list.filter(awake).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)).slice(0, many)
    for (const t of foes) {
      const p = w.freeProjectile()
      p.active = true
      p.kind = 'flecha'
      p.team = ALLY
      p.tower = true
      p.dmg = (h.stats.dmg * 0.5 + 12 + w.wave.n * 2) * (0.7 + 0.3 * wk) * (1 + (w.mods.towerDmgPct ?? 0) / 100) * lastStand(w)
      p.speed = 34
      launch(w, p, h.x, w.map.groundHeight(h.x, h.z) + 2.6, h.z, t)
    }
    if (foes.length) {
      h.walkCd = 1.5
      w.sfx('flecha', h.x, h.z)
    }
  }
  const er = w.effect('endlessrain')
  if (er && (h.rainCd -= dt) <= 0) {
    const t = w.hash.nearest(h.x, h.z, 20, FOE, awake)
    h.rainCd = t ? 3 : 0.3
    if (t) addZone(w, 'chuva', t.x, t.z, 4, 3, 0.5, 0.18 + 0.12 * er, 'fisico')
  }
  // o pacto cobra só com inimigos por perto, e nunca mata
  if (w.effect('pact') && h.hp > h.maxHp * 0.1 && w.hash.nearest(h.x, h.z, 30, FOE, awake)) h.hp = Math.max(h.maxHp * 0.1, h.hp - h.maxHp * 0.015 * dt)
  if (w.effect('firespread') && (h.spreadCd -= dt) <= 0) {
    h.spreadCd = 1
    for (const u of w.enemies.filter(e => e.alive && e.burnT > 0.5)) {
      const t = w.hash.nearest(u.x, u.z, 4, FOE, a => a !== u && (a as Unit).burnT <= 0) as Unit | null
      if (!t) continue
      t.burnT = 3
      t.burnDps = Math.max(t.burnDps, u.burnDps)
      w.emit({ t: 'beam', pts: [u.x, 1, u.z, t.x, 1, t.z], color: 0xff8a3a })
    }
  }
}
