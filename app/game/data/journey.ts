import { BALANCE } from './balance'
import { STAT_LABELS } from './equipment'
import type { StatKey, StatMods } from './types'
import { TAGS, type CardTag } from './upgrades'

/** Jornada da partida: catálogo de relíquias, sinergias, desafios e objetivos. Os números ficam em `BALANCE.journey`. */
const J = BALANCE.journey

/* ------------------------------------------------------------------ textos tirados dos números */

const join = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0] ?? '')
const dec = (v: number) => String(Math.round(Math.abs(v) * 10) / 10).replace('.', ',')
/** "+18% de dano e −10% de vida do exército" */
export const modLine = (m: StatMods = {}, sign?: 1 | -1) => join((Object.keys(m) as StatKey[]).filter(k => m[k] && (!sign || Math.sign(m[k]!) === sign))
  .map(k => `${m[k]! < 0 ? '−' : '+'}${dec(m[k]!)}${STAT_LABELS[k].pct ? '%' : ''} de ${STAT_LABELS[k].name.toLowerCase()}`))

/* ------------------------------------------------------------------ relíquias */

/** O que a partida está construindo. Serve para oferecer o que combina. */
export type Focus = 'heroi' | 'tropas' | 'torres' | 'economia' | 'defesa'
export const FOCI: Record<Focus, { name: string; icon: string; tags: CardTag[] }> = {
  heroi: { name: 'herói', icon: 'crossed-swords', tags: ['golpe', 'critico', 'magia', 'fogo', 'gelo', 'raio', 'veneno'] },
  tropas: { name: 'tropas', icon: 'rally-the-troops', tags: ['exercito'] },
  torres: { name: 'torres', icon: 'watchtower', tags: ['torres'] },
  economia: { name: 'economia', icon: 'coins', tags: ['riqueza'] },
  defesa: { name: 'sobrevivência', icon: 'checked-shield', tags: ['vida'] },
}
export type RelicId = keyof typeof J.relics
export type Cond = 'noite' | 'ferido' | 'tropa' | 'perto' | 'prep' | 'cerco'
export type GrowBy = 'intacta' | 'chefe'
export interface RelicRule { base?: StatMods; when?: Cond; bonus?: StatMods; grow?: StatMods; by?: GrowBy; max?: number }
export const ruleOf = (id: RelicId): RelicRule => J.relics[id] as RelicRule

export const CONDS: Record<Cond, string> = {
  noite: 'À noite', ferido: 'Com menos da metade da vida', tropa: `Com ${J.tropa} soldados ou mais`, perto: `A até ${BALANCE.land.hearth} m do castelo`, prep: 'Entre as waves', cerco: `Com o castelo abaixo de ${J.cerco * 100}% da vida`,
}
const GROWS: Record<GrowBy, string> = { intacta: 'wave vencida sem dano ao castelo', chefe: 'chefe derrotado depois de pegá-la' }

export interface RelicDef { id: RelicId; name: string; icon: string; focus: Focus; /** simples o bastante para abrir a partida */ basic?: boolean; /** só cai de chefes */ boss?: boolean; extra?: string }
const r = (id: RelicId, name: string, icon: string, focus: Focus, o: Partial<RelicDef> = {}): RelicDef => ({ id, name, icon, focus, ...o })
export const RELICS: RelicDef[] = [
  r('presa', 'Presa do Lobo Branco', 'fangs', 'heroi'),
  r('ampulheta', 'Ampulheta Rachada', 'empty-hourglass', 'heroi', { basic: true }),
  r('manopla', 'Manopla do Duelista', 'gauntlet', 'heroi'),
  r('olho', 'Olho de Âmbar', 'amber-mosquito', 'heroi', { basic: true }),
  r('calice', 'Cálice Rubro', 'jeweled-chalice', 'heroi'),
  r('estandarte', 'Estandarte Rasgado', 'tattered-banner', 'tropas'),
  r('trombeta', 'Trombeta de Osso', 'hunting-horn', 'tropas', { basic: true }),
  r('juramento', 'Anel do Juramento', 'ring', 'tropas', { basic: true }),
  r('caldeirao', 'Caldeirão de Campanha', 'cauldron', 'tropas', { basic: true }),
  r('lente', 'Lente do Vigia', 'spyglass', 'torres'),
  r('brasa', 'Coração de Forja', 'furnace', 'torres', { basic: true }),
  r('angular', 'Pedra Angular', 'stone-block', 'torres', { basic: true }),
  r('moeda', 'Moeda de Duas Caras', 'two-coins', 'economia', { basic: true }),
  r('livro', 'Livro-Caixa do Reino', 'notebook', 'economia'),
  r('selo', 'Selo do Mercador', 'wax-seal', 'economia', { extra: `Preços ${J.selo * 100}% menores na banca do mercador` }),
  r('casca', 'Talismã de Casca', 'necklace', 'defesa', { basic: true }),
  r('raiz', 'Raiz Antiga', 'tree-roots', 'defesa'),
  r('elmo', 'Elmo Amassado', 'cracked-helm', 'defesa', { basic: true }),
  r('coroa', 'Coroa do Vencido', 'queen-crown', 'heroi', { boss: true }),
  r('sino', 'Sino do Cerco', 'ringing-bell', 'defesa', { boss: true }),
  r('martelo', 'Lasca do Martelo', 'hammer-drop', 'torres', { boss: true }),
]
export const RELIC_MAP = Object.fromEntries(RELICS.map(d => [d.id, d])) as Record<RelicId, RelicDef>

