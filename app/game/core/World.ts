import { BALANCE } from '../data/balance'
import { BUILDINGS } from '../data/buildings'
import type { EquipSlot, Item } from '../data/equipment'
import { SETS, type SetId } from '../data/equipment'
import { LEGACY, legacyWorks } from '../data/legacy'
import { SPECS, type SpecId } from '../data/specs'
import { ASCENSION, EVO_MAP } from '../data/evolutions'
import { ascensions } from '../systems/EvolutionSystem'
import type { RuneId } from '../data/runes'
import { eachGear } from '../systems/ForgeSystem'
import { landOf } from '../data/biomes'
import { MAPS } from '../data/maps'
import type { Mats } from '../data/materials'
import { TROOPS } from '../data/troops'
import type { BossId, ClassId, Cost, EffectKey, ResourceKey, Resources, SkillSlot, StatKey, StatMods, TroopId } from '../data/types'
import { isSupreme, MASTERY, rankOf, spareOf, SUPREME, SYNERGIES, UPGRADE_MAP, type UpgradeDef } from '../data/upgrades'
import { type Actor, type IdCounter, useIds } from '../entities/Actor'
import { Building } from '../entities/Building'
import { Hero } from '../entities/Hero'
import { Projectile } from '../entities/Projectile'
import { applySoldierStats, makeSoldier } from '../entities/Soldier'
import type { Unit } from '../entities/Unit'
import { updateAI } from '../systems/AISystem'
import { updateBosses, type Telegraph, updateTelegraphs } from '../systems/BossSystem'
import { type DamageSource, updateProjectiles, updateStatus, updateZones, type Zone } from '../systems/CombatSystem'
import { createCastleRing, updateBuildings } from '../systems/ConstructionSystem'
import { type Pickup, updateEconomy, updatePickups } from '../systems/EconomySystem'
import { updateFormation, type FormationId } from '../systems/FormationSystem'
import { updateHero } from '../systems/HeroSystem'
import { updateBuilders } from '../systems/BuilderSystem'
import { updateDay } from '../systems/DaySystem'
import { updateWorldEvents, type WorldEventState } from '../systems/WorldEventSystem'
import type { Worker } from '../entities/Worker'
import type { WorldEventId } from '../data/worldEvents'
import type { FortId, QueueItem, RepairPriority } from '../data/fortress'
import { FORTS } from '../data/fortress'
import { fortMods, hpFor, hpOf, updateQueue } from '../systems/FortressSystem'
import { clockAt } from '../data/daynight'
import { initEra, updateEra, type EraState } from '../systems/EraSystem'
import { initLand, updateLand, type LandState } from '../systems/TerritorySystem'
import { moveUnits } from '../systems/MovementSystem'
import { Navigation } from '../systems/PathfindingSystem'
import { fortPop, initPois, type PoiState } from '../systems/PoiSystem'
import { newSquads, type SquadOrder } from '../systems/SquadSystem'
import { updateVeterans } from '../systems/VeteranSystem'
import type { MemorialEntry, SoldierData } from '../data/army'
import { initWaves, updateWaves, type WaveState } from '../systems/WaveSystem'
import type { GameEvent, SfxId } from './events'
import { rulesOf, type DiffId, type ModeId, type Rules } from '../data/modes'
import { modeBuildings, modeTroops, planNext, setupMode, updateMode, type EndCause } from '../systems/ModeSystem'
import { newFury, type Fury } from '../systems/FurySystem'
import { newReport, type Report, type SpendKey } from '../systems/ReportSystem'
import { journeyMods, newJourney, updateJourney, type BondState, type JourneyState } from '../systems/JourneySystem'
import { Rng } from './math'
import { SpatialHash } from './SpatialHash'
import { GRID, useMap, WorldMap } from './WorldMap'
import { popCap, popShare } from '../systems/CrewSystem'

export type CommandId = 'seguir' | 'castelo' | 'atacar' | 'manter' | 'recuar' | 'proteger' | 'ponto'

export interface WorldOptions {
  cls: ClassId
  map: string
  seed: number
  legacy: Record<string, number>
  loadout?: Partial<Record<EquipSlot, Item>>
  maxActive?: number
  /** ausentes: sobrevivência em Veterano */
  mode?: ModeId
  diff?: DiffId
  chapter?: number
  day?: number
  twists?: string[]
  /** semente do terreno; ausente nas partidas antigas e na campanha, que usam o desenho original do mapa */
  land?: number
  /** lado do mapa em metros; ausente, o tamanho de sempre */
  size?: number
}

/** Quem senta em um lugar do cooperativo. */
export type SeatOptions = Pick<WorldOptions, 'cls' | 'legacy' | 'loadout'>

