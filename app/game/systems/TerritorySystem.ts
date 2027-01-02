import type { Hero } from '../entities/Hero'
import { heroNear, maxFoes } from './CrewSystem'
import type { World } from '../core/World'
import { cellIndex, toCell } from '../core/WorldMap'
import { BALANCE } from '../data/balance'
import { NIGHT } from '../data/daynight'
import type { EnemyId } from '../data/types'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { Building } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { addTelegraph } from './BossSystem'
import { eraSpeed } from './EraSystem'
import { addZone, damage, heal, kill } from './CombatSystem'
import { spawnPickup } from './EconomySystem'
import { giveItem } from './LootSystem'
import { sealTear, tearStep } from './RiftSystem'
import { spawnFoe } from './WaveSystem'

const L = BALANCE.land

/** Mancha no chão: fogo na mata ou fenda do abismo. */
export interface LandSpot { kind: 'fogo' | 'fenda'; x: number; z: number; r: number; t: number; seal: number; out?: number; cd?: number }
/** Estado do território. Tudo entra no salvamento. */
export interface LandState {
  /** segundos até a fase virar */
  t: number
  on: boolean
  /** variação da fase sorteada (emboscada: lobos, fogo ou sapadores) ou ângulo do vento */
  v: number
  tick: number
  /** ponte derrubada (-1: nenhuma) */
  down: number
  spots: LandSpot[]
  /** travessias: aberta, peso acumulado e segundos até reabrir */
  cross: { on: boolean; load: number; t: number }[]
  /** árvores sólidas queimadas */
  ash: number[]
}

export function initLand(w: World): LandState {
  const d = w.map.def.land
  const open = d.id === 'gelo'
  for (const c of w.map.crossings) w.map.setCrossing(c, open)
  return { t: d.phase.first, on: false, v: 0, tick: 0, down: -1, spots: [], cross: w.map.crossings.map(() => ({ on: open, load: 0, t: 0 })), ash: [] }
}

/** Refaz o terreno a partir de um estado salvo. */
export function restoreLand(w: World, s: LandState | undefined) {
  if (!s) return
  const n = w.map.crossings.length
  w.land = { ...s, spots: s.spots.map(q => ({ ...q })), ash: [...s.ash], cross: w.map.crossings.map((_, i) => ({ ...(s.cross[i] ?? { on: false, load: 0, t: 0 }) })) }
  for (let i = 0; i < n; i++) w.map.setCrossing(w.map.crossings[i]!, w.land.cross[i]!.on)
  if (s.down >= 0 && !w.map.setBridge(s.down, true)) w.land.down = -1
  for (const i of s.ash) fell(w, i)
  w.nav.dirty = true
}

const LIGHT = new Set(['castelo', 'torre_fogo', 'torre_draconica', 'posto', 'braseiro'])
/** Calor e luz: perto do castelo, de um braseiro, de uma torre de fogo ou de uma fogueira acesa. */
export function warm(w: World, x: number, z: number) {
  if (Math.hypot(x - w.castle.x, z - w.castle.z) < L.hearth) return true
  for (const b of w.buildings) if (b !== w.castle && b.ready && LIGHT.has(b.type) && Math.hypot(b.x - x, b.z - z) < (b.type === 'braseiro' ? NIGHT.brazier(b.level) : L.fire)) return true
  return w.map.pois.some(p => (p.kind === 'fogueira' || p.kind === 'oasis') && Math.hypot(p.x - x, p.z - z) < L.fire && (p.kind === 'oasis' || w.pois.some(s => s.id === p.id && s.claimed)))
}

/** Multiplicador do alcance de torres e atiradores. */
export function landRange(w: World, b: Building | null) {
  if (!w.land.on) return 1
  const id = w.map.def.land.id
  if (id === 'deserto') return L.sandSight
  if (id === 'ceu') return b ? L.windSight : 1
  if (id === 'gelo' && b && !warm(w, b.x, b.z)) return L.snowSight
  return 1
}

