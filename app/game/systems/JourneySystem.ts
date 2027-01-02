import type { World } from '../core/World'
import { Rng } from '../core/math'
import { BALANCE } from '../data/balance'
import { BOSSES, ENEMIES } from '../data/enemies'
import { BOONS, FOREVER, type Boon, type BoonId } from '../data/eras'
import { BONDS, bondMods, bondNeed, CURSES, FOCI, GOAL_MAP, GOALS, modLine, RELIC_MAP, RELICS, relicText, ruleOf, type BondDef, type Cond, type CurseId, type Focus, type GoalId, type GrowBy, type Prize, type RelicDef, type RelicId } from '../data/journey'
import { TROOPS } from '../data/troops'
import type { BossId, Cost, EnemyId, StatMods } from '../data/types'
import { tagsOf, UPGRADE_MAP } from '../data/upgrades'
import { WORLD_EVENTS, type WorldEventId } from '../data/worldEvents'
import { retune, type Choice } from './ChoiceSystem'
import { furyShare } from './FurySystem'
import { prepFor } from './ModeSystem'
import { giveItem, makeItem, rollRarity } from './LootSystem'
import { addMorale } from './VeteranSystem'
import { askPool, startWorldEvent } from './WorldEventSystem'

const J = BALANCE.journey

export type AskKind = 'inicio' | 'destino' | 'banca' | 'reliquias' | 'butim'
/** Uma decisão na mesa. As alternativas são sorteadas uma vez e salvas: recarregar não muda a oferta. */
export interface Ask {
  k: AskKind
  /** wave em que nasceu e de onde veio */
  w: number
  from: string
  opts: string[]
  /** relíquia escolhida com a carga cheia: falta dizer qual sai */
  swap?: string
  /** o que já foi comprado na banca */
  sold?: string[]
}
export interface Carried { id: RelicId; from: string; w: number; /** quantas vezes já cresceu */ n: number }
export interface Curse { id: CurseId; until: number; /** quanto da força vale, fixado ao aceitar */ k: number }
export interface RunGoal { id: GoalId; base: number; until: number }
/** Escolhas da partida. Vai inteiro para o salvamento. */
export interface JourneyState {
  /** a vantagem inicial ainda não foi oferecida */
  fresh: boolean
  relics: Carried[]
  /** relíquias já oferecidas: as outras vêm antes */
  seen: RelicId[]
  ask: Ask | null
  due: Ask[]
  curse: Curse | null
  /** wave com o combate de elite aceito */
  elite: number
  goal: RunGoal | null
  nextGoal: number
  goals: number
  /** aposta com a vidente: vale para a wave `w` */
  bet: { w: number; gold: number } | null
  /** último destino e último apoio de chefe, para não repetir */
  fate: string
  support: string
  /** elites derrotados na partida */
  elites: number
  /** segundos de preparação dados para ler a escolha */
  grace: number
}
export const newJourney = (): JourneyState => ({ fresh: true, relics: [], seen: [], ask: null, due: [], curse: null, elite: 0, goal: null, nextGoal: J.goal.first, goals: 0, bet: null, fate: '', support: '', elites: 0, grace: 0 })

const MODES = ['sobrevivencia', 'hardcore', 'comandante', 'solo']
/** Modos com roteiro fixo, com relógio ou iguais para todos ficam de fora. */
export const journeyOn = (w: World) => MODES.includes(w.rules.mode.id)

const at = (p: readonly [number, number] | readonly number[], w: World) => Math.round(p[0]! + p[1]! * w.level)
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h }
/** Sorteio próprio, tirado da semente, da wave e do assunto: não mexe no da batalha e repete igual. */
const roll = (w: World, salt: string) => { const r = new Rng((Math.imul(w.opts.seed, 2654435761) ^ Math.imul(w.wave.n + 1, 40503) ^ hash(salt)) >>> 0); r.next(); return r }
const pct = (v: number) => `${Math.round(v * 100)}%`
const waves = (n: number) => `${n} ${n === 1 ? 'wave' : 'waves'}`
const roster = (w: World) => w.soldiers.filter(s => s.alive && !s.summoned)
const room = (w: World) => Math.max(0, w.popMax - w.popUsed)

/* ------------------------------------------------------------------ rumo da partida */

/** Do que a partida mais cuida, do maior para o menor. Cartas pesam mais; o que está em campo desempata. */
export function focusOf(w: World): Focus[] {
  const s: Record<Focus, number> = { heroi: 1, tropas: 0, torres: 0, economia: 0, defesa: 0 }
  for (const id in w.cards) {
    const c = UPGRADE_MAP[id]
    if (!c) continue
    const tags = tagsOf(c)
    // só 1 de cada 2 cartas de herói conta: elas são a maioria do baralho
    for (const f of Object.keys(FOCI) as Focus[]) if (tags.some(t => FOCI[f].tags.includes(t))) s[f] += w.cards[id]! * (f === 'heroi' ? 0.5 : 1)
  }
  s.tropas += roster(w).length / 10
  s.torres += w.buildings.reduce((n, b) => n + (b.def.attack && b !== w.castle && !b.ring ? 1 : 0), 0) / 5
  for (const r of w.journey.relics) s[RELIC_MAP[r.id].focus] += 0.5
  return (Object.keys(s) as Focus[]).filter(f => focusFits(w, f)).sort((a, b) => s[b] - s[a])
}
const focusFits = (w: World, f: Focus) => !(f === 'tropas' && w.rules.mode.noArmy) && !(f === 'torres' && w.rules.mode.noBuild)

/* ------------------------------------------------------------------ relíquias */

export const hasRelic = (w: World, id: RelicId) => w.journey.relics.some(r => r.id === id)

