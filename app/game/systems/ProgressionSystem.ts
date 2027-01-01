import { BOSSES } from '../data/enemies'
import type { BossId } from '../data/types'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { Rarity } from '../data/types'
import { RARITIES, RARITY_ORDER, capOf, type CardTag, CONFLICTS, EVO_CARDS, EVO_NEED, isSupreme, MASTERY, SPEC_CARDS, SUPREME, SYNERGIES, tagsOf, UPGRADE_MAP, UPGRADES, type UpgradeDef } from '../data/upgrades'
import { specCard } from '../data/specs'
import { heal } from './CombatSystem'
import { ultEvolved } from './SpecSystem'
import { ascensions } from './EvolutionSystem'
import { ASCENSION, modsText } from '../data/evolutions'

export function gainXp(w: World, v: number) {
  const h = w.hero
  h.xp += v * (1 + (w.mods.xpPct ?? 0) / 100) * w.rules.xp
  let need = BALANCE.hero.xpForLevel(h.level)
  while (h.xp >= need) {
    h.xp -= need
    const was = ascensions(w)
    h.level++
    if (ascensions(w) > was) w.notice(`Ascensão ${was + 1}: ${modsText(ASCENSION.mods)}`, 'epico', 'laurel-crown')
    w.pendingLevels++
    need = BALANCE.hero.xpForLevel(h.level)
    w.recalc()
    if (h.alive) {
      h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.35)
      h.mana = Math.min(h.stats.mana, h.mana + h.stats.mana * 0.5)
    }
    w.emit({ t: 'levelup' })
    w.emit({ t: 'pillar', x: h.x, z: h.z, r: 2.2, color: 0xffd76a })
    w.sfx('nivel')
  }
}

/** Cartas que o jogador já tem e que brigam com esta. */
export const conflictsOf = (w: World, id: string) => CONFLICTS.filter(c => (c[0] === id && w.cards[c[1]]) || (c[1] === id && w.cards[c[0]])).map(c => ({ card: UPGRADE_MAP[c[0] === id ? c[1] : c[0]]!, why: c[2] }))

/** Peso dentro da raridade: o que combina com a partida aparece mais; o que atrapalha, menos. */
function affinity(w: World) {
  const have: Partial<Record<CardTag, number>> = {}
  for (const id in w.cards) if (UPGRADE_MAP[id]) for (const t of tagsOf(UPGRADE_MAP[id]!)) have[t] = (have[t] ?? 0) + w.cards[id]!
  return (c: UpgradeDef) => {
    let k = c.spec ? 3 : 1
    // quem insiste em uma carta a encontra mais vezes, até ela virar Aprimorada
    if (!isSupreme(c, w.cards[c.id] ?? 0)) k *= 1 + 0.35 * (w.cards[c.id] ?? 0)
    k *= 1 + 0.2 * Math.min(4, Math.max(0, ...tagsOf(c).map(t => have[t] ?? 0)))
    if (SYNERGIES.some(s => !w.synergies.has(s.id) && s.needs.includes(c.id) && s.needs.some(n => n !== c.id && w.cards[n]))) k *= 1.6
    return conflictsOf(w, c.id).length ? k * 0.35 : k
  }
}

/** Os três ramos da primeira base pronta para evoluir. */
export function evolutions(w: World): UpgradeDef[] | null {
  const c = EVO_CARDS.find(e => (w.cards[e.evo!] ?? 0) >= EVO_NEED && !EVO_CARDS.some(o => o.evo === e.evo && w.cards[o.id]))
  return c ? EVO_CARDS.filter(e => e.evo === c.evo) : null
}

/** Cartas que não fazem nada sem exército ou sem obras: ficam fora dos modos que os proíbem. */
const ARMY_ONLY = new Set(['recrutas', 'comitiva', 'ordem', 'colosso', 'marcha', 'broqueis', 'lideranca', 'tropa_dano', 'tropa_vida', 'estandarte', 'irmandade', 'exercito_mortos'])
const BUILD_ONLY = new Set(['pedreiros', 'engenho', 'remendo', 'torres', 'mestre_engenheiro', 'muralhas', 'ultimo_bastiao'])
/** O modo e o herói desta partida aceitam a carta. */
export const suits = (w: World, u: UpgradeDef) => !(w.rules.mode.noArmy && ARMY_ONLY.has(u.id)) && !(w.rules.mode.noBuild && BUILD_ONLY.has(u.id)) && (!u.classes || u.classes.includes(w.hero.cls))

