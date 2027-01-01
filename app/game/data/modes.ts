import { Rng } from '../core/math'
import type { EraRule } from './eras'
import type { BossId, ClassId, Cost, StatMods } from './types'
import type { PoiKind } from '../core/WorldMap'

/** Muda quando uma regra altera o quanto é fácil chegar longe: recordes de versões diferentes não se misturam. */
export const RULES_VERSION = 3

export type DiffId = 'aventureiro' | 'veterano' | 'pesadelo' | 'inferno'
export type ModeId = 'sobrevivencia' | 'blitz' | 'diario' | 'cacada' | 'solo' | 'comandante' | 'hardcore' | 'campanha' | 'sandbox'

/** O que modo, dificuldade, capítulo e variação do dia podem mudar. Multiplicadores se acumulam. */
export interface Tweak {
  hp?: number; dmg?: number; budget?: number
  /** multiplica o tempo de preparação */
  prep?: number
  /** soma à chance de elites e ao número de lados */
  elite?: number; sides?: number
  /** chefes: respiro entre golpes, tempo do aviso, fase de golpes adiantada e modificadores extras */
  gap?: number; windup?: number; early?: number; mods?: number
  /** regras de era sempre ligadas */
  rules?: EraRule[]
  gain?: number; xp?: number; castle?: number
  bonus?: StatMods
  /** multiplica os pontos de legado */
  legacy?: number
  night?: boolean
}
export interface DiffDef extends Tweak { id: DiffId; name: string; icon: string; color: string; desc: string }
export const DIFFS: Record<DiffId, DiffDef> = {
  aventureiro: { id: 'aventureiro', name: 'Aventureiro', icon: 'sunrise', color: '#8fc46a', desc: 'Hordas menores, mais tempo para preparar e chefes que avisam com folga.', hp: 0.8, dmg: 0.7, budget: 0.8, prep: 1.4, gap: 1.4, windup: 1.2, legacy: 0.7 },
  veterano: { id: 'veterano', name: 'Veterano', icon: 'swordman', color: '#ecc868', desc: 'O jogo como foi pensado.' },
  pesadelo: { id: 'pesadelo', name: 'Pesadelo', icon: 'daemon-skull', color: '#ff8a5a', desc: 'Mais elites, um lado a mais na horda e o fim dela sempre onde faltam torres. Chefes emendam golpes.', hp: 1.15, dmg: 1.2, budget: 1.15, prep: 0.8, elite: 0.06, sides: 1, gap: 0.75, windup: 0.92, mods: 1, rules: ['reservas'], legacy: 1.35 },
  inferno: { id: 'inferno', name: 'Inferno', icon: 'flame', color: '#ff4a3a', desc: 'Cada horda tem um general. Chefes já começam com os golpes da segunda fase e dois modificadores.', hp: 1.3, dmg: 1.4, budget: 1.3, prep: 0.6, elite: 0.14, sides: 1, gap: 0.6, windup: 0.85, early: 1, mods: 2, rules: ['reservas', 'estandartes'], legacy: 1.8 },
}
export const DIFF_IDS = Object.keys(DIFFS) as DiffId[]

