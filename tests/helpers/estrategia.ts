import { BALANCE } from '../../app/game/data/balance'
import type { FortId } from '../../app/game/data/fortress'
import { MATERIALS, type MatId } from '../../app/game/data/materials'
import { specsOf, type SpecId } from '../../app/game/data/specs'
import { TROOPS } from '../../app/game/data/troops'
import type { BuildingId, TroopId } from '../../app/game/data/types'
import { type CardTag, RARITIES, tagsOf } from '../../app/game/data/upgrades'
import type { World } from '../../app/game/core/World'
import { hireBuilder } from '../../app/game/systems/BuilderSystem'
import { buildCost, lockedReason, maxBuildLevel, maxLevelFor, repairAll, upCost, upgradeBuilding } from '../../app/game/systems/ConstructionSystem'
import { trade, tradePrice } from '../../app/game/systems/EconomySystem'
import { chooseFort } from '../../app/game/systems/FortressSystem'
import { equipItem, forgeItem, makeItem } from '../../app/game/systems/LootSystem'
import { planNext } from '../../app/game/systems/ModeSystem'
import { chooseCard, gainXp, openCards } from '../../app/game/systems/ProgressionSystem'
import { recruit, troopLock } from '../../app/game/systems/RecruitSystem'
import { chooseSpec } from '../../app/game/systems/SpecSystem'
import { Bot, makeWorld } from './bot'

export type Strategy = 'heroi' | 'exercito' | 'economia' | 'torres' | 'hibrida' | 'sozinho' | 'sotorres' | 'soexercito'
type Kind = 'torres' | 'exercito' | 'economia' | 'apoio' | 'castelo' | 'forja'

interface Plan { name: string; share: Record<Kind, number>; cards: CardTag[]; spec: (cls: string) => SpecId; fort: FortId }
const spec = (g: string, a: string, m: string, p: string) => (cls: string) => ({ guerreiro: g, arqueiro: a, mago: m, paladino: p })[cls] as SpecId
/** Como cada estratégia divide o que ganha. As partes somam 100. */
export const PLANS: Record<Strategy, Plan> = {
  heroi: { name: 'Herói', share: { torres: 15, exercito: 10, economia: 10, apoio: 10, castelo: 25, forja: 30 }, cards: ['golpe', 'critico', 'vida', 'magia', 'fogo', 'raio'], spec: spec('berserker', 'elite', 'piromante', 'inquisidor'), fort: 'ferro' },
  exercito: { name: 'Exército', share: { torres: 10, exercito: 45, economia: 10, apoio: 10, castelo: 23, forja: 2 }, cards: ['exercito', 'vida'], spec: spec('comandante', 'cacador', 'necromante', 'sacerdote'), fort: 'imperial' },
  economia: { name: 'Economia', share: { torres: 20, exercito: 15, economia: 32, apoio: 6, castelo: 25, forja: 2 }, cards: ['riqueza', 'torres', 'exercito'], spec: spec('guardiao', 'cacador', 'criomante', 'protetor'), fort: 'mercantil' },
  torres: { name: 'Torres', share: { torres: 55, exercito: 5, economia: 10, apoio: 5, castelo: 23, forja: 2 }, cards: ['torres', 'riqueza'], spec: spec('guardiao', 'elite', 'criomante', 'protetor'), fort: 'arcana' },
  // três extremos, para medir quanto pesa construir e treinar: o primeiro só melhora castelo e equipamento
  sozinho: { name: 'Herói sozinho', share: { torres: 0, exercito: 0, economia: 0, apoio: 0, castelo: 40, forja: 60 }, cards: ['golpe', 'critico', 'vida', 'magia', 'fogo', 'raio'], spec: spec('berserker', 'elite', 'piromante', 'inquisidor'), fort: 'imperial' },
  sotorres: { name: 'Só torres', share: { torres: 60, exercito: 0, economia: 10, apoio: 5, castelo: 25, forja: 0 }, cards: ['torres', 'riqueza'], spec: spec('guardiao', 'elite', 'criomante', 'protetor'), fort: 'arcana' },
  soexercito: { name: 'Só exército', share: { torres: 0, exercito: 60, economia: 10, apoio: 5, castelo: 25, forja: 0 }, cards: ['exercito', 'vida'], spec: spec('comandante', 'cacador', 'necromante', 'sacerdote'), fort: 'imperial' },
  hibrida: { name: 'Híbrida', share: { torres: 28, exercito: 20, economia: 10, apoio: 7, castelo: 25, forja: 10 }, cards: ['golpe', 'exercito', 'torres', 'vida', 'critico'], spec: spec('guardiao', 'cacador', 'piromante', 'protetor'), fort: 'imperial' },
}
const TOWERS: BuildingId[] = ['torre_arqueiros', 'torre_canhao', 'torre_gelo', 'torre_eletrica', 'torre_fogo', 'torre_magica', 'torre_veneno', 'torre_draconica']
const ARMY: BuildingId[] = ['quartel', 'academia', 'quartel_elite', 'estabulo', 'oficina']
const ECON: BuildingId[] = ['mina', 'fazenda', 'mina', 'mercado', 'mina', 'fazenda', 'monumento', 'altar_runas', 'mina', 'fazenda', 'mina']
const HELP: BuildingId[] = ['ferreiro', 'hospital', 'templo', 'biblioteca', 'observatorio']
const MIX: TroopId[] = ['guarda', 'arqueiro', 'guarda', 'mago', 'cavaleiro', 'curandeiro', 'guarda', 'berserker', 'arqueiro', 'catapulta']

