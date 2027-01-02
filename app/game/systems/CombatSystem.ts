import { evoHurt } from './EvolutionSystem'
import { landDeath } from './TerritorySystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { TROOPS } from '../data/troops'
import type { TroopId } from '../data/types'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { Building } from '../entities/Building'
import type { DamageType, Projectile } from '../entities/Projectile'
import { applySoldierStats } from '../entities/Soldier'
import type { Unit } from '../entities/Unit'
import { barLife, bossTaken, endure, hitPart, hitPoise } from '../entities/Boss'
import { breakPart } from './BossSystem'
import { furyShare } from './FurySystem'
import { modDealt, modTaken } from './BossModSystem'
import { wrapAngle } from '../core/math'
import { pointToActor } from './CollisionSystem'
import { dropLoot } from './LootSystem'
import { gainXp } from './ProgressionSystem'
import { NIGHT } from '../data/daynight'
import { guardHit, perfectDodge } from './GuardSystem'
import { besieged, brothers, cardDeals, cardFallen, cardHit, cardKill, cardSoak, cardTakes, cardTeam, lonely } from './CardSystem'
import { auraCut, cometFreeze, pierceGain, rained, spared, specArmy, specDeals, specHit, specKill, specLanding, specTakes, trapped } from './SpecSystem'
import { orderOf } from './SquadSystem'
import { academyXp, onBuildingLost } from './FortressSystem'
import { addMorale, soldierDeals, soldierDown, soldierTakes } from './VeteranSystem'
import { eraTaken, markDown } from './EraSystem'
import { endRun, heroFell } from './ModeSystem'
import { tally } from './ReportSystem'
import { bleed, react, steam } from './ReactionSystem'
import { castleHeld, drillOf, formationCap, formationTaken, watchOf } from './PhalanxSystem'

export interface DamageSource {
  type: DamageType
  /** ator que causou o dano (para retaliação, espinhos, roubo de vida) */
  from?: Actor | null
  hero?: boolean
  tower?: boolean
  /** disparo do castelo ou de torre que veio com ele, que não abre a formação da horda */
  keep?: boolean
  skill?: boolean
  crit?: boolean
  pure?: boolean
  siege?: number
  melee?: boolean
  dot?: boolean
  /** dano de uma reação elemental: não provoca outra */
  chain?: boolean
  /** origem do golpe, usada pela defesa frontal dos escudeiros */
  ox?: number
  oz?: number
}

export interface Zone {
  kind: 'chuva' | 'armadilha' | 'gelo' | 'meteoro' | 'chamas' | 'luz'
  x: number
  z: number
  r: number
  t: number
  total: number
  tick: number
  every: number
  dmg: number
  type: DamageType
  id: number
  /** jogador que lançou */
  seat: number
}

export function addZone(w: World, kind: Zone['kind'], x: number, z: number, r: number, t: number, every: number, dmg: number, type: DamageType) {
  w.zones.push({ kind, x, z, r, t, total: t, tick: every, every, dmg, type, id: w.serial.next++, seat: w.seat })
}

const tmp: Actor[] = []
const tmp2: Actor[] = []

/** O mínimo que um golpe de chefe tira do herói: cresce com a fúria e com as barras de vida, que medem a força dele. */
function biteOf(w: World, u: Unit, v: number, open: number) {
  const h = w.hero
  const P = BALANCE.boss.peril
  const n = Math.min(P.bite.length, u.boss!.bars - 1)
  const share = Math.max(BALANCE.boss.bite * furyShare(w), n ? Math.min(BALANCE.boss.late.share, P.bite[n - 1]! * u.boss!.late.bite) : 0)
  const bite = h.maxHp * share * (Math.max(v, n ? open * P.cards : 0) / u.dmg)
  if (!n || bite <= 0) return bite
  // vários golpes juntos não somam uma morte certa
  const cap = h.maxHp * P.burst
  h.bitten = Math.max(0, h.bitten - ((w.time - h.bitT) / P.window) * cap)
  h.bitT = w.time
  const real = Math.min(bite, cap - h.bitten)
  h.bitten += real
  return real
}

