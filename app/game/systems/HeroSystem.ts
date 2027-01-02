import { helpUp } from './CrewSystem'
import { landEnergy, landSpeed } from './TerritorySystem'
import type { World } from '../core/World'
import { angleTo, clamp, lerpAngle, wrapAngle } from '../core/math'
import { BALANCE } from '../data/balance'
import type { SkillSlot } from '../data/types'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import { addZone, applyEffect, chainLightning, control, damage, explode, heal, heroHit, knock } from './CombatSystem'
import { resolveCollision } from './CollisionSystem'
import { updateGuard } from './GuardSystem'
import { reviveFallen, unpackSoldier } from './VeteranSystem'
import { cardSkill, cardSwing, cardTick } from './CardSystem'
import { hasForm } from './EvolutionSystem'
import { arrowKind, freezeReach, frenzy, meteors, reviveAnyway, reviveCount, specHaste, specSkill, specSkillMul, specTick } from './SpecSystem'
import { steam } from './ReactionSystem'
import { COMBO_WINDOW, comboOf } from '../data/combos'

export function skillReady(w: World, slot: SkillSlot): 'ok' | 'nivel' | 'recarga' | 'mana' {
  const h = w.hero
  const s = h.def.skills.find(k => k.slot === slot)!
  if (h.level < BALANCE.hero.skillUnlock[slot]) return 'nivel'
  if (h.cds[slot] > 0) return 'recarga'
  if (h.mana < s.mana) return 'mana'
  return 'ok'
}

export function updateHero(w: World, dt: number) {
  const h = w.hero
  const st = h.stats
  for (const k of ['q', 'e', 'c', 'r'] as SkillSlot[]) h.cds[k] = Math.max(0, h.cds[k] - dt)
  h.secondCd = Math.max(0, h.secondCd - dt)
  if (!h.alive) {
    if (helpUp(w, dt)) return
    h.respawnT -= dt
    if (h.respawnT <= 0) respawn(w)
    return
  }
  const inp = w.input
  h.lastHitT += dt
  h.invulnT = Math.max(0, h.invulnT - dt)
  h.buffT = Math.max(0, h.buffT - dt)
  h.riftT = Math.max(0, h.riftT - dt)
  h.atkCd -= dt
  h.chillT = Math.max(0, h.chillT - dt)
  h.attackAnim = Math.max(0, h.attackAnim - dt / h.attackDur)
  h.castAnim = Math.max(0, h.castAnim - dt * 2)
  h.energy = Math.min(BALANCE.hero.energyMax, h.energy + BALANCE.hero.energyRegen * landEnergy(w) * dt)
  if ((h.comboT -= dt) <= 0) h.lastSkill = null
  updateGuard(w, dt)
  h.mana = Math.min(st.mana, h.mana + st.manaRegen * dt)
  const aura = w.effect('aura')
  const regen = st.regen + (aura ? aura * (1 + h.level * 0.1) : 0) + (w.wave.phase === 'prep' && !h.cold ? h.maxHp * 0.02 : 0)
  h.hp = Math.min(h.maxHp, h.hp + regen * dt)
  const inside = Math.hypot(h.x, h.z) < 11
  if (inside) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.03 * dt)
  h.shield = Math.max(0, h.shield - dt * h.maxHp * 0.004)

  passives(w, dt)
  specTick(w, dt)
  cardTick(w, dt)

  // movimento
  let mx = inp.mx
  let mz = inp.mz
  const ml = Math.hypot(mx, mz)
  if (ml > 1) {
    mx /= ml
    mz /= ml
  }
  if (h.dashT > 0) {
    h.dashT -= dt
    h.x += h.dvx * dt
    h.z += h.dvz * dt
    if (h.dashKind === 'investida') dashHits(w)
    if (h.dashT <= 0 && h.dashKind === 'investida' && w.effect('charge')) quake(w, 4.5, 1.2 + 0.6 * w.effect('charge'), 1.2)
    if (h.dashT <= 0 && h.dashKind === 'esquiva' && w.effect('dodgeblast')) {
      explode(w, h.x, h.z, 4, st.dmg * 0.8 * w.effect('dodgeblast'), 'arcano', { hero: true, dot: true })
    }
  } else {
    const sp = st.speed * landSpeed(w, h) * (h.chillT > 0 ? BALANCE.boss.mods.chillSpeed : 1) * (h.buffT > 0 && h.cls === 'guerreiro' ? 1.2 : 1) * (h.windup >= 0 && h.def.attack.kind === 'melee' ? 0.72 : 1) * (h.blocking ? BALANCE.hero.guard.slow : 1)
    const k = Math.min(1, dt * 14)
    h.vx += (mx * sp - h.vx) * k
    h.vz += (mz * sp - h.vz) * k
    h.x += h.vx * dt
    h.z += h.vz * dt
  }
  resolveCollision(w, h, h.radius)
  const real = Math.hypot(h.x - h.px, h.z - h.pz) / dt
  h.move += (clamp(real / st.speed, 0, 1) - h.move) * Math.min(1, dt * 12)
  h.walk += dt * (2 + real * 1.7) * (h.move > 0.05 ? 1 : 0)

  // mira
  const reach = h.def.attack.kind === 'melee' ? st.range + 2.6 : st.range
  h.rushT = Math.max(0, h.rushT - dt)
  const near = w.hash.nearest(h.x, h.z, reach + 1.5, FOE)
  let aim: { x: number; z: number } | null = inp.aim
  if (!aim && near) aim = near
  if (aim) h.aimRot = angleTo(aim.x - h.x, aim.z - h.z)
  else if (ml > 0.1) h.aimRot = angleTo(mx, mz)

  if (inp.dodge) dodge(w, mx, mz, ml)
  for (const s of inp.skills) castSkill(w, s, inp.aim ?? near)

  // ataque básico
  const wants = inp.attack || (inp.autoAttack && !!near)
  if (h.windup >= 0) {
    h.windup -= dt
    if (h.windup < 0) strike(w)
  } else if (wants && h.atkCd <= 0 && h.dashT <= 0 && !h.blocking) {
    const gap = (h.rushT > 0 ? st.interval / (1 + 0.25 * w.effect('rush')) : st.interval) / specHaste(w)
    h.atkCd = gap
    h.attackDur = Math.min(0.5, gap * 0.95)
    h.windup = h.attackDur * 0.32
    h.attackAnim = 1
    h.swings++
    h.combo++
  }

  const face = h.attackAnim > 0 || inp.attack || h.blocking ? h.aimRot : ml > 0.1 ? angleTo(mx, mz) : null
  if (h.dashT > 0) h.rot = angleTo(h.dvx, h.dvz)
  else if (face !== null) h.rot = lerpAngle(h.rot, face, Math.min(1, dt * 16))
}