/** Jogador automático que divide os recursos entre os ramos conforme a estratégia. */
export class Strategist extends Bot {
  spent: Record<Kind, number> = { torres: 0, exercito: 0, economia: 0, apoio: 0, castelo: 0, forja: 0 }
  plan: Plan
  turn = 0
  bought = false
  constructor(w: World, readonly kind: Strategy) {
    super(w)
    this.plan = PLANS[kind]
    w.auto.rebuild = true
  }

  override manage() {
    const { w } = this
    openCards(w)
    if (w.castle.hp < w.castle.maxHp * 0.7) repairAll(w)
    if (w.hero.level >= 10 && !w.spec) chooseSpec(w, this.plan.spec(w.hero.cls))
    // construtores contratados consertam sozinhos, como a maioria das pessoas faz
    if (w.wave.n >= 8 && w.res.gold > 900) hireBuilder(w)
    w.auto.walls = w.wave.n >= 30
    if (!w.fort) chooseFort(w, this.plan.fort)
    this.bought = this.spend()
  }

  /** Uma compra no ramo mais atrasado que tenha algo ao alcance. */
  spend(): boolean {
    const { w, plan } = this
    // junta para o castelo quando ele está atrasado; só o básico passa na frente
    const late = w.wave.n >= w.castle.level * 3 - 1 && w.castle.level < 10
    if (late) this.shop()
    if (late && !upgradeBuilding(w, w.castle.id)) return true
    if (late && w.castle.hp > w.castle.maxHp * 0.8 && w.res.gold < (upCost(w, w.castle).gold ?? 0) * 1.2 && w.buildings.some(b => TOWERS.includes(b.type))) return false
    const order = (Object.keys(plan.share) as Kind[]).filter(k => plan.share[k] > 0).sort((a, b) => this.spent[a] / plan.share[a] - this.spent[b] / plan.share[b])
    const ratio = (k: Kind) => this.spent[k] / plan.share[k]
    // um ramo que só gasta ouro não pode engolir o que os outros esperam: passa no máximo metade à frente do mais atrasado
    const floor = ratio(order[1]!)
    for (const k of order) {
      if (k === 'forja' && this.spent.forja > 2000 && ratio(k) > floor * 1.5) continue
      const had = worth(w)
      if (!this.buy(k)) continue
      this.spent[k] += had - worth(w)
      return true
    }
    return false
  }

  /** Com ouro sobrando, compra no mercado o que falta para o castelo. */
  private shop() {
    const { w } = this
    const c = upCost(w, w.castle)
    for (const k of ['wood', 'stone', 'crystals'] as const) {
      for (let i = 0; i < 40 && w.res[k] < (c[k] ?? 0) && w.res.gold > (c.gold ?? 0) + tradePrice(w, k).buy; i++) if (!trade(w, k, 'comprar')) return
    }
  }

  override step(dt = 1 / 30) {
    openCards(this.w)
    if (this.w.cardChoices) this.pick()
    super.step(dt)
  }

  /** Procura lugar no pátio e, sem espaço, do lado de fora da muralha. */
  override place(id: BuildingId, level = 1) {
    return super.place(id, level) || super.place(id, level, 24, 48)
  }

  pick() {
    const { w } = this
    const R = Object.keys(RARITIES)
    const fit = (c: NonNullable<World['cardChoices']>[number]) => R.indexOf(c.rarity) + (c.spec ? 3 : 0) + (tagsOf(c).some(t => this.plan.cards.includes(t)) ? 3 : 0)
    chooseCard(w, [...w.cardChoices!].sort((a, b) => fit(b) - fit(a))[0]!.id)
  }

  private raise(ids: BuildingId[]) {
    const { w } = this
    const b = w.buildings.filter(x => ids.includes(x.type) && x.buildT <= 0 && x.level < maxLevelFor(w, x)).sort((a, c) => a.level - c.level)[0]
    return !!b && !upgradeBuilding(w, b.id)
  }

  /** Ergue o primeiro da lista que ainda falta; senão, melhora o que existe. */
  private grow(list: BuildingId[], spare: number) {
    const { w } = this
    const have: Partial<Record<BuildingId, number>> = {}
    for (const b of w.buildings) have[b.type] = (have[b.type] ?? 0) + 1
    const seen: typeof have = {}
    for (const id of list) {
      seen[id] = (seen[id] ?? 0) + 1
      if (seen[id]! <= (have[id] ?? 0) || lockedReason(w, id)) continue
      if (w.buildings.length > 260 || !w.canAfford(buildCost(w, id, spare))) return this.raise(list)
      return this.put(id, spare)
    }
    return this.raise(list)
  }