export interface ModeDef extends Tweak {
  id: ModeId
  name: string
  icon: string
  desc: string
  /** como termina */
  end: string
  /** nível da horda na wave n; sem isso, a própria wave */
  level?: (n: number) => number
  first?: number
  winWave?: number
  winTime?: number
  /** a queda do herói encerra a partida */
  oneLife?: boolean
  noArmy?: boolean
  noBuild?: boolean
  /** só chefes, na ordem de `HUNT` */
  hunt?: boolean
  start?: Cost & { castle?: number; soldiers?: number; hero?: number }
  /** dificuldades aceitas; sem isso, todas */
  diffs?: DiffId[]
  /** ignora árvore de habilidades e equipamento da conta: todos começam iguais */
  plain?: boolean
  /** entra nas estatísticas e conquistas da conta */
  counts: boolean
  /** o resultado que manda no recorde */
  rank: 'wave' | 'time'
}
export const MODES: Record<ModeId, ModeDef> = {
  sobrevivencia: { id: 'sobrevivencia', name: 'Sobrevivência', icon: 'castle', desc: 'Ondas infinitas, nove eras e a sua fortaleza crescendo até onde der.', end: 'Termina quando o castelo cai.', counts: true, rank: 'wave' },
  campanha: { id: 'campanha', name: 'Campanha', icon: 'open-book', desc: 'Cinco capítulos com história, objetivos e um chefe no fim de cada um.', end: 'Cumpra os objetivos e vença o chefe do capítulo.', counts: false, rank: 'time' },
  blitz: {
    id: 'blitz', name: 'Blitz', icon: 'hourglass', desc: 'Doze minutos de batalha quase sem pausa. Tudo rende mais, inclusive a horda.', end: 'Segure o castelo por 12 minutos.',
    level: n => Math.round(1 + (n - 1) * 2), prep: 0.4, first: 15, gain: 1.9, xp: 1.7, winTime: 720, start: { gold: 350, wood: 260, stone: 200, soldiers: 4 }, counts: false, rank: 'wave', legacy: 1,
  },
  diario: { id: 'diario', name: 'Desafio diário', icon: 'sundial', desc: 'Herói, mapa e duas variações iguais para todo mundo. Sem árvore de habilidades e sem equipamento da conta.', end: 'Vá o mais longe que conseguir. Vale a melhor tentativa do dia.', counts: false, rank: 'wave', plain: true, diffs: ['veterano'], legacy: 1.2 },
  cacada: {
    id: 'cacada', name: 'Caçada a chefes', icon: 'crowned-skull', desc: 'Os nove chefes do reino, um atrás do outro, com pouca escolta.', end: 'Derrube os nove.',
    level: n => 3 + n * 3, hunt: true, prep: 1.35, first: 45, gain: 2.6, xp: 4.5, winWave: 9, start: { gold: 500, wood: 400, stone: 300, crystals: 2, castle: 2, soldiers: 5, hero: 4 }, counts: false, rank: 'time', legacy: 1.3,
  },
  solo: {
    id: 'solo', name: 'Sobrevivente solo', icon: 'person', desc: 'Só você. Sem exército e sem construções, com um herói bem mais forte e cartas no dobro do ritmo.', end: 'Termina quando você cai.',
    oneLife: true, noArmy: true, noBuild: true, xp: 2, castle: 3, budget: 0.85, bonus: { dmgPct: 40, hpPct: 45, regen: 4, movePct: 10, lifesteal: 3 }, counts: false, rank: 'wave', legacy: 1.15,
  },
  comandante: {
    id: 'comandante', name: 'Comandante', icon: 'rally-the-troops', desc: 'Seu braço quase não fere. Quem luta é um exército maior, mais forte e mais barato de manter.', end: 'Termina quando o castelo cai.',
    bonus: { dmgPct: -80, skillPct: -60, leadership: 18, armyDmgPct: 35, armyHpPct: 35 }, gain: 1.15, start: { soldiers: 8 }, counts: false, rank: 'wave', legacy: 1.1,
  },
  hardcore: { id: 'hardcore', name: 'Hardcore', icon: 'death-skull', desc: 'A sobrevivência de sempre com uma vida só.', end: 'Termina quando você ou o castelo cair.', oneLife: true, counts: true, rank: 'wave', legacy: 1.5 },
  sandbox: { id: 'sandbox', name: 'Campo de testes', icon: 'anvil', desc: 'Recursos infinitos, hordas e chefes sob comando. Nada daqui vai para a conta, e a partida salva continua guardada.', end: 'Saia quando quiser.', counts: false, rank: 'wave', legacy: 0, plain: true, diffs: ['veterano'] },
}
export const MODE_IDS = Object.keys(MODES) as ModeId[]
export const HUNT: BossId[] = ['brakk', 'corvo', 'mordrak', 'ossario', 'galdor', 'darius', 'valthor', 'ignarys', 'aetherion']

/* ------------------------------------------------------------------ desafio diário */

export interface Twist extends Tweak { id: string; name: string; text: string; icon: string }
export const TWISTS: Twist[] = [
  { id: 'vidro', name: 'Espadas de vidro', text: 'Você causa 45% mais dano e tem 35% menos vida.', icon: 'broadsword', bonus: { dmgPct: 45, hpPct: -35 } },
  { id: 'multidao', name: 'Multidão', text: 'Hordas 40% maiores, com inimigos 30% mais frágeis.', icon: 'minions', budget: 1.4, hp: 0.7 },
  { id: 'eclipse', name: 'Noite eterna', text: 'O sol não nasce. O saque da noite também não acaba.', icon: 'night-sky', night: true },
  { id: 'fartura', name: 'Terra farta', text: 'Recursos rendem 50% mais, mas a preparação dura a metade.', icon: 'coins', gain: 1.5, prep: 0.5 },
  { id: 'quartel', name: 'Reino em armas', text: 'Exército 30% mais forte e oito vagas a mais. Seu dano cai 25%.', icon: 'rally-the-troops', bonus: { armyDmgPct: 30, armyHpPct: 30, leadership: 8, dmgPct: -25 } },
  { id: 'elites', name: 'Sangue nobre', text: 'Muito mais elites, em hordas menores.', icon: 'laurel-crown', elite: 0.3, budget: 0.75 },
  { id: 'estudo', name: 'Pressa de aprender', text: 'Experiência em dobro. Inimigos batem 20% mais forte.', icon: 'scroll-unfurled', xp: 2, dmg: 1.2 },
  { id: 'muralha', name: 'Pedra velha', text: 'O castelo tem metade da vida.', icon: 'broken-shield', castle: 0.5 },
  { id: 'arcano', name: 'Maré arcana', text: 'Habilidades 40% mais fortes e recarga 15% menor. Ataques comuns 30% mais fracos.', icon: 'sparkles', bonus: { skillPct: 75, cdr: 15, dmgPct: -30 } },
]
/** O dia vira à meia-noite de Brasília para todo mundo. */
export const dayOf = (ms: number) => Math.floor((ms - 3 * 3600_000) / 86400_000)
export const weekOf = (day: number) => Math.floor((day + 3) / 7)
export const dayLabel = (day: number) => new Date(day * 86400_000).toISOString().slice(0, 10).split('-').reverse().join('/')
export interface Daily { day: number; seed: number; map: string; cls: ClassId; twists: string[] }
export function dailyOf(day: number, maps: readonly string[]): Daily {
  const r = new Rng(day * 7919 + 17)
  const cls = r.pick(['guerreiro', 'arqueiro', 'mago', 'paladino'] as const)
  const map = r.pick(maps)
  const a = r.int(0, TWISTS.length - 1)
  const b = (a + r.int(1, TWISTS.length - 1)) % TWISTS.length
  return { day, seed: (day * 104729) % 1_000_000_007, map, cls, twists: [TWISTS[a]!.id, TWISTS[b]!.id] }
}

