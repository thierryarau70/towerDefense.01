import type { World } from '../core/World'
import { CELL, cellIndex, GRID, HALF, T_FREE } from '../core/WorldMap'
import { clamp } from '../core/math'
import { BALANCE } from '../data/balance'
import { BUILDINGS } from '../data/buildings'
import type { BuildingId, Cost } from '../data/types'
import { FOE, type Actor } from '../entities/Actor'
import { Building, buildingMaxHp, footprint, scaleCost, upgradeCost } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { applyEffect, chainLightning, damage, launch } from './CombatSystem'

export const discount = (w: World) => Math.min(50, w.mods.buildDiscount ?? 0)

export function buildCost(w: World, id: BuildingId): Cost {
  const combat = w.wave.phase === 'combate' ? BALANCE.building.combatCostMul : 1
  return scaleCost(BUILDINGS[id].cost, combat * (1 - discount(w) / 100))
}

export function lockedReason(w: World, id: BuildingId): string | null {
  const d = BUILDINGS[id]
  if (w.castle.level < d.castle) return `Requer ${BALANCE.castle.names[d.castle - 1]}`
  if (d.limit && w.buildings.filter(b => b.type === id).length >= d.limit) return `Limite de ${d.limit}`
  return null
}

/** Converte um ponto do mundo na célula de canto da construção centralizada nele. */
export function snap(id: BuildingId, turn: number, x: number, z: number) {
  const [fw, fd] = footprint(id, turn)
  return {
    cx: clamp(Math.round((x + HALF) / CELL - fw / 2), 0, GRID - fw),
    cz: clamp(Math.round((z + HALF) / CELL - fd / 2), 0, GRID - fd),
  }
}

export function validatePlacement(w: World, id: BuildingId, cx: number, cz: number, turn: number): string | null {
  const locked = lockedReason(w, id)
  if (locked) return locked
  const [fw, fd] = footprint(id, turn)
  const mx = (cx + fw / 2) * CELL - HALF
  const mz = (cz + fd / 2) * CELL - HALF
  if (Math.hypot(mx, mz) > BALANCE.castle.buildRadius(w.castle.level)) return 'Fora do domínio do castelo'
  const cells = new Set<number>()
  for (let j = 0; j < fd; j++) {
    for (let i = 0; i < fw; i++) {
      const x = cx + i
      const z = cz + j
      if (x < 1 || z < 1 || x >= GRID - 1 || z >= GRID - 1) return 'Fora do mapa'
      const k = cellIndex(x, z)
      if (w.map.terrain[k] !== T_FREE || w.map.treeCell[k]) return 'Terreno bloqueado'
      if (w.nav.occ[k]) return 'Espaço ocupado'
      cells.add(k)
    }
  }
  const hw = (fw * CELL) / 2
  const hd = (fd * CELL) / 2
  if (!BUILDINGS[id].walkable && w.map.pois.some(p => p.kind !== 'veio' && Math.abs(p.x - mx) < hw + 2 && Math.abs(p.z - mz) < hd + 2)) return 'Local sagrado ou em uso'
  if (!BUILDINGS[id].walkable) {
    if (w.enemies.some(e => !e.flying && Math.abs(e.x - mx) < hw + e.radius && Math.abs(e.z - mz) < hd + e.radius)) return 'Inimigos no local'
    if (!BUILDINGS[id].gate && !w.nav.keepsExit(cells, w.castle)) return 'Fecharia todas as saídas do castelo'
  }
  return null
}

export function placeBuilding(w: World, id: BuildingId, cx: number, cz: number, turn: number): string | null {
  const err = validatePlacement(w, id, cx, cz, turn)
  if (err) return err
  const cost = buildCost(w, id)
  if (!w.canAfford(cost)) return 'Recursos insuficientes'
  w.pay(cost)
  const b = new Building(id, cx, cz, turn)
  b.buildTotal = b.buildT = b.def.buildTime
  w.addBuilding(b)
  b.hp = b.maxHp * 0.3
  w.stats.built++
  w.nav.rebuild(w.buildings, w.castle)
  w.sfx('construir', b.x, b.z)
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 10 })
  return null
}

export function maxLevelFor(w: World, b: Building) {
  if (b === w.castle) return 999
  return Math.min(b.def.maxLevel, w.castle.level + 2)
}