/** Multiplicador da velocidade de quem anda no chão (ou voa, no caso do vento). */
export function landSpeed(w: World, a: Actor) {
  const d = w.map.def.land
  let k = eraSpeed(a)
  if (w.map.shallow && !(a as Unit).flying && w.map.bed[cellIndex(toCell(a.x), toCell(a.z))]) k = a.team === FOE ? L.mudFoe : L.mud
  if (!w.land.on) return k
  if (d.id === 'gelo') return k * L.snowSpeed
  if (d.id === 'ceu' && a.team === ALLY) return k * L.windSpeed
  return k
}

/** Energia do herói: o sol do deserto cansa. */
export const landEnergy = (w: World) => (w.map.def.land.id === 'deserto' && !w.night && !warm(w, w.hero.x, w.hero.z) ? L.sunEnergy : 1)

/** Na lua cheia, inimigos no escuro só aparecem de perto. */
function moonHidden(w: World, u: Unit) {
  if (!w.land.on || w.map.def.land.id !== 'lua' || u.boss || u.team !== FOE) return false
  return !warm(w, u.x, u.z) && !w.hash.nearest(u.x, u.z, L.moonSight, ALLY)
}

export function updateLand(w: World, dt: number) {
  const s = w.land
  const d = w.map.def.land
  if (w.hold) return
  s.t -= dt
  s.tick -= dt
  const wait = !s.on && d.phase.night && !w.night
  if (s.t <= 0 && !wait) {
    s.on = !s.on
    s.t = s.on ? d.phase.dur : w.rng.range(d.phase.gap[0], d.phase.gap[1])
    s.tick = 0.6
    if (s.on) begin(w)
    else end(w)
    w.emit({ t: 'land', on: s.on })
    w.recalc()
  }
  if (s.on && s.tick <= 0) pulse(w)
  crossings(w, dt)
  if (s.spots.length) spots(w, dt)
  if (w.map.shallow) mire(w)
  if (d.id === 'ceu') falls(w)
}

function begin(w: World) {
  const s = w.land
  w.sfx(w.map.def.land.phase.tone === 'ruim' ? 'mau_agouro' : 'evento')
  switch (w.map.def.land.id) {
    case 'mata': {
      const want = w.level >= 6 && s.down < 0 ? w.rng.int(0, 2) : w.rng.int(0, 1)
      s.v = want === 2 && !sap(w) ? 0 : want
      if (s.v === 0) wolves(w, 3 + Math.min(6, Math.floor(w.level / 6)))
      else if (s.v === 1 && !ignite(w)) { s.v = 0; wolves(w, 3) }
      break
    }
    case 'lua': wolves(w, 4 + Math.min(8, Math.floor(w.level / 5))); break
    case 'ceu': s.v = w.rng.range(0, 6.283); open(w, true); break
    case 'lava': open(w, false); break
    case 'abismo': for (const q of s.spots) q.r = Math.min(L.rift.max + 4, q.r + 4); break
  }
}

function end(w: World) {
  const id = w.map.def.land.id
  if (id === 'ceu') open(w, false)
  if (id === 'lua') for (const u of w.enemies) u.hid = false
  if (id === 'lava') {
    open(w, true)
    for (const c of w.land.cross) c.t = L.basalt
    w.notice('A lava esfriou: há passagens de pedra por um tempo', 'bom', 'stone-bridge')
  }
}

/** Abre ou fecha todas as travessias. */
function open(w: World, on: boolean) {
  w.land.cross.forEach((_, i) => setCross(w, i, on))
}

function setCross(w: World, i: number, on: boolean) {
  const s = w.land.cross[i]!
  const c = w.map.crossings[i]!
  s.load = 0
  if (s.on === on) return
  s.on = on
  const lost = on ? [] : [...w.heroes, ...w.soldiers, ...w.enemies].filter(a => a.alive && !(a as Unit).flying && w.map.inCrossing(c, a.x, a.z))
  w.map.setCrossing(c, on)
  w.nav.rebuild(w.buildings, w.castle)
  for (const a of lost) plunge(w, a)
  w.emit(on ? { t: 'ring', x: c.x, z: c.z, r: c.width, color: 0xdff6ff } : { t: 'boom', x: c.x, z: c.z, r: c.width * 0.7, type: w.map.def.riverKind === 'gelo' ? 'gelo' : 'fogo' })
  if (!on) w.sfx('quebra', c.x, c.z)
}

