import { maxFoes } from './CrewSystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { FOE, type Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import { damage, heal, knock } from './CombatSystem'
import { spawnPickup } from './EconomySystem'
import { spawnFoe, waveEnemies } from './WaveSystem'

const R = BALANCE.rift

/** Fenda aberta, da era ou do Abismo. `out` e `cd`: criaturas já soltas nesta wave e espera pela próxima. */
export interface Tear { x: number; z: number; seal: number; out?: number; cd?: number }

/** Enquanto está aberta no combate, a fenda solta mais gente da horda, com teto por wave. */
export function tearStep(w: World, r: Tear, dt: number) {
  if (w.wave.phase !== 'combate' || w.hold || (r.out ?? 0) >= R.max) return
  r.cd = (r.cd ?? R.first) - dt
  if (r.cd > 0) return
  r.cd = R.every
  if (waveEnemies(w) >= maxFoes(w)) return
  const pool = w.wave.plan.spawns.filter(s => !s.boss && !s.mark)
  if (!pool.length) return
  r.out = (r.out ?? 0) + 1
  spawnFoe(w, w.rng.pick(pool).id, r.x, r.z)
  w.emit({ t: 'pillar', x: r.x, z: r.z, r: 1.6, color: 0xff2f5e })
}

const near: Actor[] = []
/** Fechar é virada de luta: a fenda implode sobre a horda, cura o herói e o deixa em fúria. */
export function sealTear(w: World, x: number, z: number) {
  w.sealed++
  w.emit({ t: 'boom', x, z, r: R.blast.r, type: 'arcano' })
  w.emit({ t: 'pillar', x, z, r: 4, color: 0xffd76a })
  w.hash.query(x, z, R.blast.r, FOE, near)
  for (const a of [...near]) {
    if (!a.alive) continue
    damage(w, a, a.maxHp * ((a as Unit).boss ? R.blast.boss : R.blast.hurt), { type: 'arcano', pure: true, hero: true })
    knock(a, x, z, 6)
  }
  for (const h of w.heroes) {
    heal(w, h, h.maxHp * R.heal)
    h.riftT = R.rage.t
  }
  for (let i = 0; i < R.crystals; i++) spawnPickup(w, 'crystals', x, z, 1)
  w.each(() => w.gain({ gold: R.gold[0]! + w.level * R.gold[1]! }))
  w.notice(`Fenda fechada! A implosão feriu a horda e você causa mais ${Math.round(R.rage.dmg * 100)}% de dano por ${R.rage.t} s`, 'epico', 'portal')
  w.sfx('explosao', x, z)
  w.sfx('cura')
}