export function damage(w: World, a: Actor, amount: number, src: DamageSource): number {
  if (!a.alive || amount <= 0) return 0
  // as cartas e os atributos que contam são os de quem bate, quando o alvo é inimigo, e os do dono, quando o alvo é aliado
  const seat = a.team === ALLY ? a.seat : src.from?.team === ALLY ? src.from.seat : w.seat
  if (seat !== w.seat) return w.as(seat, () => damage(w, a, amount, src))
  if (w.godMode && (a === w.castle || a.kind === 'hero')) return 0
  let v = amount
  /** golpe no herói antes das cartas que o reduzem */
  let open = 0
  // quem fere a base de longe fica marcado: o exército faz uma investida contra ele
  if (a.team === ALLY && src.from?.kind === 'enemy' && (src.from as Unit).projectile) (src.from as Unit).hotAt = w.time
  if (w.night) {
    if (src.from?.kind === 'enemy') v *= NIGHT.foeDmg * (w.event?.id === 'lua' ? 1.2 : w.event?.id === 'eclipse' && w.event.n ? BALANCE.choices.darkDmg : 1)
    else if (a.team === FOE && (src.type === 'fogo' || src.type === 'sagrado')) v *= NIGHT.holyFire
  }
  if (src.from?.kind === 'soldier') v *= soldierDeals(w, src.from as Unit, !!(a as Unit).boss) * specArmy(w, src.from as Unit) * ((a as Unit).boss ? 1 : drillOf(w, src.from as Unit).dmg)
  v *= cardTeam(w, a, src)
  if (w.event?.id === 'nevoeiro' && src.from?.kind === 'soldier') v *= 1.25

  if (a.kind === 'hero') {
    const h = w.hero
    if (h.invulnT > 0) {
      perfectDodge(w, src)
      return 0
    }
    if (src.from?.kind === 'enemy') v *= (src.from as Unit).sting
    v *= guardHit(w, v, src)
    if (v <= 0) return 0
    h.lastHitT = 0
    open = v
    if (h.cls === 'guerreiro') {
      const n = w.hash.query(h.x, h.z, 6, FOE, tmp2)
      v *= 1 - Math.min(0.3, Math.floor(n / 3) * 0.1)
    }
    if (h.buffT > 0 && h.cls === 'paladino') v *= 0.8
    v *= specTakes(w) * brothers(w, h) * (1 - 0.3 * lonely(w)) * cardTakes(w, src)
    if (v <= 0) return 0
    if (!src.dot && src.from) evoHurt(w)
    if (h.hp < h.maxHp * 0.35) v *= 1 - 0.3 * Math.min(2.5, w.effect('guard'))
  } else if (a.kind === 'soldier') {
    if (w.hero.alive && w.hero.cls === 'paladino') {
      const dx = a.x - w.hero.x
      const dz = a.z - w.hero.z
      if (dx * dx + dz * dz < 144) v *= auraCut(w)
    }
    const o = orderOf(w, a as Unit)
    if (o.formation === 'parede' && o.command !== 'atacar') v *= 0.75
    v *= soldierTakes(w, a as Unit, !src.dot) * brothers(w, a) / drillOf(w, a as Unit).hp
    if (v <= 0) return 0
  } else if (a.kind === 'building') {
    v *= (src.siege ?? 1) / watchOf(w, a as Building).hp
    if (a === w.castle) v *= castleHeld(w)
    if (a === w.castle && besieged(w)) v *= 1 - 0.3 * Math.min(2.5, w.most(() => w.effect('laststand')))
    if ((a as Building).def.walkable) v *= 0.2
  } else {
    const u = a as Unit
    if (u.ai === 'shield' && !src.dot && !src.pure && src.ox !== undefined && u.stunT <= 0 && u.freezeT <= 0) {
      const ang = Math.atan2(src.ox - u.x, src.oz! - u.z)
      if (Math.abs(wrapAngle(ang - u.rot)) < 1.05) {
        v *= 1 - BALANCE.combat.shieldFrontReduction
        w.sfx('escudo', u.x, u.z)
      }
    }
    if (u.camp && !u.target && src.from) u.target = src.from
    if (u.boss) v *= bossTaken(u.boss) * modTaken(u) * (src.from?.kind === 'soldier' ? BALANCE.boss.troops : 1)
    if (u.boss && u.boss.wardT > 0 && u.boss.mode === 'livre' && !src.dot) {
      const ox = src.ox ?? src.from?.x
      const W = BALANCE.boss.ward
      if (ox !== undefined && Math.abs(wrapAngle(Math.atan2(ox - u.x, (src.oz ?? src.from!.z) - u.z) - u.rot)) < W.arc) {
        v *= W.front
        w.sfx('escudo', u.x, u.z)
      }
    }
    if (u.tough > 1 && (src.tower || src.from?.kind === 'soldier')) v *= u.tough
    v *= react(w, u, v, src) * (u.markT > 0 ? 1.2 : 1) * eraTaken(u) * formationTaken(w, u, src)
    if (!u.alive) return 0
    if (src.crit && src.hero && u.slowT > 0 && w.synergies.has('estilhaco')) v *= 1.5
  }

  const foeBoss = a.kind === 'hero' && !src.dot && src.from?.kind === 'enemy' && (src.from as Unit).boss ? src.from as Unit : null
  // chefe enfurecido, ou com várias barras, fere de verdade mesmo quem tem muita armadura
  const bite = foeBoss ? biteOf(w, foeBoss, v, open) : 0
  if (!src.pure) v = (v * BALANCE.combat.armorK) / (BALANCE.combat.armorK + Math.max(0, a.armor))
  v = Math.max(v, bite)
  if (a.kind === 'enemy') v = Math.min(v, formationCap(w, a as Unit, src))
  if (a.kind === 'hero') v = cardSoak(w, v, src)
  if (a.shield > 0) {
    // contra chefe à altura de um herói forte o escudo ajuda, mas não apaga o golpe
    const s = Math.min(a.shield, foeBoss && foeBoss.boss!.bars > 1 ? v * BALANCE.boss.peril.shield : v)
    a.shield -= s
    v -= s
    if (a.shield <= 0.01 && a.kind === 'hero' && w.synergies.has('bastiao')) {
      explode(w, a.x, a.z, 5, w.hero.stats.dmg * 1.5, 'sagrado', { hero: true })
    }
    if (v <= 0) {
      a.flash = Math.max(a.flash, 0.4)
      return 0
    }
  }
  if (a.kind === 'enemy' && (a as Unit).boss && (v = endure(a as Unit, v)) <= 0) return 0
  if (v >= a.hp && spared(w, a)) v = Math.max(0, a.hp - 1)
  w.probe?.(a, Math.min(v, a.hp), src)
  tally(w, a, Math.min(v, a.hp), src)
  a.hp -= v
  a.flash = 1
  if (a.kind !== 'building' && !src.dot) {
    // reação visual: o corpo cede para o lado oposto ao golpe; crítico segura a pose por um instante
    const ox = src.ox ?? src.from?.x
    const oz = src.oz ?? src.from?.z
    if (ox !== undefined && oz !== undefined) {
      a.hitDir = Math.atan2(a.x - ox, a.z - oz)
      a.hitT = 0.18
    }
    if (src.crit || src.skill) {
      a.stopT = 0.06
      if (src.hero) w.hero.stopT = 0.05
    }
  }
  const y = a.kind === 'building' ? (a as Building).def.height * 0.6 : 2 * ((a as Unit).scale || 1)
  if (a.team === FOE || a.kind === 'hero') w.emit({ t: 'dmg', x: a.x, y, z: a.z, v, crit: !!src.crit, type: src.type, team: a.team, hero: !!src.hero })
  if (src.hero && a.team === FOE) {
    w.stats.damage += v
    if (src.crit) w.sfx('critico', a.x, a.z)
  }
  const u0 = a as Unit
  const foe = a.kind === 'enemy' ? u0.boss : null
  const by = a.kind === 'enemy' ? null : src.from as Unit | null | undefined
  if (by?.boss && by.alive && !src.dot) modDealt(w, by, v)
  if (foe && a.hp > 0) hitPoise(foe, v * (u0.flying && !src.dot ? BALANCE.boss.wings : 1), !!src.hero)
  if (foe?.def.parts && a.hp > 0 && !src.dot) {
    const ox = src.ox ?? src.from?.x
    const oz = src.oz ?? src.from?.z
    const broke = ox !== undefined && oz !== undefined && hitPart(u0, v, ox, oz, !!src.hero)
    if (broke) breakPart(w, u0, broke)
  }

  if (src.melee && src.from?.alive && a.kind !== 'enemy') {
    const thorns = a.kind === 'hero' ? w.effect('thorns') * 0.25 : a.kind === 'building' && (a as Building).type === 'barricada' ? 0.35 : 0
    if (thorns > 0) damage(w, src.from, amount * thorns, { type: 'fisico', pure: true, dot: true, hero: a.kind === 'hero' })
  }
  if (a.hp <= 0) kill(w, a, src)
  return v
}

