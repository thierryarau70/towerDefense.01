import { limitFor, ownLimit } from './CrewSystem'
import type { World } from '../core/World'
import { lastStand, tuned } from './CardSystem'
import { CELL, cellIndex, GRID, HALF, T_FREE } from '../core/WorldMap'
import { clamp } from '../core/math'
import { BALANCE } from '../data/balance'
import { BUILDINGS } from '../data/buildings'
import { workSpeed } from './EraSystem'
import { FORT_LEVEL } from '../data/fortress'
import { MATERIALS } from '../data/materials'
import type { BuildingId, Cost } from '../data/types'
import { FOE, type Actor } from '../entities/Actor'
import { Building, footprint, growth, scaleCost, upgradeCost } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { towerRange } from './DaySystem'
import { garrisoned, handsOn, watchOf } from './PhalanxSystem'
import { addZone, applyEffect, chainLightning, damage, launch } from './CombatSystem'
import { fort, fortTowerDmg, hpFor, inDomain, onBuildingLost, refundMat, workshopFire } from './FortressSystem'

export const OTHERS = 'Esta obra é de um colega'
export const discount = (w: World) => Math.min(50, w.mods.buildDiscount ?? 0)

/** Preço do próximo nível. A Fortaleza Imperial encarece só o castelo. */
export const upCost = (w: World, b: Building) => upgradeCost(b.type, b.level, discount(w) - (b === w.castle ? fort(w)?.castleCost ?? 0 : 0))

/** Custo para erguer já no nível pedido: a obra básica mais cada evolução até ele. */
export function buildCost(w: World, id: BuildingId, level = 1): Cost {
  const combat = w.wave.phase === 'combate' ? BALANCE.building.combatCostMul : 1
  const sum = scaleCost(BUILDINGS[id].cost, combat * (1 - discount(w) / 100))
  for (let l = 1; l < level; l++) {
    const c = upgradeCost(id, l, discount(w))
    for (const k of Object.keys(c) as (keyof Cost)[]) sum[k] = (sum[k] ?? 0) + c[k]!
  }
  return sum
}

/** Obras novas podem nascer até no nível do castelo. */
export const maxBuildLevel = (w: World, id: BuildingId) => Math.max(1, Math.min(BUILDINGS[id].maxLevel, w.castle.level))

export function lockedReason(w: World, id: BuildingId): string | null {
  const d = BUILDINGS[id]
  if (w.rules.mode.noBuild) return 'Neste modo só o castelo fica de pé'
  if (w.castle.level < d.castle) return `Requer ${BALANCE.castle.names[d.castle - 1]}`
  if (d.limit && w.buildings.filter(b => b.type === id && (!ownLimit(w, d.limit) || b.seat === w.seat)).length >= limitFor(w, d.limit)) return `Limite de ${limitFor(w, d.limit)}`
  if (d.mat && !w.mats[d.mat]) return `Requer ${MATERIALS[d.mat].name}`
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

export function validatePlacement(w: World, id: BuildingId, cx: number, cz: number, turn: number, own?: ReadonlySet<number>): string | null {
  // mudar de lugar não cria obra nova: limites e requisitos não contam, e o espaço que ela ocupa está livre para ela
  const locked = own ? null : lockedReason(w, id)
  if (locked) return locked
  const [fw, fd] = footprint(id, turn)
  const mx = (cx + fw / 2) * CELL - HALF
  const mz = (cz + fd / 2) * CELL - HALF
  if (!inDomain(w, id, mx, mz)) return id === 'posto' ? 'Perto demais da borda do mapa' : 'Fora do domínio: um Posto Avançado abre espaço'
  const cells = new Set<number>()
  for (let j = 0; j < fd; j++) {
    for (let i = 0; i < fw; i++) {
      const x = cx + i
      const z = cz + j
      if (x < 1 || z < 1 || x >= GRID - 1 || z >= GRID - 1) return 'Fora do mapa'
      const k = cellIndex(x, z)
      if (w.map.terrain[k] !== T_FREE || w.map.bed[k] || w.map.treeCell[k]) return 'Terreno bloqueado'
      if (w.nav.occ[k] && !own?.has(k)) return 'Espaço ocupado'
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

/** Torres e braseiros mudam de lugar, de graça, entre uma horda e outra. Devolve por que não dá agora. */
export const movable = (w: World, b: Building) => b !== w.castle && b.def.cat === 'defesa'
export function moveBlocked(w: World, b: Building): string | null {
  if (!movable(w, b)) return 'Esta construção não sai do lugar'
  if (!w.owns(b)) return OTHERS
  if (w.wave.phase !== 'prep') return 'Só entre as waves'
  if (b.buildT > 0) return 'Ainda em obras'
  return null
}
export function validateMove(w: World, b: Building, cx: number, cz: number, turn: number): string | null {
  const own = new Set<number>()
  for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) own.add(cellIndex(b.cx + i, b.cz + j))
  return moveBlocked(w, b) ?? validatePlacement(w, b.type, cx, cz, turn, own)
}
export function moveBuilding(w: World, id: number, cx: number, cz: number, turn: number): string | null {
  const b = w.buildingById.get(id)
  if (!b) return 'Construção não encontrada'
  const err = validateMove(w, b, cx, cz, turn)
  if (err) return err
  // a evolução que esperava na fila acompanha a torre
  for (const q of w.queue) if (q.k === 'nivel' && q.cx === b.cx && q.cz === b.cz) { q.cx = cx; q.cz = cz }
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 8 })
  const [fw, fd] = footprint(b.type, turn)
  b.cx = cx
  b.cz = cz
  b.turn = turn
  b.hw = (fw * CELL) / 2
  b.hd = (fd * CELL) / 2
  b.setPos(cx * CELL - HALF + b.hw, cz * CELL - HALF + b.hd)
  b.rot = b.prot = (turn * Math.PI) / 2
  w.nav.rebuild(w.buildings, w.castle)
  w.sfx('construir', b.x, b.z)
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 10 })
  return null
}