/** Alguém caiu no rio: perde vida e sai na margem mais próxima. Chefes só perdem a postura do passo. */
function plunge(w: World, a: Actor) {
  const u = a as Unit
  const p = w.nav.nearestFree(a.x, a.z, a.team === ALLY ? 0 : 1)
  a.x = a.px = p.x
  a.z = a.pz = p.z
  const lava = w.map.def.riverKind === 'lava'
  damage(w, a, a.maxHp * (u.boss ? 0.02 : lava ? 0.5 : 0.25), { type: lava ? 'fogo' : 'gelo', pure: true })
  if (a.alive && a.kind !== 'hero' && !u.boss) u.slowT = Math.max(u.slowT, 3)
}

function crossings(w: World, dt: number) {
  const id = w.map.def.land.id
  w.land.cross.forEach((s, i) => {
    const c = w.map.crossings[i]!
    if (id === 'lava') {
      if (s.on && (s.t -= dt) <= 0) setCross(w, i, false)
      return
    }
    if (id !== 'gelo') return
    if (!s.on) {
      if ((s.t -= dt) <= 0) {
        setCross(w, i, true)
        w.notice('O rio congelou de novo', 'info', 'frozen-orb')
      }
      return
    }
    let m = 0
    for (const list of [w.soldiers, w.enemies]) for (const u of list) if (u.alive && !u.flying && Math.abs(u.x - c.x) < 9 && w.map.inCrossing(c, u.x, u.z)) m += u.radius * u.radius * 2
    // leve não quebra; acima do limite a rachadura cresce, e some devagar quando o gelo alivia
    s.load = Math.max(0, s.load + (m > L.ice.hold ? (m / L.ice.hold) * dt : -dt * 0.5))
    if (s.load > L.ice.crack) {
      setCross(w, i, false)
      s.t = L.ice.freeze
      w.notice('O gelo cedeu sob o peso', 'ruim', 'frozen-orb')
    }
  })
}

function pulse(w: World) {
  const s = w.land
  s.tick = 1
  switch (w.map.def.land.id) {
    case 'mata': break
    case 'lua':
      s.tick = 0.3
      for (const u of w.enemies) u.hid = moonHidden(w, u)
      break
    case 'gelo':
      // o frio castiga quem está longe do fogo; inimigos do norte já estão acostumados
      for (const a of [...w.heroes, ...w.soldiers]) if (a.alive && !warm(w, a.x, a.z)) chill(w, a)
      break
    case 'lava': {
      s.tick = L.eruption.every
      const list: Actor[] = [...w.heroes, ...w.soldiers, ...w.enemies].filter(a => a.alive)
      const a = w.rng.pick(list)
      const x = a.x + w.rng.range(-5, 5)
      const z = a.z + w.rng.range(-5, 5)
      addTelegraph(w, { shape: 'circulo', x, z, rot: 0, r: L.eruption.r, t: 1.5, dmg: L.eruption.dmg * BALANCE.waves.dmgScale(Math.max(1, w.level)), effect: 'fogo', owner: null })
      addZone(w, 'meteoro', x, z, L.eruption.r, 1.5, 9, L.eruption.dmg * BALANCE.waves.hpScale(Math.max(1, w.level)), 'fogo')
      break
    }
    case 'ceu': {
      // rajada: empurra todos na mesma direção, mais forte quem é leve
      s.tick = 4
      for (const list of [w.soldiers, w.enemies]) for (const u of list) {
        if (!u.alive || u.boss || u.camp) continue
        const k = (u.team === ALLY ? 2 : 7) / Math.max(0.6, u.scale)
        u.kx += Math.sin(s.v) * k
        u.kz += Math.cos(s.v) * k
      }
      w.sfx('carga', w.hero.x, w.hero.z)
      break
    }
    case 'abismo': {
      s.tick = 5
      for (const q of s.spots) if (w.enemies.length < maxFoes(w)) {
        const id: EnemyId = w.level >= 12 && w.rng.chance(0.3) ? 'necromante' : 'esqueleto'
        spawnFoe(w, id, q.x, q.z).stray = true
      }
      break
    }
  }
}