/* ------------------------------------------------------------------ campanha */

export type GoalKind = 'chefe' | 'wave' | 'tomar' | 'castelo' | 'fendas' | 'exercito' | 'torres' | 'noites'
export interface GoalDef { k: GoalKind; need: number; text: string; boss?: BossId; pois?: PoiKind[] }
export interface Chapter extends Tweak {
  n: number
  name: string
  map: string
  /** contado antes e depois */
  intro: string
  outro: string
  waves: number
  /** quanto a horda já começa adiantada */
  ahead: number
  boss: BossId
  /** outro chefe no caminho: [wave, chefe] */
  mid?: [number, BossId]
  goals: GoalDef[]
  /** quedas do herói permitidas */
  falls?: number
  start: NonNullable<ModeDef['start']>
  reward: number
  crest: string
}
export const CHAPTERS: Chapter[] = [
  {
    n: 1, name: 'A Estrada das Cinzas', map: 'esmeralda', waves: 7, ahead: 0, boss: 'brakk', reward: 15, crest: 'vale',
    intro: 'A aldeia de Ponte Velha ardeu ontem à noite. Os que fugiram dizem que a horda tem um capataz, e que ele conta os golpes em voz alta. O rei mandou você segurar o vale com três soldados e uma bandeira.',
    outro: 'Brakk caiu sem terminar a contagem. Nos bolsos dele havia um mapa do norte, com um forte marcado em vermelho.',
    goals: [{ k: 'tomar', need: 2, text: 'Tome duas minas, serrarias, pedreiras ou vilas', pois: ['mina', 'lenha', 'pedreira', 'vila'] }, { k: 'chefe', need: 1, boss: 'brakk', text: 'Derrube Brakk, o Capataz' }],
    start: { gold: 150, wood: 120, stone: 60, soldiers: 3 },
  },
  {
    n: 2, name: 'O Perjuro do Norte', map: 'gelida', waves: 9, ahead: 3, boss: 'corvo', reward: 22, crest: 'neve',
    intro: 'Sir Corvo jurou defender a fronteira e abriu os portões dela. Enquanto o forte for dele, a neve vai continuar mandando gente armada.',
    outro: 'O cavaleiro morreu com o brasão antigo por baixo do novo. Ninguém soube dizer de qual dos dois ele tinha vergonha.',
    goals: [{ k: 'tomar', need: 1, text: 'Conquiste um forte inimigo', pois: ['fortaleza'] }, { k: 'exercito', need: 14, text: 'Reúna 14 soldados' }, { k: 'chefe', need: 1, boss: 'corvo', text: 'Derrube Sir Corvo' }],
    start: { gold: 320, wood: 260, stone: 200, soldiers: 6, castle: 2, hero: 3 },
  },
  {
    n: 3, name: 'O Martelo de Galdor', map: 'cinzas', waves: 10, ahead: 6, hp: 0.92, boss: 'galdor', falls: 4, reward: 30, crest: 'brasa',
    intro: 'Galdor derrubou onze muralhas e deu nome a cada uma. Ele vem para a décima segunda. Aqui a lava esfria quando quer, e toda ponte é passageira.',
    outro: 'O martelo foi fundido no sino da fortaleza. Toca um pouco desafinado, e ninguém quis consertar.',
    goals: [{ k: 'castelo', need: 4, text: 'Evolua o castelo ao nível 4' }, { k: 'torres', need: 6, text: 'Tenha seis torres de pé' }, { k: 'chefe', need: 1, boss: 'galdor', text: 'Derrube Galdor' }],
    start: { gold: 600, wood: 460, stone: 420, crystals: 4, soldiers: 8, castle: 3, hero: 6 },
  },
  {
    n: 4, name: 'A Noite de Valthor', map: 'lua', waves: 11, ahead: 9, hp: 0.9, boss: 'valthor', mid: [6, 'ossario'], night: true, reward: 40, crest: 'lua',
    intro: 'Faz nove dias que não amanhece na floresta. Valthor está contando os mortos do reino, um por um, e chamando cada um pelo nome.',
    outro: 'O sol voltou pela copa das árvores, devagar, como quem confere se pode. O memorial ganhou de volta todos os nomes.',
    goals: [{ k: 'tomar', need: 1, text: 'Purifique um cemitério', pois: ['cemiterio'] }, { k: 'chefe', need: 1, boss: 'ossario', text: 'Derrube Ossário' }, { k: 'chefe', need: 1, boss: 'valthor', text: 'Derrube Valthor' }],
    start: { gold: 900, wood: 700, stone: 650, crystals: 2, soldiers: 10, castle: 4, hero: 9 },
  },
  {
    n: 5, name: 'O Imperador das Cinzas', map: 'abismo', waves: 12, ahead: 12, hp: 0.85, dmg: 0.9, boss: 'aetherion', mid: [6, 'ignarys'], falls: 5, rules: ['fendas'], reward: 60, crest: 'imperio',
    intro: 'Não há mais norte nem sul. Aetherion queimou o mapa inteiro para encontrar este castelo, e agora está do outro lado da fenda, esperando você abrir a porta.',
    outro: 'As cinzas assentaram. Embaixo delas havia um vale, uma ponte velha e uma estrada. Alguém vai ter que recomeçar por ali.',
    goals: [{ k: 'fendas', need: 2, text: 'Feche duas fendas' }, { k: 'chefe', need: 1, boss: 'ignarys', text: 'Derrube Ignarys' }, { k: 'chefe', need: 1, boss: 'aetherion', text: 'Derrube Aetherion' }],
    start: { gold: 2600, wood: 2000, stone: 2000, crystals: 5, soldiers: 20, castle: 5, hero: 13 },
  },
]

