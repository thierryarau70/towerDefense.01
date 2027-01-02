import { heroNear, maxFoes } from './CrewSystem'
import type { World } from '../core/World'
import type { Poi, PoiKind, WorldMap } from '../core/WorldMap'
import type { Cost, EnemyId, Rarity, ResourceKey } from '../data/types'
import { gainXp } from './ProgressionSystem'
import { giveItem, makeItem, rollRarity } from './LootSystem'
import { wolf } from './TerritorySystem'
import { addMorale } from './VeteranSystem'
import { spawnFoe } from './WaveSystem'
import { newFoe } from './ModeSystem'

/** `gone`: demolido para sempre. `won`: guarda derrotada, à espera da decisão. `seen`: já reconhecido de perto. */
export interface PoiState { id: number; claimed: boolean; readyWave: number; guards: number; gone?: boolean; won?: boolean; seen?: boolean }
export type Region = 'neutra' | 'aliada' | 'inimiga' | 'contestada' | 'corrompida'

export const initPois = (map: WorldMap): PoiState[] => map.pois.map(p => ({ id: p.id, claimed: false, readyWave: 0, guards: 0 }))
export const poiById = (w: World, id: number) => w.map.pois.find(p => p.id === id)
const st = (w: World, id: number) => w.pois.find(p => p.id === id)!

/** Renda de cada ponto tomado, por segundo na wave zero. */
const INCOME: Partial<Record<PoiKind, Cost>> = {
  mina: { gold: 0.6 }, lenha: { wood: 0.7 }, pedreira: { stone: 0.55 }, vila: { gold: 0.4, wood: 0.25 }, fortaleza: { gold: 0.5, stone: 0.3 },
}
/** Guardas por tipo de ponto: wave em que aparecem, quantos, quem são, prêmio mínimo e descanso em waves. */
const GUARDS: Partial<Record<PoiKind, { from: number; n: number; per: number; max: number; kinds: EnemyId[]; late?: EnemyId[]; rarity?: Rarity; rest: number; text: string; icon: string }>> = {
  acampamento: { from: 0, n: 4, per: 8, max: 9, kinds: ['campones', 'espadachim_ini', 'arqueiro_ini', 'campones'], late: ['barbaro', 'orc', 'arqueiro_ini', 'barbaro'], rarity: 'raro', rest: 6, text: 'Acampamento de bandidos limpo!', icon: 'campfire' },
  caverna: { from: 4, n: 3, per: 10, max: 7, kinds: ['esqueleto', 'barbaro', 'esqueleto'], late: ['orc', 'troll', 'esqueleto'], rarity: 'epico', rest: 8, text: 'Caverna explorada!', icon: 'cave-entrance' },
  ninho: { from: 3, n: 4, per: 7, max: 9, kinds: ['assassino'], rarity: 'incomum', rest: 7, text: 'Toca vazia: os lobos vão demorar a voltar', icon: 'wolf-head' },
  portal: { from: 8, n: 5, per: 9, max: 10, kinds: ['mago_ini', 'esqueleto', 'esqueleto', 'necromante'], rarity: 'raro', rest: 999, text: 'Portal tomado: agora ele leva você ao castelo', icon: 'portal' },
  fortaleza: { from: 5, n: 7, per: 6, max: 14, kinds: ['espadachim_ini', 'lanceiro_ini', 'arqueiro_ini', 'escudeiro'], late: ['escudeiro', 'cavalaria', 'arqueiro_ini', 'barbaro'], rarity: 'raro', rest: 999, text: 'O forte caiu! Ocupe ou destrua o que sobrou', icon: 'guarded-tower' },
}
const HIDDEN = new Set<PoiKind>(['caverna', 'ninho', 'portal', 'fortaleza', 'cemiterio', 'tumba'])
const scale = (w: World) => 1 + w.level * 0.03
const foesNear = (w: World, p: Poi, r: number) => w.enemies.some(e => e.alive && e.camp !== p.id && Math.hypot(e.x - p.x, e.z - p.z) < r)