function chill(w: World, a: Actor) {
  if (a.kind === 'hero') (a as Hero).chillT = Math.max((a as Hero).chillT, 1.2)
  if (a.hp > a.maxHp * 0.3) damage(w, a, a.maxHp * L.cold, { type: 'gelo', pure: true, dot: true })
}

/** O herói mais longe de casa. */
const farthest = (w: World) => w.heroes.reduce((a, b) => (b.alive && (!a.alive || Math.hypot(b.x, b.z) > Math.hypot(a.x, a.z)) ? b : a))
/** Alcateia: cerca o herói se ele está longe de casa, senão vem pela mata. */
export function wolves(w: World, n: number, x?: number, z?: number) {
  const h = w.heroes.length > 1 ? farthest(w) : w.hero
  const far = h.alive && Math.hypot(h.x - w.castle.x, h.z - w.castle.z) > L.wolfFar
  const s = w.map.spawns[w.rng.int(4, 7)]!
  const a = w.rng.range(0, 6.283)
  for (let i = 0; i < n; i++) {
    const q = a + (i / n) * 6.283
    const px = x ?? (far ? h.x : s.x)
    const pz = z ?? (far ? h.z : s.z)
    const r = far && x === undefined ? 17 : 3
    wolf(w, px + Math.cos(q) * r, pz + Math.sin(q) * r, i === 0)
  }
  w.sfx('noite', h.x, h.z)
  if (far && x === undefined) w.notice('Lobos cercam você', 'ruim', 'wolf-head')
}

export function wolf(w: World, x: number, z: number, alpha = false) {
  const u = spawnFoe(w, 'assassino', x, z, false, alpha)
  u.look = 'lobo'
  u.stray = true
  u.speed *= 1.05
  return u
}

/* ------------------------------------------------------------------ fogo na mata */

function ignite(w: World) {
  const near = w.map.trees.map((t, i) => ({ t, i })).filter(({ t }) => t.solid && t.s > 0 && Math.hypot(t.x, t.z) < 95 && Math.hypot(t.x, t.z) > 48)
  if (!near.length) return false
  const { t } = w.rng.pick(near)
  w.land.spots.push({ kind: 'fogo', x: t.x, z: t.z, r: 4, t: L.fireLife, seal: 0 })
  w.notice('A mata pegou fogo. Afaste o exército ou apague as chamas de perto', 'ruim', 'campfire')
  return true
}

/** Derruba a árvore queimada e abre a célula. */
function fell(w: World, i: number) {
  const t = w.map.trees[i]
  if (!t) return
  t.s = 0
  const k = cellIndex(toCell(t.x), toCell(t.z))
  if (w.map.treeCell[k] === i + 1) w.map.treeCell[k] = 0
}

/** Derruba uma ponte, se o castelo continuar ligado a todas as estradas. */
export function sap(w: World) {
  const list = w.map.bridges.map((_, i) => i).filter(i => !w.map.bridges[i]!.down)
  while (list.length) {
    const i = list.splice(w.rng.int(0, list.length - 1), 1)[0]!
    const b = w.map.bridges[i]!
    const on = [...w.heroes, ...w.soldiers, ...w.enemies].filter(a => a.alive && !(a as Unit).flying && w.map.onBridge(a.x, a.z) === b)
    if (!w.map.setBridge(i, true)) continue
    w.land.down = i
    w.nav.rebuild(w.buildings, w.castle)
    for (const a of on) plunge(w, a)
    w.emit({ t: 'boom', x: b.x, z: b.z, r: 7, type: 'fisico' })
    w.emit({ t: 'land', on: w.land.on })
    w.sfx('destruir', b.x, b.z)
    w.notice('Sapadores derrubaram uma ponte. A horda dará a volta até você reconstruir', 'ruim', 'stone-bridge')
    return true
  }
  return false
}

