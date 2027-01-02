import type { EnemyId, BossId, TroopId } from '../data/types'
import { Building } from '../entities/Building'
import { ALLY, FOE } from '../entities/Actor'
import { GRID } from './WorldMap'
import { ascend, type BossCast, type BossMode, type BossState, grounded, poiseFor } from '../entities/Boss'
import type { Unit } from '../entities/Unit'
import { addTelegraph, phaseAt, type Telegraph } from '../systems/BossSystem'
import { BOSS_MODS, type BossModId } from '../data/bossMods'
import { BOSSES } from '../data/enemies'
import { UPGRADE_MAP } from '../data/upgrades'
import type { WavePlan } from '../data/waves'
import { World, type WorldOptions } from './World'
import { BALANCE } from '../data/balance'
import { SPECS } from '../data/specs'
import { EVO_MAP } from '../data/evolutions'
import { FORTS, REPAIR } from '../data/fortress'
import { BUILDINGS } from '../data/buildings'
import type { SoldierData } from '../data/army'
import { newFoe } from '../systems/ModeSystem'
import { newFury } from '../systems/FurySystem'
import { packReport, readReport } from '../systems/ReportSystem'
import { hpOf } from '../systems/FortressSystem'
import { restoreMark } from '../systems/EraSystem'
import { restoreJourney } from '../systems/JourneySystem'
import { restoreLand } from '../systems/TerritorySystem'
import { SQUADS } from '../systems/SquadSystem'
import { packSoldier, unpackSoldier } from '../systems/VeteranSystem'
import { isNight } from '../data/daynight'
import { addBuilder } from '../systems/BuilderSystem'
import { createCastleRing } from '../systems/ConstructionSystem'

export const SAVE_VERSION = 1

/** Fotografia da partida em JSON puro (vai para o IndexedDB). */
export interface RunSnapshot {
  v: number
  savedAt: number
  opts: WorldOptions
  rng: number
  time: number
  res: World['res']
  hero: { x: number; z: number; hp: number; alive: boolean; level: number; xp: number; mana: number; energy: number; cds: World['hero']['cds']; respawnT: number; respawnTotal: number; deaths: number; secondCd: number }
  soldiers: ({ d: TroopId; x: number; z: number; hp: number; l: number; xp: number } & Partial<SoldierData>)[]
  enemies: { d: string; b: boolean; x: number; z: number; hp: number; mx: number; e: boolean; c: number; hx: number; hz: number; w: number; sm: boolean; st?: boolean; lk?: string | null; tg?: number; sg?: number; fl?: boolean; mk?: Unit['mark']; sd?: number; sp?: number; pz?: Unit['prize']; bs?: BossSave }[]
  buildings: { t: Building['type']; cx: number; cz: number; r: number; l: number; hp: number; b: number; g: boolean; p?: Building['paid']; s?: number; cm?: boolean }[]
  wave: { n: number; phase: 'prep' | 'combate'; timer: number; plan: WavePlan; cursor: number; castleHpStart: number }
  pois: World['pois']
  cards: World['cards']
  synergies: string[]
  equipped: World['equipped']
  bag: World['bag']
  blessing: World['blessing']
  pendingLevels: number
  /** espólios de chefe por escolher, e o que estava na mesa */
  spoils?: BossId[]
  spoil?: BossId | null
  choices: string[] | null
  command: World['command']
  formation: World['formation']
  rally: World['rally']
  stats: World['stats']
  /** campos novos: ausentes em partidas salvas por versões antigas */
  ring?: number
  /** células por lado do mapa em que foi salva (100 antes do vale crescer) */
  grid?: number
  event?: World['event']
  eventT?: number
  lastEvent?: World['lastEvent']
  builders?: number
  autoRepair?: boolean
  earned?: string[]
  /** avisos de golpe no chão; `o` é a posição do dono em `enemies` */
  downed?: World['downed']
  ward?: World['ward']
  fallen?: World['fallen']
  memorial?: World['memorial']
  nextSid?: number
  morale?: number
  fury?: World['fury']
  squads?: World['squads']
  spec?: World['spec']
  specWait?: number
  evos?: string[]
  runes?: World['runes']
  autoSell?: number
  mats?: World['mats']
  uniques?: string[]
  land?: World['land']
  fort?: World['fort']
  era?: Partial<World['era']>
  /** relíquias, escolhas e objetivo da partida; ausente antes da novidade 26 */
  journey?: World['journey']
  queue?: World['queue']
  auto?: World['auto']
  repairFirst?: World['repairFirst']
  goals?: boolean[]
  sealed?: number
  slain?: Record<string, number>
  report?: World['report']
  /** cooperativo: os jogadores além do primeiro */
  seats?: SeatSave[]
  /** o primeiro jogador saiu de vez */
  gone?: boolean
  tele?: (Omit<Telegraph, 'id' | 'rev' | 'owner'> & { o: number })[]
}

