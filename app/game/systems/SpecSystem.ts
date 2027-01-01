import { rankOf, UPGRADE_MAP } from '../data/upgrades'
import type { World } from '../core/World'
import { SPEC_LEVEL, SPEC_ULT_LEVEL, specCard, SPECS, type SpecId } from '../data/specs'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { DamageType } from '../entities/Projectile'
import type { Unit } from '../entities/Unit'
import { addZone, applyEffect, chainLightning, explode, heal, knock } from './CombatSystem'
import { bleed, undead } from './ReactionSystem'
import { addMorale } from './VeteranSystem'
import { evoAvailable, evoKill, evoRank, evoSkill, evoTick, formArmy, formDeals, formHaste, formTakes } from './EvolutionSystem'

/* Regras das doze especializações. `n(w, 0..2)` é quantas cartas da passiva, da habilidade e da suprema o jogador tem, somadas ao que as evoluções valem. */
export const pathRank = (w: World, i: 0 | 1 | 2) => (w.spec ? rankOf(UPGRADE_MAP[specCard(w.spec, i)]!, w.cards[specCard(w.spec, i)] ?? 0) + evoRank(w, i) : 0)
const n = pathRank
const is = (w: World, id: SpecId) => w.spec === id
export const specAvailable = (w: World) => !w.spec && w.hero.level >= Math.max(SPEC_LEVEL, w.specWait)
/** Há uma escolha de caminho ou de evolução esperando. */
export const choiceReady = (w: World) => specAvailable(w) || evoAvailable(w)
export const ultEvolved = (w: World) => !!w.spec && w.hero.level >= SPEC_ULT_LEVEL
const ult = (w: World, id: SpecId) => is(w, id) && ultEvolved(w)

export function chooseSpec(w: World, id: SpecId): boolean {
  if (!specAvailable(w) || SPECS[id].cls !== w.hero.cls) return false
  w.spec = id
  w.recalc()
  const h = w.hero
  h.hp = h.maxHp
  w.emit({ t: 'pillar', x: h.x, z: h.z, r: 3, color: 0xffd76a })
  w.sfx('promocao', h.x, h.z)
  w.notice(`${SPECS[id].name}: ${SPECS[id].motto}`, 'epico', SPECS[id].icon)
  return true
}
/** Decidir depois: a escolha volta dois níveis adiante. */
export function postponeSpec(w: World) {
  w.specWait = w.hero.level + 2
}

/* ------------------------------------------------------------ invocações */

export function summon(w: World, def: 'espadachim' | 'berserker', look: string | null, count: number, x: number, z: number, time: number) {
  for (let i = 0; i < count; i++) {
    const a = (i / Math.max(1, count)) * 6.283
    const u = w.addSoldier(def, x + Math.sin(a) * 2, z + Math.cos(a) * 2, Math.min(20, 1 + Math.floor(w.hero.level / 2)))
    u.summoned = true
    u.look = look
    u.ghostT = time
    if (look === 'lobo') u.speed *= 1.3
    w.emit({ t: 'pillar', x: u.x, z: u.z, r: 1, color: look === 'servo' ? 0x58f0a8 : look ? 0xd8b070 : 0x8fc8ff })
  }
}
const count = (w: World, look: string) => w.soldiers.reduce((t, u) => t + (u.alive && u.look === look ? 1 : 0), 0)

/** Matilha permanente, do Caçador e da carta Senhor das Feras. Cada lobo perdido volta em 14 s. */
function pack(w: World, dt: number) {
  const want = (is(w, 'cacador') ? 1 + n(w, 0) : 0) + 2 * w.effect('beasts') + (w.synergies.has('alcateia') ? 2 : 0)
  const h = w.hero
  if (!want || !h.alive || (h.packCd -= dt) > 0) return
  const have = w.soldiers.filter(u => u.alive && u.look === 'lobo' && u.ghostT > 500).length
  if (have < want) summon(w, 'berserker', 'lobo', 1, h.x, h.z, 1e6)
  h.packCd = have + 1 < want ? 1 : 14
}

/* ------------------------------------------------------------ a cada passo */

