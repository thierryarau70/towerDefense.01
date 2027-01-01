import LINES from '../data/falas.json'
import type { BossId, ClassId } from '../data/types'
import type { GameEvent } from './events'
import type { World } from './World'

export type FalaId = keyof typeof LINES
export const SPEAKERS = {
  arauto: 'Narradora', guerreiro: 'Guerreiro', arqueiro: 'Arqueiro', mago: 'Mago', paladino: 'Paladino', tropa: 'Tropa', obras: 'Obras',
  brakk: 'Brakk', corvo: 'Sir Corvo', ossario: 'Ossário', mordrak: 'Mordrak', galdor: 'Galdor', darius: 'Darius', valthor: 'Valthor', ignarys: 'Ignarys', aetherion: 'Aetherion',
}
export type Speaker = keyof typeof SPEAKERS
export const FALAS = LINES as Record<FalaId, { who: Speaker; lines: string[] }>
export interface Fala { id: FalaId; take: number; who: Speaker; text: string }
/** [prioridade, segundos até repetir o mesmo assunto, chance de falar] */
type Rule = [prio: number, gap: number, chance: number]
const RULES: [prefix: string, rule: Rule][] = [
  ['fim', [9, 0, 1]], ['gloria', [9, 0, 1]],
  ['horda_chefe', [6, 20, 1]], ['perigo', [5, 50, 1]], ['fenda', [5, 60, 1]],
  ['castelo', [4, 10, 1]], ['horda', [3, 40, 0.75]], ['vencida', [3, 40, 0.75]], ['noite', [3, 60, 1]], ['amanhecer', [3, 60, 1]],
  ['ordem_', [2, 5, 0.85]], ['obra_caiu', [2, 45, 0.8]], ['obra_pronta', [1, 60, 0.6]],
]
const rule = (id: string): Rule => {
  if (/_(chega|furia)$/.test(id)) return [8, 0, 1]
  if (id.endsWith('_cai')) return [7, 0, 1]
  if (id.endsWith('_nivel')) return [2, 50, 0.6]
  if (id.endsWith('_ferido')) return [4, 45, 0.8]
  if (id.endsWith('_luta')) return [1, 60, 0.35]
  return RULES.find(r => id.startsWith(r[0]))![1]
}
/** silêncio mínimo entre duas falas comuns */
const BREATH = 3.5

/**
 * Decide quem fala. Uma voz por vez: fala importante corta a comum, o mesmo assunto espera antes de voltar
 * e a variação nunca se repete em seguida. Usa um sorteio próprio, nunca o da partida.
 */
export class FalaDirector {
  private now = 0
  private until = -99
  private prio = 0
  private last = new Map<FalaId, { at: number; take: number }>()
  private hurt = 1
  constructor(private rnd: () => number = Math.random) {}

  /** `secs`: quanto tempo a fala dura, para a próxima esperar. */
  say(id: FalaId, secs = 2.5): Fala | null {
    const q = FALAS[id]
    const [prio, gap, chance] = rule(id)
    const was = this.last.get(id)
    const talking = this.now < this.until
    if (talking ? prio <= this.prio : prio < 5 && this.now < this.until + BREATH) return null
    if (was && this.now - was.at < gap) return null
    if (this.rnd() > chance) return null
    let take = Math.floor(this.rnd() * q.lines.length)
    if (was && q.lines.length > 1 && take === was.take) take = (take + 1) % q.lines.length
    this.last.set(id, { at: this.now, take })
    this.prio = prio
    this.until = this.now + secs
    return { id, take, who: q.who, text: q.lines[take]! }
  }

  /** O que este acontecimento faz alguém dizer. */
  hear(e: GameEvent, w: World): Fala | null {
    switch (e.t) {
      case 'wave': return w.wave.plan.boss ? this.say('horda_chefe') : (w.era.rifts.length ? this.say('fenda') : null) ?? this.say('horda') ?? this.say(`${w.hero.cls}_luta` as FalaId)
      case 'waveclear': return this.say('vencida')
      case 'boss': return this.say(`${e.id}_chega`, 4)
      case 'phase': return e.unit.boss ? this.say(`${e.unit.def as BossId}_furia`, 3) : null
      case 'bossdown': return this.say(`${e.id}_cai`, 3)
      case 'levelup': return this.say(`${w.hero.cls as ClassId}_nivel`)
      case 'castleup': return this.say('castelo')
      case 'night': return this.say(e.on ? 'noite' : 'amanhecer')
      case 'built': return this.say('obra_pronta')
      case 'collapse': return e.b.ring ? null : this.say('obra_caiu')
      case 'gameover': return this.say(w.won ? 'gloria' : 'fim', 4)
      default: return null
    }
  }

  /** Estados que não viram evento: castelo em perigo e herói ferido ou caído. */
  tick(dt: number, w: World): Fala | null {
    this.now += dt
    const h = w.hero
    const k = h.alive ? h.hp / h.maxHp : 0
    const was = this.hurt
    this.hurt = k
    if (w.over) return null
    if (k === 0 && was > 0) return this.say(`${h.cls}_cai`, 3)
    if (k < 0.3 && was >= 0.3) return this.say(`${h.cls}_ferido`)
    if (w.castle.hp < w.castle.maxHp * 0.6 && w.wave.phase !== 'prep') return this.say('perigo', 3)
    return null
  }
}