export function kill(w: World, a: Actor, src: DamageSource) {
  if (!a.alive) return
  a.hp = 0
  a.alive = false
  if (a.kind === 'hero') {
    onHeroDeath(w)
  } else if (a.kind === 'building') {
    const b = a as Building
    w.emit({ t: 'collapse', b })
    w.sfx('destruir', b.x, b.z)
    w.emit({ t: 'shake', v: b.type === 'castelo' ? 1.2 : 0.35 })
    if (b === w.castle) {
      endRun(w, false, 'castelo')
      return
    }
    w.removeBuilding(b)
    onBuildingLost(w, b)
    w.recalc()
    if (b.type !== 'muralha' && b.type !== 'barricada' && b.type !== 'espinhos') w.notice(`${b.def.name} destruída!`, 'ruim', b.def.icon)
  } else if (a.kind === 'soldier') {
    const u = a as Unit
    w.emit({ t: 'death', unit: u })
    w.sfx('morte', u.x, u.z)
    soldierDown(w, u, src.from)
    cardFallen(w, u)
  } else {
    onEnemyKilled(w, a as Unit, src)
  }
}

function onHeroDeath(w: World) {
  const h = w.hero
  if (w.effect('secondwind') && h.secondCd <= 0) {
    h.alive = true
    h.hp = h.maxHp * 0.5
    h.secondCd = 120
    h.invulnT = 2
    w.emit({ t: 'pillar', x: h.x, z: h.z, r: 3, color: 0xffe08a })
    w.sfx('cura')
    w.notice('Segundo Fôlego!', 'epico', 'angel-wings')
    return
  }
  const B = BALANCE.hero
  h.deaths++
  if (heroFell(w)) w.sfx('heroi_morte')
  const temple = w.bestLevel('templo')
  const phoenix = w.effect('phoenix') > 0
  h.respawnTotal = h.respawnT = Math.min(B.respawnMax, B.respawnBase + B.respawnPerDeath * (h.deaths - 1)) * (1 - temple * 0.08) * (phoenix ? 0.5 : 1)
  if (phoenix) {
    w.emit({ t: 'pillar', x: h.x, z: h.z, r: 5, color: 0xff8a3a })
    explode(w, h.x, h.z, 9, h.stats.dmg * 6, 'fogo', { hero: true, dot: true }, true)
  }
  h.shield = 0
  h.dashT = h.dodgeT = 0
  h.windup = -1
  w.sfx('heroi_morte')
  w.emit({ t: 'shake', v: 0.6 })
  w.notice('O herói tombou. A fortaleza resiste!', 'ruim', 'broken-shield')
}