/** Nem o ganho nem o custo podem cair no vazio: sem exército ou sem obras, a relíquia ligada a eles não sai. */
function relicFits(w: World, d: RelicDef) {
  const u = ruleOf(d.id)
  const keys = [u.base, u.bonus, u.grow].flatMap(m => Object.keys(m ?? {}))
  if (w.rules.mode.noArmy && (u.when === 'tropa' || keys.some(k => k.startsWith('army') || k === 'leadership'))) return false
  return !(w.rules.mode.noBuild && keys.includes('towerDmgPct'))
}

/** Relíquias que ainda não estão com o jogador; as nunca oferecidas vêm primeiro. */
function drawRelics(w: World, r: Rng, n: number, o: { boss?: boolean; basic?: boolean; first?: Focus } = {}): RelicId[] {
  const pool = RELICS.filter(d => !hasRelic(w, d.id) && relicFits(w, d) && (o.boss || !d.boss) && (!o.basic || d.basic))
  const out: RelicDef[] = []
  const foci = focusOf(w)
  while (out.length < n && pool.length) {
    const fresh = pool.filter(d => !w.journey.seen.includes(d.id))
    let list = fresh.length ? fresh : pool
    // a primeira segue o rumo da partida; as outras abrem caminhos diferentes
    const want = o.first ?? foci[0]!
    if (!out.length && list.some(d => d.focus === want)) list = list.filter(d => d.focus === want)
    else if (out.length && list.some(d => !out.some(q => q.focus === d.focus))) list = list.filter(d => !out.some(q => q.focus === d.focus))
    const d = r.weighted(list, q => (q.boss ? 2 : 1) * (1 + 0.5 * bondsReady(w, q.id)))!
    out.push(d)
    pool.splice(pool.indexOf(d), 1)
  }
  for (const d of out) if (!w.journey.seen.includes(d.id)) w.journey.seen.push(d.id)
  return out.map(d => d.id)
}

function takeRelic(w: World, id: RelicId, from: string) {
  w.journey.relics.push({ id, from, w: w.wave.n, n: 0 })
  w.recalc()
  w.notice(`Relíquia: ${RELIC_MAP[id].name}`, 'epico', RELIC_MAP[id].icon)
  w.sfx('item')
}
export function dropRelic(w: World, id: RelicId): string | null {
  const i = w.journey.relics.findIndex(r => r.id === id)
  if (i < 0) return 'Você não carrega essa relíquia'
  w.journey.relics.splice(i, 1)
  w.recalc()
  w.notice(`${RELIC_MAP[id].name} ficou para trás`, 'info', RELIC_MAP[id].icon)
  return null
}

const CHECK: Record<Cond, (w: World) => boolean> = {
  noite: w => w.night,
  ferido: w => w.hero.alive && w.hero.hp < w.hero.maxHp * 0.5,
  tropa: w => roster(w).length >= J.tropa,
  perto: w => Math.hypot(w.hero.x - w.castle.x, w.hero.z - w.castle.z) <= BALANCE.land.hearth,
  prep: w => w.wave.phase === 'prep',
  cerco: w => w.castle.hp < w.castle.maxHp * J.cerco,
}
const condOn = (w: World, id: RelicId) => { const c = ruleOf(id).when; return !c || CHECK[c](w) }

/* ------------------------------------------------------------------ sinergias */

export interface BondState { d: BondDef; have: number; need: number; on: boolean }
const countOf = (w: World, b: BondDef): number => {
  const q = b.with
  if ('relic' in q) return hasRelic(w, q.relic) ? 1 : 0
  if ('card' in q) return w.cards[q.card] ? 1 : 0
  if ('path' in q) return w.spec ? 1 : 0
  let n = 0
  for (const id in w.cards) if (UPGRADE_MAP[id] && tagsOf(UPGRADE_MAP[id]!).includes(q.tag)) n += w.cards[id]!
  return n
}
const bondState = (w: World, d: BondDef): BondState => { const have = countOf(w, d); const need = J.bonds[d.id].need; return { d, have, need, on: have >= need } }
/** Sinergias que já estariam prontas ao pegar esta relíquia. */
const bondsReady = (w: World, id: RelicId) => BONDS.filter(b => (b.relic === id && countOf(w, b) >= J.bonds[b.id].need) || ('relic' in b.with && b.with.relic === id && hasRelic(w, b.relic))).length
const bondLine = (w: World, b: BondDef) => `${b.name} com ${bondNeed(b)}${J.bonds[b.id].need > 1 ? ` (você tem ${countOf(w, b)})` : ''}: ${modLine(bondMods(b))}`
const bondHint = (w: World, id: RelicId) => BONDS.filter(b => b.relic === id || ('relic' in b.with && b.with.relic === id))
  .map(b => (b.relic === id ? bondLine(w, b) : `${b.name} com ${RELIC_MAP[b.relic].name}: ${modLine(bondMods(b))}`)).join('. ')
/** Para a tela de cartas: esta carta faz andar a sinergia de uma relíquia que está com o jogador. */
export function cardBond(w: World, id: string): string {
  const c = UPGRADE_MAP[id]
  const s = c && w.bonds.find(b => !b.on && (('card' in b.d.with && b.d.with.card === id) || ('tag' in b.d.with && tagsOf(c).includes(b.d.with.tag))))
  return s ? `${s.have + 1 >= s.need ? 'Ativa' : `Conta ${s.have + 1} de ${s.need} para`} ${s.d.name}, de ${RELIC_MAP[s.d.relic].name}` : ''
}

