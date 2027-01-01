import { readFileSync } from 'node:fs'
import { deserialize, type RunSnapshot } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import type { BossId, ClassId, SkillSlot } from '../../app/game/data/types'
import type { Unit } from '../../app/game/entities/Unit'
import { insideTelegraph } from '../../app/game/systems/BossSystem'
import { chooseCard, openCards } from '../../app/game/systems/ProgressionSystem'
import { skillReady } from '../../app/game/systems/HeroSystem'

/**
 * Partidas levadas pelo jogador automático até a véspera da wave (seed 42, regras da versão a25b1c3).
 * Servem de ponto de partida idêntico para comparar chefes antes e depois de uma mudança.
 * Depois da wave 20 são assistidas: o castelo foi restaurado a cada passo para chegar lá.
 */
export const before = (wave: number, cls: ClassId = 'guerreiro', seed = 1): World => {
  const s = JSON.parse(readFileSync(new URL(`../fixtures/wave${wave}-${cls}.json`, import.meta.url), 'utf8')) as RunSnapshot
  const w = deserialize({ ...s, rng: seed * 7919 })
  w.wave.timer = 0.1
  w.eventT = 1e9
  return w
}

export type Strategy = 'passivo' | 'ativo'
export interface BossReport {
  chefe: BossId | ''; estrategia: Strategy; seed: number; morreu: boolean; derrota: boolean
  /** do primeiro dano recebido até a morte */
  luta: number
  especiais: number; fases: number
  danoHeroi: number; danoHeroiEspecial: number; danoTropas: number; danoCastelo: number; danoBase: number
  mortesHeroi: number; baixas: number; tropas: number
  /** quem tirou a vida do chefe, em % */
  origem: { heroi: number; torres: number; tropas: number }
}

const RARE = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico']
const SKILLS: SkillSlot[] = ['r', 'c', 'e', 'q']

const turn = new WeakMap<World, number>()

/** Um passo de decisão do herói. O passivo fica no lugar e ignora os avisos; o ativo luta com o chefe, usa habilidades e sai das áreas marcadas. */
export function drive(w: World, boss: Unit | null, how: Strategy) {
  const h = w.hero
  const inp = w.input
  openCards(w)
  if (w.cardChoices) chooseCard(w, [...w.cardChoices].sort((a, b) => RARE.indexOf(b.rarity) - RARE.indexOf(a.rarity))[0]!.id)
  inp.autoAttack = true
  inp.mx = inp.mz = 0
  if (!h.alive) return
  const ranged = h.def.attack.kind === 'ranged'
  const go = (x: number, z: number) => {
    const d = Math.hypot(x - h.x, z - h.z) || 1
    let a = Math.atan2(x - h.x, z - h.z)
    const free = (q: number, len: number) => w.nav.clearLine(h.x, h.z, h.x + Math.sin(q) * len, h.z + Math.cos(q) * len, 0)
    const len = Math.min(d, 6)
    // obstáculo no caminho: contorna sempre pelo mesmo lado até a linha abrir
    if (d > 2 && !free(a, len)) {
      const side = turn.get(w) ?? (free(a + 0.8, len) || !free(a - 0.8, len) ? 1 : -1)
      turn.set(w, side)
      for (let k = 1; k <= 11; k++) if (free(a + side * k * 0.26, len)) { a += side * k * 0.26; break }
    } else turn.delete(w)
    inp.mx = Math.sin(a)
    inp.mz = Math.cos(a)
    return d
  }
  const foe = boss?.alive && Math.hypot(boss.x, boss.z) < 36 ? boss : w.hash.nearest(0, 0, 45, 1, a => !(a as Unit).camp)
  const gap = foe ? Math.hypot(foe.x - h.x, foe.z - h.z) - foe.radius : 0
  const keep = ranged ? h.stats.range * 0.75 : h.stats.range * 0.6
  if (how === 'passivo') {
    if (foe && gap > keep) go(foe.x, foe.z)
    return
  }
  const danger = w.telegraphs.filter(t => t.owner && insideTelegraph(t, h.x, h.z, h.radius + 0.4))
  if (danger.length) {
    // procura a saída mais próxima que não caia em outro aviso
    let best: [number, number] | null = null
    for (let r = 1; r <= 14 && !best; r += 1) for (let i = 0; i < 24; i++) {
      const x = h.x + Math.sin(i * 0.2618) * r
      const z = h.z + Math.cos(i * 0.2618) * r
      if (w.telegraphs.some(t => insideTelegraph(t, x, z, h.radius + 0.6)) || !w.nav.clearLine(h.x, h.z, x, z, 0)) continue
      best = [x, z]
      break
    }
    if (best) {
      const d = go(...best)
      if (Math.min(...danger.map(t => t.t)) < d / h.stats.speed + 0.1) inp.dodge = true
    }
    return
  }
  if (!foe) return
  if (gap > keep) {
    // não entra em área já marcada
    const d = go(foe.x, foe.z)
    if (w.telegraphs.some(t => insideTelegraph(t, h.x + inp.mx * Math.min(1.5, d), h.z + inp.mz * Math.min(1.5, d), h.radius + 0.4))) inp.mx = inp.mz = 0
  } else if (ranged && gap < 7) { go(h.x * 2 - foe.x, h.z * 2 - foe.z) }
  if (gap < (ranged ? 13 : 5)) for (const s of SKILLS) if (skillReady(w, s) === 'ok') { inp.skills.push(s); break }
}