function onEnemyKilled(w: World, u: Unit, src: DamageSource) {
  w.stats.kills++
  w.slain[u.def] = (w.slain[u.def] ?? 0) + 1
  addMorale(w, u.boss ? 15 : u.elite ? 1 : 0.12)
  if (src.from?.kind === 'soldier') {
    const s = src.from as Unit
    if (u.boss) s.bossKills++
    else s.kills++
  }
  w.emit({ t: 'death', unit: u })
  w.sfx('morte', u.x, u.z)
  landDeath(w, u, src.type)
  markDown(w, u, src.type)
  const k = src.tower && !src.hero ? BALANCE.economy.towerXpRatio : 1
  w.each(() => gainXp(w, u.xpValue * k * (w.night ? NIGHT.loot : 1)))
  dropLoot(w, u)
  if (src.hero && w.hero.alive) {
    specKill(w, u, !!src.skill, !!src.chain)
    cardKill(w, u, !!src.chain)
    const reap = w.effect('reap')
    if (reap) {
      heal(w, w.hero, w.hero.maxHp * 0.02 * reap, false)
      w.hero.mana = Math.min(w.hero.stats.mana, w.hero.mana + 3 * reap)
    }
    if (w.effect('rush')) w.hero.rushT = 3
  }
  // experiência para quem deu o golpe e para os soldados ao redor
  const n = w.hash.query(u.x, u.z, 9, ALLY, tmp)
  for (let i = 0; i < n; i++) {
    const s = tmp[i]!
    if (s.kind === 'soldier') gainSoldierXp(w, s as Unit, (u.xpValue * (s === src.from ? 1 : 0.5)) | 0)
  }
  const ex = w.effect('explode')
  if (ex && src.hero && !src.dot) {
    const fire = w.synergies.has('incendio')
    const r = (2.6 + ex * 0.6) * (fire ? 1.7 : 1)
    const x = u.x
    const z = u.z
    w.after(0.08, () => explode(w, x, z, r, w.hero.stats.dmg * (0.45 + 0.3 * ex), fire ? 'fogo' : 'fisico', { hero: true, dot: true }, fire, w.synergies.has('praga')))
  }
}

export function gainSoldierXp(w: World, s: Unit, v: number) {
  if (s.summoned || s.level >= BALANCE.army.maxLevel) return
  s.xp += v * (1 + (s.aura?.xp ?? 0)) * academyXp(w)
  const need = BALANCE.army.xpPerLevel(s.level)
  if (s.xp >= need) {
    s.xp -= need
    s.level++
    applySoldierStats(s, w.armyOf(s))
    s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.4)
    w.emit({ t: 'ring', x: s.x, z: s.z, r: 1.8, color: 0xffd76a })
  }
}

export function heal(w: World, a: Actor, v: number, show = true): void {
  if (!a.alive) return
  if (a.kind === 'hero' && a.seat !== w.seat) return w.as(a.seat, () => heal(w, a, v, show))
  const z = a.kind === 'hero' ? w.effect('zeal') : 0
  if (z) {
    const cap = a.maxHp * 0.2 * z * (w.synergies.has('sangue_santo') ? 2 : 1)
    if (a.shield < cap) a.shield = Math.min(cap, a.shield + Math.max(0, v - (a.maxHp - a.hp)))
  }
  // barra perdida por um chefe não volta
  const boss = a.kind === 'enemy' ? (a as Unit).boss : null
  const top = boss ? barLife(a as Unit) * boss.bar : a.maxHp
  if (a.hp >= top) return
  const real = Math.min(v, top - a.hp)
  a.hp += real
  if (show && real >= 1) w.emit({ t: 'heal', x: a.x, z: a.z, v: real })
}

export function applyEffect(w: World, a: Actor, type: DamageType, power: number, base: number) {
  if (a.kind !== 'enemy') {
    if (type === 'fogo' && a.kind !== 'building') {
      const u = a as Unit
      if (a.kind === 'soldier') {
        u.burnT = 2
        u.burnDps = Math.max(u.burnDps, base * 0.12)
      }
    }
    return
  }
  const u = a as Unit
  u.seat = w.seat
  const bossK = u.boss ? 0.45 : 1
  switch (type) {
    case 'fogo':
      u.burnT = 3
      u.burnDps = Math.max(u.burnDps, base * 0.28 * power)
      break
    case 'gelo':
      u.slowT = Math.max(u.slowT, 2)
      u.slowF = Math.min(u.slowT > 0 ? u.slowF : 1, 1 - Math.min(0.65, 0.35 + 0.08 * power) * bossK)
      break
    case 'veneno':
      u.poisonT = 5
      u.poisonDps = Math.min(u.poisonDps + base * 0.16 * power, base * 1.6 * power)
      break
    case 'raio':
      if (!u.boss) u.stunT = Math.max(u.stunT, 0.25)
      break
  }
}

/** Atordoa ou congela. Chefes sofrem uma fração, menor a cada repetição seguida, e perdem postura. */
export function control(u: Unit, kind: 'stunT' | 'freezeT', time: number) {
  const s = u.boss
  if (!s) {
    u[kind] = Math.max(u[kind], time)
    return
  }
  if (s.mode === 'quebrado' || s.mode === 'transicao' || u.stunT > 0 || u.freezeT > 0) return
  const B = BALANCE.boss
  u[kind] = time * B.control * B.controlSteps[Math.min(s.ctrl, B.controlSteps.length - 1)]!
  s.ctrl++
  s.ctrlT = B.controlReset
  s.poise -= s.poiseMax * 0.06
  s.calm = 0
}

export function knock(a: Actor, fx: number, fz: number, force: number) {
  if (a.kind === 'building' || a.kind === 'hero') return
  const u = a as Unit
  const m = u.boss ? 0 : u.radius > 1 ? 0.25 : 1
  const dx = u.x - fx
  const dz = u.z - fz
  const d = Math.sqrt(dx * dx + dz * dz) || 1
  u.kx += (dx / d) * force * m
  u.kz += (dz / d) * force * m
}

/** Explosão contra inimigos do jogador. */
export function explode(w: World, x: number, z: number, r: number, dmg: number, type: DamageType, src: Omit<DamageSource, 'type'>, burn = false, plague = false) {
  w.emit({ t: 'boom', x, z, r, type })
  w.sfx('explosao', x, z)
  const list: Actor[] = []
  w.hash.query(x, z, r, FOE, list)
  for (const a of list) {
    damage(w, a, dmg, { type, ...src })
    knock(a, x, z, 5)
    if (burn || type === 'fogo') applyEffect(w, a, 'fogo', 1, dmg)
    if (type === 'gelo') applyEffect(w, a, 'gelo', 2, dmg)
    if (plague) applyEffect(w, a, 'veneno', 1, dmg)
  }
}