/** Entra na soma geral de atributos (World.recalc). */
export function journeyMods(w: World, add: (m: StatMods | undefined, k?: number) => void) {
  const s = w.journey
  w.journeySig = ''
  for (const r of s.relics) {
    const u = ruleOf(r.id)
    add(u.base)
    const on = condOn(w, r.id)
    if (u.when) w.journeySig += on ? '1' : '0'
    if (on) add(u.bonus)
    add(u.grow, r.n)
  }
  if (s.curse) add((J.curse[s.curse.id] as { mods?: StatMods }).mods)
  const was = new Set(w.bonds.filter(b => b.on).map(b => b.d.id))
  w.bonds = s.relics.length ? BONDS.filter(b => hasRelic(w, b.relic)).map(b => bondState(w, b)) : []
  for (const b of w.bonds) {
    if (!b.on) continue
    add(bondMods(b.d))
    if (!was.has(b.d.id)) w.notice(`Sinergia ${b.d.name}: ${modLine(bondMods(b.d))}`, 'epico', RELIC_MAP[b.d.relic].icon)
  }
}
const sigNow = (w: World) => w.journey.relics.reduce((t, r) => t + (ruleOf(r.id).when ? (condOn(w, r.id) ? '1' : '0') : ''), '')

/* ------------------------------------------------------------------ efeitos com prazo e desafios */

export function addBoon(w: World, id: BoonId, mods: StatMods, until: number) {
  w.era.boons = [...w.era.boons.filter(b => b.id !== id), { id, until, mods }]
  w.recalc()
}
export const boonText = (b: Boon) => BOONS[b.id].text ?? modLine(b.mods)

type CurseRule = { waves: number; dmg?: number; hp?: number; size?: number; mods?: StatMods }
const curseRule = (id: CurseId) => J.curse[id] as CurseRule
/** Quem já enfrenta a fúria recebe a parte que fortalece inimigos mais leve. */
const curseForce = (w: World) => 1 - J.curse.fury * furyShare(w)
function curseText(w: World, id: CurseId, k = curseForce(w)) {
  const u = curseRule(id)
  if (u.mods) return modLine(u.mods)
  return u.dmg ? `Inimigos comuns causam ${pct(u.dmg * k)} a mais de dano` : u.hp ? `Inimigos comuns têm ${pct(u.hp * k)} a mais de vida` : `Hordas ${pct(u.size! * k)} maiores`
}
const prizeText = (w: World, p: Prize) => p === 'reliquia' ? 'escolha uma relíquia' : p === 'carta' ? 'uma carta extra' : p === 'item' ? 'um item épico ou melhor' : `${at(J.curse.crystals, w)} cristais`
/** O que o desafio faz com inimigos comuns. Chefes não passam por aqui. */
export function curseFoe(w: World) {
  const c = w.journey.curse
  if (!c) return { hp: 1, dmg: 1 }
  const u = curseRule(c.id)
  return { hp: 1 + (u.hp ?? 0) * c.k, dmg: 1 + (u.dmg ?? 0) * c.k }
}
export const curseSize = (w: World, n: number) => { const c = w.journey.curse; return c && c.until >= n ? 1 + (curseRule(c.id).size ?? 0) * c.k : 1 }

/* ------------------------------------------------------------------ ofertas */

const push = (w: World, a: Ask) => {
  const s = w.journey
  s.due.push(a)
  // ninguém perde recompensa por esquecimento: a mais antiga vira ouro
  while (s.due.filter(q => keeps(q)).length > J.stored) {
    const i = s.due.findIndex(q => keeps(q))
    s.due.splice(i, 1)
    passGold(w)
  }
}
/** Recompensas esperam a próxima pausa; destinos e a banca vão embora com a wave. */
const keeps = (a: Ask) => a.k === 'reliquias' || a.k === 'butim'
function passGold(w: World) {
  const g = at(J.pass, w)
  w.each(() => w.gain({ gold: g }))
  w.notice('A recompensa foi trocada por ouro', 'info', 'coins')
}

function offerRelics(w: World, from: string) {
  const l = drawRelics(w, roll(w, `reliquias:${from}`), 3)
  if (l.length) push(w, { k: 'reliquias', w: w.wave.n, from, opts: [...l.map(i => `r:${i}`), 'passar'] })
  else passGold(w)
}

function offerStart(w: World) {
  const r = roll(w, 'inicio')
  const relic = drawRelics(w, r, 1, { basic: true, first: r.pick((Object.keys(FOCI) as Focus[]).filter(f => focusFits(w, f))) })
  push(w, { k: 'inicio', w: 0, from: 'Início da partida', opts: [...relic.map(i => `r:${i}`), 'foco', ...(w.rules.mode.noArmy ? [] : ['tropas']), 'suprimentos'] })
}

function offerFate(w: World) {
  const s = w.journey
  const r = roll(w, 'destino')
  const hurt = w.castle.hp < w.castle.maxHp * 0.95 || w.hero.hp < w.hero.maxHp * 0.7 || w.downed.length > 0
  const tale = w.event ? [] : askPool(w)
  const pool: { id: string; k: number }[] = [
    { id: 'elite', k: w.wave.plan.boss || s.elite ? 0 : 3 },
    { id: 'mercador', k: 3 },
    { id: 'santuario', k: 2.5 },
    { id: 'descanso', k: hurt ? 3 : 0 },
    { id: 'historia', k: tale.length ? 2.5 : 0 },
    { id: 'desafio', k: s.curse ? 0 : 3 },
  ].filter(q => q.k && q.id !== s.fate)
  const out: string[] = []
  while (out.length < 3 && pool.length) {
    const q = r.weighted(pool, x => x.k)!
    pool.splice(pool.indexOf(q), 1)
    if (q.id === 'santuario') out.push(`santuario:${r.pick((['heroi', 'tropas', 'torres'] as const).filter(f => focusFits(w, f)))}`)
    else if (q.id === 'historia') out.push(`historia:${r.weighted(tale, d => d.weight)!.id}`)
    else if (q.id === 'desafio') out.push(`desafio:${r.pick((Object.keys(CURSES) as CurseId[]))}`)
    else out.push(q.id)
  }
  push(w, { k: 'destino', w: w.wave.n, from: 'Encruzilhada', opts: [...out, 'seguir'] })
}

