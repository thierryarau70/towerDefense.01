import { heroNear } from './CrewSystem'
import type { World } from '../core/World'
import { CAPTAIN, captainCap, LEGEND, LEGEND_CAP, RANKS, soldierName, soldierTrait, TRAITS, type SoldierData, type TraitDef } from '../data/army'
import { BALANCE } from '../data/balance'
import { ENEMIES, BOSSES } from '../data/enemies'
import { TROOPS } from '../data/troops'
import type { BossId, EnemyId, TroopId } from '../data/types'
import type { Actor } from '../entities/Actor'
import { applySoldierStats } from '../entities/Soldier'
import type { Unit } from '../entities/Unit'

import { fortArmyDmg, moraleFloor } from './FortressSystem'

const A = BALANCE.army

export const packSoldier = (u: Unit): SoldierData => ({
  d: u.def as TroopId, l: u.level, xp: Math.round(u.xp * 100) / 100, i: u.sid, w: u.waves, k: u.kills, b: u.bossKills, r: u.rank,
  ...(u.name ? { n: u.name } : {}), ...(u.trait ? { t: u.trait } : {}), ...(u.fav ? { f: true } : {}), ...(u.squad ? { q: u.squad } : {}), ...(u.duty !== 'linha' ? { du: u.duty } : {}), ...(u.seat ? { o: u.seat } : {}),
})

/** Devolve o mesmo soldado a campo: número, patente, nome e história continuam. */
export function unpackSoldier(w: World, s: SoldierData, x: number, z: number): Unit {
  const u = w.as(s.o ?? 0, () => w.addSoldier(s.d, x, z, 1, s.i))
  Object.assign(u, { level: s.l, xp: s.xp, waves: s.w, kills: s.k, bossKills: s.b, rank: s.r, name: s.n ?? '', trait: s.t ?? null, fav: !!s.f, squad: s.q ?? 0, duty: s.du ?? 'linha' })
  applySoldierStats(u, w.armyOf(u))
  u.hp = u.maxHp
  return u
}

export const displayName = (w: World, s: { name?: string; n?: string; sid?: number; i?: number }) => s.name || s.n || soldierName(w.opts.seed, s.sid ?? s.i ?? 0)
const leaders = (w: World) => w.soldiers.filter(u => u.alive && !u.summoned && u.rank >= CAPTAIN)
const roster = (w: World) => w.soldiers.filter(u => u.alive && !u.summoned)

/** Próxima patente e o que falta para ela. Serve à regra e à tela. */
export function nextRank(w: World, u: Unit): { rank: number; waves: number; kills: number; full: boolean } | null {
  const r = RANKS[u.rank + 1]
  if (!r) return null
  const l = leaders(w)
  const full = u.rank + 1 === CAPTAIN ? l.length >= captainCap(roster(w).length) : u.rank + 1 === LEGEND ? l.filter(x => x.rank === LEGEND).length >= LEGEND_CAP : false
  return { rank: u.rank + 1, waves: Math.max(0, r.waves - u.waves), kills: Math.max(0, r.kills - (u.kills + u.bossKills * 10)), full }
}

function promote(w: World, u: Unit, quiet = false) {
  u.rank++
  if (u.rank === CAPTAIN) {
    u.name ||= soldierName(w.opts.seed, u.sid)
    u.trait ??= soldierTrait(w.opts.seed, u.sid)
  }
  applySoldierStats(u, w.armyOf(u))
  u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.5)
  w.emit({ t: 'ring', x: u.x, z: u.z, r: 2.2, color: 0xffd76a })
  w.stats.promotions++
  if (quiet || u.rank < CAPTAIN) return
  w.emit({ t: 'pillar', x: u.x, z: u.z, r: 1.4, color: 0xffd76a })
  w.sfx('promocao', u.x, u.z)
  w.notice(u.rank === CAPTAIN ? `${u.name} agora é capitão: ${TRAITS[u.trait!].name}` : `${u.name} virou lenda viva`, 'epico', RANKS[u.rank]!.icon)
}

