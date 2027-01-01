import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { Building } from '../entities/Building'
import type { DamageType } from '../entities/Projectile'
import type { Unit } from '../entities/Unit'
import { addZone, applyEffect, chainLightning, control, damage, type DamageSource, explode, heal, knock, launch } from './CombatSystem'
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
  return 1 - Math.min(0.3, 0.03 * n) * Math.min(2, 0.5 + 0.5 * k)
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

/** Bônus de dano das cartas de posição e ritmo. Eles se somam entre si, em vez de multiplicar. */
export function cardDeals(w: World, u: Unit, skill: boolean) {
  const h = w.hero
  let k = Math.min(0.3, 0.02 * h.crowdN) * w.effect('crowd')
  const st = w.effect('streak')
  if (st) {
    h.streakN = h.streakId === u.id ? Math.min(w.synergies.has('precisao') ? 15 : 10, h.streakN + 1) : 0
    h.streakId = u.id
    k += 0.04 * h.streakN * st
  }
  if (u.hp < u.maxHp * 0.35) k += 0.35 * w.effect('finisher')
  if (u.stunT > 0 || u.freezeT > 0 || u.slowT > 0) k += 0.25 * w.effect('punish')
  if (u.elite) k += 0.35 * w.effect('elitehunter')
  if (h.stillT >= 1.2) k += 0.2 * w.effect('stance')
  if (w.effect('skulls')) k += Math.min(0.4, 0.01 * Math.floor(w.stats.kills / 100))
  if (h.riftT > 0) k += BALANCE.rift.rage.dmg
  if (h.trophyT > 0) k += 0.3 * w.effect('trophy')
  k += Math.min(0.4, h.armor * 0.001) * w.effect('steelwall')
  if (h.crowdN <= 2) k += 0.4 * w.effect('duel')
  if (w.effect('sniper') && Math.hypot(u.x - h.x, u.z - h.z) > 12) k += 0.35 * w.effect('sniper')
  if (skill && h.surgeT > 0) k += 0.08 * h.surgeN * w.effect('surge')
  if (h.hp > h.maxHp * 0.8) k += 0.22 * w.effect('radiance')
  return 1 + k
}

/** Ataque básico começando: o Impulso Arcano se gasta por ataque, não por alvo. */
export function cardSwing(w: World) {
  const k = w.effect('primed')
  return k && w.hero.primed-- > 0 ? 1 + 0.5 * k : 1
}

/** Habilidade lançada. */
export function cardSkill(w: World) {
  const h = w.hero
  h.primed = 3
  h.surgeN = h.surgeT > 0 ? Math.min(5, h.surgeN + 1) : 1
  h.surgeT = 10
}

/** Golpe no herói antes da armadura: 0 quando a Pele de Pedra o anula. */
export function cardTakes(w: World, src: DamageSource) {
  const h = w.hero
  const k = w.effect('stoneskin')
  if (k && !src.dot && ++h.skinN >= 8 - k) {
    h.skinN = 0
    w.sfx('escudo', h.x, h.z)
    return 0
  }
  return h.stillT >= 1.2 ? 1 - 0.12 * w.effect('stance') : 1
}

/** Golpe no herói depois da armadura: parte sai da mana, e a Retaliação responde. */
export function cardSoak(w: World, v: number, src: DamageSource) {
  const h = w.hero
  const m = w.effect('manashield')
  if (m && h.mana > 0) {
    const off = Math.min(v * Math.min(0.9, 0.25 * m), h.mana / 0.3)
    h.mana -= off * 0.3
    v -= off
  }
  const b = w.effect('backlash')
  if (b && !src.dot && src.from && h.backCd <= 0) {
    h.backCd = w.synergies.has('represalia') ? 2.5 : 5
    w.after(0.02, () => {
      if (!h.alive) return
      w.emit({ t: 'ring', x: h.x, z: h.z, r: 5, color: 0xffb060 })
      explode(w, h.x, h.z, 5, h.stats.dmg * (0.6 + 0.5 * b), 'fisico', { hero: true, dot: true })
    })
  }
  return v
}

