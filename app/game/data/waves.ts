import type { Rng } from '../core/math'
import { BALANCE } from './balance'
import { BOSSES, duoFor, ENEMIES, ENEMY_IDS, GREAT_BOSSES, MINI_BOSSES, type EnemyDef } from './enemies'
import type { BossId, EnemyId } from './types'

export type WaveEvent = 'normal' | 'mini' | 'chefe' | 'grande' | 'lendario' | 'mitico'

export interface SpawnEntry { id: EnemyId | BossId; boss: boolean; side: number; delay: number; elite: boolean }
export interface WavePlan {
  wave: number
  event: WaveEvent
  title: string
  boss?: BossId
  sides: number[]
  /** contagem por tipo, para a prévia exibida ao jogador */
  counts: Partial<Record<EnemyId, number>>
  total: number
  spawns: SpawnEntry[]
}

/**
 * Regra de prioridade: cada wave tem no máximo UM evento principal.
 * mítico (100) > lendário (50) > grande escala (25) > chefe (10) > mini-chefe (5).
 */
export function waveEvent(w: number): WaveEvent {
  if (w % 100 === 0) return 'mitico'
  if (w % 50 === 0) return 'lendario'
  if (w % 25 === 0) return 'grande'
  if (w % 10 === 0) return 'chefe'
  if (w % 5 === 0) return 'mini'
  return 'normal'
}

export function waveBoss(w: number): BossId | undefined {
  switch (waveEvent(w)) {
    case 'mitico': return 'aetherion'
    case 'lendario': return 'ignarys'
    case 'chefe': return GREAT_BOSSES[(Math.floor(w / 10) - 1) % GREAT_BOSSES.length]
    case 'mini': return MINI_BOSSES[Math.floor((w - 5) / 10) % MINI_BOSSES.length]
    default: return undefined
  }
}

interface Theme { title: string; weight: number; minWave: number; mul: Partial<Record<EnemyDef['family'] | EnemyId, number>>; budget?: number; sides?: number }
const THEMES: Theme[] = [
  { title: 'Avanço carmesim', weight: 5, minWave: 1, mul: {} },
  { title: 'Chuva de flechas', weight: 2, minWave: 6, mul: { arqueiro_ini: 5, escudeiro: 2 } },
  { title: 'Muralha de escudos', weight: 2, minWave: 8, mul: { escudeiro: 6, lanceiro_ini: 2 } },
  { title: 'Lâminas na sombra', weight: 2, minWave: 9, mul: { assassino: 7 } },
  { title: 'Cavalaria pesada', weight: 2, minWave: 12, mul: { cavalaria: 9 } },
  { title: 'Horda orc', weight: 2.4, minWave: 12, mul: { orc: 6, troll: 4, barbaro: 2 } },
  { title: 'Mortos inquietos', weight: 2, minWave: 14, mul: { esqueleto: 8, necromante: 5 } },
  { title: 'Exército de cerco', weight: 2, minWave: 19, mul: { cerco: 7, escudeiro: 3 } },
  { title: 'Criaturas mágicas', weight: 2, minWave: 21, mul: { magico: 5, dragao: 3 } },
  { title: 'Terra dos gigantes', weight: 1.5, minWave: 27, mul: { gigante: 6, troll: 5 } },
]
const SCRIPTED: Record<number, Theme> = {
  15: { title: 'Cavalaria pesada', weight: 0, minWave: 0, mul: { cavalaria: 14 } },
  20: { title: 'Exército de cerco', weight: 0, minWave: 0, mul: { ariete: 10, catapulta_ini: 10, escudeiro: 3 } },
  25: { title: 'Noite das criaturas', weight: 0, minWave: 0, mul: { magico: 8, dragao: 1 }, budget: 1.5, sides: 6 },
  30: { title: 'O General marcha', weight: 0, minWave: 0, mul: { escudeiro: 6, cavalaria: 4, espadachim_ini: 2 } },
  50: { title: 'Invasão por todos os lados', weight: 0, minWave: 0, mul: {}, budget: 1.35, sides: 8 },
  100: { title: 'O Senhor da Guerra', weight: 0, minWave: 0, mul: { gigante: 3, dragao: 3, cavalaria: 2 }, budget: 1.4, sides: 8 },
}
const OPENING: Record<number, Partial<Record<EnemyId, number>>> = {
  1: { recruta_ini: 8 },
  2: { espadachim_ini: 12 },
  3: { espadachim_ini: 10, arqueiro_ini: 6 },
  4: { recruta_ini: 6, espadachim_ini: 8, lanceiro_ini: 4, arqueiro_ini: 4 },
}