function respawn(w: World) {
  const h = w.hero
  h.alive = true
  h.hp = h.maxHp
  h.mana = h.stats.mana
  h.energy = BALANCE.hero.energyMax
  h.invulnT = 2.5
  const p = w.nav.nearestFree(0, 11, 0)
  h.setPos(p.x, p.z)
  h.vx = h.vz = 0
  w.emit({ t: 'pillar', x: h.x, z: h.z, r: 3, color: 0x9fc8ff })
  w.notice('O herói voltou à batalha!', 'bom', 'angel-wings')
  w.sfx('trombeta')
}

function passives(w: World, dt: number) {
  const h = w.hero
  const sh = w.effect('shield')
  if (sh) {
    h.shieldCd -= dt
    if (h.shieldCd <= 0) {
      h.shieldCd = 10
      h.shield = Math.max(h.shield, h.maxHp * (0.12 + 0.08 * sh))
    }
  }
  const sm = w.effect('summon')
  if (sm) {
    h.summonCd -= dt
    if (h.summonCd <= 0 && w.wave.phase === 'combate') {
      h.summonCd = 18
      for (let i = 0; i < sm; i++) {
        const u = w.addSoldier('espadachim', h.x + i * 1.5 - 1, h.z + 1.5, 1 + Math.min(9, Math.floor(w.level / 6)))
        u.summoned = true
        u.ghostT = 16
        w.emit({ t: 'pillar', x: u.x, z: u.z, r: 1, color: 0x8fc8ff })
      }
    }
  }
  const awake = (a: Actor) => !(a as Unit).camp || !!(a as Unit).target
  const nv = w.effect('nova')
  if (nv && (h.novaCd -= dt) <= 0 && w.hash.nearest(h.x, h.z, 7, FOE, awake)) {
    h.novaCd = 8
    w.emit({ t: 'ring', x: h.x, z: h.z, r: 7, color: 0x9fe6ff })
    w.emit({ t: 'boom', x: h.x, z: h.z, r: 6, type: 'gelo' })
    w.sfx('gelo', h.x, h.z)
    const l: Actor[] = []
    w.hash.query(h.x, h.z, 7, FOE, l)
    for (const a of l) {
      damage(w, a, h.stats.dmg * (0.6 + 0.4 * nv), { type: 'gelo', from: h, hero: true, dot: true })
      if (!a.alive) continue
      applyEffect(w, a, 'gelo', 1 + nv, h.stats.dmg)
      if (w.synergies.has('inverno')) control(a as Unit, 'freezeT', 1.5)
    }
  }
  const th = w.effect('thunder')
  if (th && (h.thunderCd -= dt) <= 0) {
    const t = w.hash.nearest(h.x, h.z, 13, FOE, awake)
    if (t) {
      h.thunderCd = 5
      chainLightning(w, { x: h.x, y: 9, z: h.z }, t, w.synergies.has('trovoada') ? 5 : 2, h.stats.dmg * (1.2 + 0.8 * th), { hero: true, from: h, dot: true })
    }
  }
  const fm = w.effect('familiar')
  if (fm && (h.familiarCd -= dt) <= 0) {
    const t = w.hash.nearest(h.x, h.z, h.stats.range + 1, FOE, awake)
    if (t) {
      h.familiarCd = 2.4 / fm
      shoot(w, angleTo(t.x - h.x, t.z - h.z), 0.6, { size: 0.8, splash: 0 })
    }
  }
  const md = w.effect('mend')
  if (md) for (const b of w.buildings) if (b.ready) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.004 * md * dt)
  const mt = w.effect('meteor')
  if (mt) {
    h.meteorCd -= dt
    if (h.meteorCd <= 0) {
      const t = w.hash.nearest(h.x, h.z, 18, FOE, a => !(a as Unit).camp || !!(a as Unit).target)
      if (t) {
        h.meteorCd = 7
        const n = mt + (w.synergies.has('apocalipse') ? 1 : 0)
        for (let i = 0; i < n; i++) addZone(w, 'meteoro', t.x + w.rng.range(-3, 3) * i, t.z + w.rng.range(-3, 3) * i, 3.6, 0.9 + i * 0.25, 9, 2.4, 'fogo')
      }
    }
  }
}