export function placeBuilding(w: World, id: BuildingId, cx: number, cz: number, turn: number, level = 1): string | null {
  const err = validatePlacement(w, id, cx, cz, turn)
  if (err) return err
  const lv = Math.max(1, Math.min(maxBuildLevel(w, id), Math.round(level)))
  const cost = buildCost(w, id, lv)
  if (!w.canAfford(cost)) return 'Recursos insuficientes'
  w.pay(cost, BUILDINGS[id].attack ? 'torres' : 'obras')
  const mat = BUILDINGS[id].mat
  if (mat) w.mats[mat]!--
  const b = new Building(id, cx, cz, turn)
  b.level = lv
  b.seat = w.seat
  b.buildTotal = b.buildT = b.def.buildTime * (1 + (lv - 1) * 0.2)
  w.addBuilding(b)
  b.hp = b.maxHp * 0.3
  b.paid = { cost, fresh: true, hp: 0 }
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
  if (!w.owns(b)) return OTHERS
  if (b.buildT > 0) return 'Ainda em obras'
  if (b.level >= maxLevelFor(w, b)) return b.level >= b.def.maxLevel ? 'Nível máximo' : 'Evolua o castelo primeiro'
  const c = upCost(w, b)
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c, b.def.attack && b !== w.castle ? 'torres' : 'obras')
  const hp = b.hp
  b.level++
  const old = b.maxHp
  b.maxHp = hpFor(w, b)
  b.hp = Math.min(b.maxHp, b.hp + (b.maxHp - old) + b.maxHp * 0.15)
  if (b === w.castle) {
    b.armor = BALANCE.castle.armor(b.level)
    createCastleRing(w)
    w.emit({ t: 'castleup', level: b.level })
    const gift = ringGift(b.level)
    if (gift && !w.rules.mode.noBuild) w.notice(`Muralha refeita e reforçada: ${gift}`, 'bom', 'stone-wall')
    w.notice(b.level <= BALANCE.castle.names.length ? `Sua base agora é: ${w.buildingName(b)}` : `${w.buildingName(b)} aprimorado ao nível ${b.level}`, 'epico', 'castle')
    if (b.level >= FORT_LEVEL && !w.fort) w.notice('Abra o castelo e escolha a sua fortaleza', 'bom', 'crown')
    w.emit({ t: 'shake', v: 0.5 })
    w.emit({ t: 'pillar', x: b.x, z: b.z, r: 9, color: 0xffd76a })
  } else {
    b.armor = b.def.armor + (b.level - 1) * 4
    b.buildTotal = b.buildT = b.def.buildTime * 0.5
    b.paid = { cost: c, fresh: false, hp }
  }
  w.nav.dirty = true
  w.recalc()
  w.sfx(b === w.castle ? 'castelo' : 'evoluir', b.x, b.z)
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 14 })
  return null
}

export function repairCost(b: Building): Cost {
  const base = b.type === 'castelo' ? { gold: 200 * b.level, wood: 120 * b.level, stone: 80 * b.level } : scaleCost(b.def.cost, BALANCE.building.levelCost(growth(b.type, b.level)) + 1)
  return scaleCost(base, Math.max(0.02, 1 - b.hp / b.maxHp) * BALANCE.building.repairCostRatio)
}