function openStall(w: World) {
  const r = roll(w, 'banca')
  const rest = (['cura', 'tropas', 'madeira', 'pedra'] as const).filter(k => !(k === 'tropas' && w.rules.mode.noArmy) && !((k === 'madeira' || k === 'pedra') && w.rules.mode.noBuild))
  const pool = [...rest]
  const more: string[] = []
  while (more.length < 2 && pool.length) more.push(...pool.splice(r.int(0, pool.length - 1), 1))
  w.journey.ask = { k: 'banca', w: w.wave.n, from: 'Mercador itinerante', opts: [...drawRelics(w, r, 1).map(i => `r:${i}`), ...more, 'sair'], sold: [] }
}

/** Butim do chefe: uma relíquia do rumo da partida, outra de um rumo diferente e um apoio que não repete o anterior. */
export function journeyBoss(w: World, id: BossId) {
  if (!journeyOn(w)) return
  const s = w.journey
  for (const r of s.relics) grow(w, r, 'chefe')
  w.recalc()
  const r = roll(w, `butim:${id}`)
  const help = focusOf(w).filter(f => f !== s.support && !(f === 'tropas' && room(w) < 2))[0] ?? 'economia'
  s.support = help
  push(w, { k: 'butim', w: w.wave.n, from: BOSSES[id].name, opts: [...drawRelics(w, r, 2, { boss: true }).map(i => `r:${i}`), `apoio:${help}`, 'passar'] })
}

function grow(w: World, r: Carried, by: GrowBy) {
  const u = ruleOf(r.id)
  if (u.by === by && r.n < u.max!) r.n++
}

/* ------------------------------------------------------------------ alternativas */

const stallPrice = (w: World, p: readonly number[]) => Math.round(at(p, w) * (hasRelic(w, 'selo') ? 1 - J.selo : 1))
const need = (w: World) => Math.ceil(J.goal.crystals + w.level / J.goal.per)
const eliteCount = (w: World) => Math.min(J.elite.max, J.elite.base + Math.floor(w.level / J.elite.per))
const troopsFit = (w: World, id: 'espadachim' | 'cavaleiro', n: number) => Math.min(n, Math.floor(room(w) / TROOPS[id].pop))
const SHRINE: Record<string, { id: BoonId; mods: StatMods }> = {
  heroi: { id: 'bencao_heroi', mods: { dmgPct: J.shrine.pct } }, tropas: { id: 'bencao_tropas', mods: { armyDmgPct: J.shrine.pct } }, torres: { id: 'bencao_torres', mods: { towerDmgPct: J.shrine.pct } },
}