/** Raio que salta entre inimigos. */
export function chainLightning(w: World, from: { x: number; z: number; y: number }, first: Actor, jumps: number, dmg: number, src: Omit<DamageSource, 'type'>) {
  const pts = [from.x, from.y, from.z]
  const seen = new Set<number>()
  let cur: Actor | null = first
  let v = dmg
  const wire = src.hero ? w.effect('conductor') : 0
  jumps += wire * 2
  for (let i = 0; i <= jumps && cur; i++) {
    seen.add(cur.id)
    pts.push(cur.x, 1.3, cur.z)
    const cx: number = cur.x
    const cz: number = cur.z
    damage(w, cur, v, { type: 'raio', ...src })
    applyEffect(w, cur, 'raio', 1, v)
    if (wire && cur.alive && !(cur as Unit).boss) control(cur as Unit, 'stunT', 0.7)
    v *= 0.8
    cur = w.hash.nearest(cx, cz, 7, FOE, a => !seen.has(a.id))
  }
  w.emit({ t: 'beam', pts, color: 0x9fd8ff })
  w.sfx('raio', from.x, from.z)
}

/** Efeitos de ataque do herói: fogo, gelo, veneno, raio, execução, roubo de vida. */
export function heroHit(w: World, a: Actor, mul: number, opts: { type?: DamageType; skill?: boolean; melee?: boolean; ox?: number; oz?: number; proc?: number } = {}) {
  const h = w.hero
  const s = h.stats
  const counter = h.counterT > 0 && !opts.skill
  const crit = w.rng.chance(s.crit) || counter
  if (counter) {
    h.counterT = 0
    mul *= BALANCE.hero.counter.mul
    w.emit({ t: 'shake', v: 0.15 })
  }
  let v = s.dmg * mul * (crit ? s.critDmg : 1) * (opts.skill ? s.skill : 1)
  if (h.buffT > 0 && h.cls === 'guerreiro') v *= 1.35
  const u = a as Unit
  const low = 1 - h.hp / h.maxHp
  v *= 1 + 0.5 * w.effect('berserk') * low + 0.3 * w.effect('overload') * (h.mana / Math.max(1, s.mana))
  v *= specDeals(w, u, !!opts.skill) * (1 + lonely(w)) * (u.poisonT > 0 ? 1 + 0.3 * w.effect('lethal') : 1)
  if (w.night) v *= 1 + 0.3 * w.effect('nightblade')
  if (u.boss) v *= 1 + 0.3 * w.effect('giantslayer')
  if (a.hp > a.maxHp * 0.9) v *= 1 + 0.4 * w.effect('opener')
  v *= cardDeals(w, u, !!opts.skill)
  const dealt = damage(w, a, v, { type: opts.type ?? 'fisico', from: h, hero: true, skill: opts.skill, crit, melee: false, ox: opts.ox ?? h.x, oz: opts.oz ?? h.z })
  if (crit) {
    w.emit({ t: 'shake', v: 0.06 })
    if ((opts.type ?? 'fisico') === 'fisico' && u.alive) { bleed(u, v); u.seat = w.seat }
  }
  if (s.lifesteal > 0 && dealt > 0) {
    let got = dealt * s.lifesteal * (low > 0.5 && w.synergies.has('sangria') ? 2 : 1)
    if (u.boss || u.tough > 1) {
      const cap = h.maxHp * (u.boss ? BALANCE.boss.steal / (1 + BALANCE.boss.peril.steal * (u.boss.bars - 1)) : BALANCE.match.steal)
      h.sipped = Math.max(0, h.sipped - (w.time - h.sipT) * cap)
      h.sipT = w.time
      got = Math.min(got, cap - h.sipped)
      h.sipped += got
    }
    heal(w, h, got, false)
  }
  specHit(w, u, opts.type ?? 'fisico', !!opts.skill)
  const proc = opts.proc ?? 1
  cardHit(w, u, crit, proc, opts.type, opts.skill)
  if (w.effect('flame')) applyEffect(w, a, 'fogo', w.effect('flame') * proc, s.dmg)
  if (w.effect('frost')) applyEffect(w, a, 'gelo', w.effect('frost'), s.dmg)
  if (w.effect('poison')) applyEffect(w, a, 'veneno', w.effect('poison') * proc, s.dmg)
  const shock = w.effect('shock')
  if (shock && w.rng.chance((0.17 + shock * 0.08) * proc * (w.synergies.has('tempestade') ? 2 : 1))) {
    const next = w.hash.nearest(a.x, a.z, 7, FOE, o => o !== a)
    if (next) chainLightning(w, { x: a.x, y: 1.3, z: a.z }, next, w.synergies.has('corrente') ? 4 : 0, s.dmg * (0.5 + shock * 0.12), { hero: true, dot: true })
  }
  const ric = w.effect('ricochet')
  if (ric && w.rng.chance((0.15 + 0.2 * ric) * proc)) {
    const next = w.hash.nearest(a.x, a.z, 7, FOE, o => o !== a)
    if (next) {
      w.emit({ t: 'beam', pts: [a.x, 1.3, a.z, next.x, 1.3, next.z], color: 0xd8ffb0 })
      damage(w, next, s.dmg * mul * 0.6, { type: 'fisico', from: h, hero: true, dot: true })
    }
  }
  const exe = w.effect('execute')
  if (exe && u.alive && !u.boss && u.hp < u.maxHp * (BALANCE.combat.executeThreshold + exe * 0.03)) {
    kill(w, u, { type: 'fisico', hero: true, from: h })
    w.emit({ t: 'spark', x: u.x, y: 1.4, z: u.z, type: 'veneno' })
    if (w.synergies.has('ceifador')) heal(w, h, h.maxHp * 0.06)
  }
}