/** O que é de cada jogador. Tudo o mais no `World` é do grupo. */
const SEAT = [
  'opts', 'hero', 'input', 'res', 'mods', 'effects', 'synergies', 'cards', 'setCounts', 'blessing', 'pendingLevels', 'cardChoices', 'spoils', 'spoil', 'runes', 'autoSell',
  'spec', 'specWait', 'evos', 'sanctT', 'rerolls', 'equipped', 'bag', 'mats', 'uniques', 'command', 'formation', 'rally', 'squads', 'army', 'sortie', 'sortieT', 'brokeT', 'bonds', 'journeySig',
] as const
export type Seat = Pick<World, typeof SEAT[number]> & {
  /** saiu de vez da partida */
  gone: boolean
}

export interface SimInput {
  /** direção de movimento no plano do mundo, |v| ≤ 1 */
  mx: number
  mz: number
  /** ponto mirado no mundo (mouse); null = mira automática */
  aim: { x: number; z: number } | null
  attack: boolean
  autoAttack: boolean
  dodge: boolean
  /** escudo erguido (guerreiro e paladino) */
  block: boolean
  skills: SkillSlot[]
}

export interface RunStats {
  kills: number; bosses: number; gold: number; built: number; recruited: number; cards: number; items: number; legendaryItems: number
  skills: number; camps: number; chests: number; perfectWaves: number; earlyWaves: number; damage: number; time: number; synergies: number
  nights: number; events: number; goblins: number; repaired: number; perfects: number; combos: number; promotions: number; losses: number; rescued: number
  /** inimigos presos devolvidos à estrada */
  unstuck?: number
}

const EMPTY_INPUT = (): SimInput => ({ mx: 0, mz: 0, aim: null, attack: false, autoAttack: false, dodge: false, block: false, skills: [] })

/** Estado completo da partida. Não depende de Three.js nem de Vue: roda igual no navegador e nos testes. */
export class World {
  opts: WorldOptions
  /** modo, dificuldade, capítulo e variações somados */
  readonly rules: Rules
  readonly map: WorldMap
  readonly nav: Navigation
  readonly rng: Rng
  readonly hash: SpatialHash
  input: SimInput = EMPTY_INPUT()
  /**
   * Jogadores da partida. Os campos de `SEAT` neste objeto são sempre os do assento em foco; os dos outros ficam guardados aqui.
   * Sozinho existe um assento só e nada troca de lugar.
   */
  seats: Seat[] = [{ gone: false } as Seat]
  seat = 0
  heroes: Hero[] = []
  /** os atributos dos outros assentos precisam ser refeitos */
  stale = false
  private syncing = false
  /** lado do mapa desta partida */
  readonly size: number
  events: GameEvent[] = []

  time = 0
  /** desligar o ciclo nos ajustes mantém a partida sempre de dia */
  dayCycle = true
  night = false
  strayT = 0
  dayT = 0
  event: WorldEventState | null = null
  eventT = 70
  /** o tutorial segura a horda e os eventos até terminar */
  hold = false
  lastEvent: WorldEventId | null = null
  builders: Worker[] = []
  autoRepair = true
  /** o que os construtores consertam primeiro */
  repairFirst: RepairPriority = 'perigo'
  /** rumo da fortaleza, escolhido no nível 10 do castelo */
  fort: FortId | null = null
  /** obras à espera de recursos: nada é cobrado até começarem */
  queue: QueueItem[] = []
  queueT = 0
  /** automações, desligadas por padrão */
  auto = { rebuild: false, walls: false }
  /** conquistas desbloqueadas nesta partida */
  earned: string[] = []
  /** atirador inimigo que parte do exército saiu para derrubar */
  sortie: Unit | null = null
  sortieT = 0
  /** evita repetir o aviso de falta de recursos */
  brokeT = 0
  over = false
  won = false
  cause: EndCause | null = null
  /** objetivos da campanha já cumpridos, fendas fechadas e relógios do modo */
  goals: boolean[] = []
  sealed = 0
  modeT = 0
  winT = 0
  /** abates por tipo de inimigo nesta partida */
  slain: Record<string, number> = {}
  /** números para o relatório do fim */
  report: Report = newReport()
  /** campo de testes: o herói e o castelo não perdem vida */
  godMode = false
  hero: Hero
  castle: Building
  soldiers: Unit[] = []
  enemies: Unit[] = []
  buildings: Building[] = []
  buildingById = new Map<number, Building>()
  projectiles: Projectile[] = []
  pickups: Pickup[] = []
  zones: Zone[] = []
  telegraphs: Telegraph[] = []
  fallen: { def: TroopId; level: number; t: number; s?: SoldierData; by?: string }[] = []
  /** feridos no chão, à espera de resgate */
  downed: { s: SoldierData; x: number; z: number; t: number; help: number; by: string }[] = []
  /** internados no hospital */
  ward: { s: SoldierData; t: number }[] = []
  memorial: MemorialEntry[] = []
  nextSid = 1
  morale: number = BALANCE.army.morale.rest
  fury: Fury = newFury()
  squads: SquadOrder[] = newSquads()
  auraT = 0
  wave: WaveState
  land: LandState
  era: EraState = initEra()
  /** relíquias, destinos, desafio e objetivo desta partida */
  journey: JourneyState = newJourney()
  /** sinergias das relíquias carregadas, recontadas a cada recálculo; condições em vigor e relógio (não são salvos) */
  bonds: BondState[] = []
  journeySig = ''
  journeyT = 0
  pois: PoiState[]