export function planWave(w: number, rng: Rng): WavePlan {
  const event = waveEvent(w)
  const boss = waveBoss(w)
  const pool = THEMES.filter(t => w >= t.minWave)
  const theme = SCRIPTED[w] ?? rng.weighted(pool, t => t.weight)!
  const counts: Partial<Record<EnemyId, number>> = {}

  if (OPENING[w]) {
    Object.assign(counts, OPENING[w])
  } else {
    let budget = BALANCE.waves.budget(w) * (theme.budget ?? 1)
    if (event === 'grande' && !SCRIPTED[w]) budget *= 1.5
    if (event === 'mini') budget *= 0.75
    else if (boss) budget *= 0.65
    const options = ENEMY_IDS.map(id => ENEMIES[id]).filter(d => w >= d.minWave)
    // tropas iniciais perdem espaço aos poucos, dando lugar a unidades mais perigosas
    const weight = (d: EnemyDef) => {
      const age = Math.max(0, w - d.minWave)
      const fade = d.threat < 1.5 ? 1 / (1 + age * 0.09) : 1
      return d.weight * fade * (theme.mul[d.family] ?? 1) * (theme.mul[d.id] ?? 1)
    }
    let guard = 0
    while (budget > 0.7 && guard++ < 4000) {
      const d = rng.weighted(options.filter(o => o.threat <= Math.max(budget, 1)), weight)
      if (!d) break
      const group = d.threat < 2 ? rng.int(3, 6) : d.threat < 5 ? rng.int(1, 3) : 1
      const n = Math.max(1, Math.min(group, Math.floor(budget / d.threat)))
      counts[d.id] = (counts[d.id] ?? 0) + n
      budget -= n * d.threat
    }
  }

  // direções: 0 N, 1 L, 2 S, 3 O, 4..7 diagonais (trilhas da mata)
  const nSides = theme.sides ?? (event === 'grande' ? 6 : w < 3 ? 1 : w < 10 ? 2 : w < 22 ? 3 : 4)
  const main = [0, 1, 2, 3]
  for (let i = 3; i > 0; i--) {
    const j = rng.int(0, i)
    ;[main[i], main[j]] = [main[j]!, main[i]!]
  }
  const sides = [...main, 4, 5, 6, 7].slice(0, nSides)

  // fila de spawn: grupos por tipo, distribuídos entre as direções
  const spawns: SpawnEntry[] = []
  const interval = BALANCE.waves.spawnInterval(w)
  const elite = BALANCE.waves.eliteChance(w)
  const groups: { id: EnemyId; n: number }[] = []
  for (const id of Object.keys(counts) as EnemyId[]) {
    let left = counts[id]!
    const size = ENEMIES[id].threat < 2 ? 6 : ENEMIES[id].threat < 5 ? 3 : 1
    while (left > 0) {
      const n = Math.min(left, size)
      groups.push({ id, n })
      left -= n
    }
  }
  // embaralha mantendo unidades leves mais no começo
  const keyed = groups.map(g => ({ g, k: rng.next() + Math.min(0.6, ENEMIES[g.id].threat * 0.04) }))
  keyed.sort((x, y) => x.k - y.k)
  let gi = 0
  for (const { g } of keyed) {
    const side = sides[gi++ % sides.length]!
    for (let i = 0; i < g.n; i++) spawns.push({ id: g.id, boss: false, side, delay: i === 0 ? interval * 2.2 : interval * 0.55, elite: rng.chance(elite) })
  }
  const total = spawns.length + (boss ? 1 : 0) + (duoFor(w, boss) ? 1 : 0)
  if (boss) {
    const at = Math.min(spawns.length, Math.floor(spawns.length * BOSSES[boss].enter))
    spawns.splice(at, 0, { id: boss, boss: true, side: sides[0]!, delay: 1.2, elite: false })
  }
  const duo = duoFor(w, boss)
  if (duo) spawns.push({ id: duo, boss: true, side: sides[1 % sides.length]!, delay: 1.2, elite: false })
  return { wave: w, event, title: theme.title, boss, sides, counts, total, spawns }
}