/** Tudo o que ainda pode sair para esta partida. */
export function cardPool(w: World, only?: Rarity[]): UpgradeDef[] {
  // as cartas do caminho só entram depois da escolha; a da suprema, depois que ela evolui
  const own = SPEC_CARDS.filter(u => u.spec === w.spec && (u.id !== specCard(w.spec!, 2) || ultEvolved(w)))
  return [...UPGRADES, ...own].filter(u => (!only || only.includes(u.rarity)) && (w.cards[u.id] ?? 0) < capOf(u) && suits(w, u)
    && (u.effect !== 'lonely' || w.soldiers.filter(s => s.alive && !s.summoned).length < 10)
    && (u.instant !== 'golem' && u.instant !== 'soldado' && u.instant !== 'soldados3' && u.instant !== 'cavaleiros' || w.soldiers.length < BALANCE.army.hardCap))
}

/** Sorteia três cartas distintas respeitando raridade, classe e limite de acúmulo. */
/** Raridades do espólio de um chefe: nada abaixo disto. */
const SPOIL: Record<'mini' | 'chefe' | 'lenda', Rarity[]> = { mini: ['raro', 'epico', 'lendario', 'mitico'], chefe: ['epico', 'lendario', 'mitico'], lenda: ['lendario', 'mitico'] }
const spoilCards = (w: World, id: BossId) => {
  const rare = SPOIL[BOSSES[id].tier]
  const l = rollCards(w, rare)
  // quem já tem quase tudo daquela raridade completa a mesa com as outras
  return l.length === 3 ? l : [...l, ...rollCards(w).filter(c => !l.includes(c))].slice(0, 3)
}

export function rollCards(w: World, only?: Rarity[]): UpgradeDef[] {
  const luck = w.mods.luck ?? 0
  const weight = (r: Rarity) => {
    const b = RARITIES[r].weight
    return r === 'comum' ? b / (1 + luck * 0.12) : r === 'incomum' ? b : b * (1 + luck * 0.14 + w.hero.level * 0.012)
  }
  const pool = cardPool(w, only)
  const fit = affinity(w)
  const out: UpgradeDef[] = []
  while (out.length < 3 && pool.length) {
    // primeiro a raridade, depois a carta: a quantidade de cartas por raridade não distorce as chances
    const present = [...new Set(pool.map(p => p.rarity))]
    const r = w.rng.weighted(present, weight)!
    const c = w.rng.weighted(pool.filter(p => p.rarity === r), fit)!
    out.push(c)
    pool.splice(pool.indexOf(c), 1)
  }
  return out
}

/** Todas as cartas no máximo: os níveis que esperavam carta viram Maestria. */
function master(w: World) {
  const h = w.hero
  const hp0 = h.maxHp
  w.cards[MASTERY.id] = (w.cards[MASTERY.id] ?? 0) + w.pendingLevels
  w.pendingLevels = 0
  w.recalc()
  if (h.alive) h.hp = Math.min(h.maxHp, h.hp + Math.max(0, h.maxHp - hp0))
  w.notice(`Maestria ${w.cards[MASTERY.id]}: ${MASTERY.desc}`, 'epico', MASTERY.icon)
}

/** Abre a escolha do próximo nível. Pode não abrir nada: quem chama confere `cardChoices`. */
export function openCards(w: World) {
  if (w.cardChoices) return
  if (w.spoils.length) {
    const l = spoilCards(w, w.spoils[0]!)
    w.spoil = w.spoils.shift()!
    if (l.length) {
      w.rerolls = 1
      w.cardChoices = l
      return
    }
    w.spoil = null
  }
  if (w.pendingLevels > 0 && !w.cardChoices) {
    w.rerolls = w.bestLevel('biblioteca') >= BALANCE.fortress.libraryReroll ? 3 : 2
    const l = evolutions(w) ?? rollCards(w)
    if (l.length) w.cardChoices = l
    else master(w)
  }
}