/** Onda no chão ao redor do herói: fere e atordoa quem não voa. */
function quake(w: World, r: number, mul: number, stun: number) {
  const h = w.hero
  w.emit({ t: 'ring', x: h.x, z: h.z, r, color: 0xc9a06a })
  w.emit({ t: 'dust', x: h.x, z: h.z, n: 14 })
  w.emit({ t: 'shake', v: 0.2 })
  w.sfx('terremoto', h.x, h.z)
  const l: Actor[] = []
  w.hash.query(h.x, h.z, r, FOE, l)
  for (const a of l) {
    const u = a as Unit
    if (u.flying) continue
    damage(w, a, h.stats.dmg * mul, { type: 'fisico', from: h, hero: true, dot: true })
    control(u, 'stunT', stun)
  }
}

function dodge(w: World, mx: number, mz: number, ml: number) {
  const h = w.hero
  const cost = BALANCE.hero.dodgeCost * (h.cls === 'arqueiro' ? 0.7 : 1)
  if (h.dashT > 0 || h.energy < cost) return
  h.energy -= cost
  const r = ml > 0.1 ? angleTo(mx, mz) : h.rot
  startDash(w, r, BALANCE.hero.dodgeSpeed * Math.max(1, h.stats.speed / 8), BALANCE.hero.dodgeTime, 'esquiva')
  h.invulnT = Math.max(h.invulnT, BALANCE.hero.dodgeTime + 0.05)
  h.dodgeAge = 0
  h.rollN = w.synergies.has('rajada') ? 6 : 3
  h.perfectUsed = false
  w.sfx('esquiva', h.x, h.z)
  w.emit({ t: 'dust', x: h.x, z: h.z, n: 6 })
}

function startDash(w: World, rot: number, speed: number, time: number, kind: 'esquiva' | 'investida') {
  const h = w.hero
  h.dashT = time
  h.dashKind = kind
  h.dashHit.clear()
  h.dvx = Math.sin(rot) * speed
  h.dvz = Math.cos(rot) * speed
  h.rot = rot
  h.windup = -1
}

const list: Actor[] = []

function dashHits(w: World) {
  const h = w.hero
  w.hash.query(h.x, h.z, 1.7, FOE, list)
  for (const a of list.slice()) {
    if (h.dashHit.has(a.id)) continue
    h.dashHit.add(a.id)
    heroHit(w, a, 1.7 * specSkillMul(w, 'investida'), { skill: true })
    knock(a, h.x - h.dvx * 0.05, h.z - h.dvz * 0.05, 12)
    control(a as Unit, 'stunT', 1)
    w.emit({ t: 'shake', v: 0.12 })
  }
}

