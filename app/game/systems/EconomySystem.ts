import { nearestHero, workShare } from './CrewSystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { Cost, ResourceKey } from '../data/types'
import type { Building } from '../entities/Building'
import { fort } from './FortressSystem'
import { heal } from './CombatSystem'
import { ALLY, type Actor } from '../entities/Actor'
import { poiIncome } from './PoiSystem'

export interface Pickup { kind: ResourceKey; x: number; z: number; v: number; life: number; fly: number; id: number }

export function spawnPickup(w: World, kind: ResourceKey, x: number, z: number, v: number) {
  if (w.pickups.length >= BALANCE.economy.maxPickups) {
    // junta com a primeira pilha do mesmo tipo em vez de criar mais entidades
    const p = w.pickups.find(q => q.kind === kind)
    if (p) {
      p.v += v
      return
    }
  }
  w.pickups.push({ kind, x: x + w.rng.range(-0.7, 0.7), z: z + w.rng.range(-0.7, 0.7), v, life: BALANCE.economy.pickupLife, fly: 0, id: w.serial.next++ })
}

export function updatePickups(w: World, dt: number) {
  if (!w.pickups.length) return
  let h = w.hero
  const many = w.heroes.length > 1
  let coins = 0
  for (const p of w.pickups) {
    p.life -= dt
    if (many) h = nearestHero(w, p.x, p.z)
    const r2 = Math.pow(h.stats.pickup, 2)
    if (h.alive) {
      const dx = h.x - p.x
      const dz = h.z - p.z
      const d2 = dx * dx + dz * dz
      if (p.fly > 0 || d2 < r2) {
        p.fly += dt
        const d = Math.sqrt(d2) || 1
        const s = Math.min(d, (9 + p.fly * 46) * dt)
        p.x += (dx / d) * s
        p.z += (dz / d) * s
        if (d < 1.1) {
          // o que um apanha é de todos
          w.each(() => w.gain({ [p.kind]: p.v }))
          p.life = -99
          coins++
        }
        continue
      }
    }
    if (p.life <= 0) {
      // os aldeões recolhem o que ficou para trás, com perda
      w.each(() => w.gain({ [p.kind]: p.v * BALANCE.economy.autoCollectRatio }))
      p.life = -99
    }
  }
  if (coins) w.sfx('moeda', h.x, h.z)
  w.pickups = w.pickups.filter(p => p.life > -90)
}

export function income(w: World): Record<ResourceKey, number> {
  const out = { gold: 0, wood: 0, stone: 0, crystals: 0 }
  const k = 1 + (w.mods.resourcePct ?? 0) / 100
  for (const b of w.buildings) {
    if (!b.ready) continue
    const y = yieldOf(w, b)
    if (y) for (const r of Object.keys(y) as ResourceKey[]) out[r] += y[r]!
  }
  poiIncome(w, out)
  for (const r of Object.keys(out) as ResourceKey[]) out[r] *= k * incomeK(w, r)
  return out
}
const incomeK = (w: World, r: ResourceKey) => (w.event?.id === 'colheita' ? 3 : 1) * (w.map.def.land.income[r] ?? 1)

/** Produção básica por segundo de uma construção, antes dos bônus do reino. */
function yieldOf(w: World, b: Building, level = b.level): Cost | null {
  const l = Math.pow(level, 1.15) * workShare(w)
  if (b.type === 'mina') {
    const vein = w.map.pois.some(p => p.kind === 'veio' && Math.pow(p.x - b.x, 2) + Math.pow(p.z - b.z, 2) < 100)
    return { gold: 0.5 * l * (vein ? 2 : 1), stone: 0.35 * l }
  }
  if (b.type === 'fazenda') return { wood: 0.75 * l, gold: 0.12 * l }
  return b === w.castle ? { gold: 0.3 * level, wood: 0.4 * level, stone: 0.2 * level } : null
}
/** O que esta construção entrega por minuto, já com todos os bônus. */
export function perMinute(w: World, b: Building, level = b.level): Cost | null {
  const y = yieldOf(w, b, level)
  if (!y) return null
  const k = 1 + (w.mods.resourcePct ?? 0) / 100
  return Object.fromEntries((Object.keys(y) as ResourceKey[]).map(r => [r, Math.round(y[r]! * k * incomeK(w, r) * 60)]))
}

const list: Actor[] = []
export function updateEconomy(w: World, dt: number) {
  w.econT += dt
  if (w.econT < 0.5) return
  const t = w.econT
  w.econT = 0
  w.each(() => w.gain(income(w), t))
  for (const b of w.buildings) {
    if (b.type === 'hospital' && b.ready) {
      const n = w.hash.query(b.x, b.z, 13 + b.level, ALLY, list)
      const v = (3 + b.level * 2.4) * (1 + w.castle.level * 0.15)
      for (let i = 0; i < n; i++) heal(w, list[i]!, v * t, false)
    } else if (b.type === 'posto' && b.ready) {
      const n = w.hash.query(b.x, b.z, BALANCE.fortress.outpostLight, ALLY, list)
      for (let i = 0; i < n; i++) heal(w, list[i]!, BALANCE.fortress.outpostHeal * b.level * t, false)
    }
  }
  if (w.castle.alive && !fort(w)?.noRegen) w.castle.hp = Math.min(w.castle.maxHp, w.castle.hp + w.castle.maxHp * BALANCE.castle.regen * t * (w.wave.phase === 'prep' ? 4 : 1))
}

type Goods = Exclude<ResourceKey, 'gold'>
/** Quantos lotes o jogador consegue trocar agora. */
export function tradeMax(w: World, kind: Goods, mode: 'comprar' | 'vender') {
  const { lot, buy } = tradePrice(w, kind)
  return Math.max(0, mode === 'comprar' ? Math.floor(w.res.gold / buy) : Math.floor(w.res[kind] / lot))
}

/** Troca no mercado: vende um recurso ou compra com ouro. Lotes de 50 (cristais: 1), `n` lotes de uma vez pelo mesmo preço cada. */
export function trade(w: World, kind: Goods, mode: 'comprar' | 'vender', n = 1): boolean {
  const lvl = w.bestLevel('mercado')
  if (!lvl) return false
  if (!Number.isInteger(n) || n < 1 || n > tradeMax(w, kind, mode)) return false
  const { lot, buy, sell } = tradePrice(w, kind)
  if (mode === 'comprar') {
    w.res.gold -= buy * n
    w.res[kind] += lot * n
  } else {
    w.res[kind] -= lot * n
    w.res.gold += sell * n
  }
  w.sfx('compra')
  return true
}
export function tradePrice(w: World, kind: Goods) {
  const lvl = Math.max(1, w.bestLevel('mercado'))
  const lot = kind === 'crystals' ? 1 : 50
  const unit = kind === 'wood' ? 1 : kind === 'stone' ? 1.3 : 110
  const r = BALANCE.economy.marketRates
  return { lot, buy: Math.round(lot * unit * (r.buy - lvl * 0.06)), sell: Math.round(lot * unit * (r.sell + lvl * 0.05)) }
}
