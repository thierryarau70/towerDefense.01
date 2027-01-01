import type { World } from '../core/World'
import { angleTo, wrapAngle } from '../core/math'
import { BALANCE } from '../data/balance'
import { FOE } from '../entities/Actor'
import { specCard } from '../data/specs'
import { damage, knock, type DamageSource } from './CombatSystem'

/** Só quem carrega escudo bloqueia; os outros contam com a esquiva. */
export const canBlock = (w: World) => w.hero.cls === 'guerreiro' || w.hero.cls === 'paladino'

export function updateGuard(w: World, dt: number) {
  const h = w.hero
  const B = BALANCE.hero.guard
  h.dodgeAge += dt
  h.counterT = Math.max(0, h.counterT - dt)
  const want = w.input.block && canBlock(w) && h.alive && h.dashT <= 0 && h.windup < 0 && (h.blocking ? h.energy > 0 : h.energy >= B.min)
  if (want && !h.blocking) h.blockAge = 0
  h.blocking = want
  if (!want) return
  h.blockAge += dt
  // enquanto segura o escudo a energia não volta
  h.energy = Math.max(0, h.energy - (B.drain * (w.spec === 'guardiao' ? 0.5 : 1) + BALANCE.hero.energyRegen) * dt)
}

/** Golpe que chegaria ao herói. Devolve a fração que passa. */
export function guardHit(w: World, v: number, src: DamageSource): number {
  const h = w.hero
  const B = BALANCE.hero.guard
  if (!h.blocking || src.dot || src.pure) return 1
  const ox = src.ox ?? src.from?.x
  const oz = src.oz ?? src.from?.z
  if (ox === undefined || oz === undefined || Math.abs(wrapAngle(angleTo(ox - h.x, oz - h.z) - h.rot)) > B.arc) return 1
  if (h.blockAge < B.parry) {
    counter(w, 'Aparada')
    if (src.melee && src.from) knock(src.from, h.x, h.z, 9)
    return 0
  }
  h.energy = Math.max(0, h.energy - Math.min(40, (v / h.maxHp) * 160) * (w.spec === 'guardiao' ? 0.5 : 1))
  w.sfx('escudo', h.x, h.z)
  w.emit({ t: 'spark', x: h.x + Math.sin(h.rot), y: 1.3, z: h.z + Math.cos(h.rot), type: 'fisico' })
  if (w.spec === 'guardiao' && src.from?.kind === 'enemy') damage(w, src.from, v * (1 + 0.5 * (w.cards[specCard('guardiao', 0)] ?? 0)), { type: 'fisico', from: h, hero: true, dot: true, pure: true })
  return B.through
}

/** Esquiva perfeita: o golpe chegou nos primeiros instantes do rolamento. */
export function perfectDodge(w: World, src: DamageSource) {
  const h = w.hero
  if (h.dashKind !== 'esquiva' || h.dodgeAge > BALANCE.hero.perfect || h.perfectUsed || src.dot) return
  h.perfectUsed = true
  h.energy = Math.min(BALANCE.hero.energyMax, h.energy + BALANCE.hero.dodgeCost)
  counter(w, 'Esquiva perfeita')
}

function counter(w: World, name: string) {
  const h = w.hero
  h.counterT = BALANCE.hero.counter.time
  w.stats.perfects++
  w.sfx('perfeita', h.x, h.z)
  w.emit({ t: 'word', x: h.x, z: h.z, text: name })
  w.emit({ t: 'ring', x: h.x, z: h.z, r: 2.6, color: 0xffe08a })
  // quem está colado perde o ritmo
  const t = w.hash.nearest(h.x, h.z, 3, FOE)
  if (t) w.emit({ t: 'spark', x: t.x, y: 1.4, z: t.z, type: 'sagrado' })
}