export function poiIncome(w: World, out: Record<ResourceKey, number>) {
  for (const p of w.map.pois) {
    const g = INCOME[p.kind]
    // região contestada para de produzir até os inimigos saírem
    if (!g || !st(w, p.id)?.claimed || foesNear(w, p, 14)) continue
    for (const k of Object.keys(g) as ResourceKey[]) out[k] += g[k]! * scale(w)
  }
}
/** Vagas extras no exército: quatro por forte ocupado. */
export const fortPop = (w: World) => w.map.pois.reduce((n, p) => n + (p.kind === 'fortaleza' && st(w, p.id)?.claimed ? 4 : 0), 0)
/** Observatório restaurado: as torres enxergam um pouco mais longe. */
export const scoutRange = (w: World) => (w.map.pois.some(p => p.kind === 'observatorio' && st(w, p.id)?.claimed) ? 1.06 : 1)

export function region(w: World, p: Poi): Region {
  const s = st(w, p.id)
  if (s.gone) return 'neutra'
  const foes = s.guards > 0
  if (s.claimed) return foesNear(w, p, 14) ? 'contestada' : 'aliada'
  if (foes) return [...w.heroes, ...w.soldiers].some(a => a.alive && Math.hypot(a.x - p.x, a.z - p.z) < 18) ? 'contestada' : p.kind === 'portal' ? 'corrompida' : 'inimiga'
  if (p.kind === 'cemiterio' || w.land.spots.some(q => q.kind === 'fenda' && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 6)) return 'corrompida'
  return 'neutra'
}
export const poiKnown = (w: World, p: Poi) => !HIDDEN.has(p.kind) || !!st(w, p.id).seen || w.bestLevel('observatorio') > 0

export interface PoiOption { id: string; label: string; cost?: Cost }
const fortCost = (w: World): Cost => ({ wood: 120 + w.level * 8, stone: 120 + w.level * 8 })

/** O que dá para fazer aqui agora; a primeira opção é a do botão principal. */
export function poiOptions(w: World, p: Poi): PoiOption[] {
  const s = st(w, p.id)
  const ready = w.wave.n >= s.readyWave
  const claim = (label: string, cost?: Cost): PoiOption[] => (s.claimed ? [] : [{ id: 'tomar', label, cost }])
  const use = (label: string, cost?: Cost): PoiOption[] => (ready ? [{ id: 'usar', label, cost }] : [])
  switch (p.kind) {
    case 'mina': return claim('Reativar a mina')
    case 'lenha': return claim('Contratar lenhadores')
    case 'pedreira': return claim('Reabrir a pedreira')
    case 'vila': return claim('Proteger a vila', { wood: 50, gold: 50 })
    case 'observatorio': return claim('Restaurar o observatório', { wood: 80, stone: 80 })
    case 'fogueira': return claim('Acender a fogueira', { wood: 20 })
    case 'cemiterio': return w.hero.mana >= 40 ? claim('Purificar o cemitério (40 de mana)') : []
    case 'santuario': return use('Pedir uma bênção')
    case 'bau': return use('Abrir o baú')
    case 'templo': return use('Fazer um voto no templo')
    case 'forja': return Object.keys(w.equipped).length ? use('Usar a forja abandonada') : []
    case 'oasis': return use('Beber do oásis')
    case 'tumba': return use('Violar a tumba')
    case 'altar': return ready ? [{ id: 'carta', label: 'Metade da sua vida por uma carta' }, { id: 'item', label: '30% do castelo por um item lendário' }] : []
    case 'fortaleza': return s.won && !s.claimed && !s.gone ? [{ id: 'tomar', label: 'Ocupar o forte', cost: fortCost(w) }, { id: 'demolir', label: 'Demolir o forte' }] : []
    case 'portal': return s.claimed ? [{ id: 'viajar', label: 'Viajar ao castelo' }] : []
    default: return []
  }
}
/** Rótulo da interação disponível, ou null se não houver nada a fazer. */
export const poiAction = (w: World, p: Poi): string | null => poiOptions(w, p)[0]?.label ?? null