/** Fim de wave: conta a sobrevivência e promove quem pode. */
export function waveSurvived(w: World) {
  let n = 0
  const list = roster(w).sort((a, b) => b.kills + b.bossKills * 10 - a.kills - a.bossKills * 10 || a.sid - b.sid)
  for (const u of list) u.waves++
  for (const u of list) {
    const q = nextRank(w, u)
    if (!q || q.waves || q.kills || q.full) continue
    promote(w, u)
    if (u.rank < CAPTAIN) n++
  }
  if (n) {
    w.notice(n === 1 ? 'Um soldado subiu de patente' : `${n} soldados subiram de patente`, 'bom', 'medal')
    w.sfx('promocao')
  }
  addMorale(w, 6)
  // com hospital, quem ainda está no chão é recolhido depois da batalha
  for (const q of w.downed.splice(0)) if (!admit(w, q.s)) bury(w, q.s, q.by)
}

/* ------------------------------------------------------------ feridos, hospital e memorial */

const beds = (w: World) => (w.bestLevel('hospital') ? 2 + w.sumLevels('hospital') * 2 : 0)
function admit(w: World, s: SoldierData) {
  if (w.ward.length >= beds(w)) return false
  w.ward.push({ s, t: A.wardTime / (1 + 0.15 * w.bestLevel('hospital')) })
  return true
}

const nameOf = (a: Actor | null | undefined) => (a?.kind === 'enemy' ? ENEMIES[(a as Unit).def as EnemyId]?.name ?? BOSSES[(a as Unit).def as BossId]?.name ?? 'inimigo' : 'inimigo')

/** Soldado zerou a vida. Quem tem patente cai ferido; recrutas seguem para a lista da Ressurreição. */
export function soldierDown(w: World, u: Unit, by: Actor | null | undefined) {
  if (u.summoned) return
  const s = packSoldier(u)
  w.stats.losses++
  addMorale(w, u.rank >= CAPTAIN ? -8 : -0.8)
  if (u.rank >= CAPTAIN) {
    w.notice(`${displayName(w, u)} caiu!`, 'ruim', 'broken-shield')
    succeed(w, u)
  }
  if (u.rank >= 1 || beds(w) > w.ward.length) w.downed.push({ s, x: u.x, z: u.z, t: A.downTime, help: 0, by: nameOf(by) })
  else w.fallen.push({ def: s.d, level: s.l, t: 25, s, by: nameOf(by) })
}

/** O posto não fica vago: o melhor elite do esquadrão assume na hora. */
function succeed(w: World, old: Unit) {
  const c = roster(w).filter(u => u !== old && u.rank === CAPTAIN - 1).sort((a, b) => Number(b.squad === old.squad) - Number(a.squad === old.squad) || b.kills - a.kills || a.sid - b.sid)[0]
  if (!c || leaders(w).filter(u => u !== old).length >= captainCap(roster(w).length)) return
  c.squad = old.squad
  promote(w, c, true)
  w.sfx('promocao', c.x, c.z)
  w.notice(`${displayName(w, c)} assume o comando`, 'epico', 'flying-flag')
}

/** Sem volta: patente de veterano em diante entra no memorial. */
export function bury(w: World, s: SoldierData, by: string) {
  if (s.r < 2) return
  w.memorial.unshift({ n: displayName(w, s), d: s.d, r: s.r, w: s.w, k: s.k, b: s.b, wave: w.wave.n, by })
  w.memorial.length = Math.min(w.memorial.length, 30)
}

/** Devolve até `n` caídos, feridos primeiro. Cada um sai da lista em que estava. */
export function reviveFallen(w: World, n: number): SoldierData[] {
  const out: SoldierData[] = []
  while (out.length < n && w.downed.length) out.push(w.downed.pop()!.s)
  while (out.length < n && w.fallen.length) {
    const f = w.fallen.pop()!
    out.push(f.s ?? { d: f.def, l: f.level, xp: 0, i: w.nextSid++, w: 0, k: 0, b: 0, r: 0 })
  }
  return out
}