export function upgradeBuilding(w: World, id: number): string | null {
  const b = w.buildingById.get(id)
  if (!b) return 'Construção não encontrada'
  if (b.buildT > 0) return 'Ainda em obras'
  if (b.level >= maxLevelFor(w, b)) return b.level >= b.def.maxLevel ? 'Nível máximo' : 'Evolua o castelo primeiro'
  const c = upgradeCost(b.type, b.level, discount(w))
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c)
  b.level++
  const old = b.maxHp
  b.maxHp = buildingMaxHp(b.type, b.level, w.mods.castleHpPct ?? 0)
  b.hp = Math.min(b.maxHp, b.hp + (b.maxHp - old) + b.maxHp * 0.15)
  if (b === w.castle) {
    b.armor = BALANCE.castle.armor(b.level)
    createCastleRing(w)
    w.emit({ t: 'castleup', level: b.level })
    w.notice(b.level <= 5 ? `Sua base agora é: ${w.buildingName(b)}` : `Castelo Real aprimorado ao nível ${b.level}`, 'epico', 'castle')
    w.emit({ t: 'shake', v: 0.5 })
    w.emit({ t: 'pillar', x: b.x, z: b.z, r: 9, color: 0xffd76a })
  } else {
    b.armor = b.def.armor + (b.level - 1) * 4
    b.buildTotal = b.buildT = b.def.buildTime * 0.5
  }
  w.nav.dirty = true
  w.recalc()
  w.sfx(b === w.castle ? 'vitoria' : 'construir', b.x, b.z)
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 14 })
  return null
}

export function repairCost(b: Building): Cost {
  const base = b.type === 'castelo' ? { gold: 200 * b.level, wood: 120 * b.level, stone: 80 * b.level } : scaleCost(b.def.cost, BALANCE.building.levelCost(b.level) + 1)
  return scaleCost(base, Math.max(0.02, 1 - b.hp / b.maxHp) * BALANCE.building.repairCostRatio)
}

export function repairBuilding(w: World, id: number): string | null {
  const b = w.buildingById.get(id)
  if (!b) return 'Construção não encontrada'
  if (b.hp >= b.maxHp) return 'Sem danos'
  const c = repairCost(b)
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c)
  b.hp = b.maxHp
  w.sfx('construir', b.x, b.z)
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 6 })
  return null
}

export function repairAll(w: World): string | null {
  const list = w.buildings.filter(b => b.hp < b.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
  if (!list.length) return 'Nada para reparar'
  let n = 0
  for (const b of list) if (!repairBuilding(w, b.id)) n++
  return n ? null : 'Recursos insuficientes'
}

export function sellValueOf(b: Building): Cost {
  let k = 1
  for (let l = 1; l < b.level; l++) k += BALANCE.building.levelCost(l)
  return scaleCost(b.def.cost, k * BALANCE.building.sellRatio * (b.hp / b.maxHp))
}

export function sellBuilding(w: World, id: number): string | null {
  const b = w.buildingById.get(id)
  if (!b || b === w.castle) return 'Não pode ser vendida'
  const v = sellValueOf(b)
  for (const k of Object.keys(v) as (keyof Cost)[]) w.res[k] += v[k]!
  w.removeBuilding(b)
  w.recalc()
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 12 })
  w.sfx('moeda', b.x, b.z)
  return null
}

/**
 * Anel de proteção do castelo. Evolui com a base:
 * 1 cercas nos cantos · 2 paliçada completa · 3 muralha de pedra com portões · 4 e 5 muralhas maiores.
 */
export function createCastleRing(w: World) {
  const L = w.castle.level
  const { ringMin: a, ringMax: b } = BALANCE.castle
  const place = (type: BuildingId, cx: number, cz: number, turn = 0) => {
    const [fw, fd] = footprint(type, turn)
    for (let j = 0; j < fd; j++) {
      for (let i = 0; i < fw; i++) {
        const k = cellIndex(cx + i, cz + j)
        if (w.map.terrain[k] !== T_FREE || w.map.treeCell[k] || w.nav.occ[k]) return
      }
    }
    const n = new Building(type, cx, cz, turn)
    n.level = Math.min(L, 5)
    n.ring = true
    w.addBuilding(n)
    if (L > 1) n.buildT = n.buildTotal = 1 + w.rng.next() * 1.5
  }
  if (w.time > 0) w.nav.rebuild(w.buildings, w.castle)
  for (const e of w.buildings) {
    if (!e.ring) continue
    e.level = Math.max(e.level, Math.min(L, 5))
    e.maxHp = buildingMaxHp(e.type, e.level)
    e.armor = e.def.armor + (e.level - 1) * 4
    e.hp = e.maxHp
  }
  if (L > 5) return
  const inRoad = (i: number) => i >= 48 && i <= 51
  const near = (i: number) => (L === 1 ? i - a <= 4 || b - i <= 4 : true)
  for (let i = a; i <= b; i++) {
    if (inRoad(i) || !near(i)) continue
    place('muralha', i, a)
    place('muralha', i, b)
    if (i > a && i < b) {
      place('muralha', a, i)
      place('muralha', b, i)
    }
  }
  if (L >= 3) {
    place('portao', 48, a, 0)
    place('portao', 48, b, 0)
    place('portao', a, 48, 1)
    place('portao', b, 48, 1)
  }
  if (L === 2) place('torre_arqueiros', a + 2, b - 3)
  if (L === 3) {
    place('torre_arqueiros', a + 2, a + 2)
    place('torre_arqueiros', b - 3, b - 3)
  }
  if (L === 4) place('torre_magica', b - 7, a + 2)
  if (L === 5) {
    place('torre_canhao', a + 2, b - 7)
    place('torre_canhao', b - 3, a + 6)
  }
  w.nav.dirty = true
}

