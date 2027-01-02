import { crewFoe } from './CrewSystem'
import { journeyBoss } from './JourneySystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { AFFIXES, ITEM_BASES, RARITY_AFFIXES, SETS, type EquipSlot, EQUIP_SLOTS, type Item, type SetId, type SlotKind } from '../data/equipment'
import { bossMats, heartItem, type MatId } from '../data/materials'
import type { BossId, Cost, EffectKey, Rarity, StatKey } from '../data/types'
import { RARITIES, RARITY_ORDER } from '../data/upgrades'
import type { Unit } from '../entities/Unit'
import { stamp, type Rng } from '../core/math'
import { ENEMIES } from '../data/enemies'
import { spawnPickup } from './EconomySystem'
import { goblinLoot } from './WorldEventSystem'
import { NIGHT } from '../data/daynight'

export const LEGEND_EFFECTS: EffectKey[] = ['flame', 'shock', 'frost', 'poison', 'thorns', 'aura', 'explode', 'execute', 'shield', 'pierce']
const EPITHETS: Record<Rarity, string[]> = {
  comum: ['de Segunda Mão', 'Simples', 'de Recruta'], incomum: ['de Viajante', 'de Aço Claro', 'da Patrulha'], raro: ['do Capitão', 'das Runas', 'da Vigília'],
  epico: ['do Juramento', 'da Tempestade', 'do Carrasco'], lendario: ['dos Reis Antigos', 'da Última Muralha', 'do Eclipse'], mitico: ['do Bastião Eterno', 'da Primeira Chama', 'do Fim dos Tempos'],
}
export const BAG_LIMIT = 40

export function rollRarity(rng: Rng, luck: number, min: Rarity = 'comum'): Rarity {
  const from = RARITY_ORDER.indexOf(min)
  const opts = RARITY_ORDER.slice(from)
  return rng.weighted(opts, r => RARITIES[r].weight * (r === 'comum' ? 1 / (1 + luck * 0.15) : r === 'incomum' ? 1 : 1 + luck * 0.18))!
}

/** Atributos de um item: o principal do tipo e os afixos da raridade. */
export function rollMods(rng: Rng, k: SlotKind, ilvl: number, rarity: Rarity): Item['mods'] {
  const base = ITEM_BASES[k]
  const mult = RARITIES[rarity].mult
  const mods: Item['mods'] = {}
  const round = (v: number) => Math.max(0.5, Math.round(v * 10) / 10)
  const add = (key: StatKey, v: number) => {
    const whole = v >= 5 || key === 'leadership' || key === 'armor' || key === 'hp'
    mods[key] = (mods[key] ?? 0) + (whole ? Math.max(1, Math.round(v)) : round(v))
  }
  const m = Math.pow(mult, 0.6)
  for (const key of Object.keys(base.main) as StatKey[]) {
    const [b, p] = base.main[key]!
    add(key, (b + p * ilvl) * m)
  }
  const pool = AFFIXES.slice()
  for (let a = 0; a < RARITY_AFFIXES[rarity]; a++) {
    const af = pool.splice(rng.int(0, pool.length - 1), 1)[0]!
    add(af.key, (af.base + af.per * ilvl) * rng.range(0.75, 1.2) * Math.pow(mult, 0.35))
  }
  return mods
}

/** Nome novo depois de subir de raridade; peças de conjunto mantêm o nome. */
export function renameItem(rng: Rng, it: Item) {
  if (!it.set) it.name = `${rng.pick(ITEM_BASES[it.kind].names)} ${rng.pick(EPITHETS[it.rarity])}`
}