export function repairBuilding(w: World, id: number): string | null {
  const b = w.buildingById.get(id)
  if (!b) return 'Construção não encontrada'
  if (b.hp >= b.maxHp) return 'Sem danos'
  // no meio da luta o castelo depende de quem está lá para consertar
  const k = b === w.castle ? handsOn(w) : 1
  if (k < 1 && w.time < w.mendAt) return `Os pedreiros voltam em ${Math.ceil(w.mendAt - w.time)} s`
  const heal = Math.min(b.maxHp - b.hp, b.maxHp * k)
  const c = scaleCost(repairCost(b), heal / (b.maxHp - b.hp))
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c, 'reparos')
  b.hp += heal
  if (k < 1) w.mendAt = w.time + BALANCE.hands.wait * (1 - k)
  w.sfx('reparo', b.x, b.z)
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 6 })
  return null
}

export function repairAll(w: World): string | null {
  const list = w.buildings.filter(b => b.hp < b.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
  if (!list.length) return 'Nada para reparar'
  let n = 0
  let why = ''
  for (const b of list) {
    const e = repairBuilding(w, b.id)
    if (e) why ||= e
    else n++
  }
  return n ? null : why
}

/** O que o castelo ergueu e melhorou de graça vale só a obra básica; níveis pagos pelo jogador contam. */
export function sellValueOf(w: World, b: Building): Cost {
  let k = 1
  for (let l = b.ring ? ringLevel(w, b.type) : 1; l < b.level; l++) k += BALANCE.building.levelCost(growth(b.type, l))
  return scaleCost(b.def.cost, k * BALANCE.building.sellRatio * (b.hp / b.maxHp))
}

export function sellBuilding(w: World, id: number): string | null {
  const b = w.buildingById.get(id)
  if (!b || b === w.castle || (b.ring && w.seats.length > 1)) return 'Não pode ser vendida'
  if (!w.owns(b)) return OTHERS
  const v = sellValueOf(w, b)
  for (const k of Object.keys(v) as (keyof Cost)[]) w.res[k] += v[k]!
  refundMat(w, b)
  w.removeBuilding(b)
  w.recalc()
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 12 })
  w.sfx('moeda', b.x, b.z)
  return null
}

/**
 * Anel de proteção do castelo. Evolui com a base:
 * 1 cercas nos cantos · 2 paliçada completa · 3 muralha de pedra com portões · 4 e 5 muralhas maiores ·
 * 6 a 10 a mesma muralha, reforçada de graça e com um par de torres novo por nível · daí em diante, 10% mais resistente por nível.
 * Até o nível 5 a muralha se afasta e a área protegida cresce; o traçado antigo é desmontado.
 * Em qualquer nível, o que foi destruído é erguido de novo.
 */
const GIFTS: Record<number, BuildingId> = { 6: 'torre_arqueiros', 7: 'torre_gelo', 8: 'torre_fogo', 9: 'torre_magica', 10: 'torre_eletrica' }
const isWall = (t: BuildingId) => t === 'muralha' || t === 'portao'
export const ringLevel = (w: World, t: BuildingId) => Math.min(w.castle.level, isWall(t) ? 10 : 5)

/** O que a muralha ganha ao chegar neste nível do castelo. */
export function ringGift(level: number): string | null {
  if (level > 10) return `+${BALANCE.castle.ringHp * 100}% de resistência`
  const g = GIFTS[level]
  return g ? `2 × ${BUILDINGS[g].name}` : null
}

export function ringBounds(w: World, level = w.castle.level) {
  const { ringMin, ringMax, ringStep } = BALANCE.castle
  const g = (Math.min(level, 5) - 1) * ringStep
  const wet = (row: boolean, at: number, from: number, to: number) => {
    for (let i = from; i <= to; i++) if (w.map.bed[row ? cellIndex(i, at) : cellIndex(at, i)]) return true
    return false
  }
  // cada lado avança até o alvo ou até a margem do rio, medida na largura máxima para nunca recuar
  const side = (row: boolean, start: number, dir: number, from: number, to: number) => {
    let at = start
    while (Math.abs(at - start) < g && !wet(row, at + dir, from, to) && !wet(row, at + dir * 2, from, to)) at += dir
    return at
  }
  const far = ringStep * 4
  const z0 = side(true, ringMin, -1, ringMin - far, ringMax + far)
  const z1 = side(true, ringMax, 1, ringMin - far, ringMax + far)
  return { x0: side(false, ringMin, -1, z0, z1), x1: side(false, ringMax, 1, z0, z1), z0, z1 }
}

