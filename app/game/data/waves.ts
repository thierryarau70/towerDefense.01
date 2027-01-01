import type { Rng } from '../core/math'
import { BALANCE } from './balance'
import { BOSSES, duoFor, ENEMIES, ENEMY_IDS, GREAT_BOSSES, MINI_BOSSES, type EnemyDef } from './enemies'
import { eraAt, type EraRule } from './eras'
import type { BossId, EnemyId } from './types'

export type WaveEvent = 'normal' | 'mini' | 'chefe' | 'grande' | 'lendario' | 'mitico'

/** `side` -1: o lado mais fraco, decidido na hora de entrar. */
export interface SpawnEntry { id: EnemyId | BossId; boss: boolean; side: number; delay: number; elite: boolean; from?: Entry; mark?: Mark }
export interface WavePlan {
  wave: number
  event: WaveEvent
  title: string
  /** ausente em partidas salvas antes das eras */
  kind?: WaveKind
  pace?: Pace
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

/** Como a horda luta nesta wave. Cada tipo tem uma regra própria, aplicada por WaveSystem e EraSystem. */
export type WaveKind = 'marcha' | 'flechas' | 'escudos' | 'infiltracao' | 'cavalaria' | 'orcs' | 'mortos' | 'cerco' | 'magia' | 'gigantes'
  | 'emboscada' | 'divisao' | 'voo' | 'escolta' | 'subterraneo' | 'duelo' | 'elites' | 'enxame' | 'capitaes' | 'reconhecimento' | 'portais' | 'noturno' | 'generais' | 'ceu' | 'colapso'
/** Papel especial de uma unidade dentro da wave. */
export type Mark = 'general' | 'campeao' | 'capitao' | 'comboio' | 'batedor' | 'furtivo'
/** Por onde ela entra; sem isso, pela estrada. */
export type Entry = 'mata' | 'solo' | 'ceu' | 'fenda'
/** Ritmo: depois de um chefe a horda alivia, antes do próximo ela aperta. */
export type Pace = 'alivio' | 'normal' | 'pressao'
export const PACE: Record<Pace, number> = { alivio: 0.85, normal: 1, pressao: 1.1 }
export const paceOf = (w: number): Pace => (w < 6 || waveEvent(w) !== 'normal' ? 'normal' : w % 5 === 1 ? 'alivio' : w % 5 === 4 ? 'pressao' : 'normal')

interface Theme {
  kind: WaveKind
  title: string
  /** como vencer, mostrado antes de a horda chegar */
  tip: string
  weight: number
  minWave: number
  mul: Partial<Record<EnemyDef['family'] | EnemyId, number>>
  budget?: number
  sides?: number
  /** só estas unidades entram */
  only?: (d: EnemyDef) => boolean
}
const T = (kind: WaveKind, title: string, weight: number, minWave: number, tip: string, mul: Theme['mul'] = {}, more: Partial<Theme> = {}): Theme => ({ kind, title, weight, minWave, tip, mul, ...more })
export const THEMES: Theme[] = [
  T('marcha', 'Avanço carmesim', 4, 1, 'A horda vem pelas estradas.'),
  T('flechas', 'Chuva de flechas', 2, 6, 'Saia da muralha para calar os arqueiros.', { arqueiro_ini: 5, escudeiro: 2 }),
  T('escudos', 'Muralha de escudos', 2, 8, 'Ataque pelas costas: o escudo só cobre a frente.', { escudeiro: 6, lanceiro_ini: 2 }),
  T('infiltracao', 'Lâminas na sombra', 2, 9, 'Assassinos ficam invisíveis até chegar perto de alguém ou da luz.', { assassino: 7 }),
  T('cavalaria', 'Cavalaria pesada', 2, 12, 'Investidas rápidas. Lanceiros causam o dobro.', { cavalaria: 9 }),
  T('orcs', 'Horda orc', 2, 12, 'Poucos e resistentes. Concentre o fogo.', { orc: 6, troll: 4, barbaro: 2 }),
  T('mortos', 'Mortos inquietos', 2, 14, 'Derrube os necromantes primeiro.', { esqueleto: 8, necromante: 3 }, { budget: 0.85 }),
  T('cerco', 'Exército de cerco', 2, 19, 'Catapultas e aríetes miram as muralhas.', { cerco: 7, escudeiro: 3 }),
  T('magia', 'Criaturas mágicas', 2, 21, 'Armadura ajuda pouco contra magia.', { magico: 5, dragao: 3 }),
  T('gigantes', 'Terra dos gigantes', 1.5, 27, 'Gigantes esmagam torres. Não os deixe chegar.', { gigante: 6, troll: 5 }),
  T('emboscada', 'Emboscada na mata', 1.6, 7, 'Metade da horda sai da mata, perto das muralhas.', { barbaro: 2 }),
  T('divisao', 'Ataque em pinça', 1.6, 10, 'Duas frentes opostas ao mesmo tempo. Divida os esquadrões.', {}, { sides: 2 }),
  T('reconhecimento', 'Batedores', 1.3, 8, 'Abata os batedores antes que voltem com o que viram: cada um que escapa reforça a próxima horda.', {}, { budget: 0.6 }),
  T('enxame', 'Enxame', 1.5, 9, 'Muitos e fracos. Dano em área resolve.', {}, { budget: 1.05, only: d => d.threat <= 1.4 }),
  T('noturno', 'Ataque noturno', 1.4, 10, 'A escuridão cai sobre o vale até o fim da wave.', { assassino: 2, esqueleto: 2 }),
  T('duelo', 'Desafio do campeão', 1.4, 11, 'Se o campeão cair, a horda inteira hesita.', {}, { budget: 0.85 }),
  T('escolta', 'Comboio de guerra', 1.3, 13, 'O carro blindado leva o soldo do exército. Destrua-o antes que chegue à muralha.', { escudeiro: 3, cavalaria: 2 }, { budget: 0.9 }),
  T('capitaes', 'Três frentes, três capitães', 1.5, 15, 'Cada capitão derrubado cancela os reforços do lado dele.', {}, { sides: 3, budget: 1.1 }),
  T('subterraneo', 'Túneis sob o vale', 1.4, 16, 'Sapadores abrem túneis e saem do chão perto das muralhas.', { barbaro: 3, orc: 2 }),
  T('elites', 'Guarda de elite', 1.3, 18, 'Poucos, todos de elite. Cada um deixa mais ouro.', {}, { budget: 1.05 }),
  T('colapso', 'Colapso do vale', 1.1, 20, 'O fenômeno do território começa junto com a horda.', {}),
  T('portais', 'Fendas abertas', 1.3, 24, 'Cada fenda solta criaturas e cura a horda. Fique sobre ela até fechar: a implosão fere os inimigos e aumenta seu dano.', { magico: 3 }),
  T('ceu', 'Chuva de criaturas', 1.3, 26, 'Criaturas caem do céu dentro do vale. Elas chegam atordoadas.', { monstro: 2, esqueleto: 3 }),
  T('generais', 'Os generais marcham', 1.3, 28, 'Perto de um general os inimigos sofrem menos dano. Derrube-os.', { escudeiro: 3, cavalaria: 2 }, { budget: 1.05 }),
  T('voo', 'Asas no horizonte', 1.2, 30, 'Muralhas não seguram quem voa. Torres e arqueiros decidem.', { dragao: 26 }),
]
const S = (kind: WaveKind, title: string, mul: Theme['mul'], more: Partial<Theme> = {}) => T(kind, title, 0, 0, THEMES.find(t => t.kind === kind)!.tip, mul, more)
const SCRIPTED: Record<number, Theme> = {
  15: S('cavalaria', 'Cavalaria pesada', { cavalaria: 14 }),
  20: S('cerco', 'Exército de cerco', { ariete: 10, catapulta_ini: 10, escudeiro: 3 }),
  25: S('noturno', 'Noite das criaturas', { magico: 8, dragao: 1 }, { budget: 1.5, sides: 6 }),
  30: S('generais', 'O General marcha', { escudeiro: 6, cavalaria: 4, espadachim_ini: 2 }, { budget: 1 }),
  50: S('marcha', 'Invasão por todos os lados', {}, { budget: 1.35, sides: 8 }),
  75: S('voo', 'O céu desaba', { dragao: 22, monstro: 2 }, { budget: 1.5, sides: 6 }),
  100: S('marcha', 'O Senhor da Guerra', { gigante: 3, dragao: 3, cavalaria: 2 }, { budget: 1.4, sides: 8 }),
}
export const themeTip = (k: WaveKind) => THEMES.find(t => t.kind === k)?.tip ?? ''
/** quanto um elite pesa no orçamento */
const ELITE_THREAT = 2.8
const OPENING: Record<number, Partial<Record<EnemyId, number>>> = {
  1: { recruta_ini: 8 },
  2: { espadachim_ini: 12 },
  3: { espadachim_ini: 10, arqueiro_ini: 6 },
  4: { recruta_ini: 6, espadachim_ini: 8, lanceiro_ini: 4, arqueiro_ini: 4 },
}

/** O que já aconteceu e o que está em vigor. Serve para não repetir tema nem lado. */
export interface WaveContext {
  /** últimos tipos e primeiros lados, do mais antigo ao mais novo */
  kinds: WaveKind[]
  sides: number[]
  rules: EraRule[]
  /** multiplicador visível: batedores que escaparam ou informação de desertor */
  alert: number
  /** ajustes de modo e dificuldade; `boss` nulo tira o chefe da wave, ausente deixa o calendário normal */
  tweak?: { budget: number; elite: number; sides: number; boss?: BossId | null }
}
/** Acima disto a fila viraria espera: o excesso entra como tropa de elite. */
export const QUEUE_CAP = 200

export function planWave(w: number, rng: Rng, ctx: WaveContext = { kinds: [], sides: [], rules: [], alert: 1 }): WavePlan {
  const tw = ctx.tweak
  const own = tw?.boss !== undefined
  const boss = own ? tw!.boss ?? undefined : waveBoss(w)
  const event: WaveEvent = own ? (boss ? { mini: 'mini', chefe: 'chefe', lenda: 'lendario' }[BOSSES[boss].tier] as WaveEvent : 'normal') : waveEvent(w)
  const era = eraAt(w)
  const pool = THEMES.filter(t => w >= t.minWave && !ctx.kinds.slice(-4).includes(t.kind))
  // com chefe em campo, tipos que dependem de um alvo próprio dividiriam a atenção
  const fits = (t: Theme) => !boss || !['duelo', 'reconhecimento', 'escolta', 'capitaes', 'generais'].includes(t.kind)
  const script = own ? undefined : SCRIPTED[w]
  const theme = script ?? rng.weighted(pool, t => (fits(t) ? t.weight * (era.likes.includes(t.kind) ? 2.6 : 1) : 0)) ?? THEMES[0]!
  const kind = theme.kind
  const pace = own ? 'normal' : paceOf(w)
  const counts: Partial<Record<EnemyId, number>> = {}

  if (OPENING[w]) {
    for (const k of Object.keys(OPENING[w]!) as EnemyId[]) counts[k] = Math.max(1, Math.round(OPENING[w]![k]! * (tw?.budget ?? 1)))
  } else {
    let budget = BALANCE.waves.budget(w) * (theme.budget ?? 1) * PACE[pace] * ctx.alert * (tw?.budget ?? 1)
    if (event === 'grande' && !script) budget *= 1.5
    if (event === 'mini') budget *= 0.75
    else if (boss) budget *= 0.65
    const options = ENEMY_IDS.map(id => ENEMIES[id]).filter(d => w >= d.minWave && (!theme.only || theme.only(d)))
    if (kind === 'elites') budget /= ELITE_THREAT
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
  const nSides = theme.sides ?? Math.min(8, (event === 'grande' ? 6 : w < 3 ? 1 : w < 10 ? 2 : w < 22 ? 3 : 4) + (w < 3 ? 0 : tw?.sides ?? 0))
  const main = [0, 1, 2, 3]
  for (let i = 3; i > 0; i--) {
    const j = rng.int(0, i)
    ;[main[i], main[j]] = [main[j]!, main[i]!]
  }
  // a estrada principal não se repete em waves seguidas
  const last = ctx.sides.at(-1)
  if (last !== undefined && main[0] === last) [main[0], main[1]] = [main[1]!, main[0]!]
  if (kind === 'divisao') main[1] = (main[0]! + 2) % 4
  const sides = [...new Set([...main, 4, 5, 6, 7])].slice(0, nSides)

  // fila de spawn: grupos por tipo, distribuídos entre as direções
  const spawns: SpawnEntry[] = []
  const interval = BALANCE.waves.spawnInterval(w)
  const elite = BALANCE.waves.eliteChance(w) + (w > 2 ? tw?.elite ?? 0 : 0)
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
  const reserve = ctx.rules.includes('reservas') && w > 10 ? Math.ceil(keyed.length * 0.75) : keyed.length
  for (const { g } of keyed) {
    const side = gi >= reserve ? -1 : sides[gi % sides.length]!
    const from = entryOf(kind, gi, ctx.rules)
    gi++
    for (let i = 0; i < g.n; i++) spawns.push({ id: g.id, boss: false, side, delay: i === 0 ? interval * 2.2 : interval * 0.55, elite: kind === 'elites' || rng.chance(elite), ...(from ? { from } : {}), ...(kind === 'infiltracao' && g.id === 'assassino' ? { mark: 'furtivo' as const } : {}) })
  }
  compress(spawns, rng)
  leaders(w, kind, sides, spawns, ctx.rules)
  // a prévia conta o que realmente está na fila
  for (const k of Object.keys(counts) as EnemyId[]) delete counts[k]
  for (const s of spawns) counts[s.id as EnemyId] = (counts[s.id as EnemyId] ?? 0) + 1
  const total = spawns.length + (boss ? 1 : 0) + (duoFor(w, boss) ? 1 : 0)
  if (boss) {
    const at = Math.min(spawns.length, Math.floor(spawns.length * BOSSES[boss].enter))
    spawns.splice(at, 0, { id: boss, boss: true, side: sides[0]!, delay: 1.2, elite: false })
  }
  const duo = duoFor(w, boss)
  if (duo) spawns.push({ id: duo, boss: true, side: sides[1 % sides.length]!, delay: 1.2, elite: false })
  return { wave: w, event, title: OPENING[w] ? 'Avanço carmesim' : theme.title, kind: OPENING[w] ? 'marcha' : kind, pace, boss, sides, counts, total, spawns }
}

/** De onde sai cada grupo, conforme o tipo da wave e a regra da era. */
function entryOf(k: WaveKind, i: number, rules: EraRule[]): Entry | undefined {
  if (k === 'emboscada' && i % 2) return 'mata'
  if (k === 'subterraneo' && i % 2) return 'solo'
  if (k === 'ceu' && i % 3) return 'ceu'
  if (k === 'portais' ? i % 3 : rules.includes('fendas') && i % 3 === 2) return 'fenda'
}

/** Fila longa demais vira gente mais forte: mesma ameaça, menos espera. */
function compress(list: SpawnEntry[], rng: Rng) {
  const extra = list.length - QUEUE_CAP
  if (extra <= 0) return
  // sai sempre quem é mais fraco
  const weak = list.map((s, i) => ({ i, t: ENEMIES[s.id as EnemyId].threat + rng.next() * 0.01 })).sort((a, b) => a.t - b.t).slice(0, extra)
  let owed = weak.reduce((n, q) => n + ENEMIES[list[q.i]!.id as EnemyId].threat, 0)
  const out = new Set(weak.map(q => q.i))
  const keep = list.filter((_, i) => !out.has(i))
  for (const s of keep) {
    if (owed <= 0) break
    if (s.elite) continue
    s.elite = true
    owed -= ENEMIES[s.id as EnemyId].threat * (ELITE_THREAT - 1)
  }
  list.splice(0, list.length, ...keep)
}

/** Alvos especiais da wave, encaixados na fila. */
function leaders(w: number, k: WaveKind, sides: number[], list: SpawnEntry[], rules: EraRule[]) {
  const big: EnemyId = w >= 16 ? 'troll' : w >= 10 ? 'orc' : 'barbaro'
  const knight: EnemyId = w >= 9 ? 'cavalaria' : 'escudeiro'
  const add = (at: number, id: EnemyId, side: number, mark: Mark, elite = true) => list.splice(Math.floor(list.length * at), 0, { id, boss: false, side, delay: 0.8, elite, mark })
  if (k === 'duelo') add(0, big, sides[0]!, 'campeao')
  if (k === 'capitaes') sides.forEach((s, i) => add(0.08 + i * 0.06, 'escudeiro', s, 'capitao'))
  if (k === 'escolta') add(0.3, 'ariete', sides[0]!, 'comboio', false)
  if (k === 'reconhecimento') for (let i = 0; i < Math.min(10, 4 + Math.floor(w / 8)); i++) add(0, knight, sides[i % sides.length]!, 'batedor', false)
  const generals = k === 'generais' ? 2 + Math.min(2, Math.floor(w / 40)) : rules.includes('estandartes') ? 1 : 0
  for (let i = 0; i < generals; i++) add(0.25 + i * 0.25, 'escudeiro', sides[i % sides.length]!, 'general')
}
