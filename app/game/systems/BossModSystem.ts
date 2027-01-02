import type { Hero } from '../entities/Hero'
import { nearestHero } from './CrewSystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { BossModId } from '../data/bossMods'
import { ALLY, type Actor } from '../entities/Actor'
import { barLife } from '../entities/Boss'
import type { Unit } from '../entities/Unit'
import { addTelegraph, type Telegraph } from './BossSystem'
import { damage, heal } from './CombatSystem'
import { spawnFoe } from './WaveSystem'

const has = (u: Unit, m: BossModId) => !!u.boss?.mods.includes(m)
const M = BALANCE.boss.mods
const list: Actor[] = []

/** Espectral: quase intocável por instantes, e nunca enquanto está exposto ou caído. */
export const veiled = (u: Unit) => has(u, 'espectral') && u.boss!.mode === 'livre' && u.boss!.modT % M.veilEvery > M.veilEvery - M.veilTime

/** Parte do dano que os modificadores deixam passar. */
export const modTaken = (u: Unit) => (veiled(u) ? M.veilTaken : 1) * (has(u, 'blindado') && !u.boss!.breaks && u.boss!.mode !== 'quebrado' ? M.armorTaken : 1)

/** Berserker: ritmo de ataque e de passada conforme a vida que falta. */
export const frenzy = (u: Unit) => has(u, 'berserker') ? 1 + M.frenzy * (1 - u.hp / u.maxHp) : 1

/** Dano causado pelo chefe: vampírico bebe uma parte, com teto por segundo. */
export function modDealt(w: World, u: Unit, v: number) {
  if (!has(u, 'vampirico')) return
  const s = u.boss!
  const q = Math.min(v * M.sip, s.sip)
  s.sip -= q
  if (q > 0) heal(w, u, q)
}

/** Um golpe marcado acabou de cair. */
export function modImpact(w: World, t: Telegraph, hit: Actor[]) {
  const u = t.owner
  if (!u?.boss) return
  if (has(u, 'glacial')) for (const a of hit) {
    if (a.kind === 'hero') (a as Hero).chillT = M.chill
    else if (a.kind === 'soldier') {
      const s = a as Unit
      s.slowT = Math.max(s.slowT, M.chill)
      s.slowF = Math.min(s.slowF, 0.6)
    }
  }
  if (has(u, 'incendiario') && !t.echo) {
    addTelegraph(w, { shape: t.shape, x: t.x, z: t.z, rot: t.rot, r: t.r, inner: t.inner, len: t.len, angle: t.angle, t: M.echoDelay, dmg: t.dmg * M.echoDmg, effect: 'fogo', owner: u, echo: true })
  }
}

export function updateBossMods(w: World, u: Unit, dt: number) {
  const s = u.boss!
  if (!s.mods.length) return
  const t0 = s.modT
  s.modT += dt
  const every = (n: number) => Math.floor(s.modT / n) > Math.floor(t0 / n)
  s.sip = Math.min(barLife(u) * M.sipCap, s.sip + barLife(u) * M.sipCap * dt)
  if (has(u, 'corrompido') && every(0.5)) {
    list.length = 0
    w.hash.query(u.x, u.z, M.rotRadius, ALLY, list)
    for (const a of list.slice()) if (a.kind !== 'building') damage(w, a, a.maxHp * M.rot * 0.5, { type: 'veneno', from: u, dot: true, pure: true })
    if (every(1)) w.emit({ t: 'ring', x: u.x, z: u.z, r: M.rotRadius, color: 0x8fd050 })
  }
  // caído ou mudando de fase ele não comanda nada
  if (s.mode === 'quebrado' || s.mode === 'transicao') return
  if (has(u, 'tempestuoso') && every(M.stormEvery)) {
    const h = nearestHero(w, u.x, u.z)
    const c = h.alive && Math.hypot(h.x - u.x, h.z - u.z) < 22 ? h : u
    for (let i = 0; i < 3; i++) {
      const a = w.rng.range(0, 6.283)
      const q = i === 0 ? 0 : w.rng.range(5, 9)
      addTelegraph(w, { shape: 'circulo', x: c.x + Math.sin(a) * q, z: c.z + Math.cos(a) * q, rot: 0, r: 2.6, t: 1.4 + i * 0.2, dmg: u.dmg * M.stormDmg, effect: 'raio', owner: u, echo: true })
    }
  }
  if (has(u, 'invocador') && every(M.callEvery) && w.enemies.length < 170) {
    for (let i = 0; i < 3; i++) {
      const e = spawnFoe(w, 'orc', u.x + Math.sin(i * 2.09) * 3.5, u.z + Math.cos(i * 2.09) * 3.5)
      e.summoned = true
      e.goldValue *= 0.4
      e.xpValue *= 0.5
    }
    w.emit({ t: 'ring', x: u.x, z: u.z, r: 5, color: 0xc08bff })
  }
}