export function createCastleRing(w: World) {
  const L = w.castle.level
  const { x0, x1, z0, z1 } = ringBounds(w)
  const place = (type: BuildingId, cx: number, cz: number, turn = 0) => {
    const [fw, fd] = footprint(type, turn)
    for (let j = 0; j < fd; j++) {
      for (let i = 0; i < fw; i++) {
        const k = cellIndex(cx + i, cz + j)
        if (w.map.terrain[k] !== T_FREE || w.map.bed[k] || w.map.treeCell[k] || w.nav.occ[k]) return false
      }
    }
    const n = new Building(type, cx, cz, turn)
    n.level = Math.max(isWall(type) ? keep : 1, ringLevel(w, type))
    n.ring = true
    w.addBuilding(n)
    if (L > 1) n.buildT = n.buildTotal = 1 + w.rng.next() * 1.5
    return true
  }
  let keep = 1
  {
    // o que o jogador já tinha melhorado na muralha é preservado no traçado novo
    const old = w.buildings.filter(e => e.ring && isWall(e.type))
    if (old.length) keep = Math.min(...old.map(e => e.level))
    const on = (e: Building) => (e.cx === x0 || e.cx === x1 || e.cz === z0 || e.cz === z1) && e.cx >= x0 && e.cz >= z0 && e.cx <= x1 && e.cz <= z1
    for (const e of old) if (!on(e)) w.removeBuilding(e)
  }
  if (w.time > 0) w.nav.rebuild(w.buildings, w.castle)
  for (const e of w.buildings) {
    if (!e.ring) continue
    e.level = Math.max(e.level, ringLevel(w, e.type))
    e.maxHp = hpFor(w, e)
    e.armor = e.def.armor + (e.level - 1) * 4
    e.hp = e.maxHp
  }
  const mid = GRID / 2 - 2
  const inRoad = (i: number) => i >= mid && i <= mid + 3
  const near = (i: number, a: number, b: number) => (L === 1 ? i - a <= 4 || b - i <= 4 : true)
  for (let i = x0; i <= x1; i++) {
    if (inRoad(i) || !near(i, x0, x1)) continue
    place('muralha', i, z0)
    place('muralha', i, z1)
  }
  for (let i = z0 + 1; i < z1; i++) {
    if (inRoad(i) || !near(i, z0, z1)) continue
    place('muralha', x0, i)
    place('muralha', x1, i)
  }
  if (L >= 3) {
    place('portao', mid, z0, 0)
    place('portao', mid, z1, 0)
    place('portao', x0, mid, 1)
    place('portao', x1, mid, 1)
  }
  if (L === 2) place('torre_arqueiros', x0 + 2, z1 - 3)
  if (L === 3) {
    place('torre_arqueiros', x0 + 2, z0 + 2)
    place('torre_arqueiros', x1 - 3, z1 - 3)
  }
  if (L === 4) place('torre_magica', x1 - 7, z0 + 2)
  if (L === 5) {
    place('torre_canhao', x0 + 2, z1 - 7)
    place('torre_canhao', x1 - 3, z0 + 6)
  }
  for (const [l, type] of Object.entries(GIFTS)) if (+l <= L) ringTowers(w, type, place)
  w.nav.dirty = true
}

/** Completa o par de torres do nível, sempre por dentro da muralha e no trecho mais desprotegido. */
function ringTowers(w: World, type: BuildingId, place: (t: BuildingId, cx: number, cz: number) => boolean) {
  const { x0, x1, z0, z1 } = ringBounds(w)
  const mid = GRID / 2 - 2
  // as torres dos níveis 2 a 4 usam os mesmos tipos e já contam
  const want = 2 + (type === 'torre_arqueiros' ? 3 : type === 'torre_magica' ? 1 : 0)
  const spots: [number, number][] = []
  for (let i = x0 + 2; i <= x1 - 3; i++) if (i + 1 < mid || i > mid + 3) spots.push([i, z0 + 2], [i, z1 - 3])
  for (let i = z0 + 3; i <= z1 - 4; i++) if (i + 1 < mid || i > mid + 3) spots.push([x0 + 2, i], [x1 - 3, i])
  for (let n = w.buildings.filter(b => b.ring && b.type === type).length; n < want; n++) {
    w.nav.rebuild(w.buildings, w.castle)
    const towers = w.buildings.filter(b => b.def.attack && b !== w.castle)
    const far = ([cx, cz]: [number, number]) => Math.min(...towers.map(b => Math.pow(b.cx - cx, 2) + Math.pow(b.cz - cz, 2)), 1e6)
    const order = spots.map(s => [far(s), s] as const).sort((a, b) => b[0] - a[0])
    if (!order.some(([, s]) => w.nav.keepsExit(new Set([0, 1].flatMap(i => [0, 1].map(j => cellIndex(s[0] + i, s[1] + j)))), w.castle) && place(type, s[0], s[1]))) return
  }
}