const list: Actor[] = []

/** Obras, torres de defesa, castelo e espinhos. */
export function updateBuildings(w: World, dt: number) {
  const towerMul = 1 + (w.mods.towerDmgPct ?? 0) / 100
  for (const b of w.buildings) {
    b.flash = Math.max(0, b.flash - dt * 5)
    b.attackAnim = Math.max(0, b.attackAnim - dt * 3)
    if (b.buildT > 0) {
      b.buildT -= dt
      b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * 0.7 * dt) / b.buildTotal)
      if (b.buildT <= 0) {
        b.buildT = 0
        w.emit({ t: 'built', b })
        if (!b.ring) w.sfx('pronto', b.x, b.z)
        w.recalc()
      }
      continue
    }
    if (b.type === 'espinhos') {
      b.cd -= dt
      if (b.cd <= 0) {
        b.cd = 0.6
        const n = w.hash.query(b.x, b.z, 2.1, FOE, list)
        for (let i = 0; i < n; i++) {
          const u = list[i] as Unit
          if (u.flying) continue
          damage(w, u, 9 * BALANCE.building.levelStat(b.level) * towerMul, { type: 'fisico', tower: true, dot: true })
          u.slowT = Math.max(u.slowT, 0.8)
          u.slowF = Math.min(u.slowF, 0.6)
          b.hp -= b.maxHp * 0.004
        }
        if (b.hp <= 0) {
          w.emit({ t: 'collapse', b })
          w.removeBuilding(b)
        }
      }
      continue
    }
    const a = b.def.attack
    if (!a) continue
    b.cd -= dt
    if (b.cd > 0) continue
    const castle = b === w.castle
    const range = a.range + (b.level - 1) * 0.6
    const t = pickTowerTarget(w, b, range)
    if (!t) {
      b.cd = 0.2
      continue
    }
    b.aim = Math.atan2(t.x - b.x, t.z - b.z)
    b.attackAnim = 1
    const dmg = (castle ? BALANCE.castle.dmg(b.level) : a.dmg * BALANCE.building.levelStat(b.level)) * towerMul
    b.cd = a.interval / (1 + (b.level - 1) * 0.03)
    const top = w.map.groundHeight(b.x, b.z) + b.def.height
    if (a.projectile === 'raio') {
      chainLightning(w, { x: b.x, y: top, z: b.z }, t, 3 + Math.floor(b.level / 3), dmg, { tower: true })
      continue
    }
    const shots = castle ? 1 + Math.floor(b.level / 2) : b.type === 'torre_arqueiros' ? 1 + Math.floor(b.level / 4) : 1
    for (let i = 0; i < shots; i++) {
      const tg = i === 0 ? t : (pickTowerTarget(w, b, range, i) ?? t)
      const p = w.freeProjectile()
      p.active = true
      p.kind = a.projectile
      p.team = 0
      p.tower = true
      p.dmg = dmg
      p.splash = a.splash ? a.splash * (1 + (b.level - 1) * 0.05) : 0
      p.speed = p.kind === 'flecha' ? 34 : p.kind === 'bala' ? 26 : p.kind === 'fogo' ? 22 : 20
      p.effect = a.effect ?? null
      p.effectPower = 1 + (b.level - 1) * 0.12
      launch(w, p, b.x, top, b.z, tg)
    }
    w.sfx(a.projectile === 'flecha' ? 'flecha' : a.projectile === 'bala' ? 'canhao' : a.projectile === 'fogo' ? 'fogo' : a.projectile === 'gelo' ? 'gelo' : 'magia', b.x, b.z)
  }
}

/** Prioriza quem está mais perto do castelo, ignorando bandidos parados. */
function pickTowerTarget(w: World, b: Building, range: number, skip = 0): Unit | null {
  const n = w.hash.query(b.x, b.z, range, FOE, list)
  let best: Unit | null = null
  let score = 1e9
  for (let i = 0; i < n; i++) {
    const u = list[i] as Unit
    if (u.camp && !u.target) continue
    let s = Math.hypot(u.x - w.castle.x, u.z - w.castle.z) + (u.id % 7) * 0.3
    if (b.def.attack?.effect === 'gelo' && u.slowT > 0) s += 12
    if (b.def.attack?.effect === 'veneno' && u.poisonT > 0) s += 8
    if (skip) s += ((u.id * 7 + skip * 13) % 11) * 2
    if (s < score) {
      score = s
      best = u
    }
  }
  return best
}

export { applyEffect }