  res: Resources = { gold: 0, wood: 0, stone: 0, crystals: 0 }
  mods: Required<StatMods> = {} as Required<StatMods>
  effects: Partial<Record<EffectKey, number>> = {}
  readonly ids: IdCounter = { next: 1 }
  /** numeração de golpes no chão, áreas e coisas caídas */
  readonly serial: IdCounter = { next: 1 }
  /** medição: recebe cada dano aplicado (simulações e testes) */
  probe: ((a: Actor, v: number, src: DamageSource) => void) | null = null
  synergies = new Set<string>()
  cards: Record<string, number> = {}
  setCounts: Partial<Record<SetId, number>> = {}
  blessing: { id: 'furia' | 'vida' | 'vento'; t: number } | null = null
  pendingLevels = 0
  cardChoices: UpgradeDef[] | null = null
  /** chefes vencidos cujo espólio (uma carta rara ou melhor) ainda não foi escolhido, e o que está na mesa */
  spoils: BossId[] = []
  spoil: BossId | null = null
  /** runas soltas e raridade abaixo da qual o que cai é vendido na hora (0 desliga) */
  runes: Partial<Record<RuneId, number>> = {}
  autoSell = 0
  /** caminho escolhido e nível em que a oferta volta, se foi adiada */
  spec: SpecId | null = null
  specWait = 0
  /** evoluções do caminho, na ordem: avançada, mestre e lendária */
  evos: string[] = []
  /** segundos em que nenhum aliado perto do Protetor pode cair */
  sanctT = 0
  rerolls = 1
  /** reações elementais que ainda cabem neste passo */
  reactions = 0
  econT = 0

  equipped: Partial<Record<EquipSlot, Item>> = {}
  bag: Item[] = []
  /** materiais de chefes e peças únicas já entregues nesta partida */
  mats: Mats = {}
  uniques: string[] = []

  command: CommandId = 'seguir'
  formation: FormationId = 'linha'
  rally = { x: 0, z: 12 }
  army = { hp: 1, dmg: 1, armor: 0, speed: 1, regen: 0 }
  stats: RunStats = {
    kills: 0, bosses: 0, gold: 0, built: 0, recruited: 0, cards: 0, items: 0, legendaryItems: 0, skills: 0, camps: 0, chests: 0,
    perfectWaves: 0, earlyWaves: 0, damage: 0, time: 0, synergies: 0, nights: 0, events: 0, goblins: 0, repaired: 0, perfects: 0, combos: 0, promotions: 0, losses: 0, rescued: 0,
  }

  /** ações atrasadas curtas (não são salvas) */
  private delayed: { t: number; fn: () => void; seat: number }[] = []

  constructor(opts: WorldOptions, fresh = true) {
    useIds(this.ids)
    this.size = opts.size ?? BALANCE.map.size
    useMap(this.size)
    this.hash = new SpatialHash()
    this.opts = opts
    this.rules = rulesOf(opts)
    this.rng = new Rng(opts.seed)
    this.map = new WorldMap(landOf(MAPS[opts.map] ?? MAPS.esmeralda!, opts.land))
    this.nav = new Navigation(this.map)
    this.hero = new Hero(opts.cls)
    this.heroes.push(this.hero)
    this.castle = new Building('castelo', GRID / 2 - 3, GRID / 2 - 3, 0)
    this.pois = initPois(this.map)
    this.wave = initWaves(this)
    this.land = initLand(this)
    if (fresh) this.setupFresh()
  }

  /* ---------------------------------------------------------------- assentos */

  /** Antes de mexer na partida por fora do passo, quando o processo tem outras partidas: ids e tamanho do mapa voltam a ser os desta. */
  bind() {
    useIds(this.ids)
    useMap(this.size)
  }

