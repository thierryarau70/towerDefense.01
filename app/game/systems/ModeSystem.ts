import { crewFoe } from './CrewSystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { BOSSES } from '../data/enemies'
import { HUNT, type GoalDef } from '../data/modes'
import type { BossId, EnemyId, ResourceKey, TroopId } from '../data/types'
import { planWave, type WavePlan } from '../data/waves'
import { Building } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { pickMods } from '../data/bossMods'
import { foeHp } from '../data/maps'
import { makeBoss } from '../entities/Boss'
import { makeEnemy } from '../entities/Enemy'
import { hpOf } from './FortressSystem'
import { foeMatch, furyMul } from './FurySystem'
import { curseFoe, curseSize } from './JourneySystem'
import { waveContext } from './EraSystem'
import { sandboxFill } from './SandboxSystem'

/** Por que a partida acabou. */
export type EndCause = 'castelo' | 'heroi' | 'quedas' | 'desistiu' | 'objetivos' | 'tempo' | 'chefes'

/* ------------------------------------------------------------------ começo */

/** Reserva, castelo e nível com que o modo começa. Chamado depois do começo normal. */
export function setupMode(w: World) {
  const R = w.rules
  const s = R.start
  if (R.mode.noBuild) for (const b of w.buildings.slice()) if (b !== w.castle && !b.ring) w.removeBuilding(b)
  if (R.mode.noArmy) w.soldiers.length = 0
  if (!s) return
  for (const k of ['gold', 'wood', 'stone', 'crystals'] as ResourceKey[]) w.res[k] += s[k] ?? 0
  if (s.hero && s.hero > 1) {
    w.hero.level = s.hero
    // poucas escolhas seguidas: a partida precisa começar
    w.pendingLevels += Math.min(6, s.hero - 1)
  }
  if (s.castle && s.castle > 1) {
    w.castle.level = s.castle
    w.castle.maxHp = hpOf(w, 'castelo', s.castle)
    w.castle.hp = w.castle.maxHp
    w.castle.armor = BALANCE.castle.armor(s.castle)
  }
}
/** Tropas do modo, com o que o castelo inicial já permite. */
export function modeTroops(w: World): TroopId[] {
  const n = w.rules.start?.soldiers ?? 0
  const c = w.castle.level
  const kinds: TroopId[] = c >= 3 ? ['cavaleiro', 'arqueiro', 'espadachim', 'lanceiro'] : ['espadachim', 'arqueiro', 'lanceiro']
  return Array.from({ length: n }, (_, i) => kinds[i % kinds.length]!)
}
/** Na campanha o castelo já vem com alguma defesa. */
export function modeBuildings(w: World) {
  const c = w.rules.start?.castle ?? 1
  if (c < 3) return
  for (const [x, z] of [[-1, -1], [1, 1], [-1, 1], [1, -1]].slice(0, c - 1) as [number, number][]) {
    const b = new Building(c >= 4 && x === z ? 'torre_canhao' : 'torre_arqueiros', Math.round(w.castle.cx + 2 + x * 8), Math.round(w.castle.cz + 2 + z * 8), 0)
    b.level = Math.max(1, c - 2)
    w.addBuilding(b)
  }
}

/* ------------------------------------------------------------------ hordas */

/** Inimigo novo com a força da dificuldade. Todos os inimigos da partida nascem aqui. */
export function newFoe(w: World, id: EnemyId | BossId, lvl: number, boss = false, elite = false): Unit {
  const fury = furyMul(w)
  const crew = crewFoe(w, lvl)
  const hp = foeHp(w.map.def, lvl) * w.rules.hp * fury.hp * (boss ? crew.boss : crew.hp)
  const u = boss ? makeBoss(id as BossId, lvl, hp) : makeEnemy(id as EnemyId, lvl, hp, elite)
  u.dmg *= w.rules.dmg * fury.dmg * crew.dmg
  // todos recebem por inteiro o que cada inimigo rende: por isso ele rende menos quando a horda é maior. Chefe vem um só e não muda
  const share = boss ? 1 : crew.budget
  u.xpValue *= fury.gain / share
  u.goldValue *= fury.gain / share
  if (!boss) {
    const m = foeMatch(w, lvl)
    // o desafio aceito pesa nos inimigos comuns; chefes ficam como são
    const c = curseFoe(w)
    u.dmg *= c.dmg
    u.hp = u.maxHp = Math.round(u.maxHp * m.hp * c.hp)
    u.tough = m.hp
    u.sting = m.hit
    u.xpValue *= Math.pow(m.hp, BALANCE.match.gain)
    u.goldValue *= Math.pow(m.hp, BALANCE.match.gain)
  }
  return u
}
export const newMods = (w: World, lvl: number, extra = 0) => pickMods(lvl, w.rng, w.rules.mods + extra)

/** Segundos de preparação antes da wave `n`, com dificuldade, modo e desafio. */
export function prepFor(w: World, n: number, boss = false) {
  const B = BALANCE.waves
  const k = w.rules.prep
  return Math.max(Math.min(B.prepMin, B.prep(1) * k), Math.max(B.prep(n), boss ? B.bossPrep : 0) * k)
}

