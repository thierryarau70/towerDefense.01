import type { World } from './World'
import type { Account, RunRecord } from './SaveManager'
import { ACHIEVEMENTS, SUM_STATS, type AchievementDef } from '../data/achievements'
import { BALANCE } from '../data/balance'
import type { Item } from '../data/equipment'
import { MAPS } from '../data/maps'
import { CRESTS, type Crest } from '../data/crests'
import { DIFF_IDS, MODES, RULES_VERSION, type DiffId, type ModeId } from '../data/modes'
import { RARITY_ORDER } from '../data/upgrades'
import type { ClassId } from '../data/types'
import { monumentLegacy } from '../systems/FortressSystem'
import { summary, type Summary } from '../systems/ReportSystem'

export const STASH_LIMIT = 60
export interface RunResult {
  wave: number; points: number; kills: number; bosses: number; time: number; level: number; cls: ClassId; achievements: AchievementDef[]; record: boolean; items: number
  map: string; mode: ModeId; diff: DiffId; chapter?: number; day?: number; twists?: string[]
  /** primeira vitória do capítulo nesta dificuldade */
  reward: number
  crests: Crest[]
  sum: Summary
}

export const modeOf = (r: RunRecord): ModeId => r.mode ?? 'sobrevivencia'
export const diffOf = (r: RunRecord): DiffId => r.diff ?? 'veterano'
/** Partidas que se comparam entre si: mesmo modo, dificuldade, versão das regras e, na campanha, capítulo. */
export const bucketOf = (r: RunRecord) => `${modeOf(r)}|${diffOf(r)}|${r.ver ?? 1}|${r.chapter ?? 0}`
export function better(a: RunRecord, b: RunRecord) {
  if (MODES[modeOf(a)].rank === 'time') {
    if (!!a.won !== !!b.won) return a.won ? -1 : 1
    if (a.won) return a.time - b.time
  }
  return b.wave - a.wave || b.kills - a.kills || a.time - b.time
}
/** Guarda os melhores de cada grupo: 20 na sobrevivência, 5 nos outros modos. */
export function trimRanking(list: RunRecord[]): RunRecord[] {
  const n: Record<string, number> = {}
  return [...list].sort(better).filter((r) => {
    const k = bucketOf(r)
    n[k] = (n[k] ?? 0) + 1
    return n[k]! <= (modeOf(r) === 'sobrevivencia' ? 20 : 5)
  })
}

const add = (to: Record<string, number>, from: Record<string, number>) => { for (const k of Object.keys(from)) to[k] = (to[k] ?? 0) + from[k]! }
const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]