/** Vale a visita agora? `fazer`: há o que tomar, abrir ou usar. `lutar`: há guardas a derrotar. Base de quem já conhece o lugar. */
export function poiTodo(w: World, p: Poi): 'fazer' | 'lutar' | null {
  if (st(w, p.id).guards > 0) return 'lutar'
  return p.kind !== 'portal' && poiOptions(w, p).length ? 'fazer' : null
}

/** O ponto está "ativo" (baú fechado, santuário aceso, guardas presentes)? */
export function poiActive(w: World, p: Poi) {
  const s = st(w, p.id)
  if (s.gone) return false
  if (GUARDS[p.kind]) return s.claimed || w.enemies.some(e => e.camp === p.id)
  if (p.kind === 'cemiterio' || INCOME[p.kind] || p.kind === 'observatorio' || p.kind === 'fogueira') return s.claimed
  return w.wave.n >= s.readyWave
}

/** Executa uma opção. Devolve o motivo quando não dá. */
export function usePoi(w: World, p: Poi, id?: string): string | null {
  const s = st(w, p.id)
  const o = id ? poiOptions(w, p).find(q => q.id === id) : poiOptions(w, p)[0]
  if (!o) return 'Nada a fazer aqui agora'
  if (o.cost) {
    if (!w.canAfford(o.cost)) return 'Recursos insuficientes'
    w.pay(o.cost, 'mundo')
  }
  const h = w.hero
  const n = w.wave.n
  const lv = w.level
  const won = (text: string, icon: string, tone: 'bom' | 'epico' = 'bom') => { s.claimed = true; w.notice(text, tone, icon); w.sfx('pronto'); w.emit({ t: 'land', on: w.land.on }) }
  const beam = (r: number, color: number) => w.emit({ t: 'pillar', x: p.x, z: p.z, r, color })
  switch (p.kind) {
    case 'mina':
    case 'lenha':
    case 'pedreira':
      w.each(() => w.gain(p.kind === 'mina' ? { gold: 40 } : p.kind === 'lenha' ? { wood: 50 } : { stone: 40 }))
      won(`${p.name}: produção garantida até o fim da partida`, p.kind === 'mina' ? 'gold-mine' : p.kind === 'lenha' ? 'wood-pile' : 'stone-pile')
      break
    case 'vila': won(`${p.name} sob sua proteção: produz recursos e manda um voluntário a cada quatro waves`, 'village'); break
    case 'observatorio':
      for (const q of w.pois) q.seen = true
      won('Observatório restaurado: torres alcançam 6% a mais e todo o mapa foi reconhecido', 'observatory', 'epico')
      break
    case 'fogueira': won('Fogueira acesa: aqui a nevasca não fere', 'campfire'); break
    case 'cemiterio':
      h.mana -= 40
      gainXp(w, 60 + lv * 14)
      beam(4, 0xfff0b0)
      won('Cemitério em paz. Os mortos daqui não se levantam mais', 'graveyard')
      break
    case 'santuario': {
      const b = w.rng.pick(['furia', 'vida', 'vento'] as const)
      s.readyWave = n + 3
      w.each(() => { w.blessing = { id: b, t: 60 }; w.recalc() })
      beam(3, 0x9fe6ff)
      w.notice(b === 'furia' ? 'Bênção da Fúria: +30% de dano por 60 s' : b === 'vida' ? 'Bênção da Vida: regeneração por 60 s' : 'Bênção do Vento: +20% de velocidade por 60 s', 'epico', 'sun-radiations')
      w.sfx('cura')
      break
    }
    case 'bau':
      s.readyWave = n + 8
      w.stats.chests++
      w.each(() => {
        w.gain({ gold: 25 + lv * 9, wood: 15 + lv * 2 })
        giveItem(w, makeItem(w.rng, lv + 1, rollRarity(w.rng, (w.mods.luck ?? 0) + 2, 'incomum')), 'Baú do vale')
      })
      beam(1.4, 0xffd76a)
      break
    case 'templo':
      s.readyWave = n + 5
      for (const a of [...w.heroes, ...w.soldiers]) if (a.alive) a.hp = a.maxHp
      for (const q of w.downed) q.help = 99
      addMorale(w, 20)
      w.each(() => { w.blessing = { id: 'vida', t: 45 }; w.recalc() })
      beam(4, 0xfff0b0)
      w.notice('O templo respondeu: exército curado e moral mais alta', 'epico', 'greek-temple')
      w.sfx('cura')
      break
    case 'forja': {
      s.readyWave = n + 6
      const it = Object.values(w.equipped).filter(i => !!i).sort((a, b) => a.plus - b.plus || b.ilvl - a.ilvl)[0]!
      it.plus++
      w.recalc()
      w.notice(`${it.name} agora é +${it.plus}`, 'epico', 'anvil')
      w.sfx('martelo')
      break
    }
    case 'oasis':
      s.readyWave = n + 2
      h.hp = h.maxHp
      h.mana = h.stats.mana
      h.energy = 100
      w.notice('Água fresca: vida, mana e energia cheias', 'bom', 'palm-tree')
      w.sfx('cura')
      break
    case 'tumba': {
      s.readyWave = n + 9
      w.each(() => {
        giveItem(w, makeItem(w.rng, lv + 3, rollRarity(w.rng, (w.mods.luck ?? 0) + 3, 'epico')), 'Tumba real')
        w.gain({ gold: 120 + lv * 20 })
      })
      const k = 4 + Math.min(6, Math.floor(lv / 8))
      for (let i = 0; i < k; i++) spawnFoe(w, i ? 'esqueleto' : 'necromante', p.x + Math.cos(i) * 4, p.z + Math.sin(i) * 4).stray = true
      w.notice('Os guardiões da tumba acordaram', 'ruim', 'egyptian-temple')
      break
    }
    case 'altar':
      s.readyWave = n + 10
      if (o.id === 'carta') {
        h.hp = Math.max(1, h.hp - h.maxHp * 0.5)
        w.pendingLevels++
      } else {
        w.castle.hp = Math.max(1, w.castle.hp - w.castle.maxHp * 0.3)
        giveItem(w, makeItem(w.rng, lv + 2, 'lendario'), 'Altar profano')
      }
      beam(2.5, 0xd0304a)
      w.sfx('mau_agouro')
      w.notice('O pacto foi selado', 'ruim', 'sacrificial-dagger')
      break
    case 'fortaleza':
      if (o.id === 'demolir') {
        s.gone = true
        w.each(() => {
          w.gain({ gold: 150 + lv * 30, stone: 120 + lv * 10, wood: 120 + lv * 10 })
          giveItem(w, makeItem(w.rng, lv + 3, rollRarity(w.rng, (w.mods.luck ?? 0) + 3, 'epico')), p.name)
        })
        w.emit({ t: 'boom', x: p.x, z: p.z, r: 8, type: 'fisico' })
        w.emit({ t: 'land', on: w.land.on })
        w.sfx('destruir', p.x, p.z)
        w.notice(`${p.name} demolido`, 'bom', 'guarded-tower')
      } else won(`${p.name} é seu: quatro vagas no exército e renda constante`, 'guarded-tower', 'epico')
      break
    case 'portal': {
      const q = w.nav.nearestFree(w.castle.x, w.castle.z + 9, 0)
      beam(2.5, 0x9f7bff)
      h.setPos(q.x, q.z)
      w.emit({ t: 'pillar', x: q.x, z: q.z, r: 2.5, color: 0x9f7bff })
      w.sfx('magia')
      break
    }
  }
  return null
}