function strike(w: World) {
  const h = w.hero
  const st = h.stats
  const at = h.def.attack
  const up = cardSwing(w)
  const COLORS = { guerreiro: 0xcfe4ff, arqueiro: 0xd8ffb0, mago: 0xc9a0ff, paladino: 0xffe7a0 }
  if (at.kind === 'melee') {
    const every = w.synergies.has('redemoinho') ? 3 : 4
    const whirl = (w.effect('whirl') > 0 && h.combo % every === 0) || frenzy(w)
    const arc = whirl ? Math.PI * 2 : at.arc!
    const r = st.range + (whirl ? 1.2 : 0)
    w.emit({ t: 'swing', x: h.x, z: h.z, rot: h.aimRot, r: r + 0.4, arc, color: w.effect('flame') ? 0xff9a3c : COLORS[h.cls], big: whirl })
    w.sfx(h.cls === 'paladino' ? 'maca' : 'espada', h.x, h.z)
    w.hash.query(h.x, h.z, r, FOE, list)
    const max = whirl ? 99 : (h.cls === 'guerreiro' ? 5 : 4) + w.effect('pierce') * 2
    let n = 0
    for (const a of list.slice().sort((p, q) => Math.pow(p.x - h.x, 2) + Math.pow(p.z - h.z, 2) - Math.pow(q.x - h.x, 2) - Math.pow(q.z - h.z, 2))) {
      if (n >= max) break
      const ang = Math.atan2(a.x - h.x, a.z - h.z)
      const d = Math.hypot(a.x - h.x, a.z - h.z)
      if (d > a.radius + 0.8 && Math.abs(wrapAngle(ang - h.aimRot)) > arc / 2) continue
      n++
      heroHit(w, a, (whirl ? 0.9 + 0.3 * w.effect('whirl') : 1) * up)
      knock(a, h.x, h.z, h.cls === 'paladino' ? 6 : 3.5)
      w.emit({ t: 'spark', x: a.x, y: 1.3 * ((a as Unit).scale || 1), z: a.z, type: h.cls === 'paladino' ? 'sagrado' : 'fisico' })
    }
    if (n) w.sfx(h.cls === 'paladino' ? 'maca_hit' : 'impacto', h.x, h.z)
    const wc = w.effect('windcut')
    if (wc && h.combo % 4 === 0) {
      const side = w.synergies.has('vento_duplo') ? [-0.3, 0, 0.3] : [0]
      for (const a of side) shoot(w, h.aimRot + a, 0.5 + 0.4 * wc, { kind: 'arcano', pierce: 12, size: 2.2, speed: 26, range: 13 })
    }
    const qk = w.effect('quake')
    if (n && qk && h.combo % 5 === 0) quake(w, w.synergies.has('cataclismo') ? 6.6 : 4.4, 0.6 + 0.5 * qk, 0.8)
    const sm = w.effect('smite')
    if (n && sm && h.combo % 3 === 0) {
      const x = h.x + Math.sin(h.aimRot) * 1.8
      const z = h.z + Math.cos(h.aimRot) * 1.8
      w.emit({ t: 'pillar', x, z, r: 2, color: 0xffeaa0 })
      explode(w, x, z, 3.4, st.dmg * (0.5 + 0.4 * sm), 'sagrado', { hero: true, dot: true })
      if (w.synergies.has('juizo')) {
        const l: Actor[] = []
        w.hash.query(h.x, h.z, 8, ALLY, l)
        for (const a of l) if (a.kind !== 'building') heal(w, a, st.dmg * 0.4, false)
      }
    }
    return
  }
  const mark = w.effect('mark')
  if (mark && h.combo % 5 === 0) {
    shoot(w, h.aimRot, up * (1.9 + 0.6 * mark) * (w.synergies.has('cacada') ? st.critDmg : 1), { pierce: 4 + w.effect('pierce'), size: 2, speed: at.speed! * 1.3 })
    w.emit({ t: 'shake', v: 0.08 })
    w.sfx(h.cls === 'mago' ? 'cajado' : 'arco_forte', h.x, h.z)
    return
  }
  const shots = 1 + w.effect('multishot') + (w.effect('roll') && h.rollN-- > 0 ? 2 * w.effect('roll') : 0)
  const prism = w.effect('prism') ? (['fogo', 'gelo', 'raio'] as const)[h.combo % 3] : undefined
  const steady = w.spec === 'elite' && h.aimT >= 1 ? 1 : 0
  for (let i = 0; i < shots; i++) {
    const a = h.aimRot + (i - (shots - 1) / 2) * 0.13
    shoot(w, a, (i === Math.floor((shots - 1) / 2) ? 1 : 0.7) * up, { kind: prism ?? arrowKind(w, h.combo), ...(steady ? { pierce: w.effect('pierce') + 1, size: 1.5 } : {}) })
  }
  w.sfx(h.cls === 'mago' ? 'cajado' : shots > 2 ? 'arco_leque' : 'arco', h.x, h.z)
}

