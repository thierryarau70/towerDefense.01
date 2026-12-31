import type { World } from '../core/World'
import type { BossAbility } from '../data/enemies'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { DamageType } from '../entities/Projectile'
import type { Unit } from '../entities/Unit'
import { wrapAngle } from '../core/math'
import { act, followField } from './AISystem'
import { damage, heal, knock } from './CombatSystem'
import { edgeDist, pointToActor } from './CollisionSystem'
import { spawnFoe } from './WaveSystem'

/** Aviso no chão antes de um golpe poderoso: dá tempo de esquivar. */
export interface Telegraph {
  id: number
  shape: 'circulo' | 'cone' | 'linha' | 'anel'
  x: number
  z: number
  rot: number
  /** raio externo ou meia-largura da linha */
  r: number
  inner: number
  len: number
  angle: number
  t: number
  total: number
  dmg: number
  effect: NonNullable<BossAbility['effect']>
  owner: Unit | null
}
let tid = 1

export function addTelegraph(w: World, t: Omit<Telegraph, 'id' | 'total' | 'inner' | 'len' | 'angle'> & Partial<Pick<Telegraph, 'inner' | 'len' | 'angle'>>) {
  w.telegraphs.push({ inner: 0, len: 0, angle: 0, ...t, total: t.t, id: tid++ })
}

export function insideTelegraph(t: Telegraph, x: number, z: number, pad: number): boolean {
  const dx = x - t.x
  const dz = z - t.z
  const d = Math.sqrt(dx * dx + dz * dz)
  switch (t.shape) {
    case 'circulo': return d <= t.r + pad
    case 'anel': return d <= t.r + pad && d >= t.inner - pad
    case 'cone': return d <= t.r + pad && (d < 1.5 || Math.abs(wrapAngle(Math.atan2(dx, dz) - t.rot)) <= t.angle / 2 + pad / Math.max(1, d))
    case 'linha': {
      const s = Math.sin(t.rot)
      const c = Math.cos(t.rot)
      const along = dx * s + dz * c
      const side = Math.abs(dx * c - dz * s)
      return along >= -pad && along <= t.len + pad && side <= t.r + pad
    }
  }
}

const TYPE: Record<Telegraph['effect'], DamageType> = { fogo: 'fogo', gelo: 'gelo', raio: 'raio', terra: 'fisico', sombra: 'arcano' }

export function updateTelegraphs(w: World, dt: number) {
  if (!w.telegraphs.length) return
  for (const t of w.telegraphs) {
    t.t -= dt
    if (t.t > 0) continue
    if (t.owner && !t.owner.alive) continue
    const type = TYPE[t.effect]
    const cx = t.shape === 'linha' ? t.x + Math.sin(t.rot) * t.len * 0.5 : t.shape === 'cone' ? t.x + Math.sin(t.rot) * t.r * 0.5 : t.x
    const cz = t.shape === 'linha' ? t.z + Math.cos(t.rot) * t.len * 0.5 : t.shape === 'cone' ? t.z + Math.cos(t.rot) * t.r * 0.5 : t.z
    if (t.shape === 'linha') for (let i = 1; i <= 5; i++) w.emit({ t: 'boom', x: t.x + (Math.sin(t.rot) * t.len * i) / 5, z: t.z + (Math.cos(t.rot) * t.len * i) / 5, r: t.r * 1.2, type })
    else if (t.shape === 'cone') for (let i = 0; i < 6; i++) {
      const a = t.rot + (i / 5 - 0.5) * t.angle * 0.8
      const q = t.r * (0.4 + 0.45 * ((i * 7) % 3) / 2)
      w.emit({ t: 'boom', x: t.x + Math.sin(a) * q, z: t.z + Math.cos(a) * q, r: 2.4, type })
    }
    else if (t.shape === 'anel') {
      w.emit({ t: 'ring', x: t.x, z: t.z, r: t.r, color: 0xffb060 })
      for (let i = 0; i < 8; i++) w.emit({ t: 'boom', x: t.x + Math.sin(i * 0.785) * (t.r + t.inner) * 0.5, z: t.z + Math.cos(i * 0.785) * (t.r + t.inner) * 0.5, r: 1.8, type })
    }
    else w.emit({ t: 'boom', x: cx, z: cz, r: t.r, type })
    w.emit({ t: 'shake', v: Math.min(0.5, 0.12 + t.r * 0.03) })
    w.sfx(t.effect === 'terra' ? 'terremoto' : t.effect === 'raio' ? 'raio' : 'explosao', cx, cz)
    const reach = Math.max(t.r, t.len) + 1
    const list: Actor[] = []
    w.hash.query(t.x, t.z, reach, ALLY, list)
    for (const a of list) {
      if (!insideTelegraph(t, a.x, a.z, a.radius * 0.6)) continue
      damage(w, a, t.dmg, { type, from: t.owner })
      knock(a, t.x, t.z, 8)
    }
    for (const b of w.buildings.slice()) {
      if (!b.alive) continue
      const q = pointToActor(t.x, t.z, b)
      if (q > reach) continue
      if (insideTelegraph(t, b.x, b.z, Math.max(b.hw, b.hd))) damage(w, b, t.dmg * 0.7, { type, from: t.owner, siege: t.owner?.siege ?? 1 })
    }
  }
  w.telegraphs = w.telegraphs.filter(t => t.t > 0)
}

