/** Relógio do mundo: um ciclo completo dura cinco minutos de jogo e a partida começa de manhã. */
export const DAY = { length: 300, start: 0.12, night: 0.56, dawn: 0.94 }

/** Hora do dia de 0 a 1. `dusk` antecipa o anoitecer: a manhã encurta e a noite estica. */
export const clockAt = (time: number, dusk: number = DAY.night) => {
  const c = (time / DAY.length + DAY.start) % 1
  if (dusk === DAY.night || c >= DAY.dawn) return c
  return c < dusk ? (c / dusk) * DAY.night : DAY.night + ((c - dusk) / (DAY.dawn - dusk)) * (DAY.dawn - DAY.night)
}
export const isNight = (c: number) => c >= DAY.night && c < DAY.dawn

/** O que muda enquanto está escuro. */
export const NIGHT = {
  foeDmg: 1.15,
  foeSpeed: 1.1,
  /** ouro e experiência por inimigo abatido */
  loot: 1.35,
  /** alcance das torres sem luz por perto */
  darkRange: 0.82,
  holyFire: 1.2,
  /** segundos entre grupos de criaturas noturnas */
  strayEvery: 13,
  strayFrom: 3,
  castleLight: 12,
  brazier: (level: number) => 12 + level * 1.5,
} as const