/** Depois de um acerto do herói. `proc` separa golpe de dano em área. */
export function cardHit(w: World, u: Unit, crit: boolean, proc: number, type: DamageType = 'fisico', skill = false) {
  const h = w.hero
  const sp = w.effect('splinter')
  if (crit && sp && proc >= 1 && !skill) {
    w.hash.query(u.x, u.z, 6, FOE, list)
    for (const a of list.filter(q => q !== u).slice(0, 3)) {
      w.emit({ t: 'beam', pts: [u.x, 1.3, u.z, a.x, 1.3, a.z], color: 0xffe2a0 })
      damage(w, a, h.stats.dmg * (0.3 + 0.25 * sp), { type: 'fisico', from: h, hero: true, dot: true })
    }
  }
  const pr = w.effect('prism')
  if (pr && u.alive && !skill) {
    const k = pr * (w.synergies.has('espectro') ? 2 : 1)
    if (type === 'fogo') applyEffect(w, u, 'fogo', k, h.stats.dmg)
    else if (type === 'gelo') applyEffect(w, u, 'gelo', k, h.stats.dmg)
    else if (type === 'raio' && proc >= 0.7) {
      const t = w.hash.nearest(u.x, u.z, 7, FOE, a => a !== u)
      if (t) chainLightning(w, { x: u.x, y: 1.3, z: u.z }, t, 1, h.stats.dmg * 0.25 * k, { hero: true, dot: true })
    }
  }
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
  if (u.elite || u.boss) h.trophyT = w.synergies.has('colecao') ? 16 : 8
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
  h.trophyT = Math.max(0, h.trophyT - dt)
  h.surgeT = Math.max(0, h.surgeT - dt)
  h.backCd = Math.max(0, h.backCd - dt)
  const pace = Math.hypot(h.vx, h.vz)
  h.stillT = pace < 0.6 && h.dashT <= 0 ? h.stillT + dt : 0
  if ((h.crowdT -= dt) <= 0) {
    h.crowdT = 0.25
    h.crowdN = w.effect('crowd') || w.effect('duel') ? w.hash.query(h.x, h.z, 8, FOE, list) : 0
  }
  const hurt = (r: number, mul: number) => {
    w.hash.query(h.x, h.z, r, FOE, list)
    for (const a of list.slice()) damage(w, a, h.stats.dmg * mul, { type: 'fisico', from: h, hero: true, dot: true })
  }
  const gl = w.effect('gale')
  if (gl && (h.galeD += pace * dt) >= (w.synergies.has('ventania') ? 9 : 14) && w.hash.nearest(h.x, h.z, 4.5, FOE, awake)) {
    h.galeD = 0
    w.emit({ t: 'ring', x: h.x, z: h.z, r: 4.5, color: 0xdff6ff })
    w.emit({ t: 'dust', x: h.x, z: h.z, n: 8 })
    hurt(4.5, 0.5 + 0.4 * gl)
  }
  const bl = w.effect('blades')
  if (bl && (h.bladeCd -= dt) <= 0) {
    const on = !!w.hash.nearest(h.x, h.z, 3.4, FOE, awake)
    h.bladeCd = on ? (w.synergies.has('tornado') ? 0.36 : 0.5) : 0.1
    if (on) {
      w.emit({ t: 'swing', x: h.x, z: h.z, rot: w.time * 5, r: 3.4, arc: Math.PI * 2, color: 0xdfe8f2, big: false })
      hurt(3.4, 0.12 + 0.13 * bl)
    }
  }
  const vx = w.effect('vortex')
  if (vx && (h.vortexCd -= dt) <= 0) {
    const t = w.hash.nearest(h.x, h.z, 13, FOE, awake)
    h.vortexCd = t ? 9 : 0.3
    if (t) {
      const { x, z } = t
      const r = w.synergies.has('buraco') ? 7.2 : 4.5
      w.emit({ t: 'ring', x, z, r: 8, color: 0xa070ff })
      w.emit({ t: 'pillar', x, z, r: 1.6, color: 0xa070ff })
      w.hash.query(x, z, 8, FOE, list)
      // empurrar a partir do lado oposto é puxar para o centro
      for (const a of list) knock(a, a.x * 2 - x, a.z * 2 - z, Math.min(14, 4 + Math.hypot(a.x - x, a.z - z) * 1.6))
      w.after(0.55, () => explode(w, x, z, r, h.stats.dmg * (1 + 0.8 * vx), 'arcano', { hero: true, dot: true }))
    }
  }
  const pl = w.effect('pillars')
  if (pl && (h.pillarCd -= dt) <= 0) {
    w.hash.query(h.x, h.z, 12, FOE, list)
    const foes = list.filter(awake).slice(0, 3)
    h.pillarCd = foes.length ? 6 : 0.3
    for (const a of foes) {
      w.emit({ t: 'pillar', x: a.x, z: a.z, r: 1.8, color: 0xffeaa0 })
      explode(w, a.x, a.z, 2.2, h.stats.dmg * (0.5 + 0.5 * pl), 'sagrado', { hero: true, dot: true })
    }
    if (foes.length) heal(w, h, h.maxHp * 0.02)
  }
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
      p.dmg = (h.stats.dmg * 0.5 + 12 + w.level * 2) * (0.7 + 0.3 * wk) * (1 + (w.mods.towerDmgPct ?? 0) / 100) * lastStand(w)
      p.speed = 34
      launch(w, p, h.x, w.map.groundHeight(h.x, h.z) + 2.6, h.z, t)
    }
    if (foes.length) {
      h.walkCd = 1.5
      w.sfx('besta', h.x, h.z)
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