/** O que é de cada jogador do cooperativo. */
export type SeatSave = Pick<RunSnapshot, 'hero' | 'res' | 'cards' | 'synergies' | 'equipped' | 'bag' | 'blessing' | 'pendingLevels' | 'spoils' | 'spoil' | 'choices' | 'command' | 'formation' | 'rally' | 'squads' | 'spec' | 'specWait' | 'evos' | 'runes' | 'autoSell' | 'mats' | 'uniques'>
  & { cls: WorldOptions['cls']; legacy: WorldOptions['legacy']; gone: boolean }

/** Luta contra o chefe no instante do salvamento: recarregar não repete golpe, fase nem aviso. */
interface BossSave {
  ph: number
  cd: number[]
  m: BossMode
  t: number
  tt: number
  c: BossCast | null
  l: number
  f: number
  g: number
  p: number
  pm: number
  ca: number
  br: number
  ct: number
  cT: number
  r: number
  w?: number
  /** nível do herói quando o chefe nasceu, só do 100 em diante; partida antiga não tem e segue sem a escalada */
  lv?: number
  md?: BossModId[]
  mt?: number
  /** barras de vida (ausente = uma) e quantas restam */
  bn?: number
  bk?: number
  /** partes do corpo: vida que resta */
  pt?: BossState['parts']
  st: number
  fz: number
  /** investida em andamento; `h` guarda quem já foi atingido: h (herói), s0 (soldado 0), b3 (construção 3) */
  d: { t: number; vx: number; vz: number; dmg: number; r: number; h: string[] } | null
}

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const r2 = (v: number) => Math.round(v * 100) / 100

const savedSoldiers = (w: World) => w.soldiers.filter(s => s.alive && !s.summoned)

function saveBoss(w: World, u: Unit): BossSave {
  const s = u.boss!
  const ref = new Map<number, string>(w.heroes.map((h, i) => [h.id, i ? `h${i}` : 'h']))
  savedSoldiers(w).forEach((x, i) => ref.set(x.id, `s${i}`))
  w.buildings.filter(b => b.alive).forEach((x, i) => ref.set(x.id, `b${i}`))
  const d = s.dash
  return {
    ph: s.phase, cd: s.cds.map(r2), m: s.mode, t: s.t, tt: s.total, c: s.cast ? { ...s.cast } : null, l: s.last, f: s.force, g: r2(s.gap), p: r2(s.poise), pm: r2(s.poiseMax),
    ca: r2(s.calm), br: s.breaks, ct: s.ctrl, cT: r2(s.ctrlT), r: r2(s.rageT), w: Math.max(0, r2(s.wardT)), md: s.mods.length ? [...s.mods] : undefined, mt: s.mods.length ? r2(s.modT) : undefined, bn: s.bars > 1 ? s.bars : undefined, bk: s.bars > 1 ? s.bar : undefined, pt: s.def.parts ? { ...s.parts } : undefined, lv: s.late.band ? s.level : undefined, st: Math.max(0, r2(u.stunT)), fz: Math.max(0, r2(u.freezeT)),
    d: d && { t: d.t, vx: d.vx, vz: d.vz, dmg: d.dmg, r: d.radius, h: [...d.hit].map(i => ref.get(i)).filter(x => !!x) as string[] },
  }
}

