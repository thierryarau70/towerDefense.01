import type { World } from '../core/World'
import { cellCenter, cellIndex, GRID, toCell } from '../core/WorldMap'
import { angleTo, lerpAngle } from '../core/math'
import type { Cost, ResourceKey } from '../data/types'
import { scaleCost, type Building } from '../entities/Building'
import { Worker } from '../entities/Worker'
import { pointToActor } from './CollisionSystem'
import { repairCost } from './ConstructionSystem'
import { workshopWork } from './FortressSystem'
import { handsOn } from './PhalanxSystem'

export const maxBuilders = (w: World) => Math.min(5, 1 + w.castle.level)
export const builderCost = (w: World): Cost => scaleCost({ gold: 90, wood: 60 }, Math.pow(1.7, w.builders.length))
/** Vida devolvida por segundo por construtor. */
export const repairRate = (w: World, b: Building) => (16 + w.castle.level * 8 + b.maxHp * 0.02) * workshopWork(w)

export function addBuilder(w: World) {
  const k = new Worker()
  const p = w.nav.nearestFree(w.castle.x + 3 + w.builders.length * 1.4, w.castle.z + 9, 0)
  k.x = k.px = p.x
  k.z = k.pz = p.z
  w.builders.push(k)
  return k
}

export function hireBuilder(w: World): string | null {
  if (w.builders.length >= maxBuilders(w)) return w.builders.length >= 5 ? 'Limite de construtores atingido' : 'Evolua o castelo para contratar mais'
  const c = builderCost(w)
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c, 'obras')
  const k = addBuilder(w)
  w.sfx('pronto', k.x, k.z)
  w.notice('Construtor contratado: ele repara a base sozinho', 'bom', 'hammer-nails')
  return null
}

const needs = (w: World, b: Building) => b.alive && (b.buildT > 0 || (w.autoRepair && b.hp < b.maxHp - 0.5))

/** O tipo que o jogador pediu para consertar antes. */
const first = (w: World, b: Building) => w.repairFirst === 'castelo' ? b === w.castle : w.repairFirst === 'muros' ? !!b.def.gate || b.type === 'muralha' || b.type === 'barricada' : w.repairFirst === 'torres' && !!b.def.attack && b !== w.castle

function choose(w: World, k: Worker): Building | null {
  let best: Building | null = null
  let score = 1e9
  for (const b of w.buildings) {
    if (!needs(w, b)) continue
    const busy = w.builders.filter(o => o !== k && o.target === b.id).length
    // obras primeiro, depois o que está mais perto de cair
    const s = Math.hypot(b.x - k.x, b.z - k.z) * 0.6 + (b.buildT > 0 ? 0 : (b.hp / b.maxHp) * 40) + busy * (b === w.castle ? 8 : 40) - (first(w, b) ? 120 : 0)
    if (s < score) {
      score = s
      best = b
    }
  }
  return best
}

function route(w: World, k: Worker, b: Building) {
  const goals: number[] = []
  for (let j = -1; j <= b.d; j++) for (let i = -1; i <= b.w; i++) {
    const x = b.cx + i
    const z = b.cz + j
    if (x < 0 || z < 0 || x >= GRID || z >= GRID) continue
    if ((i < 0 || i >= b.w) && (j < 0 || j >= b.d)) continue
    const c = cellIndex(x, z)
    if (w.nav.allyCost[c]) goals.push(c)
  }
  k.field.compute(goals, w.nav.allyCost)
}

export function updateBuilders(w: World, dt: number) {
  for (let i = 0; i < w.builders.length; i++) {
    const k = w.builders[i]!
    k.px = k.x
    k.pz = k.z
    k.prot = k.rot
    k.pwalk = k.walk
    k.pswing = k.swing
    k.swing = Math.max(0, k.swing - dt * 2.2)
    k.thinkT -= dt
    let b = k.target ? w.buildingById.get(k.target) : undefined
    if (k.thinkT <= 0 || (b && !needs(w, b))) {
      k.thinkT = 1.6 + i * 0.13
      if (!b || !needs(w, b)) {
        b = choose(w, k) ?? undefined
        k.target = b?.id ?? 0
      }
      if (b) route(w, k, b)
    }
    let tx = w.castle.x + 5 + i * 1.6
    let tz = w.castle.z + 9.5
    let working = false
    if (b) {
      if (pointToActor(k.x, k.z, b) < 1.5) working = true
      else {
        const c = cellIndex(toCell(k.x), toCell(k.z))
        const n = k.field.next[c]!
        if (n >= 0) {
          tx = cellCenter(n % GRID)
          tz = cellCenter((n / GRID) | 0)
        } else if (k.field.dist[c] !== 0) {
          // sem caminho: larga a tarefa e tenta outra depois
          const p = w.nav.nearestFree(k.x, k.z, 0)
          k.x = p.x
          k.z = p.z
          k.target = 0
          continue
        } else {
          tx = b.x
          tz = b.z
        }
      }
    }
    if (working && b) {
      k.move += (0 - k.move) * Math.min(1, dt * 10)
      k.rot = lerpAngle(k.rot, angleTo(b.x - k.x, b.z - k.z), Math.min(1, dt * 8))
      work(w, k, b, dt)
      continue
    }
    const dx = tx - k.x
    const dz = tz - k.z
    const d = Math.hypot(dx, dz)
    if (!b && (d < 0.4 || !w.nav.clearLine(k.x, k.z, tx, tz, 0))) {
      k.move += (0 - k.move) * Math.min(1, dt * 10)
      continue
    }
    const sp = Math.min(5.6 * dt, d)
    if (d > 1e-3) {
      k.x += (dx / d) * sp
      k.z += (dz / d) * sp
      k.rot = lerpAngle(k.rot, angleTo(dx, dz), Math.min(1, dt * 9))
    }
    k.move += (0.75 - k.move) * Math.min(1, dt * 8)
    k.walk += dt * 11
  }
}

function work(w: World, k: Worker, b: Building, dt: number) {
  if (b.buildT > 0) b.buildT = Math.max(0.01, b.buildT - dt * workshopWork(w))
  else {
    const v = Math.min(b.maxHp - b.hp, repairRate(w, b) * (b === w.castle ? handsOn(w) : 1) * dt)
    // mesmo preço do reparo manual, cobrado aos poucos
    const full = repairCost(b)
    const part = v / Math.max(1, b.maxHp - b.hp)
    const keys = Object.keys(full) as ResourceKey[]
    if (keys.some(r => w.res[r] < full[r]! * part + 1)) {
      if (w.brokeT <= 0) {
        w.brokeT = 40
        w.notice('Construtores parados: faltam recursos para reparar', 'ruim', 'hammer-nails')
      }
      return
    }
    for (const r of keys) w.res[r] -= full[r]! * part
    b.hp = Math.min(b.maxHp, b.hp + v)
    w.stats.repaired += v
  }
  k.hitT -= dt
  if (k.hitT <= 0) {
    k.hitT = 0.62
    k.swing = 1
    w.emit({ t: 'spark', x: k.x + Math.sin(k.rot) * 0.9, y: w.map.height(k.x, k.z) + 1.1, z: k.z + Math.cos(k.rot) * 0.9, type: 'fisico' })
    w.sfx('martelo', k.x, k.z)
  }
}