function optionOf(w: World, a: Ask, id: string): Choice {
  const [k, x] = id.split(':') as [string, string]
  const gold = `+${at(J.pass, w)} de ouro`
  if (k === 'r') {
    const d = RELIC_MAP[x as RelicId]
    const t = relicText(d)
    const shop = a.k === 'banca'
    return { id, label: d.name, icon: d.icon, tag: `Relíquia de ${FOCI[d.focus].name}`, text: t.good, bad: t.bad, dur: 'Até o fim da partida', hint: bondHint(w, d.id), ...(shop ? { cost: { gold: stallPrice(w, J.stall.relic) } } : {}), off: a.sold?.includes(id) ? 'Comprada' : undefined }
  }
  switch (`${a.k}:${k}`) {
    case 'inicio:foco': return { id, label: 'Foco de combate', icon: 'crossed-swords', text: modLine({ dmgPct: J.start.dmg }), dur: 'Até o fim da partida' }
    case 'inicio:tropas': return { id, label: 'Escolta', icon: 'swordman', text: `${J.start.troops} espadachins entram no exército agora`, off: troopsFit(w, 'espadachim', J.start.troops) ? undefined : 'O exército está cheio' }
    case 'inicio:suprimentos': return { id, label: 'Bolsa de viagem', icon: 'backpack', text: `+${J.start.gold} de ouro, +${J.start.wood} de madeira e +${J.start.stone} de pedra agora` }
    case 'destino:elite': return { id, label: 'Combate de elite', icon: 'skull-crossed-bones', bad: `${eliteCount(w)} inimigos de elite a mais na próxima wave`, text: 'Vença a wave e escolha uma relíquia', dur: 'Só a próxima wave' }
    case 'destino:mercador': return { id, label: 'Mercador itinerante', icon: 'shop', text: 'Abre a banca: relíquia, cura, tropas ou recursos', bad: 'Tudo é pago. Olhar não custa nada' }
    case 'destino:santuario': { const b = SHRINE[x]!; return { id, label: BOONS[b.id].name, icon: 'prayer', tag: 'Santuário', text: modLine(b.mods), cost: { gold: at(J.shrine.gold, w) }, dur: waves(J.shrine.waves) } }
    case 'destino:descanso': return { id, label: 'Descanso', icon: 'campfire', text: `Castelo recupera ${pct(J.rest.castle)} da vida${w.rules.mode.noArmy ? ' e o herói fica inteiro' : `, herói e tropas ficam inteiros e a moral sobe ${J.rest.morale}`}`, bad: 'Você abre mão dos outros destinos' }
    case 'destino:historia': { const d = WORLD_EVENTS[x as WorldEventId]; return { id, label: d.name, icon: d.icon, tag: 'Encontro', text: d.desc, bad: 'Abre outra decisão. Uma das saídas é sempre recusar', off: w.event ? 'Há outro evento em curso' : undefined } }
    case 'destino:desafio': { const d = CURSES[x as CurseId]; return { id, label: d.name, icon: d.icon, tag: 'Desafio', bad: curseText(w, d.id), text: `No fim: ${prizeText(w, d.prize)}`, dur: `${waves(curseRule(d.id).waves)}. Chefes não mudam` } }
    case 'destino:seguir': return { id, label: 'Seguir em frente', icon: 'walking-boot', text: 'Nada muda' }
    case 'banca:cura': return { id, label: 'Unguentos', icon: 'hearts', text: `Castelo recupera ${pct(J.stall.castle)} da vida e o herói fica inteiro`, cost: { gold: stallPrice(w, J.stall.heal) }, off: a.sold!.includes(id) ? 'Comprado' : w.castle.hp >= w.castle.maxHp * 0.995 && w.hero.hp >= w.hero.maxHp * 0.995 ? 'Ninguém está ferido' : undefined }
    case 'banca:tropas': { const n = troopsFit(w, 'espadachim', J.stall.count); return { id, label: 'Mercenários', icon: 'swordman', text: `${J.stall.count} espadachins de nível ${w.recruitLevel()}`, cost: { gold: stallPrice(w, J.stall.troops) }, off: a.sold!.includes(id) ? 'Comprado' : n < J.stall.count ? 'Faltam vagas no exército' : undefined } }
    case 'banca:madeira':
    case 'banca:pedra': return { id, label: k === 'madeira' ? 'Carga de madeira' : 'Carga de pedra', icon: k === 'madeira' ? 'wood-pile' : 'stone-pile', text: `+${at(J.stall.amount, w)} de ${k}`, cost: { gold: stallPrice(w, J.stall.goods) }, off: a.sold!.includes(id) ? 'Comprado' : undefined }
    case 'banca:sair': return { id, label: 'Encerrar a visita', icon: 'walking-boot', text: 'O mercador segue viagem' }
    case 'butim:apoio': return supportOf(w, x as Focus, id)
  }
  return { id, label: 'Recusar', icon: 'coins', text: `${gold} no lugar` }
}
function supportOf(w: World, f: Focus, id: string): Choice {
  const B = J.boss
  const n = troopsFit(w, 'cavaleiro', B.troops)
  switch (f) {
    case 'heroi': return { id, label: BOONS.impeto.name, icon: 'sword-brandish', tag: 'Apoio ao herói', text: modLine({ dmgPct: B.hero }), dur: waves(B.waves) }
    case 'tropas': return { id, label: 'Cavaleiros rendidos', icon: 'visored-helm', tag: 'Apoio às tropas', text: `${B.troops} cavaleiros de nível ${w.recruitLevel()} entram no exército`, bad: n < B.troops ? `Só há vaga para ${n}` : undefined, off: n ? undefined : 'O exército está cheio' }
    case 'torres': return { id, label: BOONS.engenhos.name, icon: 'watchtower', tag: 'Apoio às torres', text: `${modLine({ towerDmgPct: B.tower })} e reparo das torres agora`, dur: waves(B.waves) }
    case 'economia': return { id, label: 'Cofre do chefe', icon: 'open-treasure-chest', tag: 'Apoio à economia', text: `+${at(B.gold, w)} de ouro e +${B.crystals} cristais` }
    default: return { id, label: 'Pedra e cal', icon: 'stone-wall', tag: 'Apoio à defesa', text: `Castelo e muralhas recuperam ${pct(B.castle)} da vida` }
  }
}

/** Alternativas da decisão na mesa. A última é sempre a recusa (ou, no começo, a mais simples). */
export function journeyChoices(w: World): Choice[] {
  const a = w.journey.ask
  if (!a) return []
  if (!a.swap) return a.opts.map(o => optionOf(w, a, o))
  return [...w.journey.relics.map((r): Choice => { const d = RELIC_MAP[r.id]; const t = relicText(d); return { id: `largar:${r.id}`, label: `Largar ${d.name}`, icon: d.icon, text: `Você perde: ${t.good}`, bad: t.bad ? `E se livra de: ${t.bad}` : undefined } }),
    { id: 'voltar', label: 'Voltar', icon: 'return-arrow', text: 'Ficar com as que já tem' }]
}

/* ------------------------------------------------------------------ respostas */

/** Responde à decisão na mesa. Devolve o motivo quando não dá. */
export function answerJourney(w: World, id: string): string | null {
  const s = w.journey
  const a = s.ask
  if (!a || w.over) return 'Não há nada a decidir'
  const c = journeyChoices(w).find(q => q.id === id)
  if (!c) return 'Não há nada a decidir'
  if (c.off) return c.off
  if (a.swap) {
    const take = a.swap
    delete a.swap
    if (id === 'voltar') return null
    const o = optionOf(w, a, take)
    if (o.cost && !w.canAfford(o.cost)) return 'Recursos insuficientes'
    dropRelic(w, id.slice(7) as RelicId)
    return answerJourney(w, take)
  }
  if (c.cost && !w.canAfford(c.cost)) return 'Recursos insuficientes'
  // carga cheia: antes de cobrar, o jogador escolhe qual sai
  if (id.startsWith('r:') && s.relics.length >= J.carry) { a.swap = id; return null }
  if (c.cost) w.pay(c.cost, 'mundo')
  act(w, a, id)
  return null
}