/** Ganho e custo de uma relíquia, escritos a partir dos números em vigor. */
export function relicText(d: RelicDef): { good: string; bad: string } {
  const u = ruleOf(d.id)
  const good = [modLine(u.base, 1), u.when && `${CONDS[u.when]}: ${modLine(u.bonus)}`, u.grow && `${modLine(u.grow)} a cada ${GROWS[u.by!]}, até ${u.max} vezes`, d.extra].filter(Boolean).join('. ')
  const bad = [modLine(u.base, -1), u.when && !modLine(u.base, 1) && 'Fora dessa condição não faz nada', u.grow && 'Começa em zero', d.extra && 'A banca só aparece como destino'].filter(Boolean).join('. ')
  return { good, bad }
}

/* ------------------------------------------------------------------ sinergias de relíquia */

export type BondId = keyof typeof J.bonds
/** Com uma relíquia em mãos: outra relíquia, uma carta, cartas de uma família ou o caminho do herói. */
export interface BondDef { id: BondId; name: string; relic: RelicId; with: { relic: RelicId } | { card: string; name: string } | { tag: CardTag } | { path: true } }
export const BONDS: BondDef[] = [
  { id: 'lua', name: 'Lua Cheia', relic: 'presa', with: { card: 'noturno', name: 'Filho da Noite' } },
  { id: 'ambar', name: 'Frio de Âmbar', relic: 'olho', with: { tag: 'critico' } },
  { id: 'tempo', name: 'Tempo Roubado', relic: 'ampulheta', with: { tag: 'magia' } },
  { id: 'rubro', name: 'Brinde Rubro', relic: 'calice', with: { relic: 'casca' } },
  { id: 'legiao', name: 'Chamado às Armas', relic: 'estandarte', with: { relic: 'trombeta' } },
  { id: 'fornalha', name: 'Fornalha Viva', relic: 'brasa', with: { tag: 'torres' } },
  { id: 'vigilia', name: 'Vigília de Pedra', relic: 'lente', with: { relic: 'angular' } },
  { id: 'tesouro', name: 'Cofre Cheio', relic: 'moeda', with: { tag: 'riqueza' } },
  { id: 'aco', name: 'Juramento de Aço', relic: 'juramento', with: { tag: 'exercito' } },
  { id: 'casca', name: 'Casca Grossa', relic: 'elmo', with: { tag: 'vida' } },
  { id: 'linhagem', name: 'Linhagem Real', relic: 'coroa', with: { path: true } },
]
export const bondNeed = (b: BondDef) => {
  const n = J.bonds[b.id].need
  return 'relic' in b.with ? RELIC_MAP[b.with.relic].name : 'card' in b.with ? `carta ${b.with.name}` : 'tag' in b.with ? `${n} cartas de ${TAGS[b.with.tag].name}` : 'um caminho escolhido'
}
export const bondMods = (b: BondDef): StatMods => J.bonds[b.id].mods

/* ------------------------------------------------------------------ desafios */

export type CurseId = 'sede' | 'casco' | 'enxame' | 'penuria' | 'jejum' | 'desarme'
export type Prize = 'reliquia' | 'carta' | 'cristais' | 'item'
export interface CurseDef { id: CurseId; name: string; icon: string; prize: Prize }
export const CURSES: Record<CurseId, CurseDef> = {
  sede: { id: 'sede', name: 'Horda sedenta', icon: 'bloody-stash', prize: 'reliquia' },
  casco: { id: 'casco', name: 'Cascos de ferro', icon: 'metal-scales', prize: 'reliquia' },
  enxame: { id: 'enxame', name: 'Enxame', icon: 'minions', prize: 'carta' },
  penuria: { id: 'penuria', name: 'Cofres lacrados', icon: 'locked-chest', prize: 'cristais' },
  jejum: { id: 'jejum', name: 'Jejum de guerra', icon: 'half-heart', prize: 'item' },
  desarme: { id: 'desarme', name: 'Armas cegas', icon: 'broken-shield', prize: 'reliquia' },
}

/* ------------------------------------------------------------------ objetivos */

export type GoalId = 'muralha' | 'pares' | 'obras' | 'recrutas' | 'explorar' | 'pressa' | 'elites' | 'esquiva'
export interface RunGoalDef { id: GoalId; icon: string; need: number; waves: number; text: string }
export const GOALS: RunGoalDef[] = [
  { id: 'muralha', icon: 'checked-shield', need: 1, waves: 2, text: 'Vença uma wave sem o castelo perder vida' },
  { id: 'pares', icon: 'sparkles', need: 3, waves: 2, text: 'Complete 3 pares de habilidades' },
  { id: 'obras', icon: 'hammer-nails', need: 2, waves: 2, text: 'Erga 2 construções' },
  { id: 'recrutas', icon: 'rally-the-troops', need: 3, waves: 2, text: 'Recrute 3 soldados' },
  { id: 'explorar', icon: 'treasure-map', need: 1, waves: 3, text: 'Abra um baú ou limpe um acampamento' },
  { id: 'pressa', icon: 'hourglass', need: 1, waves: 2, text: 'Chame uma wave antes da hora' },
  { id: 'elites', icon: 'skull-crossed-bones', need: 3, waves: 3, text: 'Derrote 3 inimigos de elite' },
  { id: 'esquiva', icon: 'dodging', need: 2, waves: 2, text: 'Faça 2 esquivas perfeitas' },
]
export const GOAL_MAP = Object.fromEntries(GOALS.map(g => [g.id, g])) as Record<GoalId, RunGoalDef>
