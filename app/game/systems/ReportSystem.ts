import type { World } from '../core/World'
import { RANKS } from '../data/army'
import { ENEMIES, BOSSES } from '../data/enemies'
import type { BossId, EnemyId, ResourceKey, TroopId } from '../data/types'
import { FOE, type Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import type { DamageSource } from './CombatSystem'
import { displayName } from './VeteranSystem'

export type DealKey = 'golpes' | 'habilidades' | 'exercito' | 'torres' | 'outros'
export const DEALS: Record<DealKey, string> = { golpes: 'Golpes do herói', habilidades: 'Habilidades', exercito: 'Exército', torres: 'Torres', outros: 'Reações e mundo' }
export type SpendKey = 'torres' | 'obras' | 'exercito' | 'forja' | 'reparos' | 'mundo' | 'outros'
export const SPENDS: Record<SpendKey, string> = { torres: 'Torres', obras: 'Castelo e obras', exercito: 'Exército', forja: 'Forja', reparos: 'Reparos', mundo: 'Explorar e eventos', outros: 'Outros' }

/** Uma linha por wave vencida: wave, segundo em que acabou, abates, vida do castelo em %, baixas, soldados, dano total. */
export type WaveLog = [n: number, t: number, kills: number, castle: number, losses: number, army: number, dmg: number]
export interface Report {
  dealt: Record<DealKey, number>
  /** quem feriu o castelo e o herói, por tipo de inimigo */
  castle: Record<string, number>
  hero: Record<string, number>
  got: Record<ResourceKey, number>
  spent: Record<SpendKey, number>
  log: WaveLog[]
}
export const newReport = (): Report => ({
  dealt: { golpes: 0, habilidades: 0, exercito: 0, torres: 0, outros: 0 }, castle: {}, hero: {},
  got: { gold: 0, wood: 0, stone: 0, crystals: 0 }, spent: { torres: 0, obras: 0, exercito: 0, forja: 0, reparos: 0, mundo: 0, outros: 0 }, log: [],
})
/** Completa relatórios de versões anteriores. */
export function readReport(r: Partial<Report> | undefined): Report {
  const b = newReport()
  if (!r) return b
  return { dealt: { ...b.dealt, ...r.dealt }, castle: { ...r.castle }, hero: { ...r.hero }, got: { ...b.got, ...r.got }, spent: { ...b.spent, ...r.spent }, log: [...(r.log ?? [])] }
}
/** Para o salvamento: inteiros bastam. */
export function packReport(r: Report): Report {
  const round = <K extends string>(o: Record<K, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v as number)])) as Record<K, number>
  return { dealt: round(r.dealt), castle: round(r.castle), hero: round(r.hero), got: round(r.got), spent: round(r.spent), log: r.log.map(l => [...l]) }
}

/** Chamado a cada dano aplicado. */
export function tally(w: World, a: Actor, v: number, src: DamageSource) {
  const R = w.report
  if (a.team === FOE) {
    const from = src.from?.kind
    const k: DealKey = src.tower && !src.hero ? 'torres' : src.hero ? (src.skill ? 'habilidades' : 'golpes') : from === 'soldier' ? 'exercito' : 'outros'
    R.dealt[k] += v
  } else if (a === w.castle || a.kind === 'hero') {
    const by = src.from?.kind === 'enemy' ? (src.from as Unit).def : 'outros'
    const t = a === w.castle ? R.castle : R.hero
    t[by] = (t[by] ?? 0) + v
  }
}
export const dealtAll = (r: Report) => Object.values(r.dealt).reduce((a, b) => a + b, 0)

/** Partidas muito longas guardam uma linha a cada duas waves antigas: o gráfico não perde a forma e o salvamento não cresce sem fim. */
const LOG_CAP = 240
export function logWave(w: World) {
  const R = w.report
  R.log.push([w.wave.n, Math.round(w.stats.time), w.stats.kills, Math.round((w.castle.hp / w.castle.maxHp) * 100), w.stats.losses, w.soldiers.reduce((n, s) => n + (s.alive && !s.summoned ? 1 : 0), 0), Math.round(dealtAll(R))])
  if (R.log.length > LOG_CAP) R.log = R.log.filter((_, i) => i > LOG_CAP / 2 || i % 2 === 0)
}

const foeName = (id: string) => ENEMIES[id as EnemyId]?.name ?? BOSSES[id as BossId]?.name ?? 'Terreno e eventos'
const top = (o: Record<string, number>, n = 3) => {
  const all = Object.values(o).reduce((a, b) => a + b, 0)
  return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, v]) => ({ id, name: foeName(id), pct: all ? v / all : 0 }))
}

export interface Captain { name: string; def: TroopId; rank: string; waves: number; kills: number; bosses: number; alive: boolean }
/** O soldado que mais marcou a partida, vivo ou no memorial. */
export function captainOf(w: World): Captain | null {
  const alive = w.soldiers.filter(s => s.alive && !s.summoned).map(s => ({ name: displayName(w, s), def: s.def as TroopId, r: s.rank, waves: s.waves, kills: s.kills, bosses: s.bossKills, alive: true }))
  const dead = w.memorial.map(m => ({ name: m.n, def: m.d, r: m.r, waves: m.w, kills: m.k, bosses: m.b, alive: false }))
  const best = [...alive, ...dead].sort((a, b) => b.r - a.r || b.kills + b.bosses * 15 - (a.kills + a.bosses * 15) || b.waves - a.waves)[0]
  return best && (best.r > 0 || best.kills > 0) ? { name: best.name, def: best.def, rank: RANKS[best.r]!.name, waves: best.waves, kills: best.kills, bosses: best.bosses, alive: best.alive } : null
}