/** Planeja a wave n com as regras do modo. Na sobrevivência de Veterano é o plano de sempre. */
export function planNext(w: World, n: number, first = false): WavePlan {
  const R = w.rules
  const lvl = Math.max(1, R.level(n))
  const ctx = first ? { kinds: [], sides: [], rules: R.rules, alert: 1 } : waveContext(w, n)
  const ch = R.chapter
  const boss = R.mode.hunt ? HUNT[n - 1] ?? null : ch ? (n === ch.waves ? ch.boss : ch.mid?.[0] === n ? ch.mid[1] : null) : undefined
  const p = planWave(lvl, w.rng, { ...ctx, tweak: { budget: R.budget * (R.mode.hunt ? 0.7 : 1) * curseSize(w, n) * crewFoe(w, n).budget, elite: R.elite + furyMul(w).elite + crewFoe(w, n).elite, sides: R.sides, boss } })
  p.wave = n
  return p
}

/* ------------------------------------------------------------------ objetivos e fim */

export function endRun(w: World, won: boolean, cause: EndCause) {
  if (w.over) return
  w.over = true
  w.won = won
  w.cause = cause
  w.emit({ t: 'gameover' })
}

/** O herói caiu. Devolve se a partida acabou com isso. */
export function heroFell(w: World): boolean {
  const R = w.rules
  if (R.mode.oneLife) endRun(w, false, 'heroi')
  else if (R.falls && w.hero.deaths > R.falls) endRun(w, false, 'quedas')
  return w.over
}

export function goalNow(w: World, g: GoalDef): number {
  switch (g.k) {
    case 'chefe': return w.slain[g.boss!] ?? 0
    case 'wave': return w.wave.phase === 'prep' ? w.wave.n : w.wave.n - 1
    case 'castelo': return w.castle.level
    case 'exercito': return w.soldiers.reduce((n, s) => n + (s.alive && !s.summoned ? 1 : 0), 0)
    case 'torres': return w.buildings.reduce((n, b) => n + (b.ready && b !== w.castle && b.def.attack ? 1 : 0), 0)
    case 'fendas': return w.sealed
    case 'noites': return w.stats.nights
    case 'tomar': return w.map.pois.reduce((n, p) => {
      const s = g.pois!.includes(p.kind) && w.pois.find(q => q.id === p.id)
      return n + (s && (s.claimed || s.won || s.gone) ? 1 : 0)
    }, 0)
  }
}
/** Objetivos da campanha com o andamento. Cumprido uma vez, fica cumprido. */
export const goalList = (w: World) => (w.rules.chapter?.goals ?? []).map((g, i) => ({ text: g.text, need: g.need, now: Math.min(g.need, w.goals[i] ? g.need : goalNow(w, g)), done: !!w.goals[i] }))

/** O que a tela mostra sobre o modo. Na sobrevivência de Veterano, nada. */
export function modeHud(w: World) {
  const R = w.rules
  const c = R.chapter
  const left = Math.max(0, Math.ceil(R.winTime - w.stats.time))
  const goals = goalList(w)
  const line = R.winTime ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
    : R.mode.hunt ? `${Math.min(R.winWave, w.wave.phase === 'prep' ? w.wave.n : w.wave.n - 1)} de ${R.winWave}`
      : goals.length ? `${goals.filter(g => g.done).length} de ${goals.length}` : ''
  return {
    id: R.mode.id, army: !R.mode.noArmy, build: !R.mode.noBuild, icon: R.mode.icon, name: c ? `Capítulo ${c.n}` : R.mode.name, diff: R.diff.id, diffName: R.diff.name, diffIcon: R.diff.icon, diffColor: R.diff.color, line, goals,
    falls: R.falls ? Math.max(0, R.falls - w.hero.deaths) : null, twists: R.twists.map(t => ({ name: t.name, text: t.text, icon: t.icon })), show: R.mode.id !== 'sobrevivencia' || R.diff.id !== 'veterano',
  }
}

export function updateMode(w: World, dt: number) {
  const R = w.rules
  const c = R.chapter
  const free = R.mode.id === 'sandbox'
  if (!c && !R.winTime && !R.mode.hunt && !free) return
  w.modeT -= dt
  if (w.modeT > 0) return
  w.modeT = 0.5
  if (free) return sandboxFill(w)
  let won: EndCause | null = null
  if (c) {
    c.goals.forEach((g, i) => {
      if (w.goals[i] || goalNow(w, g) < g.need) return
      w.goals[i] = true
      w.notice(`Objetivo cumprido: ${g.text}`, 'epico', 'checked-shield')
      w.sfx('conquista')
    })
    if (c.goals.every((_, i) => w.goals[i])) won = 'objetivos'
  } else if (R.winTime) {
    if (w.stats.time >= R.winTime) won = 'tempo'
  } else if (w.wave.phase === 'prep' && w.wave.n >= R.winWave) won = 'chefes'
  if (!won) return
  // um instante para o último golpe aparecer antes da tela de vitória
  if ((w.winT += 0.5) < 2.5) return
  w.sfx('vitoria')
  w.emit({ t: 'pillar', x: w.hero.x, z: w.hero.z, r: 6, color: 0xffd76a })
  endRun(w, true, won)
}

export const causeText: Record<EndCause, string> = {
  castelo: 'O castelo caiu', heroi: 'O herói caiu', quedas: 'O herói caiu vezes demais', desistiu: 'Você encerrou a partida', objetivos: 'Todos os objetivos cumpridos', tempo: 'O castelo resistiu até o fim do tempo', chefes: 'Os nove chefes caíram',
}
export const bossTitle = (id: BossId) => `${BOSSES[id].name}, ${BOSSES[id].title}`