export function makeItem(rng: Rng, ilvl: number, rarity: Rarity, kind?: SlotKind): Item {
  const k = kind ?? rng.pick(Object.keys(ITEM_BASES) as SlotKind[])
  const base = ITEM_BASES[k]
  const i = rng.int(0, base.names.length - 1)
  const mods = rollMods(rng, k, ilvl, rarity)
  const item: Item = {
    uid: `${stamp().toString(36)}${Math.floor(rng.next() * 1e9).toString(36)}`,
    kind: k, rarity, ilvl, plus: 0, mods,
    icon: base.icons[i % base.icons.length]!,
    name: `${base.names[i]} ${rng.pick(EPITHETS[rarity])}`,
  }
  const idx = RARITY_ORDER.indexOf(rarity)
  if (idx >= 2 && rng.chance(0.25 + idx * 0.1)) {
    item.set = rng.pick(Object.keys(SETS) as SetId[])
    item.name = `${base.names[i]} (${SETS[item.set].name})`
  }
  if (idx >= 4 || (idx === 3 && rng.chance(0.25))) item.effect = rng.pick(LEGEND_EFFECTS)
  return item
}

export function giveItem(w: World, it: Item, from: string) {
  it.from = `${from}, wave ${w.wave.n}`
  w.stats.items++
  if (it.rarity === 'lendario' || it.rarity === 'mitico') w.stats.legendaryItems++
  const free = EQUIP_SLOTS.find(s => s.kind === it.kind && !w.equipped[s.id])
  if (free) {
    w.equipped[free.id] = it
    w.recalc()
    w.notice(`${it.name} equipado`, 'bom', it.icon)
  } else if (!it.unique && RARITY_ORDER.indexOf(it.rarity) < w.autoSell) {
    w.gain({ gold: sellValue(it) })
    w.notice(`${it.name} vendido: ${sellValue(it)} de ouro`, 'info', it.icon)
  } else if (w.bag.length < BAG_LIMIT) {
    w.bag.push(it)
    w.notice(`${it.name} guardado`, RARITY_ORDER.indexOf(it.rarity) >= 3 ? 'epico' : 'bom', it.icon)
  } else {
    w.gain({ gold: sellValue(it) })
    w.notice(`Mochila cheia: ${it.name} vendido`, 'info', it.icon)
  }
  w.sfx('item')
}

export const sellValue = (it: Item) => Math.round((8 + it.ilvl * 2.2) * RARITIES[it.rarity].mult * (1 + it.plus * 0.3))
export const forgeCost = (it: Item): Cost => {
  const k = (30 + it.ilvl * 4) * RARITIES[it.rarity].mult * (1 + it.plus * 0.55)
  return { gold: Math.round(k), stone: Math.round(k * 0.2), crystals: it.plus >= 5 ? it.plus - 4 : 0 }
}
export const FORGE_MAX = (forgeLevel: number) => 2 + forgeLevel * 2

export function equipItem(w: World, uid: string, slot?: EquipSlot): boolean {
  const it = w.bag.find(b => b.uid === uid)
  if (!it) return false
  const slots = EQUIP_SLOTS.filter(s => s.kind === it.kind)
  const target = slot && slots.some(s => s.id === slot) ? slot : (slots.find(s => !w.equipped[s.id]) ?? slots[0]!).id
  const old = w.equipped[target]
  w.bag.splice(w.bag.indexOf(it), 1)
  if (old) w.bag.push(old)
  w.equipped[target] = it
  w.recalc()
  w.sfx('item')
  return true
}

export function unequipItem(w: World, slot: EquipSlot): boolean {
  const it = w.equipped[slot]
  if (!it || w.bag.length >= BAG_LIMIT) return false
  delete w.equipped[slot]
  w.bag.push(it)
  w.recalc()
  return true
}

export function sellItem(w: World, uid: string): boolean {
  const i = w.bag.findIndex(b => b.uid === uid)
  if (i < 0 || w.bag[i]!.lock) return false
  w.gain({ gold: sellValue(w.bag[i]!) })
  w.bag.splice(i, 1)
  w.sfx('compra')
  return true
}

/** Vende vários itens da mochila de uma vez (os equipados ficam). Devolve o ouro recebido. */
export function sellMany(w: World, uids: readonly string[]): number {
  const out = new Set(uids)
  const gone = w.bag.filter(b => out.has(b.uid) && !b.lock)
  if (!gone.length) return 0
  const gold = gone.reduce((t, it) => t + sellValue(it), 0)
  w.bag = w.bag.filter(b => !gone.includes(b))
  w.gain({ gold })
  w.sfx('compra')
  return gold
}