function act(w: World, a: Ask, id: string) {
  const s = w.journey
  const [k, x] = id.split(':') as [string, string]
  const now = w.wave.n
  const say = (t: string, icon: string, tone: 'bom' | 'epico' | 'ruim' | 'info' = 'bom') => w.notice(t, tone, icon)
  // a banca fica aberta para a próxima compra
  if (a.k === 'banca' && k !== 'sair') {
    a.sold!.push(id)
    w.sfx('moeda')
  } else s.ask = null
  if (a.k === 'destino') s.fate = k
  if (k === 'r') return takeRelic(w, x as RelicId, a.from)
  const swords = (id: 'espadachim' | 'cavaleiro', n: number) => { for (let i = troopsFit(w, id, n); i > 0; i--) w.addSoldier(id, w.castle.x - 2 + i * 2, w.castle.z + 16, w.recruitLevel()) }
  switch (`${a.k}:${k}`) {
    case 'inicio:foco': addBoon(w, 'foco', { dmgPct: J.start.dmg }, FOREVER); say('Foco de combate até o fim da partida', 'crossed-swords'); break
    case 'inicio:tropas': swords('espadachim', J.start.troops); say('A escolta chegou', 'swordman'); w.sfx('reforco'); break
    case 'inicio:suprimentos': w.each(() => w.gain({ gold: J.start.gold, wood: J.start.wood, stone: J.start.stone })); say('Bolsa de viagem entregue', 'backpack'); break
    case 'destino:elite': ambush(w); break
    case 'destino:mercador': openStall(w); break
    case 'destino:santuario': { const b = SHRINE[x]!; addBoon(w, b.id, b.mods, now + J.shrine.waves); say(`${BOONS[b.id].name}: ${modLine(b.mods)}`, 'prayer', 'epico'); w.sfx('cura'); break }
    case 'destino:descanso':
      w.castle.hp = Math.min(w.castle.maxHp, w.castle.hp + w.castle.maxHp * J.rest.castle)
      for (const u of [...w.heroes, ...w.soldiers]) if (u.alive) u.hp = u.maxHp
      for (const q of w.downed) q.help = 99
      if (!w.rules.mode.noArmy) addMorale(w, J.rest.morale)
      say('Todos descansaram', 'campfire')
      w.sfx('cura')
      break
    case 'destino:historia': startWorldEvent(w, x as WorldEventId); break
    case 'destino:desafio': {
      const d = CURSES[x as CurseId]
      s.curse = { id: d.id, until: now + curseRule(d.id).waves, k: curseForce(w) }
      // a horda que já está anunciada cresce na hora; as seguintes, no plano delas
      if (curseRule(d.id).size) retune(w, curseSize(w, now + 1))
      w.recalc()
      say(`Desafio aceito: ${d.name}`, d.icon, 'ruim')
      w.sfx('mau_agouro')
      break
    }
    case 'banca:cura': w.castle.hp = Math.min(w.castle.maxHp, w.castle.hp + w.castle.maxHp * J.stall.castle); for (const h of w.heroes) if (h.alive) h.hp = h.maxHp; say('Unguentos aplicados', 'hearts'); break
    case 'banca:tropas': swords('espadachim', J.stall.count); say('Mercenários contratados', 'swordman'); break
    case 'banca:madeira': w.res.wood += at(J.stall.amount, w); say('Carga de madeira entregue', 'wood-pile'); break
    case 'banca:pedra': w.res.stone += at(J.stall.amount, w); say('Carga de pedra entregue', 'stone-pile'); break
    case 'butim:apoio': support(w, x as Focus, swords); break
    case 'butim:passar':
    case 'reliquias:passar': passGold(w); break
  }
}

function support(w: World, f: Focus, swords: (id: 'cavaleiro', n: number) => void) {
  const B = J.boss
  const until = w.wave.n + B.waves
  const fix = (on: (b: World['buildings'][number]) => boolean, k: number) => { for (const b of w.buildings) if (on(b)) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * k) }
  if (f === 'heroi') addBoon(w, 'impeto', { dmgPct: B.hero }, until)
  else if (f === 'tropas') swords('cavaleiro', B.troops)
  else if (f === 'torres') { addBoon(w, 'engenhos', { towerDmgPct: B.tower }, until); fix(b => !!b.def.attack && b !== w.castle, 1) } else if (f === 'economia') {
    w.gain({ gold: at(B.gold, w), crystals: B.crystals })
  } else fix(b => b === w.castle || b.def.cat === 'barreira', B.castle)
  w.notice('O butim reforçou a fortaleza', 'bom', 'crown')
  w.sfx('reforco')
}

/** Elites a mais na horda já anunciada, do tipo mais forte que ela traz. */
function ambush(w: World) {
  const p = w.wave.plan
  const ids = (Object.keys(p.counts) as EnemyId[]).filter(i => ENEMIES[i] && !ENEMIES[i].flying).sort((a, b) => ENEMIES[b].threat - ENEMIES[a].threat)
  const id = ids.find(i => ENEMIES[i].threat <= 6) ?? 'espadachim_ini'
  const n = eliteCount(w)
  for (let i = 0; i < n; i++) p.spawns.push({ id, boss: false, side: p.sides[i % p.sides.length] ?? 0, delay: 0.6, elite: true })
  p.counts[id] = (p.counts[id] ?? 0) + n
  p.total = p.spawns.length
  w.journey.elite = p.wave
  w.notice(`${n} inimigos de elite aceitaram o duelo`, 'ruim', 'skull-crossed-bones')
  w.sfx('mau_agouro')
}

/* ------------------------------------------------------------------ objetivos */

const TALLY: Record<GoalId, (w: World) => number> = {
  muralha: w => w.stats.perfectWaves, pares: w => w.stats.combos, obras: w => w.stats.built, recrutas: w => w.stats.recruited,
  explorar: w => w.stats.camps + w.stats.chests, pressa: w => w.stats.earlyWaves, elites: w => w.journey.elites, esquiva: w => w.stats.perfects,
}
/** Só sai o que dá para cumprir neste modo, com este herói e agora. */
const FITS: Partial<Record<GoalId, (w: World) => boolean>> = {
  pares: w => w.hero.level >= 2,
  obras: w => !w.rules.mode.noBuild,
  recrutas: w => !w.rules.mode.noArmy && room(w) >= GOAL_MAP.recrutas.need,
  explorar: w => w.pois.some(p => p.guards > 0 || (w.map.pois.find(q => q.id === p.id)?.kind === 'bau' && p.readyWave <= w.wave.n + 1)),
  elites: w => w.level >= 12,
}
const goalNow = (w: World, g: RunGoal) => Math.min(GOAL_MAP[g.id].need, Math.max(0, TALLY[g.id](w) - g.base))

