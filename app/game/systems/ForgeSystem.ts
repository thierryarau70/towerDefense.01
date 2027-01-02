import type { World } from '../core/World'
import { AFFIXES, ITEM_BASES, SETS, type EquipSlot, type Item, type SetId } from '../data/equipment'
import type { Mats } from '../data/materials'
import { FORGE_NEEDS, RUNE_COST, RUNES, SOCKETS, type RuneId } from '../data/runes'
import type { Cost, EffectKey, StatKey, StatMods } from '../data/types'
import { RARITIES, RARITY_ORDER } from '../data/upgrades'
import { findItem, LEGEND_EFFECTS, renameItem, rollMods } from './LootSystem'

export const plusMul = (it: Item) => 1 + it.plus * 0.12
const rank = (it: Item) => RARITY_ORDER.indexOf(it.rarity)

/** Percorre tudo que o equipamento concede: atributos, runas, efeitos e bônus de conjunto. Devolve as peças de cada conjunto. */
export function eachGear(eq: Partial<Record<EquipSlot, Item>>, add: (m: StatMods, k: number) => void, eff?: (e: EffectKey) => void) {
  const sets: Partial<Record<SetId, number>> = {}
  for (const it of Object.values(eq)) {
    if (!it) continue
    add(it.mods, plusMul(it))
    for (const r of it.runes ?? []) if (RUNES[r]) add(RUNES[r].mods, 1)
    if (it.effect) eff?.(it.effect)
    if (it.set) sets[it.set] = (sets[it.set] ?? 0) + 1
  }
  for (const s of Object.keys(sets) as SetId[]) {
    if (sets[s]! >= 2) add(SETS[s].bonus2, 1)
    if (sets[s]! >= 4) {
      add(SETS[s].bonus4, 1)
      if (SETS[s].effect4) eff?.(SETS[s].effect4)
    }
  }
  return sets
}

/** O que muda ao vestir `it` em `slot`, contando runas e conjuntos ganhos ou perdidos. */
export function gearDelta(eq: Partial<Record<EquipSlot, Item>>, slot: EquipSlot, it: Item) {
  const d: StatMods = {}
  const sum = (sign: number) => (m: StatMods, k: number) => { for (const s of Object.keys(m) as StatKey[]) d[s] = (d[s] ?? 0) + m[s]! * k * sign }
  const before = eachGear(eq, sum(-1))
  const after = eachGear({ ...eq, [slot]: it }, sum(1))
  const sets = (Object.keys({ ...before, ...after }) as SetId[]).map(id => ({ id, from: before[id] ?? 0, to: after[id] ?? 0 })).filter(s => s.from !== s.to)
  return { stats: (Object.keys(d) as StatKey[]).map(k => ({ k, v: d[k]! })).filter(x => Math.abs(x.v) >= 0.05), sets }
}

/* ------------------------------------------------------------ custos */

export const dustOf = (it: Item) => Math.round(Math.pow(2, rank(it)) * (1 + it.plus * 0.25))
export const refineCost = (w: World, it: Item): { res: Cost; mats: Mats } => {
  const d = Math.max(0, w.level - it.ilvl)
  return { res: { gold: Math.round((20 + d * 7) * RARITIES[it.rarity].mult) }, mats: { po: Math.max(1, Math.round((1 + d / 8) * (1 + rank(it) * 0.6))) } }
}
export const reforgeCost = (it: Item): { res: Cost; mats: Mats } => ({ res: { gold: Math.round((40 + it.ilvl * 4) * RARITIES[it.rarity].mult) }, mats: { insignia: 1, po: 1 + rank(it) } })
export const fuseCost = (it: Item): { res: Cost; mats: Mats } => ({ res: { gold: Math.round((60 + it.ilvl * 5) * RARITIES[it.rarity].mult) }, mats: rank(it) >= 3 ? { insignia: 2 } : {} })
export const crownCost = (it: Item): { res: Cost; mats: Mats } => ({ res: { gold: 800 + it.ilvl * 20 }, mats: { coroa: 1 } })

export const hasMats = (w: World, m: Mats) => (Object.keys(m) as (keyof Mats)[]).every(k => (w.mats[k] ?? 0) >= m[k]!)
function pay(w: World, c: { res: Cost; mats: Mats }): string | null {
  if (!hasMats(w, c.mats)) return 'Faltam materiais'
  if (!w.canAfford(c.res)) return 'Recursos insuficientes'
  w.pay(c.res, 'forja')
  for (const k of Object.keys(c.mats) as (keyof Mats)[]) w.mats[k] = w.mats[k]! - c.mats[k]!
  return null
}
const need = (w: World, k: keyof typeof FORGE_NEEDS) => w.bestLevel('ferreiro') >= FORGE_NEEDS[k] ? null : `Precisa do Ferreiro no nível ${FORGE_NEEDS[k]}`
function done(w: World) {
  w.recalc()
  w.sfx('construir')
  return null
}

/* ------------------------------------------------------------ desmontar */

/** Desfaz itens da mochila em pó. Bloqueados nunca entram; as runas voltam para a bolsa. */
export function dismantle(w: World, uids: readonly string[]): number {
  const out = new Set(uids)
  const gone = w.bag.filter(b => out.has(b.uid) && !b.lock)
  if (!gone.length) return 0
  for (const it of gone) freeRunes(w, it)
  w.bag = w.bag.filter(b => !gone.includes(b))
  const po = gone.reduce((t, it) => t + dustOf(it), 0)
  w.mats.po = (w.mats.po ?? 0) + po
  w.sfx('construir')
  return po
}

