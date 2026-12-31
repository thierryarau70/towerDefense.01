import type { EnemyId, BossId, TroopId } from '../data/types'
import { Building, buildingMaxHp } from '../entities/Building'
import { ALLY, bumpId, FOE } from '../entities/Actor'
import { GRID } from './WorldMap'
import { makeBoss } from '../entities/Boss'
import { makeEnemy } from '../entities/Enemy'
import { UPGRADE_MAP } from '../data/upgrades'
import type { WavePlan } from '../data/waves'
import { World, type WorldOptions } from './World'
import { BALANCE } from '../data/balance'
import { applySoldierStats } from '../entities/Soldier'
import { clockAt, isNight } from '../data/daynight'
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
  soldiers: { d: TroopId; x: number; z: number; hp: number; l: number; xp: number }[]
  enemies: { d: string; b: boolean; x: number; z: number; hp: number; mx: number; e: boolean; c: number; hx: number; hz: number; w: number; sm: boolean; st?: boolean; lk?: string | null; fl?: boolean }[]
  buildings: { t: Building['type']; cx: number; cz: number; r: number; l: number; hp: number; b: number; g: boolean }[]
  wave: { n: number; phase: 'prep' | 'combate'; timer: number; plan: WavePlan; cursor: number; castleHpStart: number }
  pois: World['pois']
  cards: World['cards']
  synergies: string[]
  equipped: World['equipped']
  bag: World['bag']
  blessing: World['blessing']
  pendingLevels: number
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
}

const r2 = (v: number) => Math.round(v * 100) / 100

export function serialize(w: World): RunSnapshot {
  const h = w.hero
  return {
    v: SAVE_VERSION, savedAt: Date.now(), opts: { ...w.opts, loadout: undefined }, rng: w.rng.state, time: w.time, res: { ...w.res },
    hero: { x: r2(h.x), z: r2(h.z), hp: h.hp, alive: h.alive, level: h.level, xp: h.xp, mana: h.mana, energy: h.energy, cds: { ...h.cds }, respawnT: h.respawnT, respawnTotal: h.respawnTotal, deaths: h.deaths, secondCd: h.secondCd },
    soldiers: w.soldiers.filter(s => s.alive && !s.summoned).map(s => ({ d: s.def as TroopId, x: r2(s.x), z: r2(s.z), hp: r2(s.hp), l: s.level, xp: r2(s.xp) })),
    enemies: w.enemies.filter(e => e.alive).map(e => ({ d: e.def, b: !!e.boss, x: r2(e.x), z: r2(e.z), hp: r2(e.hp), mx: e.maxHp, e: e.elite, c: e.camp, hx: e.homeX, hz: e.homeZ, w: e.level, sm: e.summoned, st: e.stray, lk: e.look, fl: e.flee })),
    buildings: w.buildings.filter(b => b.alive).map(b => ({ t: b.type, cx: b.cx, cz: b.cz, r: b.turn, l: b.level, hp: r2(b.hp), b: r2(b.buildT), g: b.ring })),
    wave: { n: w.wave.n, phase: w.wave.phase, timer: w.wave.timer, plan: w.wave.plan, cursor: w.wave.cursor, castleHpStart: w.wave.castleHpStart },
    pois: w.pois.map(p => ({ ...p })), cards: { ...w.cards }, synergies: [...w.synergies], equipped: JSON.parse(JSON.stringify(w.equipped)), bag: JSON.parse(JSON.stringify(w.bag)),
    blessing: w.blessing ? { ...w.blessing } : null, pendingLevels: w.pendingLevels, choices: w.cardChoices?.map(c => c.id) ?? null,
    command: w.command, formation: w.formation, rally: { ...w.rally }, stats: { ...w.stats },
    ring: 2, grid: GRID, event: w.event ? { ...w.event } : null, eventT: w.eventT, lastEvent: w.lastEvent, builders: w.builders.length, autoRepair: w.autoRepair, earned: [...w.earned],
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
  w.night = isNight(clockAt(w.time))
  const h = w.hero
  h.level = s.hero.level
  const shift = (GRID - (s.grid ?? 100)) / 2
  for (const b of s.buildings) {
    const n = b.t === 'castelo' ? w.castle : new Building(b.t, b.cx + shift, b.cz + shift, b.r)
    if (n !== w.castle) w.map.clearFor(n.cx, n.cz, n.w, n.d)
    n.level = b.l
    n.ring = b.g
    w.addBuilding(n)
    n.buildT = b.b
    n.buildTotal = Math.max(1, n.def.buildTime)
    n.hp = Math.min(n.maxHp, b.hp)
  }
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
  w.castle.maxHp = buildingMaxHp('castelo', w.castle.level, w.mods.castleHpPct ?? 0)
  w.castle.hp = Math.min(w.castle.maxHp, c.hp)
  Object.assign(h, { xp: s.hero.xp, mana: s.hero.mana, energy: s.hero.energy, cds: { ...s.hero.cds }, respawnT: s.hero.respawnT, respawnTotal: s.hero.respawnTotal, deaths: s.hero.deaths, secondCd: s.hero.secondCd, alive: s.hero.alive })
  h.hp = Math.min(h.maxHp, s.hero.hp)
  // o vale antigo tinha outra mata: quem ficou dentro de uma árvore vai para o lado
  const spot = (x: number, z: number, team: number = ALLY) => shift ? w.nav.nearestFree(x, z, team) : { x, z }
  const hp = spot(s.hero.x, s.hero.z)
  h.setPos(hp.x, hp.z)
  for (const q of s.soldiers) {
    const p = spot(q.x, q.z)
    const u = w.addSoldier(q.d, p.x, p.z)
    u.level = q.l
    u.xp = q.xp
    applySoldierStats(u, w.army)
    u.hp = Math.min(u.maxHp, q.hp)
    u.spawnAnim = 0
  }
  for (const q of s.enemies) {
    const u = q.b ? makeBoss(q.d as BossId, q.w, w.map.def.enemyHp) : makeEnemy(q.d as EnemyId, q.w, w.map.def.enemyHp, q.e)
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
    if (u.flee) {
      u.speed = 6.2
      u.goldValue = 70 + s.wave.n * 18
      if (w.event) w.event.n = u.id
    }
    if (u.boss) u.boss.phase = u.hp / u.maxHp > 0.66 ? 1 : u.hp / u.maxHp > 0.33 ? 2 : 3
    w.enemies.push(u)
    bumpId(u.id)
  }
  Object.assign(w.wave, s.wave, { spawnT: 1, sinceSpawn: 0 })
  w.pendingLevels = s.pendingLevels
  w.cardChoices = s.choices?.map(i => UPGRADE_MAP[i]).filter(x => !!x) ?? null
  if (w.cardChoices && w.cardChoices.length === 0) w.cardChoices = null
  for (let i = 0; i < (s.builders ?? 0); i++) addBuilder(w)
  w.rng.state = s.rng
  w.events = []
  void BALANCE
  return w
}