/** A segunda troca do mesmo nível custa o dobro. Trocar os ramos de evolução por cartas comuns é de graça: eles voltam no nível seguinte. */
export const rerollCost = (w: World) => (w.cardChoices?.[0]?.evo ? 0 : (15 + w.hero.level * 8) * (w.rerolls >= 2 ? 1 : 2))

export function rerollCards(w: World): boolean {
  const c = rerollCost(w)
  if (!w.cardChoices || w.rerolls <= 0 || w.res.gold < c) return false
  const l = w.spoil ? spoilCards(w, w.spoil) : rollCards(w)
  if (!l.length) return false
  w.res.gold -= c
  if (!w.cardChoices[0]?.evo) w.rerolls--
  w.cardChoices = l
  return true
}

export function chooseCard(w: World, id: string) {
  const c = UPGRADE_MAP[id]
  if (!c || !w.cardChoices?.includes(c)) return
  w.cardChoices = null
  // o espólio não gasta nível
  if (w.spoil) w.spoil = null
  else w.pendingLevels = Math.max(0, w.pendingLevels - 1)
  const n = w.cards[id] = (w.cards[id] ?? 0) + 1
  w.stats.cards++
  const sup = isSupreme(c, n)
  const h = w.hero
  const hp0 = h.maxHp
  w.recalc()
  if (h.alive && h.maxHp > hp0) h.hp += h.maxHp - hp0 > 0 ? Math.min(h.maxHp - h.hp, h.maxHp - hp0) : 0
  const tier = w.recruitLevel()
  if (sup && n === SUPREME.need) {
    w.notice(`${c.name} agora é Aprimorada`, 'epico', c.icon)
    w.emit({ t: 'pillar', x: h.x, z: h.z, r: 2.2, color: 0xffd76a })
    w.emit({ t: 'ring', x: h.x, z: h.z, r: 7, color: 0xffd76a })
    w.sfx('nivel')
  }
  // cópias além do limite só contam para a Aprimorada, que entrega o prêmio em dobro
  for (let r = sup ? 2 : n <= c.max ? 1 : 0; r > 0; r--) switch (c.instant) {
    case 'soldado': w.addSoldier(w.level > 8 ? 'espadachim' : 'recruta', h.x + 2, h.z + 1, tier); break
    case 'soldados3': for (let i = 0; i < 3; i++) w.addSoldier('espadachim', h.x + i - 1, h.z + 2, tier); break
    case 'cavaleiros': for (let i = 0; i < 2; i++) w.addSoldier('cavaleiro', h.x + i * 2 - 1, h.z + 2, tier); break
    case 'golem': w.addSoldier('golem', h.x + 2, h.z + 2, tier); break
    case 'ouro': w.gain({ gold: 45 + w.level * 14 }); break
    case 'cura': heal(w, h, h.maxHp); break
    case 'reparo':
      for (const b of w.buildings) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.35)
      break
  }
  w.sfx('carta')
}

/** Carta escolhida quando o tempo acaba: sem conflito, mais rara, que feche combinação, de caminho, que já se tem mais; no empate, a primeira. */
export function autoPick(w: World, cards: UpgradeDef[]): UpgradeDef | null {
  const closes = (c: UpgradeDef) => SYNERGIES.some(s => s.needs.includes(c.id) && !w.synergies.has(s.id) && s.needs.every(n => n === c.id || w.cards[n]))
  const worth = (c: UpgradeDef) => ((w.cards[c.id] ?? 0) + 1 === SUPREME.need && isSupreme(c, SUPREME.need) ? 60 : 0) + (conflictsOf(w, c.id).length ? 0 : 100) + RARITY_ORDER.indexOf(c.rarity) * 10 + (closes(c) ? 5 : 0) + (c.spec ? 2 : 0) + Math.min(9, w.cards[c.id] ?? 0) * 0.2
  return cards.reduce<UpgradeDef | null>((a, c) => (!a || worth(c) > worth(a) ? c : a), null)
}