  /** Põe o jogador `i` em foco: `hero`, `res`, `cards` e o resto do que é dele. */
  focus(i: number) {
    if (i === this.seat || !this.seats[i]) return
    const out = this.seats[this.seat] as unknown as Record<string, unknown>
    const into = this.seats[i] as unknown as Record<string, unknown>
    const me = this as unknown as Record<string, unknown>
    for (let k = 0; k < SEAT.length; k++) {
      const key = SEAT[k]!
      out[key] = me[key]
      me[key] = into[key]
    }
    this.seat = i
    this.nav.use(i)
  }

  /** Roda `fn` com o jogador `i` em foco e devolve o foco a quem estava. */
  as<T>(i: number, fn: () => T): T {
    const was = this.seat
    if (!this.seats[i]) return fn()
    this.focus(i)
    this.own++
    try { return fn() } finally { this.own--; this.focus(was) }
  }

  /** Uma vez para cada jogador em campo: prêmio do grupo, cura geral, relógios de cada um. */
  each(fn: () => void) {
    if (this.seats.length < 2) return fn()
    for (let i = 0; i < this.seats.length; i++) if (!this.seats[i]!.gone) this.as(i, fn)
  }

  /** Soldados do jogador em foco. */
  get mine() {
    return this.seats.length < 2 ? this.soldiers : this.soldiers.filter(s => s.seat === this.seat)
  }

  /** Bônus de exército do dono deste soldado. */
  armyOf(s: Unit) { return s.seat === this.seat ? this.army : (this.seats[s.seat]?.army ?? this.army) }

  /** O maior valor entre os jogadores: para o que é do grupo, como o castelo, e melhora com a carta de qualquer um. */
  most(of: () => number) {
    if (this.seats.length < 2) return of()
    let v = -Infinity
    this.each(() => { v = Math.max(v, of()) })
    return v
  }

  /** O jogador em foco manda nesta construção? Castelo e muralha são de todos. */
  owns(b: Building) {
    return this.seats.length < 2 || b === this.castle || b.ring || b.common || b.seat === this.seat
  }

  /** Acrescenta um lugar vazio, sem reserva nem tropa. */
  sit(o: SeatOptions): number {
    const i = this.seats.length
    const h = new Hero(o.cls)
    h.seat = i
    this.heroes.push(h)
    this.seats.push({
      gone: false, opts: { ...this.opts, ...o, loadout: o.loadout }, hero: h, input: EMPTY_INPUT(), res: { gold: 0, wood: 0, stone: 0, crystals: 0 }, mods: {} as Required<StatMods>, effects: {}, synergies: new Set(), cards: {}, setCounts: {},
      blessing: null, pendingLevels: 0, cardChoices: null, spoils: [], spoil: null, runes: {}, autoSell: 0, spec: null, specWait: 0, evos: [], sanctT: 0, rerolls: 1, equipped: {}, bag: [], mats: {}, uniques: [],
      command: 'seguir', formation: 'linha', rally: { x: 0, z: 12 }, squads: newSquads(), army: { hp: 1, dmg: 1, armor: 0, speed: 1, regen: 0 }, sortie: null, sortieT: 0, brokeT: 0, bonds: [], journeySig: '',
    })
    return i
  }

  /** Mais um herói em campo, com a própria bolsa, cartas e tropa. Devolve o assento. */
  addSeat(o: SeatOptions): number {
    this.bind()
    const was = this.seat
    const i = this.sit(o)
    const h = this.heroes[i]!
    this.focus(i)
    const n = this.endow()
    // quem chega no meio começa perto do nível do grupo, com as cartas por escolher
    const lv = Math.max(1, Math.round(this.heroes.reduce((a, q, k) => a + (k < i && !this.seats[k]!.gone ? q.level : 0), 0) / Math.max(1, this.seats.filter((q, k) => k < i && !q.gone).length)) - 1)
    if (lv > 1) { h.level = lv; this.pendingLevels = lv - 1 }
    this.recalc()
    if (this.nav.dirty) this.nav.rebuild(this.buildings, this.castle)
    const p = this.nav.nearestFree(this.castle.x + [0, 5, -5, 9][i % 4]!, this.castle.z + 12 + (i % 2) * 2, 0)
    h.setPos(p.x, p.z)
    h.hp = h.maxHp
    h.mana = h.stats.mana
    for (let k = 0; k < n; k++) this.addSoldier(k % 3 === 2 ? 'arqueiro' : 'recruta', h.x - 2 + k * 2, h.z + 3, this.time > 0 ? this.recruitLevel() : 1)
    this.focus(was)
    this.stale = true
    // a horda da próxima wave já conta com quem chegou
    if (this.wave.phase === 'prep') this.wave.plan = planNext(this, this.wave.n + 1, this.wave.n === 0)
    return i
  }