function loadBoss(w: World, u: Unit, b: BossSave | undefined) {
  const s = u.boss!
  if (b?.lv) ascend(u, b.lv)
  // partida salva antes da 2.0: só a vida é conhecida
  s.phase = phaseAt(s.def, u.hp / u.maxHp)
  s.poise = s.poiseMax = poiseFor(u, 0)
  if (!b) return
  s.phase = b.ph
  // golpes acrescentados numa versão nova começam com a recarga padrão
  s.cds = s.cds.map((c, i) => b.cd[i] ?? c)
  s.last = b.l
  s.force = b.f
  s.gap = b.g
  s.poise = b.p
  s.poiseMax = b.pm
  s.calm = b.ca
  s.breaks = b.br
  s.ctrl = b.ct
  s.ctrlT = b.cT
  s.rageT = b.r
  s.wardT = b.w ?? 0
  s.mods = (b.md ?? []).filter(m => m in BOSS_MODS)
  s.modT = b.mt ?? 0
  Object.assign(s.parts, b.pt)
  s.bars = Math.max(1, b.bn ?? 1)
  s.bar = b.bk ?? s.bars
  u.stunT = b.st
  u.freezeT = b.fz
  if (b.c && !s.def.abilities[b.c.i]) return
  s.mode = b.m
  s.t = b.t
  s.total = b.tt
  if (s.def.flying) u.flying = !grounded(s)
  s.cast = b.c ? { ...b.c } : null
  if (b.d) {
    const list = { s: w.soldiers, b: w.buildings, h: w.heroes }
    const hit = b.d.h.map(k => k === 'h' ? w.heroes[0]!.id : list[k[0] as 's' | 'b' | 'h']?.[+k.slice(1)]?.id ?? -1)
    s.dash = { t: b.d.t, vx: b.d.vx, vz: b.d.vz, dmg: b.d.dmg, radius: b.d.r, hit: new Set(hit) }
  }
}

const saveHero = (h: World['hero']): RunSnapshot['hero'] => ({ x: r2(h.x), z: r2(h.z), hp: h.hp, alive: h.alive, level: h.level, xp: h.xp, mana: h.mana, energy: h.energy, cds: { ...h.cds }, respawnT: h.respawnT, respawnTotal: h.respawnTotal, deaths: h.deaths, secondCd: h.secondCd })
const saveSeat = (w: World): SeatSave => copy({
  cls: w.opts.cls, legacy: w.opts.legacy, gone: w.seats[w.seat]!.gone, hero: saveHero(w.hero), res: w.res, cards: w.cards, synergies: [...w.synergies], equipped: w.equipped, bag: w.bag, blessing: w.blessing, pendingLevels: w.pendingLevels,
  spoils: w.spoils, spoil: w.spoil, choices: w.cardChoices?.map(c => c.id) ?? null, command: w.command, formation: w.formation, rally: w.rally, squads: w.squads, spec: w.spec, specWait: w.specWait, evos: w.evos, runes: w.runes, autoSell: w.autoSell, mats: w.mats, uniques: w.uniques,
})
const choicesOf = (l: string[] | null) => { const c = l?.map(i => UPGRADE_MAP[i]).filter(x => !!x); return c?.length ? c : null }
/** Monta o jogador em foco a partir do que foi salvo; vida e posição vêm depois de `recalc`. */
function loadSeat(w: World, s: SeatSave) {
  const { gone, cls: _c, legacy: _l, hero, synergies, choices, ...own } = copy(s)
  Object.assign(w, own)
  w.synergies = new Set(synergies)
  w.cardChoices = choicesOf(choices)
  w.seats[w.seat]!.gone = gone
  w.hero.level = hero.level
}

