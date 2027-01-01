import type { World } from '../core/World'
import { BALANCE } from '../data/balance'

/** Fúria da horda: sobe quando as waves são vencidas sem aperto e desce quando a defesa sofre. */
export interface Fury {
  /** 0 a `BALANCE.fury.max` */
  n: number
  /** menor fração de vida do herói na wave */
  low: number
  /** dano recebido pelo castelo e quedas do herói quando a wave começou */
  castle: number
  deaths: number
}
export const newFury = (): Fury => ({ n: 0, low: 1, castle: 0, deaths: 0 })

const MODES = ['sobrevivencia', 'hardcore', 'comandante', 'solo']
/** Modos com roteiro fixo, o desafio igual para todos e o Aventureiro ficam de fora. */
export const hasFury = (w: World) => MODES.includes(w.rules.mode.id) && w.rules.diff.id !== 'aventureiro'
const castleHurt = (w: World) => Object.values(w.report.castle).reduce((a, b) => a + b, 0)

export function furyStart(w: World) {
  Object.assign(w.fury, { low: w.hero.alive ? w.hero.hp / w.hero.maxHp : 1, castle: castleHurt(w), deaths: w.hero.deaths })
}

export function furyWatch(w: World) {
  if (w.hero.alive) w.fury.low = Math.min(w.fury.low, w.hero.hp / w.hero.maxHp)
}

/** Força do herói diante do comum naquela wave: 1 é o esperado, 2 é o dobro. */
export function heroPower(w: World) {
  const s = w.hero.stats
  const mine = Math.sqrt((s.dmg / s.interval) * (1 + Math.min(1, s.crit) * (s.critDmg - 1)) * w.hero.maxHp * (1 + s.armor / BALANCE.combat.armorK))
  const p = BALANCE.fury.power[w.hero.cls]
  const at = Math.max(0, w.wave.n / 10 - 1)
  const i = Math.min(p.length - 2, Math.floor(at))
  return mine / (p[i]! * (p[i + 1]! / p[i]!) ** (at - i))
}

/** Quanto a fúria muda com a wave que acabou. `strong`: herói bem acima do comum; `late`: wave avançada. */
export function furyStep(hurt: number, low: number, fell: boolean, strong = true, late = true): number {
  const F = BALANCE.fury
  if (fell || hurt > F.hard.castle) return -4
  if (hurt > F.tense.castle || low < F.tense.hero) return -2
  if (hurt <= F.trivial.castle && low >= F.trivial.hero) return strong ? 3 : late ? 1 : 0
  return hurt <= F.easy.castle && low >= F.easy.hero && strong ? 1 : 0
}

export function furyEnd(w: World) {
  if (!hasFury(w) || w.wave.n < BALANCE.fury.from) return
  const f = w.fury
  const was = f.n
  f.n = Math.max(0, Math.min(BALANCE.fury.max, was + furyStep((castleHurt(w) - f.castle) / w.castle.maxHp, f.low, w.hero.deaths > f.deaths, heroPower(w) >= BALANCE.fury.strong, w.wave.n >= BALANCE.fury.late)))
  if (f.n > was && (was === 0 || Math.floor(f.n / 5) > Math.floor(was / 5))) w.notice(was ? `A fúria da horda chegou a ${f.n}: inimigos mais fortes, mais ouro` : 'Vitórias fáceis enfurecem a horda: inimigos mais fortes, mais ouro', 'ruim', 'flame')
  else if (f.n < was && Math.floor(f.n / 5) < Math.floor(was / 5)) w.notice('A horda perdeu o ímpeto', 'bom', 'flame')
}

/** Multiplicadores atuais; 1 sem fúria. */
export function furyMul(w: World) {
  const F = BALANCE.fury
  const n = hasFury(w) ? w.fury.n : 0
  return { hp: 1 + F.hp * n, dmg: 1 + F.dmg * n, gain: 1 + F.gain * n, elite: F.elite * n }
}

/** Fúria de 0 a 1. */
export const furyShare = (w: World) => hasFury(w) ? w.fury.n / BALANCE.fury.max : 0

export function furyHud(w: World) {
  const k = furyMul(w)
  const p = (v: number) => `${Math.round((v - 1) * 100)}%`
  return hasFury(w) && w.fury.n ? { n: w.fury.n, text: `Você vem vencendo com folga. Inimigos com +${p(k.hp)} de vida e +${p(k.dmg)} de dano, que rendem +${p(k.gain)} de ouro e experiência. Golpes de chefe ferem mesmo com muita armadura. A fúria diminui se o castelo sofrer ou o herói cair.` } : null
}