function drawGoal(w: World, last?: GoalId) {
  const l = GOALS.filter(g => g.id !== last && (FITS[g.id]?.(w) ?? true))
  const g = roll(w, 'objetivo').pick(l)
  w.journey.goal = { id: g.id, base: TALLY[g.id](w), until: w.wave.n + g.waves }
  w.notice(`Objetivo: ${g.text}`, 'info', g.icon)
}
function endGoal(w: World, won: boolean) {
  const s = w.journey
  const g = GOAL_MAP[s.goal!.id]
  s.goal = null
  s.nextGoal = w.wave.n + J.goal.rest
  if (!won) return w.notice('O prazo do objetivo acabou', 'info', g.icon)
  s.goals++
  w.each(() => w.gain({ gold: at(J.goal.gold, w), crystals: need(w) }))
  w.notice(`Objetivo cumprido: +${at(J.goal.gold, w)} de ouro e +${need(w)} ${need(w) === 1 ? 'cristal' : 'cristais'}`, 'epico', g.icon)
  w.sfx('conquista')
}
/** Dispensar não custa nada; outro objetivo aparece depois. */
export function skipGoal(w: World): string | null {
  if (!w.journey.goal) return 'Não há objetivo em curso'
  w.journey.goal = null
  w.journey.nextGoal = w.wave.n + J.goal.rest
  return null
}

/* ------------------------------------------------------------------ ritmo */

/** A horda partiu: o que estava na mesa fecha. Recompensa espera a próxima pausa. */
export function journeyWaveStart(w: World) {
  const s = w.journey
  s.grace = 0
  const a = s.ask
  s.ask = null
  s.due = s.due.filter(q => keeps(q) || q.k === 'inicio')
  const first = a?.k === 'inicio' ? a : s.due.find(q => q.k === 'inicio')
  s.due = s.due.filter(keeps)
  if (first) act(w, first, first.opts.at(-1)!)
  else if (a && keeps(a)) { delete a.swap; s.due.unshift(a) }
}

/** Fim da wave, antes de a próxima ser planejada: prazos, apostas e prêmios. */
export function journeyWaveEnd(w: World) {
  if (!journeyOn(w)) return
  const s = w.journey
  const n = w.wave.n
  const whole = w.castle.hp / w.castle.maxHp >= w.wave.castleHpStart - 0.001
  if (whole) for (const r of s.relics) grow(w, r, 'intacta')
  if (s.elite && s.elite <= n) {
    s.elite = 0
    offerRelics(w, 'Combate de elite')
  }
  if (s.curse && s.curse.until <= n) {
    const d = CURSES[s.curse.id]
    s.curse = null
    w.notice(`Desafio vencido: ${d.name}`, 'epico', d.icon)
    w.sfx('conquista')
    if (d.prize === 'reliquia') offerRelics(w, `Desafio ${d.name}`)
    else if (d.prize === 'carta') w.each(() => { w.pendingLevels++ })
    else if (d.prize === 'cristais') w.each(() => w.gain({ crystals: at(J.curse.crystals, w) }))
    else w.each(() => giveItem(w, makeItem(w.rng, w.level + 2, rollRarity(w.rng, (w.mods.luck ?? 0) + 2, 'epico')), `Desafio ${d.name}`))
  }
  w.recalc()
}

/** A aposta com a vidente vale em qualquer modo em que o evento apareça. */
export function settleBet(w: World) {
  const s = w.journey
  if (!s.bet || s.bet.w > w.wave.n) return
  const won = w.castle.hp / w.castle.maxHp >= w.wave.castleHpStart - 0.001
  const g = Math.round(s.bet.gold * J.lasting.seer.mul)
  s.bet = null
  if (won) { w.res.gold += g; w.report.got.gold += g }
  w.notice(won ? `A vidente acertou: +${g} de ouro` : 'O castelo sangrou: a vidente ficou com a aposta', won ? 'epico' : 'ruim', 'crystal-ball')
}

/** Preparação nova: destino a cada tantas waves, objetivo quando não há outro, e tempo para ler. */
export function journeyPrep(w: World) {
  if (!journeyOn(w)) return
  const s = w.journey
  const n = w.wave.n
  // com butim na mesa não há encruzilhada: uma decisão grande por vez
  if (n && n % J.every === 0 && !s.due.length) offerFate(w)
  if (s.goal && goalNow(w, s.goal) >= GOAL_MAP[s.goal.id].need) endGoal(w, true)
  else if (s.goal && s.goal.until <= n) endGoal(w, false)
  if (!s.goal && n >= s.nextGoal) drawGoal(w)
  if (!s.due.length) return
  const t = Math.max(J.pauseMin, J.pause * w.rules.prep)
  s.grace = Math.max(0, t - w.wave.timer)
  w.wave.timer += s.grace
}

export function updateJourney(w: World, dt: number) {
  w.journeyT -= dt
  if (w.journeyT > 0) return
  w.journeyT = 0.5
  const s = w.journey
  if (s.relics.length && sigNow(w) !== w.journeySig) w.recalc()
  if (!journeyOn(w) || w.hold || w.over) return
  if (s.fresh) {
    s.fresh = false
    if (!w.wave.n && w.wave.phase === 'prep') offerStart(w)
  }
  if (s.goal && w.wave.phase === 'combate' && goalNow(w, s.goal) >= GOAL_MAP[s.goal.id].need) endGoal(w, true)
  // uma decisão de cada vez, e só entre as waves
  if (!s.ask && s.due.length && w.wave.phase === 'prep' && !w.event?.ask) {
    s.ask = s.due.shift()!
    w.sfx('evento')
  }
}