  /** Reserva inicial, legado e equipamento do jogador em foco. Devolve quantos soldados o acompanham. */
  private endow() {
    const s = BALANCE.start
    this.res = { gold: s.gold, wood: s.wood, stone: s.stone, crystals: s.crystals }
    let soldiers: number = s.soldiers
    for (const n of LEGACY) {
      const l = this.opts.legacy[n.id] ?? 0
      if (!l || !n.start) continue
      this.res.gold += (n.start.gold ?? 0) * l
      this.res.wood += (n.start.wood ?? 0) * l
      this.res.stone += (n.start.stone ?? 0) * l
      this.res.crystals += (n.start.crystals ?? 0) * l
      soldiers += (n.start.soldiers ?? 0) * l
    }
    this.equipped = { ...(this.opts.loadout ?? {}) }
    return soldiers
  }

  private setupFresh() {
    const soldiers = this.endow()
    this.addBuilding(this.castle)
    createCastleRing(this)
    this.addBuilding(new Building('torre_arqueiros', GRID / 2 + 3, GRID / 2 - 7, 0))
    setupMode(this)
    if (this.castle.level > 1) {
      // o anel maior só ocupa o que está livre
      this.nav.rebuild(this.buildings, this.castle)
      createCastleRing(this)
    }
    modeBuildings(this)
    for (const b of this.buildings) b.buildT = 0
    this.recalc()
    this.castle.hp = this.castle.maxHp
    this.hero.setPos(0, 12)
    this.hero.hp = this.hero.maxHp
    this.hero.mana = this.hero.stats.mana
    if (!this.rules.mode.noArmy) {
      for (let i = 0; i < soldiers; i++) this.addSoldier(i % 3 === 2 ? 'arqueiro' : 'recruta', -2 + i * 2, 15)
      modeTroops(this).forEach((id, i) => this.addSoldier(id, -6 + (i % 7) * 2, 17 + Math.floor(i / 7) * 2, this.recruitLevel()))
    }
    this.nav.rebuild(this.buildings, this.castle)
  }

  /* ---------------------------------------------------------------- utilidades */

  /** quantos blocos "de um jogador só" estão abertos agora */
  private own = 0

  emit(e: GameEvent) {
    // aviso pessoal vai só para quem é dele; o do grupo, para todos
    if (this.own && this.seats.length > 1) e.seat = this.seat
    if (this.events.length < 900) this.events.push(e)
  }

  sfx(id: SfxId, x?: number, z?: number) {
    this.emit({ t: 'sfx', id, x, z })
  }

  notice(text: string, tone: 'info' | 'bom' | 'ruim' | 'epico' = 'info', icon?: string) {
    this.emit({ t: 'notice', text, tone, icon })
  }

  after(t: number, fn: () => void) {
    this.delayed.push({ t, fn, seat: this.seat })
  }

  /** Golpes combinados para daqui a instantes ainda por acontecer. Não cabem num retrato da partida. */
  get waiting() { return this.delayed.length }
  dropDelayed() { this.delayed = [] }

  effect(k: EffectKey) {
    return this.effects[k] ?? 0
  }

  addBuilding(b: Building) {
    b.maxHp = hpFor(this, b)
    b.hp = b.maxHp
    b.armor = b.type === 'castelo' ? BALANCE.castle.armor(b.level) : b.def.armor + (b.level - 1) * 4
    this.buildings.push(b)
    this.buildingById.set(b.id, b)
    this.nav.dirty = true
  }

  removeBuilding(b: Building) {
    b.alive = false
    this.buildings = this.buildings.filter(x => x !== b)
    this.buildingById.delete(b.id)
    this.nav.dirty = true
  }

  addSoldier(id: TroopId, x: number, z: number, level = 1, sid = 0): Unit {
    const u = makeSoldier(id, this.army)
    u.sid = sid || this.nextSid++
    u.seat = this.seat
    if (level > 1) {
      u.level = level
      applySoldierStats(u, this.army)
      u.hp = u.maxHp
    }
    const p = this.nav.dirty ? { x, z } : this.nav.nearestFree(x, z, 0)
    u.setPos(p.x + this.rng.range(-0.3, 0.3), p.z + this.rng.range(-0.3, 0.3))
    u.rot = u.prot = this.hero.heading
    u.spawnAnim = 1
    this.soldiers.push(u)
    return u
  }

  bestLevel(type: string) {
    let l = 0
    for (const b of this.buildings) if (b.type === type && b.ready && b.level > l) l = b.level
    return l
  }