/** Leva a partida para a conta: pontos, estatísticas, recordes, Salão e equipamento. O campo de testes não leva nada. */
export function closeRun(a: Account, w: World, now = Date.now()): RunResult {
  const s = w.stats
  const R = w.rules
  const o = w.opts
  const base = {
    wave: w.wave.n, kills: s.kills, bosses: s.bosses, time: s.time, level: w.hero.level, cls: w.hero.cls, items: s.items, map: o.map, mode: R.mode.id, diff: R.diff.id, chapter: R.chapter?.n, day: o.day, twists: o.twists, sum: summary(w),
  }
  if (R.mode.id === 'sandbox') return { ...base, points: 0, reward: 0, achievements: [], crests: [], record: false }
  const map = MAPS[o.map] ?? MAPS.esmeralda!
  const points = w.wave.n < 1 ? 0 : Math.max(1, Math.round(BALANCE.legacy.points(w.wave.n, s.kills, s.bosses) * map.reward * monumentLegacy(w) * R.legacy))
  const t = a.stats
  t.runs++
  if (R.mode.counts) t.bestWave = Math.max(t.bestWave, w.wave.n)
  t.castleMax = Math.max(t.castleMax, w.castle.level)
  t.heroMax = Math.max(t.heroMax, w.hero.level)
  t.playTime += Math.round(s.time)
  t.deaths += w.hero.deaths
  t.gold += Math.round(s.gold)
  for (const k of SUM_STATS) t[k] += Math.round(s[k])

  /* Salão dos Heróis */
  const h = a.hall
  const had = new Set(CRESTS.filter(c => c.ok(a)).map(c => c.id))
  add(h.foes, w.slain)
  h.fallen = [...h.fallen, ...w.memorial].sort((x, y) => y.r - x.r || y.k + y.b * 15 - (x.k + x.b * 15)).slice(0, 24)
  const me = h.heroes[w.hero.cls] ??= { runs: 0, wave: 0, kills: 0, time: 0 }
  me.runs++
  me.wave = Math.max(me.wave, w.wave.n)
  me.kills += s.kills
  me.time += Math.round(s.time)
  h.found = union(h.found, w.uniques)
  h.cards = union(h.cards, Object.keys(w.cards))
  if (o.day !== undefined && R.mode.id === 'diario' && w.wave.n > 0 && !h.days.includes(o.day)) h.days = [...h.days, o.day].slice(-60)
  let reward = 0
  if (w.won && R.chapter) {
    const done = h.chapters[R.chapter.n] ??= []
    if (!done.includes(R.diff.id)) {
      done.push(R.diff.id)
      // dificuldades maiores pagam mais; a primeira vitória de cada uma conta
      reward = Math.round(R.chapter.reward * (0.6 + 0.4 * DIFF_IDS.indexOf(R.diff.id)))
    }
  }

  const rec: RunRecord = {
    wave: w.wave.n, cls: w.hero.cls, map: o.map, level: w.hero.level, kills: s.kills, time: Math.round(s.time), at: now, points,
    ver: RULES_VERSION, seed: o.seed, ...(R.mode.id !== 'sobrevivencia' ? { mode: R.mode.id } : {}), ...(R.diff.id !== 'veterano' ? { diff: R.diff.id } : {}), ...(w.won ? { won: true } : {}), ...(R.chapter ? { chapter: R.chapter.n } : {}), ...(o.day !== undefined ? { day: o.day } : {}),
  }
  const peers = a.ranking.filter(r => bucketOf(r) === bucketOf(rec))
  const record = w.wave.n > 0 && peers.every(r => better(rec, r) < 0)
  a.ranking = trimRanking([...a.ranking, rec])

  const got = ACHIEVEMENTS.filter(d => !a.achievements.includes(d.id) && t[d.stat] >= d.goal)
  a.achievements.push(...got.map(g => g.id))
  a.points += points + reward + got.reduce((x, g) => x + g.reward, 0)
  const crests = CRESTS.filter(c => !had.has(c.id) && c.ok(a))

  // o equipamento volta para o arsenal, sem duplicar o que já era da conta
  const pool = new Map<string, Item>()
  if (R.mode.plain) {
    // a conta não emprestou nada: só entra o que foi achado
    const worn = new Set(Object.values(a.loadout).map(i => i!.uid))
    for (const i of [...a.stash, ...Object.values(w.equipped) as Item[], ...w.bag]) if (!worn.has(i.uid)) pool.set(i.uid, i)
  } else {
    const worn = new Set(Object.values(w.equipped).map(i => i!.uid))
    for (const i of [...a.stash, ...Object.values(a.loadout) as Item[], ...w.bag]) if (!worn.has(i.uid)) pool.set(i.uid, i)
    a.loadout = JSON.parse(JSON.stringify(w.equipped))
  }
  a.stash = [...pool.values()].sort((x, y) => Number(!!y.lock || !!y.fav) - Number(!!x.lock || !!x.fav) || RARITY_ORDER.indexOf(y.rarity) - RARITY_ORDER.indexOf(x.rarity) || y.ilvl - x.ilvl).slice(0, STASH_LIMIT)
  return { ...base, points, reward, achievements: [...ACHIEVEMENTS.filter(d => w.earned.includes(d.id)), ...got], crests, record }
}