/* ------------------------------------------------------------------ tela */

const TITLES: Record<AskKind, (a: Ask) => { name: string; desc: string; icon: string; tone: 'bom' | 'epico' }> = {
  inicio: () => ({ name: 'Como você começa?', desc: 'Escolha uma vantagem para esta partida.', icon: 'scroll-unfurled', tone: 'bom' }),
  destino: () => ({ name: 'Encruzilhada', desc: 'Um caminho antes da próxima wave. Seguir em frente é sempre possível.', icon: 'crossroad', tone: 'epico' }),
  banca: () => ({ name: 'Mercador itinerante', desc: 'Compre o que quiser. Ele vai embora quando a wave começar.', icon: 'shop', tone: 'bom' }),
  reliquias: a => ({ name: 'Escolha uma relíquia', desc: `Prêmio: ${a.from}.`, icon: 'gem-pendant', tone: 'epico' }),
  butim: a => ({ name: `Butim de ${a.from}`, desc: 'Escolha uma recompensa. A primeira segue o rumo da sua partida.', icon: 'crown', tone: 'epico' }),
}

export function journeyAsk(w: World) {
  const a = w.journey.ask
  if (!a) return null
  const t = TITLES[a.k](a)
  return {
    ...t, id: `${a.k}-${a.w}-${a.swap ?? ''}`, kind: 'jornada' as const, ...(a.swap ? { name: 'Carga cheia', desc: `Você carrega ${J.carry} relíquias. Escolha qual sai para levar ${RELIC_MAP[a.swap.slice(2) as RelicId].name}.` } : {}),
    t: Math.max(0, w.wave.timer), dur: Math.max(w.wave.timer, prepFor(w, w.wave.plan.wave, !!w.wave.plan.boss) + w.journey.grace), bad: false, open: a.k === 'inicio',
    last: keeps(a) ? 'Sem resposta, fica guardada para a próxima pausa' : a.k === 'inicio' ? 'Vale se você não responder até a wave começar' : a.k === 'destino' ? 'Vale se a wave começar antes' : '',
    list: journeyChoices(w).map(c => ({ ...c, poor: !!c.cost && !w.canAfford(c.cost) })),
  }
}

export function journeyHud(w: World) {
  const s = w.journey
  const g = s.goal && GOAL_MAP[s.goal.id]
  return {
    on: journeyOn(w), carry: J.carry,
    relics: s.relics.map((r) => {
      const d = RELIC_MAP[r.id]
      const u = ruleOf(r.id)
      return {
        id: r.id, name: d.name, icon: d.icon, from: `${r.from}${r.w ? `, wave ${r.w}` : ''}`, ...relicText(d), on: condOn(w, r.id) && !(u.grow && !r.n && !u.base), now: u.grow ? modLine(Object.fromEntries(Object.entries(u.grow).map(([k, v]) => [k, v * r.n]))) || 'ainda nada' : '',
        bonds: w.bonds.filter(b => b.d.relic === r.id).map(b => ({ name: b.d.name, on: b.on, text: `${bondNeed(b.d)}${b.need > 1 ? ` (${Math.min(b.have, b.need)} de ${b.need})` : ''}: ${modLine(bondMods(b.d))}` })),
      }
    }),
    curse: s.curse && { name: CURSES[s.curse.id].name, icon: CURSES[s.curse.id].icon, text: curseText(w, s.curse.id, s.curse.k), prize: prizeText(w, CURSES[s.curse.id].prize), left: Math.max(1, s.curse.until - w.wave.n + (w.wave.phase === 'combate' ? 1 : 0)) },
    elite: !!s.elite,
    goal: g && { icon: g.icon, text: g.text, now: goalNow(w, s.goal!), need: g.need, left: Math.max(1, s.goal!.until - w.wave.n + (w.wave.phase === 'combate' ? 1 : 0)), prize: `+${at(J.goal.gold, w)} de ouro e +${need(w)} ${need(w) === 1 ? 'cristal' : 'cristais'}` },
    bet: s.bet && { gold: s.bet.gold, win: Math.round(s.bet.gold * J.lasting.seer.mul) },
    boons: w.era.boons.map(b => ({ name: BOONS[b.id].name, icon: BOONS[b.id].icon, text: boonText(b), left: b.until >= FOREVER ? 0 : Math.max(1, b.until - w.wave.n + (w.wave.phase === 'combate' ? 1 : 0)) })),
  }
}

/** Só o que ainda existe no catálogo volta do salvamento; ausente, a partida é antiga e segue sem escolha inicial. */
export function restoreJourney(s: Partial<JourneyState> | undefined): JourneyState {
  const j = { ...newJourney(), ...(s ?? { fresh: false }) }
  j.relics = j.relics.filter((r, i, l) => RELIC_MAP[r.id] && l.findIndex(q => q.id === r.id) === i).slice(0, J.carry)
  j.seen = j.seen.filter(i => RELIC_MAP[i])
  if (j.curse && !CURSES[j.curse.id]) j.curse = null
  if (j.goal && !GOAL_MAP[j.goal.id]) j.goal = null
  const known = (o: string) => { const [k, x] = o.split(':') as [string, string]; return k === 'r' ? !!RELIC_MAP[x as RelicId] : k === 'desafio' ? !!CURSES[x as CurseId] : k === 'historia' ? !!WORLD_EVENTS[x as WorldEventId] : true }
  const clean = (a: Ask): Ask => ({ ...a, opts: a.opts.filter(known), ...(a.swap && !known(a.swap) ? { swap: undefined } : {}) })
  j.ask = j.ask && clean(j.ask)
  j.due = j.due.map(clean)
  return j
}