export const bridgeCost = (w: World) => ({ wood: 60 + w.level * 6, stone: 20 + w.level * 2 })
/** Ponte caída perto do herói. */
export function brokenBridge(w: World) {
  const b = w.map.bridges[w.land.down]
  return b && Math.hypot(b.x - w.hero.x, b.z - w.hero.z) < 13 ? b : null
}
export function rebuildBridge(w: World): string | null {
  const b = brokenBridge(w)
  if (!b) return 'Nenhuma ponte caída por perto'
  const c = bridgeCost(w)
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c, 'mundo')
  w.map.setBridge(w.land.down, false)
  w.land.down = -1
  w.nav.dirty = true
  w.emit({ t: 'land', on: w.land.on })
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 14 })
  w.sfx('pronto', b.x, b.z)
  w.notice('Ponte reconstruída', 'bom', 'stone-bridge')
  return null
}

/* ------------------------------------------------------------------ manchas */

const near: Actor[] = []
function spots(w: World, dt: number) {
  const s = w.land
  const beat = Math.floor(w.time) !== Math.floor(w.time - dt)
  for (const q of s.spots.slice()) {
    const byHero = heroNear(w, q.x, q.z, q.r * 0.5 + 2.5)
    if (q.kind === 'fogo') {
      q.t -= dt
      q.r = Math.min(L.fireMax, q.r + dt * 0.35)
      q.seal = byHero ? q.seal + dt : Math.max(0, q.seal - dt)
      if (beat) {
        w.hash.query(q.x, q.z, q.r, -1, near)
        for (const a of near) { damage(w, a, a.maxHp * 0.03, { type: 'fogo', pure: true, dot: true }); (a as Unit).burnT = Math.max((a as Unit).burnT ?? 0, 1) }
        w.emit({ t: 'boom', x: q.x + w.rng.range(-q.r, q.r) * 0.7, z: q.z + w.rng.range(-q.r, q.r) * 0.7, r: 1.6, type: 'fogo' })
        w.map.trees.forEach((t, i) => {
          if (t.s && t.solid && Math.hypot(t.x - q.x, t.z - q.z) < q.r && s.ash.length < L.ashMax && w.rng.chance(0.06)) {
            fell(w, i)
            s.ash.push(i)
            w.nav.dirty = true
          }
        })
      }
      if (q.t <= 0 || q.seal > L.douse) {
        s.spots.splice(s.spots.indexOf(q), 1)
        w.emit({ t: 'land', on: s.on })
        if (q.seal > L.douse) {
          w.each(() => w.gain({ wood: 40 + w.level * 4 }))
          w.notice('Incêndio apagado, e a madeira que sobrou é sua', 'bom', 'wood-pile')
        }
      }
      continue
    }
    q.r = Math.min(L.rift.max, q.r + dt * L.rift.grow)
    q.seal = byHero ? q.seal + dt : Math.max(0, q.seal - dt * 0.5)
    if (q.seal > L.rift.seal) {
      s.spots.splice(s.spots.indexOf(q), 1)
      w.emit({ t: 'land', on: s.on })
      sealTear(w, q.x, q.z)
      continue
    }
    tearStep(w, q, dt)
    if (!beat) continue
    w.hash.query(q.x, q.z, q.r, -1, near)
    for (const a of near) {
      if (a.team === ALLY) damage(w, a, a.maxHp * L.rift.hurt, { type: 'veneno', pure: true, dot: true })
      else if (!(a as Unit).boss) heal(w, a, a.maxHp * L.rift.heal, false)
    }
    for (const b of w.buildings) if (b.alive && b !== w.castle && Math.hypot(b.x - q.x, b.z - q.z) < q.r) damage(w, b, Math.min(b.hp - 1, b.maxHp * 0.004), { type: 'veneno', pure: true, dot: true })
  }
}

/** Abre uma fenda em chão livre, longe do castelo e das outras. */
function rift(w: World) {
  for (let i = 0; i < 40; i++) {
    const a = w.rng.range(0, 6.283)
    const r = w.rng.range(40, 78)
    const p = w.nav.nearestFree(Math.cos(a) * r, Math.sin(a) * r, 0)
    if (w.land.spots.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 30)) continue
    w.land.spots.push({ kind: 'fenda', x: p.x, z: p.z, r: 5, t: 0, seal: 0 })
    w.emit({ t: 'pillar', x: p.x, z: p.z, r: 4, color: 0x8a2fe0 })
    w.emit({ t: 'land', on: w.land.on })
    w.notice('Uma fenda se abriu: solta criaturas e cresce até ser fechada. Fique sobre ela para fechar', 'ruim', 'portal')
    return
  }
}