/* ------------------------------------------------------------------ ataques de unidades */

/** Momento do impacto de um ataque de soldado ou inimigo. */
export function resolveUnitAttack(w: World, u: Unit) {
  const t = u.windTarget
  u.windTarget = null
  if (!t || !t.alive) return
  let dmg = u.dmg
  if (u.boss && u.boss.rageT > 0) dmg *= 1.25
  if (u.ai === 'healer' && t.team === ALLY) {
    heal(w, t, u.dmg)
    w.emit({ t: 'beam', pts: [u.x, 2, u.z, t.x, 1.2, t.z], color: 0xfff0a8 })
    w.sfx('cura', u.x, u.z)
    return
  }
  if (u.projectile) {
    fireAt(w, u, t, dmg)
    return
  }
  const gap = pointToActor(u.x, u.z, t) - u.radius
  if (gap > u.range + 1.6) return
  if (u.def === 'lanceiro' && t.kind === 'enemy' && (t as Unit).ai === 'cavalry') dmg *= 2
  if (u.chargeT > 0) {
    dmg *= 2.5
    u.chargeT = 0
    knock(t, u.x, u.z, 9)
    w.emit({ t: 'dust', x: t.x, z: t.z, n: 8 })
  }
  const src: DamageSource = { type: 'fisico', from: u, siege: u.siege, melee: true, ox: u.x, oz: u.z }
  if (u.splash > 0) {
    const fx = u.x + Math.sin(u.rot) * (u.range * 0.7 + u.radius)
    const fz = u.z + Math.cos(u.rot) * (u.range * 0.7 + u.radius)
    w.emit({ t: 'dust', x: fx, z: fz, n: 14 })
    w.emit({ t: 'ring', x: fx, z: fz, r: u.splash, color: 0xc9b48a })
    w.emit({ t: 'shake', v: 0.12 })
    const list: Actor[] = []
    w.hash.query(fx, fz, u.splash, 1 - u.team, list)
    if (!list.includes(t)) list.push(t)
    for (const a of list) {
      damage(w, a, dmg, src)
      knock(a, u.x, u.z, 6)
    }
  } else {
    damage(w, t, dmg, src)
    w.emit({ t: 'spark', x: (u.x + t.x) / 2, y: 1.2, z: (u.z + t.z) / 2, type: 'fisico' })
  }
  const swing = w.rng.chance(0.5) ? 'tropa_golpe' as const : 'tropa_baque' as const
  w.sfx(t.kind === 'building' ? (WOODEN.includes((t as Building).type) ? 'hit_madeira' : 'hit_pedra') : swing, u.x, u.z)
}

const WOODEN: string[] = ['barricada', 'espinhos', 'torre_arqueiros', 'quartel', 'portao', 'mercado', 'estabulo', 'fazenda']
const SPEED: Record<string, number> = { flecha: 30, bala: 24, fogo: 19, gelo: 22, raio: 40, veneno: 18, arcano: 19, pedra: 15, luz: 24, osso: 18 }

export function fireAt(w: World, u: Actor & { projectile?: Projectile['kind']; splash?: number; siege?: number; scale?: number; flying?: boolean }, t: Actor, dmg: number) {
  const p = w.freeProjectile()
  p.active = true
  p.kind = u.projectile!
  p.team = u.team
  p.source = u
  p.dmg = dmg
  p.splash = u.splash ?? 0
  p.siege = u.siege ?? 1
  p.speed = SPEED[p.kind]!
  const y0 = w.map.height(u.x, u.z) + (u.flying ? 4 : 1.5 * (u.scale ?? 1))
  launch(w, p, u.x, y0, u.z, t)
  if (p.kind === 'fogo') p.effect = 'fogo'
  if (p.kind === 'flecha') w.sfx('flecha', u.x, u.z)
  else if (p.kind === 'pedra') w.sfx('catapulta', u.x, u.z)
  else if (p.kind === 'fogo') w.sfx('fogo', u.x, u.z)
  else if (p.kind === 'arcano') w.sfx('cajado', u.x, u.z)
  else w.sfx('magia', u.x, u.z)
}

export function launch(w: World, p: Projectile, x: number, y: number, z: number, t: Actor) {
  p.x = p.px = p.sx = x
  p.y = p.py = p.sy = y
  p.z = p.pz = p.sz = z
  p.target = t
  p.t = 0
  aimAt(w, p, t)
  const d = Math.sqrt(Math.pow(p.tx - x, 2) + Math.pow(p.tz - z, 2))
  p.dur = Math.max(0.12, d / p.speed)
  if (p.kind === 'pedra' || p.kind === 'bala' || p.kind === 'veneno') {
    p.mode = 'lob'
    p.arc = p.kind === 'pedra' ? 3 + d * 0.28 : 0.8 + d * 0.1
    // prevê o movimento do alvo
    if (t.kind !== 'building') {
      const u = t as Unit
      p.tx += u.vx * p.dur * 0.8
      p.tz += u.vz * p.dur * 0.8
    }
  } else {
    p.mode = 'homing'
    p.arc = p.kind === 'flecha' ? d * 0.06 : 0
  }
}

