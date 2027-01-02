import { World, type SeatOptions, type WorldOptions } from '../../app/game/core/World'
import { mapSize } from '../../app/game/systems/CrewSystem'
import { Bot } from './bot'
import { Strategist, type Strategy } from './estrategia'

const CLS = ['guerreiro', 'arqueiro', 'mago', 'paladino'] as const

/** Partida cooperativa com `n` jogadores. */
export function crewWorld(n: number, o: Partial<WorldOptions> = {}, seats: Partial<SeatOptions>[] = []) {
  const w = new World({ cls: seats[0]?.cls ?? CLS[0], map: 'esmeralda', seed: 42, legacy: {}, size: mapSize(n), ...o })
  for (let i = 1; i < n; i++) w.addSeat({ cls: CLS[i % 4]!, legacy: {}, ...seats[i] })
  return w
}

/** Um jogador automático por assento. */
export class Crew {
  bots: Bot[]
  constructor(readonly w: World, kind?: Strategy) {
    this.bots = w.seats.map(() => (kind ? new Strategist(w, kind) : new Bot(w)))
  }
  step(dt = 1 / 30) {
    this.bots.forEach((b, i) => { if (!this.w.seats[i]!.gone) this.w.as(i, () => b.think(dt)) })
    this.w.step(dt)
  }
  run(wave: number, time = 6000) {
    while (!this.w.over && this.w.wave.n < wave && this.w.time < time) { this.step(); this.w.events.length = 0 }
    return this.w
  }
}