export function serialize(world: World): RunSnapshot {
  return world.as(0, () => snapshot(world))
}
function snapshot(w: World): RunSnapshot {
  const h = w.hero
  const foes = w.enemies.filter(e => e.alive)
  return {
    v: SAVE_VERSION, savedAt: Date.now(), opts: { ...w.opts, loadout: undefined }, rng: w.rng.state, time: w.time, res: { ...w.res },
    hero: saveHero(h),
    soldiers: savedSoldiers(w).map(s => ({ ...packSoldier(s), x: r2(s.x), z: r2(s.z), hp: r2(s.hp) })),
    enemies: foes.map(e => ({ d: e.def, b: !!e.boss, x: r2(e.x), z: r2(e.z), hp: r2(e.hp), mx: e.maxHp, e: e.elite, c: e.camp, hx: e.homeX, hz: e.homeZ, w: e.level, sm: e.summoned, st: e.stray, lk: e.look, fl: e.flee, ...(e.prize ? { pz: e.prize } : {}), ...(e.tough > 1 ? { tg: r2(e.tough), sg: r2(e.sting) } : {}), ...(e.mark ? { mk: e.mark, sd: e.side, sp: r2(e.castCd) } : {}), bs: e.boss ? saveBoss(w, e) : undefined })),
    buildings: w.buildings.filter(b => b.alive).map(b => ({ t: b.type, cx: b.cx, cz: b.cz, r: b.turn, l: b.level, hp: r2(b.hp), b: r2(b.buildT), g: b.ring, ...(b.buildT > 0 && b.paid ? { p: copy(b.paid) } : {}), ...(b.seat ? { s: b.seat } : {}), ...(b.common ? { cm: true } : {}) })),
    wave: { n: w.wave.n, phase: w.wave.phase, timer: w.wave.timer, plan: w.wave.plan, cursor: w.wave.cursor, castleHpStart: w.wave.castleHpStart },
    pois: w.pois.map(p => ({ ...p })), cards: { ...w.cards }, synergies: [...w.synergies], equipped: JSON.parse(JSON.stringify(w.equipped)), bag: JSON.parse(JSON.stringify(w.bag)),
    blessing: w.blessing ? { ...w.blessing } : null, pendingLevels: w.pendingLevels, ...(w.spoils.length ? { spoils: [...w.spoils] } : {}), ...(w.spoil ? { spoil: w.spoil } : {}), choices: w.cardChoices?.map(c => c.id) ?? null,
    command: w.command, formation: w.formation, rally: { ...w.rally }, stats: { ...w.stats },
    ring: 2, grid: GRID, event: w.event ? { ...w.event } : null, eventT: w.eventT, lastEvent: w.lastEvent, builders: w.builders.length, autoRepair: w.autoRepair, earned: [...w.earned],
    downed: copy(w.downed), ward: copy(w.ward), fallen: copy(w.fallen), memorial: copy(w.memorial), nextSid: w.nextSid, morale: r2(w.morale), fury: { ...w.fury, low: r2(w.fury.low), castle: r2(w.fury.castle) }, squads: copy(w.squads),
    spec: w.spec, specWait: w.specWait, ...(w.evos.length ? { evos: [...w.evos] } : {}), land: copy(w.land), era: copy(w.era), journey: copy(w.journey),
    fort: w.fort, queue: copy(w.queue), auto: { ...w.auto }, repairFirst: w.repairFirst,
    ...(w.goals.length ? { goals: Array.from(w.goals, g => !!g) } : {}), ...(w.sealed ? { sealed: w.sealed } : {}), slain: { ...w.slain }, report: packReport(w.report),
    runes: { ...w.runes }, autoSell: w.autoSell, mats: { ...w.mats }, uniques: [...w.uniques],
    ...(w.seats.length > 1 ? { gone: w.seats[0]!.gone, seats: w.seats.slice(1).map((_, i) => w.as(i + 1, () => saveSeat(w))) } : {}),
    tele: w.telegraphs.filter(t => t.owner?.alive).map(({ id: _i, rev: _r, owner, ...t }) => ({ ...t, x: r2(t.x), z: r2(t.z), dmg: r2(t.dmg), o: foes.indexOf(owner!) })),
  }
}