/** Conselhos tirados dos números da partida: no máximo três, do mais pesado ao mais leve. */
export function advice(w: World): string[] {
  const R = w.report
  const s = w.stats
  const all = dealtAll(R) || 1
  const k = (d: DealKey) => R.dealt[d] / all
  const list: [number, string][] = []
  const pct = (v: number) => `${Math.round(v * 100)}%`
  const say = (weight: number, text: string) => list.push([weight, text])
  const spent = Object.values(R.spent).reduce((a, b) => a + b, 0) || 1
  const hurt = top(R.castle, 1)[0]
  const M = w.rules.mode
  if (w.cause === 'castelo' && hurt && hurt.pct > 0.3 && hurt.id !== 'outros') {
    const d = ENEMIES[hurt.id as EnemyId]
    const how = d?.family === 'cerco' ? 'Mande o exército atacar as máquinas antes que cheguem à muralha.' : d?.ai === 'ranged' || d?.ai === 'mage' ? 'Saia da muralha para calar quem atira de longe.' : d?.flying ? 'Só torres e arqueiros alcançam quem voa.' : BOSSES[hurt.id as BossId]?.tip ?? 'Concentre torres no lado por onde eles entram.'
    say(9, `${hurt.name} causou ${pct(hurt.pct)} do dano ao castelo. ${how}`)
  }
  const idle = w.res.gold + w.res.wood + w.res.stone
  if (w.wave.n >= 4 && idle > spent * 0.35 && idle > 600) say(8, `Sobraram ${Math.round(idle).toLocaleString('pt-BR')} de recursos sem uso. Evoluir torres entre as waves muda o fim da partida.`)
  if (!M.noBuild && w.wave.n >= 6 && k('torres') < 0.12) say(6, `As torres causaram só ${pct(k('torres'))} do dano. Duas de gelo ou de canhão na estrada principal já seguram a horda.`)
  if (!M.noArmy && w.wave.n >= 8 && k('exercito') < 0.08) say(5, `O exército causou só ${pct(k('exercito'))} do dano. Evolua o quartel e recrute antes da próxima horda grande.`)
  if (w.hero.deaths >= 3) say(7, `Seu herói caiu ${w.hero.deaths} vezes${top(R.hero, 1)[0] ? `, quase sempre perto de ${top(R.hero, 1)[0]!.name}` : ''}. Guarde energia para esquivar quando o chão ficar vermelho.`)
  if (w.wave.n >= 8 && s.losses > w.wave.n * 3 && !w.bestLevel('hospital')) say(5, `Foram ${s.losses} quedas no exército e nenhum hospital. Com ele os feridos voltam.`)
  if (w.wave.n >= w.castle.level * 4 + 4 && w.castle.level < 8 && !M.noBuild) say(6, `O castelo parou no nível ${w.castle.level} na wave ${w.wave.n}. Cada nível dá muralha, vagas e torres melhores.`)
  if (w.wave.n >= 10 && s.skills < w.wave.n * 4) say(3, 'As habilidades ficaram quase sempre prontas. Usar todas a cada recarga pesa mais que qualquer item.')
  if (w.wave.n >= 10 && w.stats.camps === 0 && s.chests < 2) say(2, 'O vale tem acampamentos, baús e vilas que você não visitou. Os itens de lá chegam antes dos das hordas.')
  if (w.pendingLevels > 1) say(4, 'Você terminou com cartas por escolher.')
  return list.sort((a, b) => b[0] - a[0]).slice(0, 3).map(l => l[1])
}

/** Tudo o que a tela de fim mostra. Dados puros: também vai para o ranking e para a imagem. */
export function summary(w: World) {
  const R = w.report
  const all = dealtAll(R)
  const spent = Object.values(R.spent).reduce((a, b) => a + b, 0)
  return {
    won: w.won, cause: w.cause ?? 'desistiu' as const, wave: w.wave.n, seed: w.opts.seed,
    dealt: (Object.keys(DEALS) as DealKey[]).map(k => ({ id: k, name: DEALS[k], v: Math.round(R.dealt[k]), pct: all ? R.dealt[k] / all : 0 })),
    dmg: Math.round(all), castle: top(R.castle), hero: top(R.hero), losses: w.stats.losses, rescued: w.stats.rescued, deaths: w.hero.deaths,
    got: { gold: Math.round(R.got.gold), wood: Math.round(R.got.wood), stone: Math.round(R.got.stone), crystals: Math.round(R.got.crystals) },
    spent: (Object.keys(SPENDS) as SpendKey[]).map(k => ({ id: k, name: SPENDS[k], v: Math.round(R.spent[k]), pct: spent ? R.spent[k] / spent : 0 })).filter(q => q.v > 0).sort((a, b) => b.v - a.v),
    left: { gold: Math.round(w.res.gold), wood: Math.round(w.res.wood), stone: Math.round(w.res.stone), crystals: Math.round(w.res.crystals) },
    castleLevel: w.castle.level, log: R.log.map(l => [...l] as WaveLog), captain: captainOf(w), tips: advice(w),
  }
}
export type Summary = ReturnType<typeof summary>