/**
 * Joga a wave até o chefe cair, o castelo cair ou o tempo acabar.
 * Da wave 20 em diante as partidas fixas não aguentam a horda sozinhas: o castelo é restaurado a cada passo e
 * só conta como derrota se o dano do próprio chefe passar da vida dele.
 */
export function fight(w: World, how: Strategy, seed = 1, limit = 420): BossReport {
  const o = { heroi: 0, torres: 0, tropas: 0 }
  const r: BossReport = { chefe: '', estrategia: how, seed, morreu: false, derrota: false, luta: 0, especiais: 0, fases: 1, danoHeroi: 0, danoHeroiEspecial: 0, danoTropas: 0, danoCastelo: 0, danoBase: 0, mortesHeroi: 0, baixas: 0, tropas: w.soldiers.length, origem: o }
  let boss: Unit | null = null
  let first = 0
  const seen = new Set<number>()
  const deaths = w.hero.deaths
  w.probe = (a, v, src) => {
    if (a === boss) {
      if (!first) first = w.time
      if (src.hero) o.heroi += v
      else if (src.tower || src.from?.kind === 'building') o.torres += v
      else o.tropas += v
    }
    if (!boss || src.from !== boss) return
    if (a.kind === 'hero') { r.danoHeroi += v; if (!src.melee) r.danoHeroiEspecial += v }
    else if (a.kind === 'soldier') r.danoTropas += v
    else if (a === w.castle) r.danoCastelo += v
    else r.danoBase += v
  }
  const t0 = w.time
  const assisted = w.wave.n >= 19
  while (!w.over && w.time - t0 < limit) {
    if (assisted) w.castle.hp = w.castle.maxHp
    drive(w, boss, how)
    for (const t of w.telegraphs) if (t.owner === boss && boss && t.t < 0.034 && !seen.has(t.id)) { seen.add(t.id); r.especiais++ }
    w.step()
    boss ??= w.enemies.find(e => e.boss) ?? null
    for (const e of w.events) if (e.t === 'death' && e.unit.kind === 'soldier' && !e.unit.summoned) r.baixas++
    w.events.length = 0
    if (boss) {
      r.chefe = boss.def as BossId
      r.fases = Math.max(r.fases, boss.boss!.phase)
      if (!boss.alive) { r.morreu = true; break }
    }
  }
  w.probe = null
  r.derrota = w.over || (assisted && r.danoCastelo > w.castle.maxHp)
  r.luta = first ? w.time - first : 0
  r.mortesHeroi = w.hero.deaths - deaths
  const sum = o.heroi + o.torres + o.tropas || 1
  for (const k of ['heroi', 'torres', 'tropas'] as const) o[k] = Math.round((o[k] / sum) * 100)
  for (const k of ['luta', 'danoHeroi', 'danoHeroiEspecial', 'danoTropas', 'danoCastelo', 'danoBase'] as const) r[k] = Math.round(r[k] * 10) / 10
  return r
}