export function updateBosses(w: World, dt: number) {
  for (const u of w.enemies) {
    if (!u.alive || !u.boss) continue
    const s = u.boss
    const ratio = u.hp / u.maxHp
    const phase = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3
    if (phase > s.phase) {
      s.phase = phase
      s.rageT = Math.max(s.rageT, 4)
      s.cds = s.cds.map(c => Math.min(c, 2.5))
      w.notice(phase === 2 ? `${s.def.name} muda de postura!` : `${s.def.name} está enfurecido!`, 'ruim', 'crowned-skull')
      w.emit({ t: 'ring', x: u.x, z: u.z, r: 8, color: 0xff5040 })
      w.emit({ t: 'shake', v: 0.6 })
      w.sfx('chefe')
      const list: Actor[] = []
      w.hash.query(u.x, u.z, 7, ALLY, list)
      for (const a of list) knock(a, u.x, u.z, 12)
    }
    s.rageT -= dt

    if (s.dash) {
      const d = s.dash
      d.t -= dt
      const list: Actor[] = []
      w.hash.query(u.x, u.z, d.radius, ALLY, list)
      for (const a of list) {
        if (d.hit.has(a.id)) continue
        d.hit.add(a.id)
        damage(w, a, d.dmg, { type: 'fisico', from: u })
        knock(a, u.x, u.z, 14)
      }
      if (!u.flying) {
        const b = w.nearestBuilding(u.x, u.z, d.radius * 0.8, x => !x.def.walkable && !d.hit.has(x.id))
        if (b) {
          d.hit.add(b.id)
          damage(w, b, d.dmg, { type: 'fisico', from: u, siege: u.siege })
          if (b.alive) d.t = 0
        }
      }
      w.emit({ t: 'dust', x: u.x, z: u.z, n: 2 })
      if (d.t <= 0) {
        s.dash = null
        if (!u.flying && w.nav.enemyCost[0] !== undefined) {
          const p = w.nav.nearestFree(u.x, u.z, FOE)
          if (Math.hypot(p.x - u.x, p.z - u.z) > 2) {
            u.x = p.x
            u.z = p.z
          }
        }
      }
      continue
    }

    if (s.castT > 0) {
      s.castT -= dt
      u.hasWp = false
      u.attackAnim = Math.max(u.attackAnim, Math.min(1, s.castT + 0.35))
      continue
    }

    const h = w.hero
    let t: Actor | null = null
    if (h.alive && Math.hypot(h.x - u.x, h.z - u.z) < 15) t = h
    t ??= w.hash.nearest(u.x, u.z, 14, ALLY)
    if (t && !u.flying && !u.projectile && !w.nav.clearLine(u.x, u.z, t.x, t.z, FOE)) t = null

    for (let i = 0; i < s.cds.length; i++) s.cds[i]! -= dt * (phase === 3 ? 1.35 : phase === 2 ? 1.15 : 1)
    const near = t ?? (edgeDist(u, w.castle) < 12 ? w.castle : w.nearestBuilding(u.x, u.z, 7, b => !b.def.walkable))
    if (near && u.windup < 0) {
      let used = false
      for (let i = 0; i < s.def.abilities.length && !used; i++) {
        const a = s.def.abilities[i]!
        if (s.cds[i]! > 0 || phase < a.phase || !inReach(u, a, near)) continue
        s.cds[i] = a.cd
        cast(w, u, a, near)
        used = true
      }
      if (used) continue
    }

    u.thinkT -= dt
    if (u.thinkT <= 0) {
      u.thinkT = 0.2
      moveBoss(w, u, t)
    }
    act(w, u, dt)
  }
}