  sumLevels(type: string) {
    let l = 0
    for (const b of this.buildings) if (b.type === type && b.ready) l += b.level
    return l
  }

  /** guarnição do castelo, de 0 a 1, e instante em que aceita outro conserto pago (PhalanxSystem) */
  garrison = 1
  mendAt = 0

  get popUsed() {
    let n = 0
    const k = this.seat
    for (const s of this.soldiers) if (!s.summoned && s.seat === k) n += TROOPS[s.def as TroopId].pop
    // feridos e internados guardam a vaga: voltam sem estourar o limite
    for (const q of this.downed) if ((q.s.o ?? 0) === k) n += TROOPS[q.s.d].pop
    for (const q of this.ward) if ((q.s.o ?? 0) === k) n += TROOPS[q.s.d].pop
    return n
  }

  /** Força da horda: é a wave, menos nos modos que aceleram ou começam adiantados. */
  get level() { return this.rules.level(this.wave.n) }

  get popMax() {
    if (this.rules.mode.noArmy) return 0
    const base = BALANCE.castle.pop(this.castle.level) + this.sumLevels('quartel') * 3 + this.sumLevels('fazenda') * 2 + this.sumLevels('quartel_elite') * BALANCE.fortress.elitePop + fortPop(this)
    const cap = Math.round(base * popShare(this)) + this.hero.def.base.leadership + Math.floor(this.hero.level / 4) + Math.round(this.mods.leadership ?? 0)
    return Math.min(popCap(this), cap)
  }

  canAfford(c: Cost) {
    return (Object.keys(c) as ResourceKey[]).every(k => this.res[k] >= (c[k] ?? 0))
  }

  pay(c: Cost, on: SpendKey = 'outros') {
    for (const k of Object.keys(c) as ResourceKey[]) {
      this.res[k] -= c[k] ?? 0
      this.report.spent[on] += (c[k] ?? 0) * (k === 'crystals' ? 25 : 1)
    }
  }

  gain(c: Cost, mul = 1) {
    for (const k of Object.keys(c) as ResourceKey[]) {
      let v = (c[k] ?? 0) * mul * this.rules.gain
      if (k === 'gold') {
        v *= 1 + (this.mods.goldPct ?? 0) / 100
        this.stats.gold += v
      }
      this.report.got[k] += v
      this.res[k] += v
    }
  }

  get clock() {
    return this.rules.night ? 0.75 : this.dayCycle ? clockAt(this.time, this.map.def.land.night) : 0.3
  }

  /** Treinamento de guerra: o exército aprende com cada wave e acompanha a força do inimigo. */
  training() {
    const n = Math.max(1, this.level)
    return { dmg: Math.pow(BALANCE.waves.hpScale(n), BALANCE.army.trainDmg), hp: Math.pow(BALANCE.waves.dmgScale(n), BALANCE.army.trainHp) }
  }

  /** Nível de quem se alista hoje: ninguém chega verde a uma guerra avançada. */
  recruitLevel() {
    const list = this.mine.filter(s => s.alive && !s.summoned)
    const avg = list.length ? list.reduce((a, s) => a + s.level, 0) / list.length : 1
    return Math.min(BALANCE.army.maxLevel, Math.floor(this.bestLevel('academia') * BALANCE.fortress.academyLevel) + Math.max(1 + Math.floor(Math.max(0, this.bestLevel('quartel') - 1) / 2), Math.floor(avg) - 1, 1 + Math.floor(this.level / 5)))
  }

