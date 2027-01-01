import type { World } from '../core/World'
import { ASCENSION, EVO_LEVELS, EVO_MAP, FORM_TIME, type EvoAct, type EvoDef } from '../data/evolutions'
import { SPECS } from '../data/specs'
import { FOE, type Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import { addZone, chainLightning, control, explode, heal } from './CombatSystem'
import { summon } from './SpecSystem'

/* Evoluções do caminho: classe avançada, mestre e lendária (data/evolutions.ts). */

const mine = (w: World): EvoDef[] => w.evos.map(id => EVO_MAP[id]!)
/** Próxima evolução: 1 a 3, ou 0 quando não há mais. */
export const evoNext = (w: World) => (w.spec && w.evos.length < EVO_LEVELS.length ? w.evos.length + 1 : 0)
export const evoAvailable = (w: World) => { const n = evoNext(w); return n > 0 && w.hero.level >= Math.max(EVO_LEVELS[n - 1]!, w.specWait) }

export function evolve(w: World, id: string): boolean {
  const d = EVO_MAP[id]
  if (!d || !evoAvailable(w) || d.spec !== w.spec || d.tier !== evoNext(w)) return false
  w.evos.push(id)
  w.recalc()
  const h = w.hero
  if (h.alive) h.hp = h.maxHp
  w.emit({ t: 'pillar', x: h.x, z: h.z, r: 2 + d.tier * 1.5, color: 0xffd76a })
  w.emit({ t: 'shake', v: 0.1 * d.tier })
  w.sfx('promocao', h.x, h.z)
  w.notice(`${d.name}: ${d.motto}`, 'epico', d.icon)
  return true
}

/** Quantas cartas da passiva, da habilidade e da suprema as evoluções valem. */
export const evoRank = (w: World, i: 0 | 1 | 2) => w.evos.reduce((t, id) => t + (EVO_MAP[id]!.up?.[i] ?? 0), 0)
/** Ascensões depois da classe lendária. */
export const ascensions = (w: World) => (w.evos.length < EVO_LEVELS.length || w.hero.level < ASCENSION.from ? 0 : 1 + Math.floor((w.hero.level - ASCENSION.from) / ASCENSION.every))

/* ------------------------------------------------------------ forma lendária */

/** A suprema abre a forma lendária, mesmo quando não há mais nada para ela fazer. */
export const hasForm = (w: World) => mine(w).some(d => d.form)
const form = (w: World) => (w.hero.formT > 0 ? mine(w).find(d => d.form)?.form : undefined)
export const formDeals = (w: World) => form(w)?.dmg ?? 1
export const formTakes = (w: World) => form(w)?.take ?? 1
export const formHaste = (w: World) => form(w)?.haste ?? 1
export const formArmy = (w: World) => form(w)?.army ?? 1

/* ------------------------------------------------------------ poderes */

const foes = (w: World, x: number, z: number, r: number) => { const l: Actor[] = []; w.hash.query(x, z, r, FOE, l); return l as Unit[] }
const REACH = 16

function act(w: World, a: EvoAct, dead?: { x: number; z: number }) {
  const h = w.hero
  const aim = () => w.hash.nearest(h.x, h.z, REACH, FOE)
  // conta como dano contínuo: não aciona cartas nem outros poderes
  const src = { hero: true, from: h, dot: true, chain: true }
  const near = (r: number) => w.soldiers.filter(s => s.alive && Math.hypot(s.x - h.x, s.z - h.z) < r)
  switch (a.k) {
    case 'explode': {
      const p = a.at === 'heroi' ? h : a.at === 'alvo' ? aim() : dead
      if (p) explode(w, p.x, p.z, a.r, h.stats.dmg * a.mul, a.type, src)
      break
    }
    case 'raio': {
      const t = aim()
      if (t) chainLightning(w, { x: h.x, y: 2, z: h.z }, t, a.n - 1, h.stats.dmg * a.mul, src)
      break
    }
    case 'invoca': {
      const have = w.soldiers.reduce((t, u) => t + (u.alive && u.summoned && u.look === a.look && u.ghostT < 500 ? 1 : 0), 0)
      const n = Math.min(a.n, a.max - have)
      if (n > 0) summon(w, a.look === 'lobo' ? 'berserker' : 'espadachim', a.look, n, h.x, h.z, a.t)
      break
    }
    case 'escudo':
      if (a.self) h.shield = Math.max(h.shield, h.maxHp * a.self)
      if (a.army) for (const s of near(a.r!)) s.shield = Math.max(s.shield, s.maxHp * a.army)
      w.emit({ t: 'ring', x: h.x, z: h.z, r: a.r ?? 3, color: 0x9fd0ff })
      break
    case 'cura':
      if (a.self) heal(w, h, h.maxHp * a.self)
      if (a.army) for (const s of near(a.r!)) heal(w, s, s.maxHp * a.army, false)
      break
    case 'marca':
      for (const u of foes(w, h.x, h.z, a.r)) u.markT = Math.max(u.markT, a.t)
      break
    case 'congela':
      w.emit({ t: 'ring', x: h.x, z: h.z, r: a.r, color: 0xa8ecff })
      for (const u of foes(w, h.x, h.z, a.r)) control(u, 'freezeT', a.t)
      break
    case 'chao': {
      const t = aim()
      if (t && w.zones.filter(q => q.kind === 'chamas').length < 14) addZone(w, 'chamas', t.x, t.z, a.r, a.t, 0.5, a.mul, 'fogo')
      break
    }
    case 'castelo':
      for (const b of w.buildings) if (b.ready && b.alive && (b === w.castle || Math.hypot(b.x - h.x, b.z - h.z) < 16)) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * a.v)
      break
    case 'mana': h.mana = Math.min(h.stats.mana, h.mana + a.v); break
    case 'recarga': for (const k of Object.keys(h.cds) as (keyof typeof h.cds)[]) h.cds[k] = Math.max(0, h.cds[k] - a.v); break
    case 'pressa': for (const s of near(a.r)) s.hasteT = Math.max(s.hasteT, a.t); break
  }
}