function moveBoss(w: World, u: Unit, t: Actor | null) {
  if (t) {
    u.target = t
    if (edgeDist(u, t) > u.range * 0.8) {
      u.wpX = t.x
      u.wpZ = t.z
      u.hasWp = true
    } else {
      u.hasWp = false
    }
    return
  }
  const dC = edgeDist(u, w.castle)
  if (dC <= u.range * 0.9) {
    u.target = w.castle
    u.hasWp = false
    return
  }
  if (u.flying) {
    const b = w.nearestBuilding(u.x, u.z, u.range * 0.8, x => !!x.def.attack)
    u.target = b
    u.wpX = w.castle.x
    u.wpZ = w.castle.z
    u.hasWp = !b
    return
  }
  const block = followField(w, u, w.nav.toCastle, FOE)
  u.target = block
  if (block && edgeDist(u, block) <= u.range * 0.85) u.hasWp = false
}

function inReach(u: Unit, a: BossAbility, t: Actor) {
  const d = edgeDist(u, t)
  switch (a.kind) {
    case 'circulo':
    case 'cone': return d < (a.radius ?? 5) * 0.85
    case 'aneis': return d < (a.radius ?? 8) * 0.8
    case 'linha':
    case 'investida': return d < (a.length ?? 12) * 0.9 && d > (a.kind === 'investida' ? 3 : -5)
    case 'cura': return u.hp < u.maxHp * 0.6
    default: return d < 20
  }
}

function cast(w: World, u: Unit, a: BossAbility, t: Actor) {
  const s = u.boss!
  const rot = Math.atan2(t.x - u.x, t.z - u.z)
  const dmg = u.dmg * a.dmg
  const effect = a.effect ?? 'terra'
  u.rot = rot
  s.castT = a.windup
  s.castName = a.name
  w.emit({ t: 'cast', name: a.name })
  const base = { x: u.x, z: u.z, rot, t: a.windup, dmg, effect, owner: u }
  switch (a.kind) {
    case 'circulo': {
      const d = Math.min(u.range + 1, Math.hypot(t.x - u.x, t.z - u.z))
      addTelegraph(w, { ...base, shape: 'circulo', x: u.x + Math.sin(rot) * d * 0.7, z: u.z + Math.cos(rot) * d * 0.7, r: a.radius! })
      break
    }
    case 'cone':
      addTelegraph(w, { ...base, shape: 'cone', r: a.radius!, angle: a.angle! })
      break
    case 'linha':
      addTelegraph(w, { ...base, shape: 'linha', r: a.radius!, len: a.length! })
      break
    case 'investida': {
      // o aviso serve de guia; o dano vem do corpo do chefe durante a corrida
      addTelegraph(w, { ...base, shape: 'linha', r: a.radius!, len: a.length!, dmg: 0 })
      const time = a.length! / 26
      w.after(a.windup, () => {
        if (u.alive) s.dash = { t: time, vx: Math.sin(rot) * 26, vz: Math.cos(rot) * 26, dmg, hit: new Set(), radius: a.radius! }
      })
      break
    }
    case 'chuva':
      for (let i = 0; i < a.count!; i++) {
        const q = i === 0 ? 0 : w.rng.range(2, 11)
        const ang = w.rng.range(0, 6.283)
        addTelegraph(w, { ...base, shape: 'circulo', x: t.x + Math.cos(ang) * q, z: t.z + Math.sin(ang) * q, r: a.radius!, t: a.windup + i * 0.12 })
      }
      break
    case 'aneis': {
      const R = a.radius!
      ;[[0, 0.38], [0.38, 0.7], [0.7, 1]].forEach(([i, o], k) =>
        addTelegraph(w, { ...base, shape: i === 0 ? 'circulo' : 'anel', inner: R * i!, r: R * o!, t: a.windup + k * 0.55 }))
      break
    }
    case 'invocar':
      w.after(a.windup, () => {
        if (!u.alive || w.enemies.length > 170) return
        for (let i = 0; i < a.count!; i++) {
          const g = (i / a.count!) * 6.283
          const e = spawnFoe(w, a.summon!, u.x + Math.cos(g) * 3.5, u.z + Math.sin(g) * 3.5)
          e.summoned = true
          e.goldValue *= 0.4
          e.xpValue *= 0.5
        }
        w.emit({ t: 'ring', x: u.x, z: u.z, r: 5, color: 0xd05040 })
      })
      break
    case 'furia':
      s.rageT = 8
      w.emit({ t: 'ring', x: u.x, z: u.z, r: 5, color: 0xff4020 })
      break
    case 'cura':
      w.after(a.windup, () => {
        if (u.alive) {
          heal(w, u, u.maxHp * 0.07)
          w.emit({ t: 'pillar', x: u.x, z: u.z, r: 3, color: 0x58d6a0 })
        }
      })
      break
  }
}
