import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { ENEMIES } from '../data/enemies'
import { foeHp } from '../data/maps'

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

/** O herói mais ferido e as quedas de todos: a fúria mede o grupo. */
const lowest = (w: World) => w.heroes.reduce((v, h) => (h.alive ? Math.min(v, h.hp / h.maxHp) : v), 1)
const falls = (w: World) => w.heroes.reduce((n, h) => n + h.deaths, 0)

export function furyStart(w: World) {
  Object.assign(w.fury, { low: lowest(w), castle: castleHurt(w), deaths: falls(w) })
}

export function furyWatch(w: World) {
  w.fury.low = Math.min(w.fury.low, lowest(w))
}

/** Força do herói diante do comum naquela wave: 1 é o esperado, 2 é o dobro. */
export function heroPower(w: World) {
  const s = w.hero.stats
  const mine = Math.sqrt((s.dmg / s.interval) * (1 + Math.min(1, s.crit) * (s.critDmg - 1)) * w.hero.maxHp * (1 + s.armor / BALANCE.combat.armorK))
  const p = BALANCE.fury.power[w.hero.cls]
  const at = Math.max(0, w.wave.n / 10 - 1)
  const i = Math.min(p.length - 2, Math.floor(at))
  return mine / (p[i]! * Math.pow(p[i + 1]! / p[i]!, at - i))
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
  f.n = Math.max(0, Math.min(BALANCE.fury.max, was + furyStep((castleHurt(w) - f.castle) / w.castle.maxHp, f.low, falls(w) > f.deaths, w.most(() => heroPower(w)) >= BALANCE.fury.strong, w.wave.n >= BALANCE.fury.late)))
  if (f.n > was && (was === 0 || Math.floor(f.n / 5) > Math.floor(was / 5))) w.notice(was ? `A fúria da horda chegou a ${f.n}: inimigos mais fortes, mais ouro` : 'Vitórias fáceis enfurecem a horda: inimigos mais fortes, mais ouro', 'ruim', 'flame')
  else if (f.n < was && Math.floor(f.n / 5) < Math.floor(was / 5)) w.notice('A horda perdeu o ímpeto', 'bom', 'flame')
}

/** Multiplicadores atuais; 1 sem fúria. */
export function furyMul(w: World) {
  const F = BALANCE.fury
  const n = hasFury(w) ? w.fury.n : 0
  return { hp: 1 + F.hp * n, dmg: 1 + F.dmg * n, gain: 1 + F.gain * n, elite: F.elite * n }
}

/**
 * Horda à altura do herói: quanto a vida e o golpe de um inimigo comum crescem para acompanhar quem está forte demais para a wave.
 * 1 e 1 com equipamento comum. Vale na hora, sem esperar a fúria subir.
 */
export function foeMatch(w: World, lvl = Math.max(1, w.level)) {
  if (w.seats.length < 2) return matchOf(w, lvl)
  // em grupo vale a média: um herói muito forte não faz a horda esmagar os colegas
  const sum = { hp: 0, hit: 0 }
  let n = 0
  w.each(() => { const m = matchOf(w, lvl); sum.hp += m.hp; sum.hit += m.hit; n++ })
  return { hp: sum.hp / Math.max(1, n), hit: sum.hit / Math.max(1, n) }
}
function matchOf(w: World, lvl: number) {
  if (!hasFury(w) || w.wave.n < BALANCE.fury.from) return { hp: 1, hit: 1 }
  const M = BALANCE.match
  const f = furyMul(w)
  const s = w.hero.stats
  const d = ENEMIES.espadachim_ini
  const secs = (d.hp * BALANCE.waves.hpScale(lvl) * foeHp(w.map.def, lvl) * w.rules.hp * f.hp) / Math.max(1, (s.dmg / s.interval) * (1 + Math.min(1, s.crit) * (s.critDmg - 1)))
  const hit = (d.dmg * BALANCE.waves.dmgScale(lvl) * w.rules.dmg * f.dmg * BALANCE.combat.armorK) / (BALANCE.combat.armorK + Math.max(0, s.armor)) / w.hero.maxHp
  const hp = Math.min(M.max, Math.max(1, Math.pow(M.secs / secs, M.pow)))
  // herói resistente, mas sem força acima do comum, não é tratado como forte demais
  return { hp, hit: Math.min(M.maxHit, Math.pow(hp, 1.5), Math.max(1, Math.pow(M.hit / hit, M.pow))) }
}

/** Fúria de 0 a 1. */
export const furyShare = (w: World) => hasFury(w) ? w.fury.n / BALANCE.fury.max : 0

export function furyHud(w: World) {
  const k = furyMul(w)
  const m = foeMatch(w)
  const p = (v: number) => `${Math.round((v - 1) * 100)}%`
  const x = (v: number) => `${v.toFixed(1).replace('.', ',')} vezes`
  const text = [
    w.fury.n && hasFury(w) ? `Você vem vencendo com folga. Inimigos com +${p(k.hp)} de vida e +${p(k.dmg)} de dano, que rendem +${p(k.gain)} de ouro e experiência. Golpes de chefe ferem mesmo com muita armadura. A fúria diminui se o castelo sofrer ou o herói cair.` : '',
    m.hp >= 1.05 ? `A horda mede o seu equipamento: a vida dos inimigos é ${x(m.hp)} a comum e os golpes deles em você, ${x(m.hit)}. Tropas e torres causam mais dano na mesma medida.` : '',
  ].filter(Boolean).join(' ')
  return text ? { n: hasFury(w) ? w.fury.n : 0, match: m.hp >= 1.05 ? Math.round(m.hp * 10) / 10 : 0, text } : null
}