function shoot(w: World, rot: number, mul: number, o: { pierce?: number; size?: number; speed?: number; skill?: boolean; range?: number; kind?: 'fogo' | 'flecha' | 'arcano' | 'gelo' | 'raio'; splash?: number; steam?: boolean }) {
  const h = w.hero
  const at = h.def.attack
  const p = w.freeProjectile()
  p.active = true
  p.mode = 'line'
  p.kind = o.kind ?? at.projectile!
  p.team = ALLY
  p.hero = true
  p.skill = !!o.skill
  p.steam = !!o.steam
  p.source = h
  p.dmg = mul
  p.size = o.size ?? 1
  p.pierce = o.pierce ?? w.effect('pierce')
  p.splash = o.splash ?? (at.splash ? at.splash * (1 + w.effect('pierce') * 0.15) : 0)
  const sp = o.speed ?? at.speed!
  p.vx = Math.sin(rot) * sp
  p.vz = Math.cos(rot) * sp
  p.life = ((o.range ?? h.stats.range) * 1.15) / sp
  p.x = p.px = p.sx = h.x + Math.sin(rot) * 0.8
  p.z = p.pz = p.sz = h.z + Math.cos(rot) * 0.8
  p.y = p.py = p.sy = w.map.height(h.x, h.z) + 1.4
  if (p.kind === 'fogo' || p.kind === 'gelo' || p.kind === 'raio') p.effect = p.kind
  else if (p.kind === 'arcano') p.effect = 'arcano'
}

/* ------------------------------------------------------------ pares de habilidades */

/** Estandarte Erguido: escudo no exército e marca em quem foi provocado. */
function banner(w: World) {
  const h = w.hero
  for (const s of w.soldiers) if (s.alive) s.shield = Math.max(s.shield, s.maxHp * 0.25)
  const l: Actor[] = []
  w.hash.query(h.x, h.z, 14, FOE, l)
  for (const a of l) (a as Unit).markT = 6
}

/** Cerco de Flechas: prende quem está na chuva e dispara as armadilhas já armadas ali. */
function pin(w: World, x: number, z: number, r: number) {
  const l: Actor[] = []
  w.hash.query(x, z, r, FOE, l)
  for (const a of l) control(a as Unit, 'stunT', 2)
  for (const q of w.zones) if (q.kind === 'armadilha') explode(w, q.x, q.z, q.r, w.hero.stats.dmg * 1.2 * w.hero.stats.skill, 'fisico', { hero: true, skill: true })
}

/** Queda do Céu. */
function sky(w: World, x: number, z: number) {
  for (let i = 0; i < 5; i++) addZone(w, 'meteoro', x + w.rng.range(-5, 5), z + w.rng.range(-5, 5), 3.6, 0.7 + i * 0.2, 99, 1.6, 'fogo')
}

/** Aurora: cada aliado com escudo fere os inimigos ao redor. */
function dawn(w: World, l: Actor[]) {
  let n = 0
  for (const a of l) {
    if (a.shield <= 0 || ++n > 10) continue
    explode(w, a.x, a.z, 3.4, w.hero.stats.dmg * 0.7 * w.hero.stats.skill, 'sagrado', { hero: true, skill: true })
  }
}

/** Cura de habilidade; com Mãos Santas, deixa também um escudo. */
function mendAlly(w: World, a: Actor, v: number) {
  heal(w, a, v)
  const bl = w.effect('bless')
  if (bl && a.kind !== 'building') a.shield = Math.max(a.shield, a.maxHp * 0.1 * bl)
}

/** Distância em que a habilidade automática faz sentido; o que não está aqui usa o alcance do ataque. */
const AUTO_REACH: Record<string, number> = { investida: 9, provocacao: 10, grito: 12, terremoto: 7, armadilha: 9, congelar: 6.5, luz: 6.5, protecao: 10, teleporte: 4.5 }