/* ------------------------------------------------------------------ regras somadas */

export interface RunOptions { mode?: ModeId; diff?: DiffId; chapter?: number; day?: number; twists?: string[] }
export interface Rules extends Required<Omit<Tweak, 'bonus'>> {
  mode: ModeDef
  diff: DiffDef
  chapter: Chapter | null
  twists: Twist[]
  bonus: StatMods[]
  level: (n: number) => number
  first: number | null
  winWave: number
  winTime: number
  falls: number
  start: NonNullable<ModeDef['start']> | null
}
export function rulesOf(o: RunOptions): Rules {
  const mode = MODES[o.mode ?? 'sobrevivencia'] ?? MODES.sobrevivencia
  const diff = DIFFS[o.diff ?? 'veterano'] ?? DIFFS.veterano
  const chapter = mode.id === 'campanha' ? CHAPTERS[(o.chapter ?? 1) - 1] ?? CHAPTERS[0]! : null
  const twists = (o.twists ?? []).map(t => TWISTS.find(q => q.id === t)).filter(q => !!q)
  const all: Tweak[] = [diff, mode, ...(chapter ? [chapter] : []), ...twists]
  const mul = (k: 'hp' | 'dmg' | 'budget' | 'prep' | 'gap' | 'windup' | 'gain' | 'xp' | 'castle' | 'legacy') => all.reduce((a, t) => a * (t[k] ?? 1), 1)
  const add = (k: 'elite' | 'sides' | 'early' | 'mods') => all.reduce((a, t) => a + (t[k] ?? 0), 0)
  const ahead = chapter?.ahead ?? 0
  return {
    mode, diff, chapter, twists,
    hp: mul('hp'), dmg: mul('dmg'), budget: mul('budget'), prep: mul('prep'), gap: mul('gap'), windup: mul('windup'), gain: mul('gain'), xp: mul('xp'), castle: mul('castle'), legacy: mul('legacy'),
    elite: add('elite'), sides: add('sides'), early: add('early'), mods: add('mods'),
    rules: [...new Set(all.flatMap(t => t.rules ?? []))], bonus: all.flatMap(t => (t.bonus ? [t.bonus] : [])), night: all.some(t => t.night),
    level: mode.level ?? (n => n + ahead), first: mode.first ?? null, winWave: mode.winWave ?? chapter?.waves ?? 0, winTime: mode.winTime ?? 0, falls: chapter?.falls ?? 0, start: chapter?.start ?? mode.start ?? null,
  }
}