/** Guardas renascem algumas waves depois de derrotados. */
export function refreshCamps(w: World) {
  for (const p of w.map.pois) {
    const s = st(w, p.id)
    if (!s.seen && heroNear(w, p.x, p.z, 42)) s.seen = true
    const g = GUARDS[p.kind]
    if (!g || s.claimed || s.won || s.gone || w.level < g.from || w.wave.n < s.readyWave || s.guards > 0) continue
    const n = Math.min(g.max, g.n + Math.floor(w.level / g.per))
    const lvl = Math.max(1, w.level)
    const kinds = (w.level > 12 && g.late) || g.kinds
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283
      const camp = p.kind === 'acampamento'
      const r = camp ? 3.4 : p.kind === 'fortaleza' ? 6.5 : 5
      const f = w.nav.dirty ? { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r } : w.nav.nearestFree(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 1)
      let u
      if (p.kind === 'ninho') {
        u = wolf(w, f.x, f.z, i === 0)
        u.stray = false
      } else {
        u = newFoe(w, i === 0 && camp ? 'barbaro' : kinds[i % kinds.length]!, lvl, false, i === 0)
        w.enemies.push(u)
      }
      u.setPos(f.x, f.z)
      u.rot = u.prot = a
      u.camp = p.id
      u.homeX = f.x
      u.homeZ = f.z
    }
    s.guards = n
  }
  haunt(w)
}

