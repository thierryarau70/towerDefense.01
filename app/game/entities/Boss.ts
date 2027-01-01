import { wrapAngle } from '../core/math'
import { BOSS_PHASES, BOSSES, type BossDef, type BossPartId } from '../data/enemies'
import type { BossId } from '../data/types'
import type { BossModId } from '../data/bossMods'
import { BALANCE } from '../data/balance'
import { makeFoeStats } from './Enemy'
import type { Unit } from './Unit'

/**
 * livre: persegue e bate · preparo: aviso no chão · execucao: corre em investida
 * recuperacao: exposto depois do golpe · quebrado: postura no chão · transicao: muda de fase
 */
export type BossMode = 'livre' | 'preparo' | 'execucao' | 'recuperacao' | 'quebrado' | 'transicao'

export interface BossCast {
  /** índice em `def.abilities` */
  i: number
  rot: number
  x: number
  z: number
  /** mira travada: daqui em diante a área não se move mais */
  locked: boolean
  /** repetições que ainda faltam */
  left: number
}

export interface BossState {
  def: BossDef
  phase: number
  cds: number[]
  mode: BossMode
  /** tempo restante e total do estado atual */
  t: number
  total: number
  cast: BossCast | null
  last: number
  /** golpe obrigatório ao fim da mudança de fase (-1 = nenhum) */
  force: number
  /** respiro entre golpes especiais */
  gap: number
  poise: number
  poiseMax: number
  /** segundos desde a última pancada na postura */
  calm: number
  breaks: number
  /** controles sofridos há pouco: cada um dura menos */
  ctrl: number
  ctrlT: number
  dash: { t: number; vx: number; vz: number; dmg: number; hit: Set<number>; radius: number } | null
  rageT: number
  /** guarda erguida: quase nada passa pela frente */
  wardT: number
  /** modificadores (acima da wave 100), o relógio deles e quanto o vampírico ainda pode beber */
  mods: BossModId[]
  modT: number
  sip: number
  /** dano sofrido há pouco, em fração da vida: acima do fôlego ele resiste */
  heat: number
  /** vida que resta em cada parte do corpo; 0 é quebrada */
  parts: Partial<Record<BossPartId, number>>
}

export const poiseFor = (u: { maxHp: number }, breaks: number) => u.maxHp * BALANCE.boss.poise * Math.min(2, 1 + breaks * 0.25)

export function setMode(s: BossState, mode: BossMode, t: number) {
  s.mode = mode
  s.t = s.total = t
}

/** Canalizando um golpe que pode ser interrompido. */
export const channeling = (s: BossState) => s.mode === 'preparo' && !!s.cast && !!s.def.abilities[s.cast.i]!.weak

/** Chefe voador no chão: depois de mergulhar, com a postura quebrada ou com as asas rasgadas. */
export const grounded = (s: BossState) => s.parts.asas === 0 || s.mode === 'quebrado' || (s.mode === 'recuperacao' && s.def.abilities[s.last]?.kind === 'pouso')

/** Quanto do dano o chefe recebe no estado em que está. */
export function bossTaken(s: BossState): number {
  const B = BALANCE.boss
  return s.mode === 'quebrado' ? B.broken : s.mode === 'recuperacao' ? B.exposed : s.mode === 'transicao' ? B.shift : B.guard
}

const endureAt = (s: BossState) => BALANCE.boss.endure.rate[s.def.tier] * BALANCE.boss.endure.window
/** O chefe está resistindo: o dano recente passou bem do fôlego dele. */
export const enduring = (s: BossState) => s.heat > endureAt(s) * 1.5
export const coolDown = (s: BossState, dt: number) => { s.heat *= Math.exp(-dt / BALANCE.boss.endure.window) }

/** Quanto de um golpe entra de fato: dano muito acima do fôlego rende menos, e nenhum golpe pula uma fase. */
export function endure(u: Unit, v: number): number {
  const s = u.boss!
  const c = BALANCE.boss.endure.curve
  const k = endureAt(s)
  const raw = v / u.maxHp
  const free = Math.min(raw, Math.max(0, k - s.heat))
  const from = s.heat + free
  // acima de k cada ponto vale (k / calor)^(c-1); a conta fechada evita depender do tamanho de cada golpe
  const heat = raw > free ? (from ** c + c * k ** (c - 1) * (raw - free)) ** (1 / c) : from
  let real = (heat - s.heat) * u.maxHp
  const next = (s.def.phases ?? BOSS_PHASES)[s.phase - 1]
  if (next) real = Math.min(real, Math.max(0, u.hp - next.at * u.maxHp + u.maxHp * 1e-6))
  s.heat += real / u.maxHp
  return real
}

/** Dano que também abala a postura: o herói pesa mais que tropas e torres, e o chefe exposto sofre em dobro. */
export function hitPoise(s: BossState, v: number, hero: boolean) {
  if (s.mode === 'quebrado' || s.mode === 'transicao') return
  s.calm = 0
  const B = BALANCE.boss
  s.poise -= v * (hero ? 1 : B.poiseOthers) * (s.mode === 'recuperacao' ? 2 : channeling(s) ? B.poiseWeak : 1)
}

/** Dano na parte do corpo que o golpe alcançou. Devolve a parte que acabou de quebrar. */
export function hitPart(u: Unit, v: number, ox: number, oz: number, hero: boolean): BossPartId | null {
  const s = u.boss!
  const P = BALANCE.boss.parts
  const a = Math.abs(wrapAngle(Math.atan2(ox - u.x, oz - u.z) - u.rot))
  const id: BossPartId | null = u.flying ? 'asas' : a > P.back ? 'cauda' : a > P.side ? 'asas' : null
  if (!id || !s.parts[id]) return null
  s.parts[id] = Math.max(0, s.parts[id]! - v * (hero ? 1 : P.others))
  return s.parts[id] ? null : id
}

export function makeBoss(id: BossId, wave: number, hpMul: number): Unit {
  const def = BOSSES[id]
  const B = BALANCE.boss
  const u = makeFoeStats(def, id, wave, hpMul)
  // chefes crescem um pouco mais devagar que a horda porque a vida base já é alta
  const k = Math.pow(BALANCE.waves.hpScale(wave), 0.93)
  u.hp = u.maxHp = Math.round(def.hp * k * hpMul * B.hp[def.tier])
  u.dmg *= B.dmg[def.tier]
  u.xpValue = Math.round(def.xp * (1 + wave * 0.03))
  u.goldValue = Math.round(def.gold * BALANCE.waves.goldScale(wave))
  const poise = poiseFor(u, 0)
  u.boss = {
    def, phase: 1, cds: def.abilities.map((_, i) => 0.6 + i * 2.2), mode: 'livre', t: 0, total: 0, cast: null, last: -1, force: -1, gap: 0,
    poise, poiseMax: poise, calm: 0, breaks: 0, ctrl: 0, ctrlT: 0, dash: null, rageT: 0, wardT: 0, mods: [], modT: 0, sip: 0, heat: 0,
    parts: Object.fromEntries(Object.entries(def.parts ?? {}).map(([k, p]) => [k, Math.round(u.maxHp * p.hp)])),
  }
  return u
}