  private put(id: BuildingId, level: number) {
    return this.place(id, Math.max(1, Math.min(level, maxBuildLevel(this.w, id))))
  }

  private buy(k: Kind): boolean {
    const { w } = this
    switch (k) {
      case 'castelo': return !upgradeBuilding(w, w.castle.id)
      case 'apoio': return this.grow(HELP, 1)
      case 'economia': return this.grow(ECON, 1)
      case 'torres': {
        // uma torre nova a cada duas waves, até vinte e quatro; as que o castelo dá não contam
        const n = w.buildings.filter(b => TOWERS.includes(b.type) && !b.ring).length
        const want = Math.min(24, 3 + Math.floor(w.wave.n / 2))
        const open = TOWERS.filter(t => !lockedReason(w, t))
        const lv = Math.max(1, w.castle.level - 2)
        for (let i = 0; n < want && i < open.length; i++) {
          const t = open[(n + i) % open.length]!
          if (w.canAfford(buildCost(w, t, lv)) && this.put(t, lv)) return true
        }
        return this.raise(TOWERS)
      }
      case 'exercito': {
        if (!w.bestLevel('quartel') && this.grow(['quartel'], 1)) return true
        const open = MIX.filter(t => !troopLock(w, t))
        for (let i = 0; i < open.length; i++) {
          const t = open[(this.turn + i) % open.length]!
          if (w.popUsed + TROOPS[t].pop <= w.popMax && !recruit(w, t)) { this.turn += i + 1; return true }
        }
        if (!open.length) for (const t of ['espadachim', 'recruta'] as const) if (!troopLock(w, t) && !recruit(w, t)) return true
        return this.grow(ARMY, 1)
      }
      case 'forja': {
        const it = Object.values(w.equipped).filter(i => !!i).sort((a, b) => a.plus - b.plus)[0]
        return !!it && !forgeItem(w, it.uid)
      }
    }
  }
}
const worth = (w: World) => w.res.gold + w.res.wood + w.res.stone + w.res.crystals * 20

/** O que uma partida teria rendido até esta wave: prêmios vezes a razão medida em partidas inteiras. */
export function budget(wave: number, k = { gold: 1, wood: 1, stone: 1, crystals: 1 }) {
  const B = BALANCE.waves
  const s = { gold: 0, wood: 0, stone: 0, crystals: 0 }
  for (let n = 1; n < wave; n++) { s.gold += B.rewardGold(n) * k.gold; s.wood += B.rewardWood(n) * k.wood; s.stone += B.rewardStone(n) * k.stone; s.crystals += k.crystals }
  return s
}

/** Partida pronta para começar na wave pedida: mesmo herói, equipamento e recursos; só a divisão muda. */
export function prepared(kind: Strategy, wave: number, o: { cls: 'guerreiro' | 'arqueiro' | 'mago' | 'paladino'; seed: number; map?: string; level: number; income: Parameters<typeof budget>[1] }) {
  const w = makeWorld({ cls: o.cls, seed: o.seed, ...(o.map && { map: o.map as never }) })
  const b = new Strategist(w, kind)
  w.hold = true
  w.eventT = 1e9
  w.wave.n = wave - 1
  w.wave.timer = 1e9
  for (const m of Object.keys(MATERIALS) as MatId[]) w.mats[m] = 3
  const rar = wave >= 200 ? 'mitico' : 'lendario'
  for (const s of ['capacete', 'peitoral', 'luvas', 'botas', 'arma', 'escudo', 'colar', 'anel', 'anel', 'capa'] as const) { const it = makeItem(w.rng, wave, rar, s); w.bag.push(it); equipItem(w, it.uid) }
  while (w.hero.level < o.level) { gainXp(w, BALANCE.hero.xpForLevel(w.hero.level)); openCards(w); while (w.cardChoices) { b.pick(); openCards(w) } }
  const total = budget(wave, o.income)
  // entra em parcelas, como numa partida, para os ramos crescerem juntos
  for (let i = 0; i < 40; i++) {
    w.gain({ gold: total.gold / 40, wood: total.wood / 40, stone: total.stone / 40, crystals: total.crystals / 40 })
    for (let j = 0; j < 400; j++) { b.manage(); for (const q of w.buildings) q.buildT = 0; if (!b.bought) break }
    for (let j = 0; j < 6; j++) w.step()
    w.events.length = 0
  }
  w.hold = false
  w.hero.hp = w.hero.maxHp
  w.castle.hp = w.castle.maxHp
  w.wave.plan = planNext(w, wave)
  w.wave.timer = 3
  return b
}
export const specName = (cls: 'guerreiro' | 'arqueiro' | 'mago' | 'paladino', id: SpecId | null) => specsOf(cls).find(s => s.id === id)?.name ?? '-'