export function isSnapshot(s: unknown): s is RunSnapshot {
  const r = s as RunSnapshot
  return !!r && typeof r === 'object' && r.v === SAVE_VERSION && !!r.opts && !!r.hero && Array.isArray(r.buildings) && Array.isArray(r.soldiers) && Array.isArray(r.enemies) && !!r.wave?.plan
}

export function deserialize(s: RunSnapshot, maxActive?: number): World {
  const w = new World({ ...s.opts, maxActive: maxActive ?? s.opts.maxActive }, false)
  w.time = s.time
  w.res = { ...s.res }
  w.cards = { ...s.cards }
  w.synergies = new Set(s.synergies)
  w.equipped = s.equipped
  w.bag = s.bag
  w.blessing = s.blessing
  w.stats = { ...w.stats, ...s.stats }
  w.pois = w.pois.map(p => s.pois.find(q => q.id === p.id) ?? p)
  w.command = s.command
  w.formation = s.formation
  w.rally = s.rally
  w.wave.n = s.wave.n
  w.event = s.event ?? null
  w.eventT = s.eventT ?? 70
  w.lastEvent = s.lastEvent ?? null
  w.autoRepair = s.autoRepair ?? true
  w.earned = s.earned ?? []
  w.spec = s.spec && SPECS[s.spec] ? s.spec : null
  w.specWait = s.specWait ?? 0
  // só a sequência válida deste caminho
  for (const id of s.evos ?? []) if (EVO_MAP[id]?.spec === w.spec && EVO_MAP[id]!.tier === w.evos.length + 1) w.evos.push(id)
  w.goals = [...(s.goals ?? [])]
  w.sealed = s.sealed ?? 0
  w.slain = { ...s.slain }
  w.report = readReport(s.report)
  w.runes = { ...s.runes }
  w.autoSell = s.autoSell ?? 0
  w.mats = { ...s.mats }
  w.uniques = [...(s.uniques ?? [])]
  w.downed = s.downed ?? []
  w.ward = s.ward ?? []
  w.fallen = s.fallen ?? []
  w.memorial = s.memorial ?? []
  w.nextSid = s.nextSid ?? 1
  w.morale = s.morale ?? BALANCE.army.morale.rest
  w.fury = { ...newFury(), ...s.fury }
  if (s.squads?.length === SQUADS) w.squads = s.squads
  w.night = isNight(w.clock)
  w.fort = s.fort && FORTS[s.fort] ? s.fort : null
  w.era = { ...w.era, ...s.era }
  w.journey = restoreJourney(s.journey)
  w.auto = { ...w.auto, ...s.auto }
  if (s.repairFirst && REPAIR[s.repairFirst]) w.repairFirst = s.repairFirst
  const h = w.hero
  h.level = s.hero.level
  w.seats[0]!.gone = !!s.gone
  for (const q of s.seats ?? []) { const i = w.sit({ cls: q.cls, legacy: q.legacy }); w.as(i, () => loadSeat(w, q)) }
  const shift = (GRID - (s.grid ?? 100)) / 2
  w.queue = (s.queue ?? []).filter(q => q.k === 'nivel' || BUILDINGS[q.type]).map(q => ({ ...q, cx: q.cx + shift, cz: q.cz + shift }))
  for (const b of s.buildings) {
    const n = b.t === 'castelo' ? w.castle : new Building(b.t, b.cx + shift, b.cz + shift, b.r)
    if (n !== w.castle) w.map.clearFor(n.cx, n.cz, n.w, n.d)
    n.level = b.l
    n.ring = b.g
    n.seat = b.s ?? 0
    n.common = !!b.cm
    w.addBuilding(n)
    n.buildT = b.b
    n.paid = b.p ?? null
    n.buildTotal = Math.max(1, n.def.buildTime)
    n.hp = Math.min(n.maxHp, b.hp)
  }
  restoreLand(w, s.land)
  w.nav.rebuild(w.buildings, w.castle)
  if (s.ring !== 2) {
    // partida de antes da muralha expansível: refaz o anel no tamanho do nível atual
    createCastleRing(w)
    for (const b of w.buildings) if (b.ring && b.buildT > 0) b.buildT = 0
    w.nav.rebuild(w.buildings, w.castle)
  }
  w.recalc()
  // recalc altera a vida máxima do castelo; restaura o valor salvo
  const c = s.buildings.find(b => b.t === 'castelo')!
  w.castle.maxHp = hpOf(w, 'castelo', w.castle.level)
  w.castle.hp = Math.min(w.castle.maxHp, c.hp)
  const restore = (h: World['hero'], q: RunSnapshot['hero']) => {
    Object.assign(h, { xp: q.xp, mana: q.mana, energy: q.energy, cds: { ...q.cds }, respawnT: q.respawnT ?? Infinity, respawnTotal: q.respawnTotal, deaths: q.deaths, secondCd: q.secondCd, alive: q.alive })
    h.hp = Math.min(h.maxHp, q.hp)
  }
  restore(h, s.hero)
  s.seats?.forEach((q, i) => w.as(i + 1, () => { w.recalc(); restore(w.hero, q.hero); w.hero.setPos(q.hero.x, q.hero.z) }))
  // o vale antigo tinha outra mata: quem ficou dentro de uma árvore vai para o lado
  const spot = (x: number, z: number, team: number = ALLY) => shift ? w.nav.nearestFree(x, z, team) : { x, z }
  const hp = spot(s.hero.x, s.hero.z)
  h.setPos(hp.x, hp.z)
  for (const q of s.soldiers) {
    const p = spot(q.x, q.z)
    // partidas de antes da 2.0 não têm número nem história: começam do zero, sem perder nível
    const u = unpackSoldier(w, { w: 0, k: 0, b: 0, r: 0, ...q, i: q.i ?? w.nextSid++ }, p.x, p.z)
    u.hp = Math.min(u.maxHp, q.hp)
    u.spawnAnim = 0
  }
  for (const q of s.enemies) {
    const u = newFoe(w, q.d as BossId | EnemyId, q.w, q.b, q.e)
    const p = spot(q.x, q.z, FOE)
    u.setPos(p.x, p.z)
    u.maxHp = q.mx
    u.hp = q.hp
    u.camp = q.c
    u.homeX = q.hx
    u.homeZ = q.hz
    u.summoned = q.sm
    u.stray = !!q.st
    u.flee = !!q.fl
    u.look = q.lk ?? null
    u.prize = q.pz ?? null
    u.tough = q.tg ?? 1
    u.sting = q.sg ?? 1
    if (q.mk) restoreMark(u, q.mk, q.sd ?? -1, q.sp ?? 0)
    if (u.look && u.look in BOSSES) u.scale = BOSSES[u.look as BossId].scale
    if (u.flee) {
      u.speed = 6.2
      u.goldValue = 70 + w.level * 18
      if (w.event) w.event.n = u.id
    }
    if (u.boss) loadBoss(w, u, q.bs)
    w.enemies.push(u)
  }
  for (const { o, ...t } of s.tele ?? []) if (w.enemies[o]) addTelegraph(w, { ...t, owner: w.enemies[o] })
  Object.assign(w.wave, s.wave, { spawnT: 1, sinceSpawn: 0 })
  w.pendingLevels = s.pendingLevels
  w.spoils = (s.spoils ?? []).filter(b => b in BOSSES)
  w.spoil = s.spoil && s.spoil in BOSSES ? s.spoil : null
  w.cardChoices = choicesOf(s.choices)
  for (let i = 0; i < (s.builders ?? 0); i++) addBuilder(w)
  w.rng.state = s.rng
  w.events = []
  return w
}
