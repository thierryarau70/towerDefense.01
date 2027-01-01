import { BALANCE } from './balance'
import { BOSS_PHASES, BOSSES, type BossAbility, type BossDef } from './enemies'
import type { BossId } from './types'

/**
 * Chefes que nascem com o herói no nível 100 ou acima. Cada Ascensão do herói (100, 150, 200…) abre uma faixa.
 * Abaixo do nível 100 nada aqui é lido.
 */
export const LATE_BANDS = ['Ascendido', 'Exaltado', 'Ancestral', 'Eterno'] as const

const L = BALANCE.boss.late
/** 0 abaixo do nível 100; 1 a 4 depois. */
export const lateBand = (level: number) => level < L.from ? 0 : Math.min(LATE_BANDS.length, 1 + Math.floor((level - L.from) / L.every))

export interface LateForce { band: number; hp: number; dmg: number; armor: number; /** divide o fôlego: quanto menos vida ele perde por segundo */ grit: number; bite: number; pace: number; bars: number }
/** Força extra de um chefe. Sobe um pouco a cada nível, não só nas viradas de faixa. */
export function lateForce(level: number, tier: BossDef['tier']): LateForce {
  const band = lateBand(level)
  if (!band) return { band, hp: 1, dmg: 1, armor: 1, grit: 1, bite: 1, pace: 0, bars: 1 }
  const k = 1 + (Math.min(level, L.top) - L.from) / L.every
  const q = k * L.weight[tier]
  return { band, hp: 1 + L.hp * q, dmg: 1 + L.dmg * q, armor: 1 + L.armor * q, grit: 1 + L.grit * q, bite: 1 + L.bite * q, pace: L.pace * k, bars: Math.min(BALANCE.boss.bars.max[tier], L.bars[tier] + Math.floor((band - 1) / 2)) }
}

/** Dois golpes por chefe: o primeiro na faixa I, o segundo abre a fase final, da faixa II em diante. */
const cruz = (name: string, effect: BossAbility['effect'], o: Partial<BossAbility> = {}): BossAbility => ({ kind: 'cruz', name, cd: 15, windup: 1.5, recover: 2, phase: 2, dmg: 1.8, length: 16, radius: 1.6, effect, ...o })
const colapso = (name: string, effect: BossAbility['effect'], o: Partial<BossAbility> = {}): BossAbility => ({ kind: 'colapso', name, cd: 17, windup: 1.5, recover: 2.2, phase: 2, dmg: 1.9, radius: 12, effect, ...o })
const MOVES: Record<BossId, [BossAbility, BossAbility]> = {
  brakk: [cruz('Quatro Chicotadas', 'terra', { length: 13 }), colapso('Cerco da Horda', 'terra', { radius: 10 })],
  corvo: [cruz('Asas do Perjúrio', 'sombra', { length: 14 }), colapso('Eclipse do Corvo', 'sombra', { radius: 10 })],
  ossario: [colapso('Implosão de Ossos', 'sombra', { radius: 11 }), cruz('Costelas Abertas', 'sombra', { length: 13 })],
  mordrak: [cruz('Cruz de Machados', 'terra'), colapso('Queda do Reino', 'fogo', { radius: 13 })],
  galdor: [colapso('Muralha que Desaba', 'terra', { radius: 14, windup: 1.7 }), cruz('Falhas do Vale', 'terra', { length: 20, radius: 1.9, windup: 1.7 })],
  darius: [cruz('Formação em Estrela', 'raio', { length: 18 }), colapso('Cerco de Ferro', 'raio')],
  valthor: [colapso('Maré da Cova', 'sombra', { radius: 13 }), cruz('Cruz dos Mortos', 'sombra', { length: 18 })],
  ignarys: [colapso('Fornalha Ancestral', 'fogo', { radius: 15, windup: 1.8 }), cruz('Ventos de Brasa', 'fogo', { length: 22, radius: 2, windup: 1.8 })],
  aetherion: [cruz('Quatro Coroas', 'sombra', { length: 22, radius: 2 }), colapso('Fim do Império', 'fogo', { radius: 16, windup: 1.7 })],
}

const made = new Map<string, BossDef>()
/** Ficha do chefe na faixa. Os golpes de sempre ficam nos mesmos índices; os novos entram no fim. */
export function lateDef(id: BossId, band: number): BossDef {
  const d = BOSSES[id]
  if (!band) return d
  const second = band > 1
  const key = `${id}${second ? 2 : 1}`
  let r = made.get(key)
  if (!r) {
    const phases = d.phases ?? BOSS_PHASES
    const [a, b] = MOVES[id]
    r = {
      ...d,
      abilities: second ? [...d.abilities, a, { ...b, phase: phases.length + 2 }] : [...d.abilities, a],
      phases: second ? [...phases, { at: L.lastPhase, name: 'revela a força final', opens: d.abilities.length + 1 }] : phases,
    }
    made.set(key, r)
  }
  return r
}