export function findItem(w: World, uid: string): Item | undefined {
  return w.bag.find(b => b.uid === uid) ?? Object.values(w.equipped).find(b => b?.uid === uid)
}

export function forgeItem(w: World, uid: string): string | null {
  const it = findItem(w, uid)
  const lvl = w.bestLevel('ferreiro')
  if (!it) return 'Item não encontrado'
  if (!lvl) return 'Construa um Ferreiro para aprimorar'
  if (it.plus >= FORGE_MAX(lvl)) return 'Evolua o Ferreiro para continuar'
  const c = forgeCost(it)
  if (!w.canAfford(c)) return 'Recursos insuficientes'
  w.pay(c, 'forja')
  it.plus++
  w.recalc()
  w.sfx('construir')
  return null
}

const enemyName = (u: Unit) => ENEMIES[u.def as keyof typeof ENEMIES]?.name ?? 'Inimigo'

/** Recompensas ao eliminar um inimigo. */
export function dropLoot(w: World, u: Unit) {
  if (u.look === 'goblin') return goblinLoot(w, u)
  const rng = w.rng
  const luck = w.mods.luck ?? 0
  let gold = u.goldValue * (w.night ? NIGHT.loot : 1) * (w.event?.id === 'lua' ? 2 : w.event?.id === 'eclipse' && w.event.n ? BALANCE.choices.darkGold : 1)
  const bounty = w.effect('bounty')
  if (bounty && rng.chance(0.08 * bounty)) gold *= 3
  if (gold > 0) spawnPickup(w, 'gold', u.x, u.z, gold)
  if (u.boss) {
    const mini = u.boss.def.tier === 'mini'
    spawnPickup(w, 'crystals', u.x + 1, u.z, u.boss.def.crystals * (mini ? 1 : 1 + Math.floor(w.level / 25)))
    w.stats.bosses++
    const n = mini ? 1 : 2
    const names: string[] = []
    const mats = bossMats(u.def as BossId, u.boss.def.tier)
    const reward = (it: Item) => { names.push(it.name); giveItem(w, it, u.boss!.def.name) }
    // cada jogador recebe o próprio espólio: ninguém disputa item
    w.each(() => {
      for (let i = 0; i < n; i++) reward(makeItem(rng, w.level, rollRarity(rng, (w.mods.luck ?? 0) + 3, mini ? 'incomum' : 'raro')))
      for (const k of Object.keys(mats) as MatId[]) w.mats[k] = (w.mats[k] ?? 0) + mats[k]!
      if (u.def === 'ignarys' && !w.uniques.includes('coracao')) {
        w.uniques.push('coracao')
        reward(heartItem(`coracao-${w.opts.seed}-${w.wave.n}`, w.level))
      }
      w.spoils.push(u.def as BossId)
    })
    journeyBoss(w, u.def as BossId)
    w.emit({ t: 'bossdown', id: u.def as BossId, items: names, mats })
    w.emit({ t: 'shake', v: 1 })
    w.notice(`${u.boss.def.name} foi derrotado!`, 'epico', 'crown')
    w.sfx('abatido')
    return
  }
  if (u.elite) w.journey.elites++
  w.each(() => {
    const luck = w.mods.luck ?? 0
    if (u.prize) giveItem(w, makeItem(rng, w.level + 2, rollRarity(rng, luck + 2, u.prize)), enemyName(u))
    const chance = BALANCE.economy.itemDropChance * (1 + luck * 0.1) * (u.elite ? 5 : 1) / crewFoe(w).budget
    if (rng.chance(chance)) giveItem(w, makeItem(rng, w.level, rollRarity(rng, luck + (u.elite ? 1.5 : 0))), u.elite ? `${enemyName(u)} de elite` : enemyName(u))
  })
  if (u.elite && rng.chance(0.12)) spawnPickup(w, 'crystals', u.x, u.z, 1)
  else if (rng.chance(0.08)) spawnPickup(w, rng.chance(0.6) ? 'wood' : 'stone', u.x, u.z, 4 + w.level * 0.5)
}
