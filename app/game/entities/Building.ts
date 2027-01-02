import { BALANCE } from '../data/balance'
import { BUILDINGS, type BuildingDef } from '../data/buildings'
import type { BuildingId, Cost, ResourceKey } from '../data/types'
import { CELL, HALF } from '../core/WorldMap'
import { ALLY, Actor } from './Actor'

export class Building extends Actor {
  type: BuildingId
  def: BuildingDef
  level = 1
  cx: number
  cz: number
  /** 0..3 (múltiplos de 90°) */
  turn: number
  /** segundos restantes de obra */
  buildT = 0
  buildTotal = 1
  cd = 0
  hw: number
  hd: number
  aim = 0
  ring = false
  /** cooperativo: era de quem saiu, e agora qualquer um evolui ou vende */
  common = false
  attackAnim = 0
  prodT = 0
  /** o que foi pago pela obra em andamento: permite cancelar sem perda */
  paid: { cost: Cost; fresh: boolean; hp: number } | null = null

  constructor(type: BuildingId, cx: number, cz: number, turn: number) {
    super()
    this.kind = 'building'
    this.team = ALLY
    this.type = type
    this.def = BUILDINGS[type]
    this.cx = cx
    this.cz = cz
    this.turn = turn
    const [w, d] = footprint(type, turn)
    this.hw = (w * CELL) / 2
    this.hd = (d * CELL) / 2
    this.setPos(cx * CELL - HALF + this.hw, cz * CELL - HALF + this.hd)
    this.rot = this.prot = (turn * Math.PI) / 2
    this.radius = Math.max(this.hw, this.hd)
  }

  get w() { return Math.round((this.hw * 2) / CELL) }
  get d() { return Math.round((this.hd * 2) / CELL) }
  get ready() { return this.alive && this.buildT <= 0 }
}

export function footprint(type: BuildingId, turn: number): [number, number] {
  const d = BUILDINGS[type]
  return turn % 2 === 0 ? [d.w, d.d] : [d.d, d.w]
}

/** Do nível 6 em diante o quartel fica caro e resistente mais devagar: são quinze níveis para crescer o exército. */
export const growth = (type: BuildingId, level: number) => (type === 'quartel' && level > 6 ? 6 + (level - 6) * 0.5 : level)

export function buildingMaxHp(type: BuildingId, level: number, castlePct = 0): number {
  if (type === 'castelo') return Math.round(BALANCE.castle.hp(level) * (1 + castlePct / 100))
  return Math.round(BUILDINGS[type].hp * BALANCE.building.levelStat(growth(type, level)))
}

const KEYS: ResourceKey[] = ['gold', 'wood', 'stone', 'crystals']
export function scaleCost(cost: Cost, k: number): Cost {
  const out: Cost = {}
  for (const r of KEYS) if (cost[r]) out[r] = Math.max(1, Math.round(cost[r]! * k))
  return out
}

/** Custo para subir do nível atual para o próximo. */
export function upgradeCost(type: BuildingId, level: number, discount = 0): Cost {
  if (type === 'castelo') return scaleCost(BALANCE.castle.upgradeCost(level), 1 - discount / 100)
  const c = scaleCost(BUILDINGS[type].cost, BALANCE.building.levelCost(growth(type, level)) * (1 - discount / 100))
  if (level >= 5) c.crystals = (c.crystals ?? 0) + (type === 'muralha' ? 0 : level - 4)
  return c
}