export function specTick(w: World, dt: number) {
  const h = w.hero
  h.specT = Math.max(0, h.specT - dt)
  w.sanctT = Math.max(0, w.sanctT - dt)
  pack(w, dt)
  if (!w.spec) return
  evoTick(w, dt)
  h.aimT = h.move < 0.12 && h.dashT <= 0 ? h.aimT + dt : 0
  if ((h.specCd -= dt) > 0) return
  if (is(w, 'sacerdote')) {
    h.specCd = 2
    const l: Actor[] = []
    w.hash.query(h.x, h.z, 14, ALLY, l)
    const a = l.filter(x => x.hp < x.maxHp * 0.98).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0]
    if (!a) return
    heal(w, a, a.maxHp * (0.12 + 0.05 * n(w, 0)))
    w.emit({ t: 'beam', pts: [h.x, 2, h.z, a.x, 1.2, a.z], color: 0xd8ffb0 })
  }
}

/* ------------------------------------------------------------ dano */

/** Multiplicador do dano do herói contra este alvo. */
export const specDeals = (w: World, u: Unit, skill: boolean) => pathDeals(w, u, skill) * formDeals(w)
function pathDeals(w: World, u: Unit, skill: boolean) {
  const h = w.hero
  switch (w.spec) {
    case 'berserker': return 1 + (0.6 + 0.15 * n(w, 0)) * (1 - h.hp / h.maxHp)
    case 'elite': return !skill && h.aimT >= 1 ? 1.4 + 0.15 * n(w, 0) : 1
    case 'criomante': return u.slowT > 0 || u.freezeT > 0 ? 1.2 + 0.08 * n(w, 0) : 1
    case 'inquisidor': return u.boss || u.elite || undead(u) ? 1.25 + 0.1 * n(w, 0) : 1
  }
  return 1
}
export const specHaste = (w: World) => (is(w, 'berserker') ? 1 + 0.3 * (1 - w.hero.hp / w.hero.maxHp) : 1) * formHaste(w)
export const frenzy = (w: World) => is(w, 'berserker') && w.hero.specT > 0

/** Depois de um acerto do herói. */
export function specHit(w: World, u: Unit, type: DamageType, skill: boolean) {
  const h = w.hero
  if (frenzy(w)) heal(w, h, h.maxHp * 0.006, false)
  if (!u.alive) return
  if (is(w, 'criomante') && !skill) applyEffect(w, u, 'gelo', 1, h.stats.dmg)
  if (is(w, 'elemental') && (type === 'fogo' || type === 'gelo' || type === 'raio')) applyEffect(w, u, type, 1 + 0.5 * n(w, 0), h.stats.dmg)
}

/** Inimigo eliminado pelo herói. */
export function specKill(w: World, u: Unit, skill: boolean, chained: boolean) {
  const h = w.hero
  evoKill(w, u, chained)
  if (is(w, 'berserker') && skill && h.dashT > 0 && h.dashKind === 'investida') h.cds.q = 0
  if (is(w, 'piromante') && u.burnT > 0 && !chained) {
    const { x, z } = u
    w.after(0.1, () => explode(w, x, z, 3, h.stats.dmg * 0.8 * (1 + 0.4 * n(w, 0)), 'fogo', { hero: true, dot: true, chain: true }))
  }
  if (is(w, 'necromante') && !u.boss && count(w, 'servo') < 5 + n(w, 0) + (w.effect('undeadarmy') ? 6 : 0) && w.rng.chance(0.18 + 0.06 * n(w, 0))) summon(w, 'espadachim', 'servo', 1, u.x, u.z, 20)
}