function aimAt(w: World, p: Projectile, t: Actor) {
  p.tx = t.x
  p.tz = t.z
  p.ty = w.map.height(t.x, t.z) + (t.kind === 'building' ? (t as Building).def.height * 0.4 : (t as Unit).flying ? 3.4 : 1.1 * ((t as Unit).scale || 1))
}

export function updateProjectiles(w: World, dt: number) {
  const list: Actor[] = []
  const was = w.seat
  for (const p of w.projectiles) {
    if (!p.active) continue
    w.focus(p.seat)
    if (p.mode === 'line') {
      p.x += p.vx * dt
      p.z += p.vz * dt
      const ground = w.map.height(p.x, p.z)
      p.y += (ground + 1.2 - p.y) * Math.min(1, dt * 6)
      p.life -= dt
      const n = w.hash.query(p.x, p.z, 0.35 * p.size + 0.25, 1 - p.team, list)
      for (let i = 0; i < n && p.active; i++) {
        const a = list[i]!
        if (p.hit.has(a.id)) continue
        p.hit.add(a.id)
        if (p.splash > 0) {
          impact(w, p, a)
          p.active = false
        } else {
          if (p.hero) heroHit(w, a, p.dmg * (p.skill && p.pierce > 20 ? 1 + Math.min(1.5, pierceGain(w) * (p.hit.size - 1)) : 1), { skill: p.skill, ox: p.x - p.vx * 0.05, oz: p.z - p.vz * 0.05, type: p.effect ?? 'fisico' })
          else damage(w, a, p.dmg, { type: 'fisico', from: p.source, ox: p.x - p.vx * 0.05, oz: p.z - p.vz * 0.05 })
          w.emit({ t: 'spark', x: p.x, y: p.y, z: p.z, type: p.effect ?? 'fisico' })
          w.sfx('flecha_hit', p.x, p.z)
          if (p.pierce-- <= 0) p.active = false
        }
      }
      if (p.active && (p.life <= 0 || ground > 7)) {
        if (p.splash > 0) impact(w, p, null)
        p.active = false
      }
      continue
    }
    if (p.mode === 'homing' && p.target?.alive) aimAt(w, p, p.target)
    p.t += dt
    const k = Math.min(1, p.t / p.dur)
    p.x = p.sx + (p.tx - p.sx) * k
    p.z = p.sz + (p.tz - p.sz) * k
    p.y = p.sy + (p.ty - p.sy) * k + Math.sin(k * Math.PI) * p.arc
    if (k >= 1) {
      impact(w, p, p.mode === 'homing' && p.target?.alive ? p.target : null)
      p.active = false
    }
  }
  w.focus(was)
}

function impact(w: World, p: Projectile, direct: Actor | null) {
  const type: DamageType = p.effect ?? (p.kind === 'fogo' ? 'fogo' : p.kind === 'gelo' ? 'gelo' : p.kind === 'arcano' || p.kind === 'osso' ? 'arcano' : p.kind === 'luz' ? 'sagrado' : p.kind === 'veneno' ? 'veneno' : 'fisico')
  const src: DamageSource = { type, from: p.source, tower: p.tower, keep: p.keep, siege: p.siege, ox: p.sx, oz: p.sz }
  if (p.splash > 0) {
    w.emit({ t: 'boom', x: p.x, z: p.z, r: p.splash, type })
    if (p.hero && p.skill && type === 'fogo') specLanding(w, 'bola', p.x, p.z)
    w.sfx(type === 'fisico' ? 'explosao' : type === 'gelo' ? 'gelo' : type === 'fogo' ? 'fogo' : 'magia', p.x, p.z)
    const list: Actor[] = []
    w.hash.query(p.x, p.z, p.splash, 1 - p.team, list)
    for (const a of list) {
      if (p.hero) {
        heroHit(w, a, p.dmg, { type, skill: p.skill, ox: p.sx, oz: p.sz, proc: 0.7 })
        if (p.steam && a.alive && ((a as Unit).slowT > 0 || (a as Unit).freezeT > 0)) steam(w, a as Unit)
        if (type === 'fogo') applyEffect(w, a, 'fogo', 1.4, w.hero.stats.dmg * p.dmg)
      } else {
        damage(w, a, p.dmg, src)
        if (p.effect) applyEffect(w, a, p.effect, p.effectPower, p.dmg)
      }
      if (p.kind === 'pedra' || p.kind === 'bala') knock(a, p.x, p.z, 7)
    }
    if (p.team === FOE) {
      for (const b of w.buildings.slice()) if (b.alive && pointToActor(p.x, p.z, b) < p.splash) damage(w, b, p.dmg, src)
    }
    return
  }
  if (!direct) return
  if (p.hero) heroHit(w, direct, p.dmg, { type, skill: p.skill, ox: p.sx, oz: p.sz })
  else {
    damage(w, direct, p.dmg, src)
    if (p.effect) applyEffect(w, direct, p.effect, p.effectPower, p.dmg)
  }
  w.emit({ t: 'spark', x: p.x, y: p.y, z: p.z, type })
  if (p.kind === 'flecha') w.sfx('flecha_hit', p.x, p.z)
}

/* ------------------------------------------------------------------ zonas e estados */

