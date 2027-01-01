/**
 * Conferência dos resultados do ranking, sem acesso ao jogo: só limites que nenhuma partida
 * honesta ultrapassa. Os testes comparam estas listas com os dados do jogo.
 */
export const RANKED = { sobrevivencia: 'wave', blitz: 'wave', diario: 'wave', cacada: 'time', solo: 'wave', comandante: 'wave', hardcore: 'wave', campanha: 'time' } as const
export const DIFFS = ['aventureiro', 'veterano', 'pesadelo', 'inferno']
export const HEROES = ['guerreiro', 'arqueiro', 'mago', 'paladino']
/** na ordem do jogo: o desafio do dia sorteia o mapa por ela */
export const MAPS = ['esmeralda', 'gelida', 'cinzas', 'deserto', 'pantano', 'lua', 'celestial', 'abismo']
/** waves de cada capítulo */
export const CHAPTER_WAVES = [7, 9, 10, 11, 12]
export const BLITZ_SECS = 720
/** o jogo corre no máximo a 3x; a folga cobre relógio e rede */
const SPEED = 3
const MIN_WAVE_SECS = 5

export interface Run { mode: keyof typeof RANKED; diff: string; hero: string; map: string; seed: number; chapter: number; rules: number }
export interface Result { wave: number; kills: number; bosses: number; secs: number; level: number; won: boolean; log: number[][] }

const int = (v: unknown, min: number, max: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? v as number : null)

/** Mesmo sorteio do jogo (mulberry32). */
export function daily(day: number) {
  let s = (day * 7919 + 17) >>> 0
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { hero: HEROES[Math.floor(next() * HEROES.length)]!, map: MAPS[Math.floor(next() * MAPS.length)]!, seed: (day * 104729) % 1_000_000_007 }
}
export const dayOf = (ms: number) => Math.floor((ms - 3 * 3600_000) / 86400_000)

export function readRun(v: unknown): Run | null {
  const o = (v ?? {}) as Record<string, unknown>
  const mode = o.mode as Run['mode']
  const seed = int(o.seed, 0, 2 ** 31)
  const chapter = mode === 'campanha' ? int(o.chapter, 1, CHAPTER_WAVES.length) : 0
  const rules = int(o.rules, 2, 99)
  if (!Object.hasOwn(RANKED, String(mode)) || !DIFFS.includes(o.diff as string) || !HEROES.includes(o.hero as string) || !MAPS.includes(o.map as string) || seed === null || chapter === null || rules === null) return null
  return { mode, diff: o.diff as string, hero: o.hero as string, map: o.map as string, seed, chapter, rules }
}
/** O desafio precisa ser o de hoje; um dia de folga para quem começou perto da meia-noite. */
export function dailyOk(r: Run, now: number) {
  if (r.mode !== 'diario') return true
  return [0, -1].some((d) => { const q = daily(dayOf(now) + d); return q.seed === r.seed && q.hero === r.hero && q.map === r.map })
}
export function readResult(v: unknown): Result | null {
  const o = (v ?? {}) as Record<string, unknown>
  const wave = int(o.wave, 1, 2000)
  const kills = int(o.kills, 0, 2_000_000)
  const bosses = int(o.bosses, 0, 5000)
  const secs = int(o.secs, 1, 3_000_000)
  const level = int(o.level, 1, 9999)
  const log = Array.isArray(o.log) && o.log.length <= 242 && o.log.every(l => Array.isArray(l) && l.length === 7 && l.every(n => Number.isInteger(n) && n >= 0 && n < 1e15)) ? o.log as number[][] : null
  if (wave === null || kills === null || bosses === null || secs === null || level === null || !log) return null
  return { wave, kills, bosses, secs, level, won: o.won === true, log }
}

/** Mais do que a maior horda possível, somada com reforços, eventos e invocações. */
export function killCap(waves: number) {
  let n = 200
  for (let k = 1; k <= waves; k++) n += Math.min(260, 40 + 8 * k) * 2.5
  return n
}
/** Motivo da recusa, ou vazio. `real` é o tempo entre o bilhete e o envio, em segundos; nulo sem bilhete. */
export function doubt(r: Run, q: Result, real: number | null): string {
  if (real !== null && q.secs > real * SPEED * 1.03 + 15) return 'tempo'
  if (q.secs < (q.wave - 1) * MIN_WAVE_SECS) return 'ritmo'
  if (q.kills > killCap(q.wave)) return 'abates'
  if (q.bosses > q.wave + 6) return 'chefes'
  if (q.level > 12 + q.wave * 4) return 'nivel'
  const last = q.log.at(-1)
  // a última wave pode ter acabado (vitória) ou não (derrota)
  if (q.wave > 1 && (!last || last[0]! < q.wave - 1 || last[0]! > q.wave)) return 'historico'
  for (let i = 0; i < q.log.length; i++) {
    const [n, t, kills, castle] = q.log[i] as [number, number, number, number]
    const p = q.log[i - 1]
    if (castle > 100 || t > q.secs + 1 || kills > q.kills || (p ? n <= p[0]! || t < p[1]! + (n - p[0]!) * 2 || kills < p[2]! : n > 2)) return 'historico'
  }
  if (!q.won) return ''
  if (r.mode === 'blitz') return q.secs >= BLITZ_SECS ? '' : 'vitoria'
  if (r.mode === 'cacada') return q.wave >= 9 && q.bosses >= 9 ? '' : 'vitoria'
  if (r.mode === 'campanha') return q.wave >= CHAPTER_WAVES[r.chapter - 1]! && q.bosses >= 1 ? '' : 'vitoria'
  return 'vitoria'
}