const list: Actor[] = []

/** Obras, torres de defesa, castelo e espinhos. */
export function updateBuildings(w: World, dt: number) {
  const mul = () => Math.max(0, 1 + (w.mods.towerDmgPct ?? 0) / 100) * lastStand(w)
  // torre de jogador usa as cartas do dono; o castelo e o que veio com ele, as melhores do grupo
  const each = w.seats.length > 1 ? w.seats.map((_, i) => w.as(i, mul)) : null
  const best = each ? Math.max(...each) : mul()
  const was = w.seat
  const fire = workshopFire(w)
  const wear = 0.004 / (1 + w.bestLevel('oficina') * BALANCE.fortress.workshopTrap)
  for (const b of w.buildings) {
    w.focus(b.seat)
    const towerMul = each && b !== w.castle && !b.ring ? each[b.seat]! : best
    b.flash = Math.max(0, b.flash - dt * 5)
    b.attackAnim = Math.max(0, b.attackAnim - dt * 3)
    if (b.buildT > 0) {
      b.buildT -= dt * workSpeed(w)
      b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * 0.7 * dt) / b.buildTotal)
      if (b.buildT <= 0) {
        b.buildT = 0
        b.paid = null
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
          b.hp -= b.maxHp * wear
        }
        if (b.hp <= 0) {
          w.emit({ t: 'collapse', b })
          w.removeBuilding(b)
          onBuildingLost(w, b)
        }
      }
      continue
    }
    const a = b.def.attack
    if (!a || b.type === 'braseiro') continue
    b.cd -= dt
    if (b.cd > 0) continue
    const castle = b === w.castle
    // o que veio de graça com o castelo não abre a formação cerrada
    const given = !garrisoned(w, b)
    const range = towerRange(w, b)
    const t = pickTowerTarget(w, b, range)
    if (!t) {
      b.cd = 0.2
      continue
    }
    b.aim = Math.atan2(t.x - b.x, t.z - b.z)
    b.attackAnim = 1
    const dmg = (castle ? BALANCE.castle.dmg(b.level) : a.dmg * BALANCE.building.levelStat(b.level)) * towerMul * watchOf(w, b).dmg * fortTowerDmg(w, b.type) * (w.event?.id === 'tempestade' && a.projectile === 'raio' ? 1.5 : 1)
    b.cd = a.interval / (1 + (b.level - 1) * 0.03) / tuned(w, b) / fire
    const top = w.map.groundHeight(b.x, b.z) + b.def.height
    if (a.projectile === 'raio') {
      chainLightning(w, { x: b.x, y: top, z: b.z }, t, 3 + Math.floor(b.level / 3), dmg, { tower: true, keep: given })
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
      p.keep = given
      p.dmg = dmg
      p.splash = a.splash ? a.splash * (1 + (b.level - 1) * 0.05) : 0
      p.speed = p.kind === 'flecha' ? 34 : p.kind === 'bala' ? 26 : p.kind === 'fogo' ? 22 : 20
      p.effect = a.effect ?? null
      p.effectPower = 1 + (b.level - 1) * 0.12
      if (b.type === 'torre_draconica') {
        p.size = 2.6
        const q = BALANCE.fortress.breath
        const { x, z } = tg
        w.after(Math.hypot(x - b.x, z - b.z) / p.speed, () => addZone(w, 'chamas', x, z, q.r, q.t, q.every, q.dmg, 'fogo'))
      }
      launch(w, p, b.x, top, b.z, tg)
    }
    w.sfx(a.projectile === 'flecha' ? 'besta' : a.projectile === 'bala' ? 'canhao' : a.projectile === 'fogo' ? 'fogo' : a.projectile === 'gelo' ? 'gelo' : a.projectile === 'arcano' ? 'cajado' : 'magia', b.x, b.z)
  }
  w.focus(was)
}

/** Prioriza quem está mais perto do castelo, ignorando bandidos parados. */
function pickTowerTarget(w: World, b: Building, range: number, skip = 0): Unit | null {
  const n = w.hash.query(b.x, b.z, range, FOE, list)
  let best: Unit | null = null
  let score = 1e9
  for (let i = 0; i < n; i++) {
    const u = list[i] as Unit
    if ((u.camp && !u.target) || u.hid) continue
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