  /** Recalcula todos os atributos derivados (cartas, itens, legado, construções, bênçãos). */
  recalc() {
    // o que muda para um quase sempre muda para todos (obra, bênção, castelo): os outros são refeitos no próximo passo
    if (this.seats.length > 1 && !this.syncing) this.stale = true
    const m = {} as Required<StatMods>
    const add = (mods: StatMods | undefined, k = 1) => {
      if (!mods) return
      for (const key of Object.keys(mods) as StatKey[]) m[key] = (m[key] ?? 0) + mods[key]! * k
    }
    this.effects = {}
    const eff = (e: EffectKey | undefined, n = 1) => {
      if (e) this.effects[e] = (this.effects[e] ?? 0) + n
    }
    for (const n of LEGACY) {
      const l = this.opts.legacy[n.id] ?? 0
      if (!l || !legacyWorks(n, this.hero.cls)) continue
      add(n.mods, l)
      eff(n.effect, l)
    }
    add(this.hero.def.passiveMods)
    for (const id in this.cards) {
      const c = UPGRADE_MAP[id]
      if (!c) continue
      const n = this.cards[id]!
      const sup = isSupreme(c, n)
      add(c.mods, Math.min(n, c.max))
      eff(c.effect, rankOf(c, n))
      add(MASTERY.mods, spareOf(c, n))
      if (!sup) continue
      // a Aprimorada reforça o que a carta dá, não o que ela cobra
      for (const key of Object.keys(c.mods ?? {}) as StatKey[]) if (c.mods![key]! > 0) m[key] += c.mods![key]! * Math.min(n, c.max) * (SUPREME.mult - 1)
      add(SUPREME.mods)
    }
    this.setCounts = eachGear(this.equipped, add, eff)
    if (this.spec) {
      const d = SPECS[this.spec]
      add(d.mods)
      add(d.gear.mods, this.setCounts[d.gear.set] ?? 0)
      for (const id of this.evos) {
        add(EVO_MAP[id]!.mods)
        eff(EVO_MAP[id]!.effect)
      }
      add(ASCENSION.mods, ascensions(this))
    }
    const forge = this.bestLevel('ferreiro')
    add({ armyDmgPct: forge * 6, armyArmor: forge * 2 })
    const stable = this.bestLevel('estabulo')
    add({ movePct: stable * 4, armySpeedPct: stable * 4 })
    add({ goldPct: this.bestLevel('mercado') * 8 })
    add({ manaRegen: this.bestLevel('templo') * 1.5 })
    fortMods(this, add)
    for (const b of this.era.boons) add(b.mods)
    for (const b of this.rules.bonus) add(b)
    journeyMods(this, add)
    if (this.blessing?.id === 'furia') add({ dmgPct: 30, armyDmgPct: 30 })
    if (this.blessing?.id === 'vida') add({ regen: 8, armyRegen: 5 })
    if (this.blessing?.id === 'vento') add({ movePct: 20, atkSpeedPct: 20, armySpeedPct: 20 })
    this.mods = m
    for (const s of SYNERGIES) {
      const on = !!this.cards[s.needs[0]] && !!this.cards[s.needs[1]]
      if (on && !this.synergies.has(s.id)) {
        this.synergies.add(s.id)
        this.stats.synergies++
        this.notice(`Combinação: ${s.name}`, 'epico', s.icon)
      }
    }

    const h = this.hero
    const b = h.def.base
    const g = h.def.growth
    const L = h.level - 1
    const v = (k: StatKey) => m[k] ?? 0
    const ratio = h.maxHp > 1 ? h.hp / h.maxHp : 1
    h.maxHp = Math.round((b.hp + g.hp * L + v('hp')) * (1 + v('hpPct') / 100))
    h.hp = Math.min(h.maxHp, h.maxHp * ratio)
    h.armor = b.armor + g.armor * L + v('armor')
    h.stats = {
      dmg: (b.dmg + g.dmg * L + v('dmg')) * (1 + v('dmgPct') / 100),
      armor: h.armor,
      speed: b.speed * (1 + Math.min(80, v('movePct')) / 100),
      interval: b.interval / (1 + v('atkSpeedPct') / 100),
      range: b.range + v('range'),
      crit: Math.min(0.9, b.crit + v('crit') / 100),
      critDmg: BALANCE.combat.critDmgBase + v('critDmg') / 100,
      regen: b.regen + g.regen * L + v('regen'),
      lifesteal: Math.min(BALANCE.combat.maxLifesteal, v('lifesteal') / 100),
      mana: b.mana + g.mana * L + v('mana'),
      manaRegen: b.manaRegen + v('manaRegen'),
      cdr: Math.min(BALANCE.combat.maxCdr, v('cdr') / 100),
      skill: 1 + v('skillPct') / 100,
      pickup: BALANCE.hero.pickupRadius + v('pickup'),
    }
    const barracks = Math.max(1, this.bestLevel('quartel'))
    const base = (1 + 0.1 * (Math.min(barracks, 6) - 1) + 0.04 * Math.max(0, barracks - 6)) * (1 + 0.08 * (this.castle.level - 1))
    const train = this.training()
    this.army = {
      hp: base * train.hp * (1 + v('armyHpPct') / 100),
      dmg: base * train.dmg * (1 + v('armyDmgPct') / 100),
      armor: v('armyArmor'),
      speed: 1 + v('armySpeedPct') / 100,
      regen: v('armyRegen'),
    }
    for (const s of this.soldiers) if (s.seat === this.seat) applySoldierStats(s, this.army)
    const cm = hpOf(this, 'castelo', this.castle.level)
    if (cm !== this.castle.maxHp) {
      this.castle.hp = Math.min(cm, (this.castle.hp / this.castle.maxHp) * cm)
      this.castle.maxHp = cm
    }
  }