/** Dano que chega ao herói. */
export function specTakes(w: World) {
  const k = formTakes(w)
  if (!is(w, 'protetor')) return k
  return k * (1 - Math.min(0.24, 0.03 * w.soldiers.reduce((t, s) => t + (s.alive && Math.hypot(s.x - w.hero.x, s.z - w.hero.z) < 8 ? 1 : 0), 0)))
}
export const auraCut = (w: World) => (is(w, 'protetor') ? Math.max(0.35, 0.7 - 0.05 * n(w, 0)) : 0.8)
/** Dano de um soldado sob o comando do herói. */
export function specArmy(w: World, u: Unit) {
  const k = formArmy(w)
  if (!is(w, 'comandante') || !w.hero.alive) return k
  const near = Math.hypot(u.x - w.hero.x, u.z - w.hero.z) < 14
  return k * (1 + (near ? 0.12 + 0.06 * n(w, 0) : 0) + (w.hero.specT > 0 ? 0.25 + 0.12 * n(w, 2) : 0))
}
/** Nenhum aliado perto do Protetor cai enquanto a promessa dura. */
export const spared = (w: World, a: Actor) => w.sanctT > 0 && a.team === ALLY && a.kind !== 'building' && Math.hypot(a.x - w.hero.x, a.z - w.hero.z) < 16

/* ------------------------------------------------------------ habilidades */

/** Números que a habilidade base consulta. */
export const specSkillMul = (w: World, id: string) => {
  if (is(w, 'berserker') && id === 'investida') return 1 + 0.4 * n(w, 1)
  if (ult(w, 'elite') && id === 'chuva') return 1.3 + 0.2 * n(w, 2)
  if (is(w, 'cacador') && id === 'armadilha') return 1.5 + 0.25 * n(w, 1)
  if (is(w, 'elemental') && id === 'leque') return 1.2 + 0.2 * n(w, 1)
  if (is(w, 'inquisidor') && id === 'luz') return 1.4 + 0.2 * n(w, 1)
  if (is(w, 'protetor') && id === 'protecao') return 1.5 + 0.25 * n(w, 1)
  return 1
}
export const pierceGain = (w: World) => (is(w, 'elite') ? 0.25 + 0.1 * n(w, 1) : 0)
export const freezeReach = (w: World) => (is(w, 'criomante') ? { r: 13, t: 2.8 + 0.8 + 0.4 * n(w, 1) } : { r: 9, t: 2.8 })
export const meteors = (w: World) => ({ count: 9 + (ult(w, 'piromante') ? 4 + 2 * n(w, 2) : 0), type: (ult(w, 'criomante') ? 'gelo' : 'fogo') as DamageType })
export const reviveCount = (w: World, pair: boolean) => (ult(w, 'sacerdote') ? 8 + 2 * n(w, 2) : 4) + (pair ? 2 : 0)
/** A suprema vale a pena mesmo sem ninguém para levantar. */
export const reviveAnyway = (w: World) => ult(w, 'inquisidor') || ult(w, 'protetor')
/** Elemento da próxima flecha. */
export const arrowKind = (w: World, i: number) => (is(w, 'elemental') ? (['fogo', 'gelo', 'raio'] as const)[i % 3]! : undefined)

const burnGround = (w: World, x: number, z: number, t: number) => {
  if (w.zones.filter(q => q.kind === 'chamas').length < 12) addZone(w, 'chamas', x, z, 3.4, t + n(w, 1), 0.5, 0.3 * (1 + 0.25 * n(w, 1)), 'fogo')
}
/** Bola de Fogo ou meteoro tocou o chão. */
export function specLanding(w: World, kind: 'bola' | 'meteoro', x: number, z: number) {
  if (kind === 'bola' && is(w, 'piromante')) burnGround(w, x, z, 4)
  if (kind === 'meteoro' && ult(w, 'piromante')) burnGround(w, x, z, 3)
}
export const cometFreeze = (w: World) => 1.2 + 0.4 * n(w, 2)
/** Quem caiu na armadilha do Caçador. */
export function trapped(w: World, u: Unit) {
  if (!is(w, 'cacador') || !u.alive) return
  bleed(u, w.hero.stats.dmg * 2)
  u.markT = Math.max(u.markT, 5)
}
export function rained(w: World, u: Unit) {
  if (ult(w, 'elite')) u.markT = Math.max(u.markT, 5)
}

