import { wrapAngle } from '../core/math'
import { BOSS_PHASES, BOSSES, type BossDef, type BossPartId } from '../data/enemies'
import type { BossId } from '../data/types'
import type { BossModId } from '../data/bossMods'
import { BALANCE } from '../data/balance'
import { lateDef, lateForce, type LateForce } from '../data/bossLate'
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
  /** golpes especiais já começados: no cooperativo, decide qual herói é o alvo da vez */
  turn?: number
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
  /** barras de vida no começo da luta e quantas restam, contando a atual */
  bars: number
  bar: number
  /** vida que resta em cada parte do corpo; 0 é quebrada */
  parts: Partial<Record<BossPartId, number>>
  /** nível do herói quando ele nasceu, e a força que isso lhe dá (faixa 0 abaixo do nível 100) */
  level: number
  late: LateForce
}

/** Vida de uma barra. `maxHp` é a soma de todas. */
export const barLife = (u: { maxHp: number; boss?: BossState | null }) => u.maxHp / (u.boss?.bars ?? 1)

/** Segundos que o dano por segundo do herói levaria para derrubar um chefe grande comum com a força desta horda. */
export function bossSeconds(u: Unit, s: { dmg: number; interval: number; crit: number; critDmg: number }): number {
  const B = BALANCE.boss
  const d = u.boss!.def
  // tira o que é próprio deste chefe: a medida é a mesma para mini-chefe e lenda
  const common = (barLife(u) / (d.hp * B.hp[d.tier])) * BOSSES.mordrak.hp * B.hp.chefe
  return common / Math.max(1, (s.dmg / s.interval) * (1 + Math.min(1, s.crit) * (s.critDmg - 1)))
}

/** Quantas barras um chefe traz: quanto mais forte o herói, mais. */
export const barsFor = (tier: BossDef['tier'], seconds: number) => Math.min(BALANCE.boss.bars.max[tier], 1 + BALANCE.boss.bars.under.filter(t => seconds <= t).length)

/** Dá ao chefe recém-criado as barras dele. */
export function setBars(u: Unit, n: number) {
  const s = u.boss!
  s.bars = s.bar = n
  u.hp = u.maxHp *= n
  for (const k in s.parts) s.parts[k as BossPartId]! *= n
}

/** Chefe de um herói no nível 100 ou acima: ficha, golpe, armadura e tamanho da faixa. A vida fica com quem chama, porque a partida salva já traz a dela. */
export function ascend(u: Unit, level: number) {
  const s = u.boss!
  const f = lateForce(level, s.def.tier)
  s.level = level
  s.late = f
  if (!f.band) return
  s.def = lateDef(s.def.id, f.band)
  s.cds = s.def.abilities.map((_, i) => 0.6 + i * 2.2)
  u.dmg *= f.dmg
  // muralhas e castelo levam o mesmo golpe de antes: a luta é do herói, e ela já dura mais
  u.siege /= f.dmg
  u.armor *= f.armor
  u.scale *= 1 + 0.03 * f.band
}
/** Vida da faixa: depois de contadas as barras, senão o chefe mais duro perderia barras. */
export function lateLife(u: Unit) {
  const s = u.boss!
  const k = s.late.hp
  u.hp = u.maxHp = Math.round(u.maxHp * k)
  s.poise = s.poiseMax = s.poiseMax * k
  for (const p in s.parts) s.parts[p as BossPartId]! *= k
}

export const poiseFor = (u: { maxHp: number; boss?: BossState | null }, breaks: number) => barLife(u) * BALANCE.boss.poise * ((u.boss?.bars ?? 1) > 1 ? Math.min(BALANCE.boss.firm.cap, 1 + breaks * BALANCE.boss.firm.growth) : Math.min(2, 1 + breaks * 0.25))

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

const endureAt = (s: BossState) => (BALANCE.boss.endure.rate[s.def.tier] * BALANCE.boss.endure.window) / s.late.grit
/** O chefe está resistindo: o dano recente passou bem do fôlego dele. */
export const enduring = (s: BossState) => s.heat > endureAt(s) * 1.5
export const coolDown = (s: BossState, dt: number) => { s.heat *= Math.exp(-dt / BALANCE.boss.endure.window) }

/** Quanto de um golpe entra de fato: dano muito acima do fôlego rende menos, e nenhum golpe pula uma fase ou uma barra. */
export function endure(u: Unit, v: number): number {
  const s = u.boss!
  const c = BALANCE.boss.endure.curve
  const k = endureAt(s)
  const life = barLife(u)
  const raw = v / life
  const free = Math.min(raw, Math.max(0, k - s.heat))
  const from = s.heat + free
  // acima de k cada ponto vale (k / calor)^(c-1); a conta fechada evita depender do tamanho de cada golpe
  // e há um teto: por maior que seja o golpe, a vida não cai mais rápido que isso
  const heat = Math.max(s.heat, Math.min(k * BALANCE.boss.endure.most, raw > free ? Math.pow(Math.pow(from, c) + c * Math.pow(k, c - 1) * (raw - free), 1 / c) : from))
  let real = (heat - s.heat) * life
  const next = (s.def.phases ?? BOSS_PHASES)[s.phase - 1]
  if (next) real = Math.min(real, Math.max(0, u.hp - next.at * u.maxHp + u.maxHp * 1e-6))
  if (s.bar > 1) real = Math.min(real, Math.max(0, u.hp - (s.bar - 1) * life + u.maxHp * 1e-6))
  s.heat += real / life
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
    poise, poiseMax: poise, calm: 0, breaks: 0, ctrl: 0, ctrlT: 0, dash: null, rageT: 0, wardT: 0, mods: [], modT: 0, sip: 0, heat: 0, bars: 1, bar: 1,
    parts: Object.fromEntries(Object.entries(def.parts ?? {}).map(([k, p]) => [k, Math.round(u.maxHp * p.hp)])),
    level: 0, late: lateForce(0, def.tier),
  }
  return u
}
