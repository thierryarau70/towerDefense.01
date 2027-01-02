import type { World } from '../core/World'
import { orderOf } from './SquadSystem'
import { HALF } from '../core/WorldMap'
import { BALANCE } from '../data/balance'
import { angleTo, lerpAngle } from '../core/math'
import type { Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import { NIGHT } from '../data/daynight'
import { landSpeed } from './TerritorySystem'
import { resolveCollision } from './CollisionSystem'

const near: Actor[] = []

export const canAct = (u: Unit) => u.stunT <= 0 && u.freezeT <= 0

/** chefe no ar, entre travar a mira do salto e cair */
export const leaping = (u: Unit) => {
  const c = u.boss?.mode === 'preparo' ? u.boss.cast : null
  const kind = c?.locked && u.boss!.def.abilities[c.i]!.kind
  return kind === 'salto' || kind === 'pouso'
}

/** Integra a velocidade desejada definida pela IA (u.wpX/wpZ), com separação e colisão. */
export function moveUnits(w: World, dt: number) {
  w.each(() => { for (const u of w.mine) if (u.alive) moveUnit(w, u, dt) })
  for (const u of w.enemies) if (u.alive) moveUnit(w, u, dt)
}

function moveUnit(w: World, u: Unit, dt: number) {
  u.spawnAnim = Math.max(0, u.spawnAnim - dt * 2)
  u.attackAnim = Math.max(0, u.attackAnim - dt / u.attackDur)
  let dx = 0
  let dz = 0
  let sp = 0
  const act = canAct(u)
  if (u.boss?.dash) {
    const d = u.boss.dash
    u.x += d.vx * dt
    u.z += d.vz * dt
    const lim = HALF - 4
    u.x = Math.max(-lim, Math.min(lim, u.x))
    u.z = Math.max(-lim, Math.min(lim, u.z))
    u.move = 1
    u.walk += dt * 14
    return
  }
  // em pleno salto: a posição é do golpe, sem colisão nem empurrão
  if (leaping(u)) {
    u.kx = u.kz = 0
    return
  }
  if (act && u.hasWp && u.windup < 0) {
    dx = u.wpX - u.x
    dz = u.wpZ - u.z
    const d = Math.sqrt(dx * dx + dz * dz)
    if (d > 0.12) {
      dx /= d
      dz /= d
      sp = u.speed * u.slowF * (u.hasteT > 0 ? 1.35 : 1) * (u.chargeT > 0 ? 1.85 : 1)
      const M = BALANCE.map
      if (u.kind === 'enemy' && !u.camp && u.x * u.x + u.z * u.z > M.marchFrom * M.marchFrom) sp *= M.march * (w.size / M.size)
      if (w.night && u.team === 1) sp *= NIGHT.foeSpeed
      sp *= landSpeed(w, u)
      if (u.boss && u.boss.rageT > 0) sp *= 1.35
      if (u.team === 0) {
        if (!u.target && orderOf(w, u).formation === 'parede') sp *= 0.82
        sp *= 1 + (u.aura?.speed ?? 0)
        // acelera para alcançar o posto e desacelera ao chegar, evitando tremedeira
        if (!u.target) sp *= d < 1.2 ? Math.max(0.25, d / 1.2) : d > 5 ? 1.25 : 1
      }
    } else {
      dx = dz = 0
    }
  }
  // separação
  let sx = 0
  let sz = 0
  if (!u.flying) {
    const n = w.hash.query(u.x, u.z, u.radius + 0.35, -1, near)
    const max = Math.min(n, 10)
    for (let i = 0; i < max; i++) {
      const o = near[i]!
      if (o === u || (o as Unit).flying) continue
      const ox = u.x - o.x
      const oz = u.z - o.z
      const d2 = ox * ox + oz * oz
      const rr = u.radius + o.radius + 0.12
      if (d2 >= rr * rr) continue
      if (d2 < 1e-5) {
        sx += ((u.id * 13) % 7) - 3
        sz += ((u.id * 7) % 5) - 2
        continue
      }
      const d = Math.sqrt(d2)
      const heavy = Math.min(1.6, o.radius / u.radius)
      const f = ((rr - d) / rr) * heavy * (o.team === u.team ? 1 : 0.8)
      sx += (ox / d) * f
      sz += (oz / d) * f
    }
  }
  if (u.sideT > 0) {
    u.sideT -= dt
    const ox = dx
    dx = dx * 0.35 - dz * u.sideDir
    dz = dz * 0.35 + ox * u.sideDir
  }
  const push = act ? 7.5 : 3
  const k = Math.min(1, dt * 9)
  u.vx += (dx * sp - u.vx) * k
  u.vz += (dz * sp - u.vz) * k
  const ox = u.x
  const oz = u.z
  u.x += (u.vx + sx * push + u.kx) * dt
  u.z += (u.vz + sz * push + u.kz) * dt
  const damp = Math.max(0, 1 - dt * 6)
  u.kx *= damp
  u.kz *= damp
  if (!u.flying) resolveCollision(w, u, u.radius)

  const mx = u.x - ox
  const mz = u.z - oz
  const real = Math.sqrt(mx * mx + mz * mz) / dt
  const ref = Math.max(2, u.speed)
  u.move += (Math.min(1, (sp > 0 ? Math.max(real, sp * 0.4) : real * 0.3) / ref) - u.move) * Math.min(1, dt * 8)
  u.walk += dt * (2.2 + real * 1.75) * (u.move > 0.05 ? 1 : 0) / Math.max(0.8, Math.sqrt(u.scale))

  // orientação: alvo em combate, senão direção do movimento
  const t = u.windTarget ?? u.target
  if (t && t.alive && (u.windup >= 0 || (!u.hasWp && act))) u.rot = lerpAngle(u.rot, angleTo(t.x - u.x, t.z - u.z), Math.min(1, dt * 12))
  else if (sp > 0.5 && real > 0.6) u.rot = lerpAngle(u.rot, angleTo(u.vx, u.vz), Math.min(1, dt * 9))
  else if (u.team === 0 && !u.target && w.hero.alive && orderOf(w, u).command === 'seguir') u.rot = lerpAngle(u.rot, w.hero.heading, Math.min(1, dt * 3))

  // detecção de travamento
  if (sp > 1 && real < sp * 0.22) {
    u.stuckT += dt
    if (u.stuckT > 0.8 && u.sideT <= 0) {
      u.sideT = 0.5
      u.sideDir = w.rng.chance(0.5) ? 1 : -1
    }
    if (u.stuckT > 5) {
      u.stuckT = 0
      const p = w.nav.nearestFree(u.x + w.rng.range(-3, 3), u.z + w.rng.range(-3, 3), u.team)
      u.setPos(p.x, p.z)
    }
  } else {
    u.stuckT = Math.max(0, u.stuckT - dt * 2)
  }
}