export function updateVeterans(w: World, dt: number) {
  w.morale += Math.sign(A.morale.rest - w.morale) * Math.min(Math.abs(A.morale.rest - w.morale), A.morale.drift * dt)
  for (let i = w.fallen.length - 1; i >= 0; i--) {
    const f = w.fallen[i]!
    if ((f.t -= dt) > 0) continue
    w.fallen.splice(i, 1)
    if (f.s) bury(w, f.s, f.by ?? 'inimigo')
  }
  for (let i = w.downed.length - 1; i >= 0; i--) {
    const q = w.downed[i]!
    q.t -= dt
    const near = heroNear(w, q.x, q.z, A.rescueRadius)
      || w.soldiers.some(u => u.alive && (u.ai === 'healer' || u.duty === 'resgate') && Math.hypot(u.x - q.x, u.z - q.z) < A.rescueRadius)
    q.help = near ? q.help + dt : Math.max(0, q.help - dt)
    if (q.help >= A.rescueTime) {
      w.downed.splice(i, 1)
      const u = unpackSoldier(w, q.s, q.x, q.z)
      u.hp = u.maxHp * 0.4
      w.stats.rescued++
      w.emit({ t: 'pillar', x: u.x, z: u.z, r: 1, color: 0xb8ffb0 })
      w.sfx('cura', u.x, u.z)
      if (q.s.r >= 2) w.notice(`${displayName(w, q.s)} está de pé`, 'bom', 'healing')
    } else if (q.t <= 0) {
      w.downed.splice(i, 1)
      if (!admit(w, q.s)) w.fallen.push({ def: q.s.d, level: q.s.l, t: 20, s: q.s, by: q.by })
    }
  }
  for (let i = w.ward.length - 1; i >= 0; i--) {
    const q = w.ward[i]!
    q.t -= dt
    if (q.t > 0) continue
    w.ward.splice(i, 1)
    const b = w.buildings.find(x => x.type === 'hospital' && x.ready) ?? w.castle
    const u = unpackSoldier(w, q.s, b.x, b.z + b.hd + 1.5)
    u.hp = u.maxHp * 0.8
  }
  // auras: vale só a melhor de cada tipo, então juntar capitães não empilha
  if ((w.auraT -= dt) > 0) return
  w.auraT = 0.5
  const caps = leaders(w).filter(c => c.trait)
  for (const u of w.soldiers) {
    u.aura = null
    if (!caps.length || u.summoned) continue
    const m = { dmg: 0, armor: 0, speed: 0, regen: 0, bossDmg: 0, xp: 0, nightDmg: 0, dodge: 0 }
    let any = false
    for (const c of caps) {
      if ((c.squad !== u.squad && c !== u) || Math.hypot(c.x - u.x, c.z - u.z) > A.auraRadius) continue
      any = true
      const t: TraitDef = TRAITS[c.trait!]
      const k = c.rank === LEGEND ? 1.5 : 1
      for (const key of ['dmg', 'armor', 'speed', 'regen', 'bossDmg', 'xp', 'nightDmg'] as const) m[key] = Math.max(m[key], (t[key] ?? 0) * k)
      if (c.trait === 'sortudo') m.dodge = Math.max(m.dodge, 0.06 * k)
    }
    if (any) {
      u.aura = m
      if (m.regen && u.alive) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * m.regen * 0.5)
    }
  }
}

/* ------------------------------------------------------------ moral */

export function addMorale(w: World, v: number) {
  w.morale = Math.max(moraleFloor(w), Math.min(100, w.morale + v))
}
/** De 0,85 (abatido) a 1,1 (inspirado); 60 é neutro. */
export const moraleK = (w: World) => 1 + (w.morale - A.morale.rest) / 400
export const moraleName = (v: number) => (v >= 85 ? 'Inspirado' : v >= 50 ? 'Firme' : v >= 25 ? 'Abalado' : 'Abatido')

/** Dano causado por um soldado: moral e aura. */
export function soldierDeals(w: World, u: Unit, boss: boolean) {
  const a = u.aura
  return moraleK(w) * fortArmyDmg(w) * (1 + (a ? a.dmg + (boss ? a.bossDmg : 0) + (w.night ? a.nightDmg : 0) : 0))
}
/** Dano que chega a ele; zero quando a sorte desvia. */
export function soldierTakes(w: World, u: Unit, direct: boolean) {
  const a = u.aura
  if (direct && a?.dodge && w.rng.chance(a.dodge)) return 0
  return (1 - (a?.armor ?? 0)) * (u.duty === 'guarda' ? 0.85 : 1)
}

export const popOf = (d: TroopId) => TROOPS[d].pop