/** Habilidades automáticas: qual lançar agora e para onde, ou null. Cura e ressurreição esperam quem precise; a suprema, um alvo que valha. */
export function autoSkill(w: World): { slot: SkillSlot; x: number; z: number } | null {
  const h = w.hero
  if (!h.alive || h.dashT > 0 || h.blocking) return null
  const reach = h.def.attack.kind === 'melee' ? h.stats.range + 2.6 : h.stats.range
  const near = w.hash.nearest(h.x, h.z, Math.max(12, reach), FOE)
  for (const slot of ['r', 'c', 'e', 'q'] as SkillSlot[]) {
    if (skillReady(w, slot) !== 'ok') continue
    const { id } = h.def.skills.find(s => s.slot === slot)!
    if (id === 'ressurreicao') {
      if (!w.fallen.length && !w.downed.length) continue
    } else if (id === 'cura') {
      const hurt = (a: { alive: boolean; hp: number; maxHp: number; x: number; z: number }, k: number) => a.alive && a.hp < a.maxHp * k && Math.hypot(a.x - h.x, a.z - h.z) < 10
      if (!hurt(h, 0.7) && w.soldiers.filter(s => hurt(s, 0.6)).length < 3) continue
    } else {
      if (!near) continue
      const r = AUTO_REACH[id] ?? reach
      if (Math.hypot(near.x - h.x, near.z - h.z) - near.radius > r) continue
      if (slot === 'r') {
        const foes: Actor[] = []
        w.hash.query(h.x, h.z, Math.max(10, r), FOE, foes)
        if (foes.length < 4 && !foes.some(f => (f as Unit).boss || (f as Unit).elite)) continue
      }
      // o salto do mago serve para sair de perto, não para entrar no meio da horda
      if (id === 'teleporte') return { slot, x: h.x * 2 - near.x, z: h.z * 2 - near.z }
    }
    return { slot, x: near?.x ?? h.x, z: near?.z ?? h.z }
  }
  return null
}

