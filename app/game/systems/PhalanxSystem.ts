import type { World } from '../core/World'
import { TROOPS } from '../data/troops'
import type { TroopId } from '../data/types'
import { BALANCE } from '../data/balance'
import { type Actor, FOE } from '../entities/Actor'
import type { Building } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import type { DamageSource } from './CombatSystem'
import { ringLevel } from './ConstructionSystem'
import { hasFury } from './FurySystem'

/** Formação cerrada da horda e guarnição das torres: o que faz construir e treinar valerem nas waves altas. */
const near: Actor[] = []

/** 0 a 1: quanto da formação a wave atual já tem. Fora de quem não pode construir nem recrutar. */
export function formationK(w: World) {
  const F = BALANCE.formation
  if (!hasFury(w) || w.rules.mode.noBuild) return 0
  return Math.min(1, Math.max(0, (w.level - F.from + 1) / (F.full - F.from + 1)))
}

/** Abre a formação em volta de quem foi atingido. */
function breakOpen(w: World, u: Unit) {
  const F = BALANCE.formation
  const until = w.time + F.open
  // a vizinhança só é procurada na virada de fechada para aberta
  if (u.openT < w.time) {
    const n = w.hash.query(u.x, u.z, F.reach, FOE, near)
    for (let i = 0; i < n; i++) (near[i] as Unit).openT = until
  }
  u.openT = until
}

/** Multiplicador do golpe em um inimigo comum. Tropa treinada e torre do jogador abrem a formação; o herói a enfrenta ou aproveita a brecha. */
export function formationTaken(w: World, u: Unit, src: DamageSource) {
  if (u.boss || u.camp) return 1
  const k = formationK(w)
  if (!k) return 1
  if ((src.from?.kind === 'soldier' && !(src.from as Unit).summoned) || (src.tower && !src.keep)) {
    breakOpen(w, u)
    return 1
  }
  if (!src.hero) return 1
  const F = BALANCE.formation
  if (u.openT >= w.time) return 1 + F.cross * k
  // atordoado ou congelado, o inimigo baixa o escudo, mas a linha em volta continua de pé
  return 1 - F.cut * k * (u.stunT > 0 || u.freezeT > 0 ? F.daze : 1)
}

/** O máximo que um golpe do herói tira de quem está em formação fechada. */
export function formationCap(w: World, u: Unit, src: DamageSource) {
  if (!src.hero || u.boss || u.camp || u.openT >= w.time) return Infinity
  const k = formationK(w)
  return k ? u.maxHp * Math.pow(BALANCE.formation.cap, k) : Infinity
}

/** Torre que o jogador ergueu, ou evoluiu além do que o castelo dá de graça. */
export const garrisoned = (w: World, b: Building) => b !== w.castle && !!b.def.attack && (!b.ring || b.level > ringLevel(w, b.type))

/** Dano e resistência da torre diante da horda desta wave; 1 até a wave `watch.from`. */
export function watchOf(w: World, b: Building) {
  const W = BALANCE.watch
  const l = w.level
  if (l <= W.from || !garrisoned(w, b)) return { dmg: 1, hp: 1 }
  const { hpScale, dmgScale } = BALANCE.waves
  return { dmg: Math.pow(hpScale(l) / hpScale(W.from), W.dmg), hp: Math.pow(dmgScale(l) / dmgScale(W.from), W.hp) }
}

/** O mesmo para a tropa treinada no quartel; invocados e mercenários de carta ficam de fora. */
export function drillOf(w: World, s: Unit) {
  const D = BALANCE.drill
  const l = w.level
  if (l <= D.from || s.summoned || !hasFury(w)) return { dmg: 1, hp: 1 }
  const { hpScale, dmgScale } = BALANCE.waves
  return { dmg: Math.pow(hpScale(l) / hpScale(D.from), D.dmg), hp: Math.pow(dmgScale(l) / dmgScale(D.from), D.hp) }
}

/** 0 a 1: torres de pé e tropa da casa diante do que o castelo pede para se manter de pé numa luta. */
export function garrison(w: World) {
  const H = BALANCE.hands
  let t = 0
  for (const b of w.buildings) if (b.ready && b.hp > 0 && garrisoned(w, b)) t++
  let p = 0
  for (const s of w.soldiers) if (s.alive && !s.summoned) p += TROOPS[s.def as TroopId].pop
  return Math.min(1, t / H.towers + p / H.pop)
}

/** Parte do conserto do castelo que a guarnição dá conta agora. Inteiro fora de combate. */
export function handsOn(w: World) {
  const k = w.wave.phase === 'combate' ? formationK(w) : 0
  return k ? 1 - k * (1 - Math.max(BALANCE.hands.least, w.garrison)) : 1
}

/** Multiplicador do dano que o castelo recebe: a guarnição o protege, e muralha vazia é mais fácil de arrombar. */
export function castleHeld(w: World) {
  const k = formationK(w)
  const g = Math.min(1, w.garrison)
  return 1 + k * (BALANCE.hands.bare * (1 - g) - BALANCE.hands.hold * g)
}

export function formationHud(w: World) {
  const k = formationK(w)
  if (!k) return null
  const p = (v: number) => Math.round(v * 100)
  const g = Math.round(w.garrison * 100)
  return { garrison: g, cut: p(BALANCE.formation.cut * k), text: `A horda avança de escudos unidos: seus golpes ferem ${p(BALANCE.formation.cut * k)}% menos. Um golpe de tropa treinada ou de torre sua abre a formação por ${BALANCE.formation.open} s, e a brecha rende ${p(BALANCE.formation.cross * k)}% a mais para você. Atordoar ou congelar abre meia brecha. Chefes não usam formação. Guarnição do castelo em ${g}%: torres suas e tropas o protegem e o consertam durante a luta.` }
}