/* ------------------------------------------------------------ serviços */

/** Refino: leva o item ao nível da wave atual, sem mexer em quais atributos ele tem. */
export function refineItem(w: World, uid: string): string | null {
  const it = findItem(w, uid)
  if (!it) return 'Item não encontrado'
  const no = need(w, 'refinar')
  if (no) return no
  if (it.ilvl >= w.level) return 'O item já acompanha a wave atual'
  const e = pay(w, refineCost(w, it))
  if (e) return e
  const main = ITEM_BASES[it.kind].main
  for (const k of Object.keys(it.mods) as StatKey[]) {
    const af = AFFIXES.find(a => a.key === k)
    const [b, p] = main[k] ?? (af ? [af.base, af.per] : [1, 0])
    const v = it.mods[k]! * ((b + p * w.level) / (b + p * it.ilvl))
    it.mods[k] = v >= 5 || k === 'leadership' ? Math.round(v) : Math.round(v * 10) / 10
  }
  it.ilvl = w.level
  return done(w)
}

/** Reforja: sorteia de novo os atributos secundários. Nome, conjunto, efeito, runas e aprimoramento ficam. */
export function reforgeItem(w: World, uid: string): string | null {
  const it = findItem(w, uid)
  if (!it) return 'Item não encontrado'
  const no = need(w, 'reforjar')
  if (no) return no
  if (it.unique) return 'Uma peça única não muda de atributos'
  if (!rank(it)) return 'Itens comuns não têm atributos secundários'
  const e = pay(w, reforgeCost(it))
  if (e) return e
  it.mods = rollMods(w.rng, it.kind, it.ilvl, it.rarity)
  return done(w)
}

/** Os dois sacrifícios que a fusão escolheria: mesma raridade, sem trava nem favorito, os mais fracos primeiro. */
export const fuseFodder = (w: World, it: Item) => w.bag.filter(b => b.uid !== it.uid && b.rarity === it.rarity && !b.lock && !b.fav && !b.unique).sort((a, b) => a.ilvl + a.plus * 3 - b.ilvl - b.plus * 3).slice(0, 2)

/** Fusão: três itens da mesma raridade viram um da raridade seguinte, no tipo do primeiro. Vai até lendário. */
export function fuseItem(w: World, uid: string): string | null {
  const it = findItem(w, uid)
  if (!it) return 'Item não encontrado'
  const no = need(w, 'fundir')
  if (no) return no
  if (it.unique) return 'Uma peça única não pode ser fundida'
  if (rank(it) >= 4) return 'A fusão vai até lendário'
  const food = fuseFodder(w, it)
  if (food.length < 2) return `Faltam itens ${RARITIES[it.rarity].name.toLowerCase()}s livres na mochila`
  const e = pay(w, fuseCost(it))
  if (e) return e
  for (const f of food) freeRunes(w, f)
  w.bag = w.bag.filter(b => !food.includes(b))
  raise(w, it, RARITY_ORDER[rank(it) + 1]!, Math.max(it.ilvl, ...food.map(f => f.ilvl)))
  return done(w)
}

/** Um fragmento da coroa de Aetherion torna qualquer item mítico. */
export function crownItem(w: World, uid: string): string | null {
  const it = findItem(w, uid)
  if (!it) return 'Item não encontrado'
  const no = need(w, 'coroar')
  if (no) return no
  if (it.rarity === 'mitico') return 'O item já é mítico'
  const e = pay(w, crownCost(it))
  if (e) return e
  raise(w, it, 'mitico', Math.max(it.ilvl, w.level))
  return done(w)
}

function raise(w: World, it: Item, rarity: Item['rarity'], ilvl: number) {
  it.rarity = rarity
  it.ilvl = ilvl
  it.mods = rollMods(w.rng, it.kind, ilvl, rarity)
  if (rank(it) >= 4) it.effect ??= w.rng.pick(LEGEND_EFFECTS)
  renameItem(w.rng, it)
}

/* ------------------------------------------------------------ runas */

const freeRunes = (w: World, it: Item) => { for (const r of it.runes ?? []) w.runes[r] = (w.runes[r] ?? 0) + 1 }

export function carveRune(w: World, r: RuneId): string | null {
  const e = need(w, 'runas') ?? pay(w, { res: {}, mats: RUNE_COST })
  if (e) return e
  w.runes[r] = (w.runes[r] ?? 0) + 1
  w.sfx('construir')
  return null
}
export function setRune(w: World, uid: string, r: RuneId): string | null {
  const it = findItem(w, uid)
  if (!it) return 'Item não encontrado'
  if (!w.runes[r]) return 'Você não tem essa runa'
  if ((it.runes?.length ?? 0) >= SOCKETS[it.rarity]) return SOCKETS[it.rarity] ? 'Todos os encaixes estão ocupados' : 'Só itens raros ou melhores têm encaixe'
  w.runes[r]!--
  ;(it.runes ??= []).push(r)
  return done(w)
}
/** Tirar uma runa não custa nada e não a destrói. */
export function pullRune(w: World, uid: string, i: number): string | null {
  const it = findItem(w, uid)
  const r = it?.runes?.[i]
  if (!it || !r) return 'Encaixe vazio'
  it.runes!.splice(i, 1)
  w.runes[r] = (w.runes[r] ?? 0) + 1
  return done(w)
}