/** O que o caminho acrescenta logo depois da habilidade. */
export function specSkill(w: World, id: string, tx: number, tz: number, from: { x: number; z: number }) {
  const h = w.hero
  const foes = (x: number, z: number, r: number) => { const l: Actor[] = []; w.hash.query(x, z, r, FOE, l); return l as Unit[] }
  const near = (r: number) => w.soldiers.filter(s => s.alive && Math.hypot(s.x - h.x, s.z - h.z) < r)
  const mend = (r: number, k: number) => { for (const b of w.buildings) if (b.ready && Math.hypot(b.x - h.x, b.z - h.z) < r) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * k) }
  evoSkill(w, id)
  switch (w.spec) {
    case 'berserker':
      if (id === 'terremoto' && ultEvolved(w)) h.specT = 8 + 2 * n(w, 2)
      break
    case 'guardiao':
      if (id === 'provocacao') {
        for (const u of foes(h.x, h.z, 12)) if (!u.flying) knock(u, 2 * u.x - h.x, 2 * u.z - h.z, Math.min(16, Math.hypot(u.x - h.x, u.z - h.z) * 2))
        for (const s of near(12)) s.shield = Math.max(s.shield, s.maxHp * (0.2 + 0.1 * n(w, 1)))
      }
      if (id === 'terremoto' && ultEvolved(w)) {
        const k = 0.3 + 0.15 * n(w, 2)
        h.shield = Math.max(h.shield, h.maxHp * k)
        for (const s of near(16)) s.shield = Math.max(s.shield, s.maxHp * k)
        mend(16, 0.1)
      }
      break
    case 'comandante':
      if (id === 'grito') summon(w, 'espadachim', null, 3 + n(w, 1), h.x, h.z, 14)
      if (id === 'terremoto' && ultEvolved(w)) {
        h.specT = 10
        addMorale(w, 100)
        for (const s of w.soldiers) s.hasteT = Math.max(s.hasteT, 10)
        w.sfx('trombeta', h.x, h.z)
      }
      break
    case 'cacador':
      if (id === 'chuva' && ultEvolved(w)) summon(w, 'berserker', 'lobo', 3 + n(w, 2), h.x, h.z, 14)
      break
    case 'elemental':
      if (id === 'chuva' && ultEvolved(w)) {
        addZone(w, 'chamas', tx, tz, 6, 4, 0.5, 0.25, 'fogo')
        for (let i = 0; i < 6 + 2 * n(w, 2); i++) w.after(0.4 + i * 0.5, () => {
          const l = foes(tx, tz, 8)
          if (l.length) chainLightning(w, { x: tx, y: 12, z: tz }, w.rng.pick(l), 1, h.stats.dmg * 1.1 * h.stats.skill, { hero: true, from: h, dot: true })
        })
      }
      break
    case 'necromante':
      if (id === 'teleporte') {
        const k = Math.min(8, foes(from.x, from.z, 5).length)
        if (k) heal(w, h, h.maxHp * k * (0.03 + 0.015 * n(w, 1)))
      }
      if (id === 'meteoros' && ultEvolved(w)) w.after(1.2, () => summon(w, 'espadachim', 'servo', 5 + 2 * n(w, 2), tx, tz, 25))
      break
    case 'inquisidor':
      if (id === 'luz') for (const u of foes(h.x, h.z, 7)) u.markT = Math.max(u.markT, 6)
      if (id === 'ressurreicao' && ultEvolved(w)) {
        w.emit({ t: 'pillar', x: h.x, z: h.z, r: 9, color: 0xfff0b0 })
        w.emit({ t: 'shake', v: 0.5 })
        explode(w, h.x, h.z, 12, h.stats.dmg * 5 * (1 + 0.3 * n(w, 2)) * h.stats.skill, 'sagrado', { hero: true, skill: true })
      }
      break
    case 'protetor':
      if (id === 'protecao') mend(16, 0.12)
      if (id === 'ressurreicao' && ultEvolved(w)) {
        w.sanctT = 5 + 1.5 * n(w, 2)
        w.emit({ t: 'ring', x: h.x, z: h.z, r: 16, color: 0x9fd0ff })
      }
      break
    case 'sacerdote':
      if (id === 'cura') addZone(w, 'luz', h.x, h.z, 6, 8 + 2 * n(w, 1), 0.5, 0.015, 'sagrado')
      if (id === 'ressurreicao' && ultEvolved(w)) w.castle.hp = Math.min(w.castle.maxHp, w.castle.hp + w.castle.maxHp * 0.12)
      break
  }
}