export function updateZones(w: World, dt: number) {
  if (!w.zones.length) return
  const list: Actor[] = []
  const was = w.seat
  for (const zn of w.zones) {
    w.focus(zn.seat)
    zn.t -= dt
    zn.tick -= dt
    if (zn.kind === 'armadilha') {
      if (zn.tick <= 0 && w.hash.query(zn.x, zn.z, zn.r * 0.45, FOE, list) && list.some(a => !(a as Unit).flying)) {
        zn.t = 0
        w.hash.query(zn.x, zn.z, zn.r, FOE, list)
        w.emit({ t: 'boom', x: zn.x, z: zn.z, r: zn.r, type: 'fisico' })
        w.sfx('explosao', zn.x, zn.z)
        for (const a of list) {
          heroHit(w, a, zn.dmg, { skill: true })
          const u = a as Unit
          control(u, 'stunT', 1.6)
          trapped(w, u)
        }
      }
    } else if (zn.kind === 'meteoro') {
      if (zn.t <= 0) {
        w.hash.query(zn.x, zn.z, zn.r, FOE, list)
        const ice = zn.type === 'gelo'
        w.emit({ t: 'boom', x: zn.x, z: zn.z, r: zn.r, type: zn.type })
        specLanding(w, 'meteoro', zn.x, zn.z)
        w.emit({ t: 'shake', v: 0.3 })
        w.sfx('explosao', zn.x, zn.z)
        for (const a of list) {
          heroHit(w, a, zn.dmg, { skill: true, type: zn.type, proc: 0.5 })
          applyEffect(w, a, zn.type, 1.5, w.hero.stats.dmg)
          if (ice && a.alive) control(a as Unit, 'freezeT', cometFreeze(w))
          knock(a, zn.x, zn.z, 6)
        }
      }
    } else if (zn.tick <= 0) {
      zn.tick += zn.every
      if (zn.kind === 'luz') {
        w.hash.query(zn.x, zn.z, zn.r, ALLY, list)
        for (const a of list) heal(w, a, a.maxHp * zn.dmg, false)
        continue
      }
      w.hash.query(zn.x, zn.z, zn.r, FOE, list)
      for (const a of list) {
        heroHit(w, a, zn.dmg, { skill: true, type: zn.type, proc: 0.35 })
        if (zn.type === 'gelo') applyEffect(w, a, 'gelo', 2, 1)
        if (zn.kind === 'chuva') rained(w, a as Unit)
      }
      if (zn.kind === 'chuva') w.sfx('flecha_hit', zn.x, zn.z)
    }
  }
  w.focus(was)
  w.zones = w.zones.filter(z => z.t > 0)
}

export function updateStatus(w: World, dt: number) {
  const tick = (u: Unit) => {
    u.hitT = Math.max(0, u.hitT - dt)
    u.stopT = Math.max(0, u.stopT - dt)
    u.flash = Math.max(0, u.flash - dt * 6)
    u.slowT -= dt
    if (u.slowT <= 0) u.slowF = 1
    u.stunT -= dt
    u.freezeT -= dt
    u.tauntT -= dt
    u.hasteT -= dt
    u.reactT -= dt
    u.markT -= dt
    if (u.burnT > 0 || u.poisonT > 0 || u.bleedT > 0) {
      u.bleedT -= dt
      u.burnT -= dt
      u.poisonT -= dt
      u.dotT -= dt
      if (u.dotT <= 0) {
        u.dotT = 0.5
        const isFoe = u.team === FOE
        if (u.burnT > 0) damage(w, u, u.burnDps * 0.5, { type: 'fogo', dot: true, hero: isFoe, pure: false })
        if (u.alive && u.poisonT > 0) damage(w, u, u.poisonDps * 0.5, { type: 'veneno', dot: true, pure: true, hero: isFoe })
        if (u.alive && u.bleedT > 0) damage(w, u, u.bleedDps * (u.move > 0.3 ? 0.75 : 0.4), { type: 'fisico', dot: true, pure: true, hero: isFoe })
      }
      if (u.burnT <= 0) u.burnDps = 0
      if (u.bleedT <= 0) u.bleedDps = 0
      if (u.poisonT <= 0) u.poisonDps = 0
    }
    if (u.ghostT > 0 && (u.ghostT -= dt) <= 0 && u.alive) {
      u.alive = false
      if (u.guest) w.emit({ t: 'dust', x: u.x, z: u.z, n: 8 })
      else w.emit({ t: 'death', unit: u })
    }
  }
  w.each(() => {
    const h = w.hero
    const aura = w.effect('aura')
    const legion = w.synergies.has('legiao')
    const auraRegen = aura * (0.8 + h.level * 0.08) * (legion ? 2 : 1)
    const pal = h.cls === 'paladino' && h.alive
    for (const u of w.mine) {
      if (!u.alive) continue
      tick(u)
      if (!u.alive) continue
      let r = w.army.regen
      const dx = u.x - h.x
      const dz = u.z - h.z
      const near = dx * dx + dz * dz < 144
      if (aura && h.alive && (legion || near)) r += auraRegen
      if (pal && near) r += 1.2 + h.level * 0.12
      if (w.wave.phase === 'prep' && !u.cold) r += u.maxHp * BALANCE.army.restRegen
      if (r > 0) u.hp = Math.min(u.maxHp, u.hp + r * dt)
      u.shield = Math.max(0, u.shield - dt * 4)
    }
  })
  // o fogo e o veneno contam para quem os pôs
  for (const u of w.enemies) if (u.alive) {
    if (u.seat !== w.seat) w.as(u.seat, () => tick(u))
    else tick(u)
  }
  for (const h of w.heroes) {
    h.flash = Math.max(0, h.flash - dt * 6)
    h.hitT = Math.max(0, h.hitT - dt)
    h.stopT = Math.max(0, h.stopT - dt)
  }
}

export const troopName = (id: TroopId) => TROOPS[id].name