/* ------------------------------------------------------------------ rio */

/** Lodo envenena, areia só segura. */
function mire(w: World) {
  if (w.map.def.riverKind !== 'lodo' || Math.floor(w.time * 2) === Math.floor((w.time - BALANCE.tick) * 2)) return
  for (const a of [...w.heroes, ...w.soldiers]) if (a.alive && w.map.bed[cellIndex(toCell(a.x), toCell(a.z))]) damage(w, a, a.maxHp * 0.008, { type: 'veneno', pure: true, dot: true })
}

/** Empurrado com força contra o vão das nuvens: cai. */
function falls(w: World) {
  for (const list of [w.soldiers, w.enemies]) for (const u of list) {
    if (!u.alive || u.flying || u.boss || u.kx * u.kx + u.kz * u.kz < L.fallKick * L.fallKick) continue
    // o empurrão precisa apontar para o vão
    const s = Math.hypot(u.kx, u.kz)
    const x = u.x + (u.kx / s) * 1.6
    const z = u.z + (u.kz / s) * 1.6
    if (w.map.riverDist(x, z) > 3.6 || w.map.onBridge(x, z) || w.map.onCrossing(x, z)) continue
    w.emit({ t: 'dust', x, z, n: 8 })
    if (u.team === FOE) kill(w, u, { type: 'fisico', hero: w.hero.alive })
    else plunge(w, u)
  }
}

/* ------------------------------------------------------------------ ganchos */

/** Começo de wave. */
export function landWave(w: World) {
  const id = w.map.def.land.id
  const n = w.level
  for (const q of w.land.spots) q.out = 0
  if (id === 'abismo' && n >= 2 && w.land.spots.length < L.rift.count) rift(w)
  if (id === 'ceu' && n >= 8 && n % 2 === 0) for (let i = 0; i < 1 + Math.floor(n / 16); i++) {
    const s = w.map.spawns[w.rng.int(0, 7)]!
    const u = spawnFoe(w, 'dragao', s.x, s.z)
    // antes da hora normal deles, vêm mais fracos
    if (n < 28) u.hp = u.maxHp = Math.round(u.maxHp * (0.35 + (n / 28) * 0.65))
  }
}

/** Wave vencida: cristal da lua negra e a relíquia da wave 20. */
export function landCleared(w: World, n: number) {
  w.each(() => clearedFor(w, n))
}
function clearedFor(w: World, n: number) {
  const d = w.map.def
  if (d.land.id === 'lua') w.gain({ crystals: 1 })
  if (n < 20 || w.uniques.includes(d.land.id)) return
  w.uniques.push(d.land.id)
  const r = d.land.relic
  const k = 1 + Math.max(0, n - 20) * 0.01
  const mods = Object.fromEntries(Object.entries(r.mods).map(([s, v]) => [s, Math.round(v! * k * 10) / 10]))
  giveItem(w, { uid: `r${d.id}${w.opts.seed}`, kind: r.kind, name: r.name, icon: r.icon, rarity: 'mitico', ilvl: n, plus: 0, mods, effect: r.effect, unique: 'reliquia' }, d.name)
  w.notice(`Relíquia do território: ${r.name}`, 'epico', r.icon)
}

/** No pântano, mortos sem descanso. Fogo e luz sagrada impedem. */
export function landDeath(w: World, u: Unit, type: string) {
  if (w.map.def.land.id !== 'pantano' || u.boss || u.def === 'esqueleto' || u.look || u.flying || type === 'fogo' || type === 'sagrado' || u.burnT > 0) return
  if (!w.rng.chance(w.land.on ? L.risePhase : L.rise) || warm(w, u.x, u.z) || w.enemies.length >= maxFoes(w)) return
  const { x, z } = u
  w.after(1, () => {
    const e = spawnFoe(w, 'esqueleto', x, z)
    e.stray = true
    w.emit({ t: 'pillar', x, z, r: 1, color: 0x8fd06a })
  })
}