  freeProjectile(): Projectile {
    for (const p of this.projectiles) {
      if (!p.active) {
        p.hit.clear()
        p.target = p.source = null
        p.pierce = p.splash = p.arc = 0
        p.crit = p.hero = p.tower = p.keep = p.skill = p.steam = false
        p.effect = null
        p.effectPower = p.siege = p.size = 1
        p.t = 0
        p.life = 3
        p.seat = this.seat
        return p
      }
    }
    const p = new Projectile()
    p.seat = this.seat
    this.projectiles.push(p)
    return p
  }

  /** Refaz os atributos de quem ficou para trás quando algo do grupo mudou. */
  private sync() {
    this.stale = false
    this.syncing = true
    this.each(() => this.recalc())
    this.syncing = false
  }

  /** Avança a simulação em passo fixo. */
  step(dt: number = BALANCE.tick) {
    this.bind()
    if (this.over) return
    if (this.seats.length > 1) {
      // o que é do grupo roda com o primeiro jogador em campo em foco
      this.focus(Math.max(0, this.seats.findIndex(s => !s.gone)))
      if (this.stale) this.sync()
    }
    this.time += dt
    this.stats.time += dt
    if (this.nav.dirty) this.nav.rebuild(this.buildings, this.castle)

    for (const h of this.heroes) {
      h.px = h.x
      h.pz = h.z
      h.prot = h.rot
      h.pwalk = h.walk
      h.pmove = h.move
      h.patk = h.attackAnim
    }
    for (const list of [this.soldiers, this.enemies]) for (const u of list) { u.px = u.x; u.pz = u.z; u.prot = u.rot; u.pwalk = u.walk; u.pmove = u.move; u.patk = u.attackAnim }
    for (const p of this.projectiles) if (p.active) { p.px = p.x; p.py = p.y; p.pz = p.z }

    this.hash.clear()
    for (const h of this.heroes) if (h.alive) this.hash.insert(h)
    for (const u of this.soldiers) if (u.alive) this.hash.insert(u)
    for (const u of this.enemies) if (u.alive) this.hash.insert(u)

    if (this.delayed.length) {
      const list = this.delayed
      this.delayed = []
      for (const d of list) {
        d.t -= dt
        if (d.t <= 0) this.as(d.seat, d.fn)
        else this.delayed.push(d)
      }
    }
    this.each(() => {
      if (this.blessing && (this.blessing.t -= dt) <= 0) {
        this.blessing = null
        this.recalc()
      }
      this.brokeT -= dt
    })

    this.reactions = BALANCE.combat.reactCap
    updateDay(this, dt)
    updateWaves(this, dt)
    updateJourney(this, dt)
    updateWorldEvents(this, dt)
    updateLand(this, dt)
    updateEra(this, dt)
    this.each(() => {
      updateHero(this, dt)
      this.nav.updateHero(this.hero.x, this.hero.z, dt)
      updateFormation(this, dt)
    })
    updateAI(this, dt)
    updateBosses(this, dt)
    moveUnits(this, dt)
    updateQueue(this, dt)
    updateBuildings(this, dt)
    updateBuilders(this, dt)
    updateProjectiles(this, dt)
    updateZones(this, dt)
    updateTelegraphs(this, dt)
    updateStatus(this, dt)
    updatePickups(this, dt)
    updateEconomy(this, dt)

    if (this.soldiers.some(s => !s.alive)) this.soldiers = this.soldiers.filter(s => s.alive)
    if (this.enemies.some(s => !s.alive)) this.enemies = this.enemies.filter(s => s.alive)
    updateVeterans(this, dt)
    updateMode(this, dt)
    this.each(() => {
      this.input.skills.length = 0
      this.input.dodge = false
    })
  }

  /** Alvos aliados não móveis perto de um ponto. */
  nearestBuilding(x: number, z: number, r: number, filter?: (b: Building) => boolean): Building | null {
    let best: Building | null = null
    let bd = r
    for (const b of this.buildings) {
      if (!b.alive || (filter && !filter(b))) continue
      const dx = Math.max(0, Math.abs(x - b.x) - b.hw)
      const dz = Math.max(0, Math.abs(z - b.z) - b.hd)
      const d = Math.sqrt(dx * dx + dz * dz)
      if (d < bd) {
        bd = d
        best = b
      }
    }
    return best
  }

  isSpawnable(id: TroopId) {
    return !!TROOPS[id]
  }

  buildingName(b: Building) {
    if (b.type === 'castelo') {
      if (this.fort) return FORTS[this.fort].name
      const n = BALANCE.castle.names
      return n[Math.min(b.level, n.length) - 1]!
    }
    return BUILDINGS[b.type].name
  }
}

export type { Actor }