/** Roda as regras deste gatilho que já recarregaram. */
function fire(w: World, on: 'skill' | 'kill' | 'hurt' | 'time', id?: string, dead?: { x: number; z: number }) {
  for (const d of mine(w)) for (const r of d.rules ?? []) {
    if (r.on !== on || (r.id && r.id !== id) || (w.hero.evoCd[d.id] ?? 0) > 0) continue
    if (on === 'time' && !w.hash.nearest(w.hero.x, w.hero.z, REACH, FOE)) continue
    w.hero.evoCd[d.id] = r.cd
    // depois do golpe em curso: nada muda a lista de inimigos no meio dela
    w.after(0.03, () => { if (w.hero.alive) for (const a of r.do) act(w, a, dead) })
  }
}

export function evoTick(w: World, dt: number) {
  const h = w.hero
  if (!w.evos.length) return
  for (const k in h.evoCd) h.evoCd[k] = Math.max(0, h.evoCd[k]! - dt)
  if (!h.alive) { h.formT = 0; return }
  fire(w, 'time')
  const f = form(w)
  if (!f) return
  h.formT -= dt
  if ((h.formCd -= dt) > 0) return
  h.formCd = f.cd
  w.emit({ t: 'ring', x: h.x, z: h.z, r: 3, color: 0xffd76a })
  for (const a of f.do) act(w, a)
}
export const evoKill = (w: World, u: Unit, chained: boolean) => { if (w.evos.length && !chained) fire(w, 'kill', undefined, { x: u.x, z: u.z }) }
export const evoHurt = (w: World) => { if (w.evos.length) fire(w, 'hurt') }
export function evoSkill(w: World, id: string) {
  if (!w.evos.length) return
  fire(w, 'skill', id)
  if (id !== SPECS[w.spec!].ult.id || !hasForm(w)) return
  const h = w.hero
  h.formT = FORM_TIME
  h.formCd = 0.4
  w.emit({ t: 'pillar', x: h.x, z: h.z, r: 5, color: 0xffd76a })
  w.emit({ t: 'shake', v: 0.3 })
  w.sfx('promocao', h.x, h.z)
}