/** Lança uma habilidade. `target` é o ponto mirado ou o inimigo mais próximo. */
export function castSkill(w: World, slot: SkillSlot, target: { x: number; z: number } | null) {
  const h = w.hero
  if (!h.alive || h.dashT > 0) return
  const sk = h.def.skills.find(s => s.slot === slot)!
  if (skillReady(w, slot) !== 'ok') {
    w.sfx('erro')
    return
  }
  const st = h.stats
  if (sk.id === 'ressurreicao' && !w.fallen.length && !w.downed.length && !reviveAnyway(w) && !hasForm(w)) {
    w.notice('Nenhum soldado tombou recentemente', 'info', 'angel-wings')
    return
  }
  const echo = w.effect('echo') * 0.2 * (w.synergies.has('ressonancia') ? 2 : 1)
  if (echo && w.rng.chance(Math.min(0.75, echo))) {
    // Eco Arcano: sai de graça, com meio segundo de folga para não disparar duas vezes no mesmo toque
    h.cds[slot] = 0.5
    w.emit({ t: 'pillar', x: h.x, z: h.z, r: 1.4, color: 0xc08aff })
  } else {
    h.mana -= sk.mana
    h.cds[slot] = sk.cd * (1 - st.cdr)
  }
  h.castAnim = 1
  h.attackAnim = 1
  h.attackDur = 0.45
  w.stats.skills++
  cardSkill(w)
  const combo = h.lastSkill ? comboOf(h.lastSkill, sk.id) : null
  h.lastSkill = combo ? null : sk.id
  h.comboT = COMBO_WINDOW
  if (combo) {
    w.stats.combos++
    w.notice(`${combo.name}!`, 'epico', combo.icon)
    w.sfx('combo', h.x, h.z)
  }
  const pair = combo?.id
  const rot = h.aimRot
  const max = 17
  let tx = h.x + Math.sin(rot) * 9
  let tz = h.z + Math.cos(rot) * 9
  if (target) {
    const d = Math.hypot(target.x - h.x, target.z - h.z)
    const k = d > max ? max / d : 1
    tx = h.x + (target.x - h.x) * k
    tz = h.z + (target.z - h.z) * k
  }
  const allies = (r: number) => {
    const out: Actor[] = []
    w.hash.query(h.x, h.z, r, ALLY, out)
    return out
  }
  const k = specSkillMul(w, sk.id)
  const from = { x: h.x, z: h.z }
  switch (sk.id) {
    /* guerreiro */
    case 'investida':
      startDash(w, rot, 27, 0.42, 'investida')
      h.invulnT = Math.max(h.invulnT, 0.42)
      w.sfx('escudo', h.x, h.z)
      if (pair) w.after(0.44, () => { if (h.alive) quake(w, 7, 1.6, 1.2) })
      break
    case 'provocacao':
      w.hash.query(h.x, h.z, 12, FOE, list)
      for (const a of list) { (a as Unit).tauntT = 4; (a as Unit).taunter = w.seat }
      h.shield = Math.max(h.shield, h.maxHp * 0.3 * st.skill)
      if (pair) banner(w)
      w.emit({ t: 'ring', x: h.x, z: h.z, r: 12, color: 0xff7a5a })
      w.sfx('trombeta', h.x, h.z)
      break
    case 'grito':
      h.buffT = 8
      for (const s of w.soldiers) s.hasteT = 8
      if (pair) banner(w)
      w.emit({ t: 'ring', x: h.x, z: h.z, r: 14, color: 0xffd76a })
      w.emit({ t: 'pillar', x: h.x, z: h.z, r: 2, color: 0xffb040 })
      w.sfx('trombeta', h.x, h.z)
      break
    case 'terremoto':
      for (let i = 0; i < 3; i++) {
        w.after(i * 0.28, () => {
          if (!h.alive) return
          const r = (5 + i * 3) * (pair ? 1.4 : 1)
          w.emit({ t: 'ring', x: h.x, z: h.z, r, color: 0xc9a06a })
          w.emit({ t: 'dust', x: h.x, z: h.z, n: 24 })
          w.emit({ t: 'shake', v: 0.45 })
          w.sfx('terremoto', h.x, h.z)
          const l: Actor[] = []
          w.hash.query(h.x, h.z, r, FOE, l)
          for (const a of l) {
            if ((a as Unit).flying) continue
            heroHit(w, a, 1.5, { skill: true })
            control(a as Unit, 'stunT', 1.4)
            knock(a, h.x, h.z, 5)
          }
        })
      }
      break
    /* arqueiro */
    case 'perfurante':
      for (const a of pair ? [-0.16, 0, 0.16] : [0]) shoot(w, rot + a, a ? 1.8 : 3, { pierce: 99, size: 2.4, speed: 42, skill: true, range: 24 })
      w.emit({ t: 'shake', v: 0.12 })
      w.sfx('arco_forte', h.x, h.z)
      break
    case 'armadilha':
      {
        const tr = w.effect('trapper')
        const n = 3 + tr * 2
        for (let i = 0; i < n; i++) {
          const a = rot + (i - (n - 1) / 2) * Math.min(0.7, 5.6 / n)
          // emendada na chuva, a armadilha cai onde as flechas caem
          const rain = pair ? w.zones.find(q => q.kind === 'chuva') : undefined
          if (rain && i === 0) pin(w, rain.x, rain.z, rain.r)
          addZone(w, 'armadilha', h.x + Math.sin(a) * 3.4, h.z + Math.cos(a) * 3.4, 3.4, 22, 0.8, 2 * k * (1 + 0.4 * tr), 'fisico')
        }
      }
      w.sfx('construir', h.x, h.z)
      break
    case 'leque':
      for (let i = 0; i < 11; i++) shoot(w, rot + (i - 5) * 0.11, 0.95 * k, { skill: true, kind: arrowKind(w, i), pierce: pair ? 99 : 1 + w.effect('pierce') })
      w.sfx('arco_leque', h.x, h.z)
      break
    case 'chuva':
      addZone(w, 'chuva', tx, tz, 6.5, 4, 0.33, 0.62 * k, 'fisico')
      if (pair) pin(w, tx, tz, 6.5)
      w.emit({ t: 'ring', x: tx, z: tz, r: 6.5, color: 0xb8e08a })
      w.sfx('arco_leque', h.x, h.z)
      break
    /* mago */
    case 'bola_fogo':
      shoot(w, rot, 2.1, { kind: 'fogo', splash: 4.2, size: 2, speed: 22, skill: true, steam: !!pair, range: target ? Math.max(4, Math.hypot(tx - h.x, tz - h.z)) : 15 })
      w.sfx('fogo', h.x, h.z)
      break
    case 'congelar': {
      const fz = freezeReach(w)
      w.emit({ t: 'ring', x: h.x, z: h.z, r: fz.r, color: 0x9fe6ff })
      w.emit({ t: 'boom', x: h.x, z: h.z, r: fz.r - 1, type: 'gelo' })
      w.sfx('gelo', h.x, h.z)
      w.hash.query(h.x, h.z, fz.r, FOE, list)
      for (const a of list.slice()) {
        heroHit(w, a, 1.1, { skill: true, type: 'gelo' })
        const u = a as Unit
        if (u.boss) applyEffect(w, a, 'gelo', 3, 1)
        if (pair && (u.burnT > 0 || u.boss)) steam(w, u)
        control(u, 'freezeT', fz.t)
      }
      break
    }
    case 'teleporte': {
      explode(w, h.x, h.z, 3.6, st.dmg * 1.2 * st.skill, 'arcano', { hero: true, dot: true })
      if (pair) sky(w, h.x, h.z)
      const d = Math.min(12, target ? Math.hypot(tx - h.x, tz - h.z) : 12)
      const mr = Math.hypot(w.input.mx, w.input.mz) > 0.2 && !w.input.aim ? angleTo(w.input.mx, w.input.mz) : rot
      const p = w.nav.nearestFree(h.x + Math.sin(mr) * d, h.z + Math.cos(mr) * d, 0)
      h.setPos(p.x, p.z)
      h.invulnT = Math.max(h.invulnT, 0.4)
      w.emit({ t: 'pillar', x: p.x, z: p.z, r: 1.6, color: 0xc08aff })
      w.sfx('magia', h.x, h.z)
      break
    }
    case 'meteoros': {
      const mt = meteors(w)
      for (let i = 0; i < mt.count; i++) {
        const a = w.rng.range(0, 6.283)
        const q = i === 0 ? 0 : w.rng.range(1.5, 8)
        addZone(w, 'meteoro', tx + Math.cos(a) * q, tz + Math.sin(a) * q, 3.6, 0.9 + i * 0.24, 99, 1.9, mt.type)
      }
      if (pair) sky(w, h.x, h.z)
      break
    }
    /* paladino */
    case 'luz': {
      w.emit({ t: 'pillar', x: h.x, z: h.z, r: 5, color: 0xffeaa0 })
      w.emit({ t: 'ring', x: h.x, z: h.z, r: 7, color: 0xffeaa0 })
      w.sfx('cura', h.x, h.z)
      w.hash.query(h.x, h.z, 7, FOE, list)
      for (const a of list.slice()) {
        heroHit(w, a, 1.9 * k, { skill: true, type: 'sagrado' })
        knock(a, h.x, h.z, 7)
      }
      for (const a of allies(9)) mendAlly(w, a, (18 + st.dmg * 0.7) * st.skill)
      if (pair) dawn(w, allies(12))
      break
    }
    case 'protecao':
      for (const a of allies(12)) a.shield = Math.max(a.shield, (30 + st.dmg * 1.3 + a.maxHp * 0.12) * st.skill * k)
      h.buffT = 6
      if (pair) dawn(w, allies(12))
      w.emit({ t: 'ring', x: h.x, z: h.z, r: 12, color: 0x9fd0ff })
      w.sfx('escudo', h.x, h.z)
      break
    case 'cura':
      for (const a of allies(12)) {
        mendAlly(w, a, (40 + st.dmg * 1.2 + a.maxHp * 0.12) * st.skill)
        if (pair && a.kind === 'soldier') {
          a.hp = a.maxHp
          a.shield = Math.max(a.shield, a.maxHp * 0.3)
        }
      }
      w.emit({ t: 'pillar', x: h.x, z: h.z, r: 4, color: 0xb8ffb0 })
      w.sfx('cura', h.x, h.z)
      break
    case 'ressurreicao': {
      const back = reviveFallen(w, reviveCount(w, !!pair))
      back.forEach((f, i) => {
        const u = unpackSoldier(w, f, h.x + Math.cos(i * 1.57) * 2.5, h.z + Math.sin(i * 1.57) * 2.5)
        u.hp = u.maxHp * (pair ? 1 : 0.7)
        if (pair) u.shield = u.maxHp * 0.3
        w.emit({ t: 'pillar', x: u.x, z: u.z, r: 1.2, color: 0xffeaa0 })
      })
      if (back.length) w.notice(back.length > 1 ? `${back.length} soldados de volta à batalha` : 'Um soldado de volta à batalha', 'epico', 'angel-wings')
      w.sfx('cura', h.x, h.z)
      break
    }
  }
  specSkill(w, sk.id, tx, tz, from)
}

export { damage }