/** Cemitério não purificado solta mortos à noite. */
function haunt(w: World) {
  if (!w.night || w.level < 5 || w.enemies.length >= maxFoes(w) || !w.rng.chance(0.03)) return
  for (const p of w.map.pois) if (p.kind === 'cemiterio' && !st(w, p.id).claimed) spawnFoe(w, 'esqueleto', p.x, p.z).stray = true
}

export function checkCamps(w: World) {
  for (const p of w.map.pois) {
    const g = GUARDS[p.kind]
    if (!g) continue
    const s = st(w, p.id)
    if (s.guards <= 0 || w.enemies.some(e => e.camp === p.id && e.alive)) continue
    s.guards = 0
    s.readyWave = w.wave.n + g.rest
    w.stats.camps++
    w.each(() => {
      w.gain({ gold: 60 + w.level * 14, wood: 40, stone: 30, crystals: 1 })
      if (g.rarity) giveItem(w, makeItem(w.rng, w.level + 2, rollRarity(w.rng, (w.mods.luck ?? 0) + 2, g.rarity)), p.name)
      if (p.kind === 'caverna') w.mats.po = (w.mats.po ?? 0) + 6
    })
    if (p.kind === 'fortaleza') s.won = true
    if (p.kind === 'portal') s.claimed = true
    w.emit({ t: 'land', on: w.land.on })
    w.notice(g.text, 'epico', g.icon)
  }
}

/** Começo de wave: fortes e portais inimigos mandam reforços, vilas mandam voluntários. */
export function poiWave(w: World) {
  const n = w.wave.n
  for (const p of w.map.pois) {
    const s = st(w, p.id)
    if ((p.kind === 'fortaleza' && n % 2 === 0) || (p.kind === 'portal' && n % 3 === 0)) {
      if (s.guards <= 0) continue
      const k = Math.min(8, 2 + Math.floor(w.level / 8))
      for (let i = 0; i < k; i++) spawnFoe(w, p.kind === 'portal' ? 'esqueleto' : i % 3 ? 'espadachim_ini' : 'lanceiro_ini', p.x + Math.cos(i * 2.4) * 9, p.z + Math.sin(i * 2.4) * 9)
      w.notice(`${p.name} enviou ${k} reforços`, 'ruim', p.kind === 'portal' ? 'portal' : 'guarded-tower')
    } else if (p.kind === 'vila' && s.claimed && n % 4 === 0 && w.popUsed < w.popMax) {
      w.addSoldier('recruta', p.x, p.z + 4, w.recruitLevel())
      w.notice(`${p.name} mandou um voluntário`, 'bom', 'village')
    }
  }
}
