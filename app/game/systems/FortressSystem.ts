import type { World } from '../core/World'
import { HALF, CELL } from '../core/WorldMap'
import { BALANCE } from '../data/balance'
import { BUILDINGS } from '../data/buildings'
import { FORT_LEVEL, FORTS, QUEUE_MAX, type FortId, type QueueItem } from '../data/fortress'
import { RUNES, type RuneId } from '../data/runes'
import type { BuildingId, Cost, ResourceKey, StatMods } from '../data/types'
import { type Building, buildingMaxHp, footprint } from '../entities/Building'
import { buildCost, maxBuildLevel, maxLevelFor, OTHERS, placeBuilding, upCost, upgradeBuilding, validatePlacement } from './ConstructionSystem'

const F = BALANCE.fortress
export const fort = (w: World) => (w.fort ? FORTS[w.fort] : null)

/* ------------------------------------------------------------ escolha da fortaleza */

export function chooseFort(w: World, id: FortId): string | null {
  if (w.fort) return 'A fortaleza já foi escolhida'
  if (w.castle.level < FORT_LEVEL) return `Requer ${BALANCE.castle.names[FORT_LEVEL - 1]}`
  const d = FORTS[id]
  if (!w.canAfford(d.cost)) return 'Recursos insuficientes'
  w.pay(d.cost, 'obras')
  w.fort = id
  w.recalc()
  // as construções prontas ganham já a resistência nova, na mesma proporção de vida
  for (const b of w.buildings) {
    if (b === w.castle) continue
    const k = b.hp / b.maxHp
    b.maxHp = hpFor(w, b)
    b.hp = b.maxHp * k
  }
  w.castle.hp = w.castle.maxHp
  w.emit({ t: 'castleup', level: w.castle.level })
  w.emit({ t: 'pillar', x: w.castle.x, z: w.castle.z, r: 10, color: parseInt(d.color.slice(1), 16) })
  w.emit({ t: 'shake', v: 0.6 })
  w.notice(`${d.name} erguida`, 'epico', d.icon)
  w.sfx('castelo', w.castle.x, w.castle.z)
  return null
}

/** Atributos da fortaleza e das construções novas, somados no recálculo. */
export function fortMods(w: World, add: (m: StatMods, k?: number) => void) {
  const d = fort(w)
  if (d) {
    add(d.mods)
    add(d.grow, Math.max(0, w.castle.level - FORT_LEVEL))
  }
  add({ xpPct: w.bestLevel('biblioteca') * F.libraryXp, skillPct: w.bestLevel('biblioteca') * F.librarySkill })
}

const WALLS = new Set<BuildingId>(['muralha', 'portao', 'barricada'])
export function hpOf(w: World, type: BuildingId, level: number) {
  const base = buildingMaxHp(type, level, type === 'castelo' ? w.most(() => w.mods.castleHpPct ?? 0) : 0) * (type === 'castelo' ? w.rules.castle : 1)
  const d = fort(w)
  if (!d || type === 'castelo') return base
  const pct = WALLS.has(type) ? d.wallHp : BUILDINGS[type].attack ? d.towerHp : 0
  return Math.round(base * (1 + (pct ?? 0) / 100))
}

/** Vida de uma construção em pé. Do nível 10 do castelo em diante, cada um soma resistência à muralha que ele ergueu. */
export const hpFor = (w: World, b: Building) => Math.round(hpOf(w, b.type, b.level) * (b.ring && WALLS.has(b.type) ? 1 + BALANCE.castle.ringHp * Math.max(0, w.castle.level - 10) : 1))

const ARCANE = new Set<BuildingId>(['torre_fogo', 'torre_gelo', 'torre_eletrica', 'torre_veneno', 'torre_magica', 'torre_draconica'])
export function fortTowerDmg(w: World, type: BuildingId) {
  const d = fort(w)
  if (!d) return 1
  return (ARCANE.has(type) ? 1 + (d.arcaneDmg ?? 0) / 100 : 1) * (w.night ? 1 + (d.nightDmg ?? 0) / 100 : 1)
}
export const fortArmyDmg = (w: World) => (w.night ? 1 + (fort(w)?.nightDmg ?? 0) / 100 : 1)
/** Oficina: torres disparam mais depressa e construtores trabalham melhor. */
export const workshopFire = (w: World) => 1 + w.bestLevel('oficina') * F.workshopFire
export const workshopWork = (w: World) => 1 + w.bestLevel('oficina') * F.workshopWork
export const watchRange = (w: World) => 1 + w.bestLevel('observatorio') * F.watchRange
export const moraleFloor = (w: World) => (w.bestLevel('monumento') ? F.monumentMorale + w.bestLevel('monumento') * F.monumentStep : 0)
export const monumentLegacy = (w: World) => 1 + w.bestLevel('monumento') * F.monumentLegacy
/** Recrutas do quartel de elite já entram com patente. */
export const eliteRank = (w: World) => { const l = w.bestLevel('quartel_elite'); return l >= F.eliteVeteran ? 2 : l ? 1 : 0 }
export const academyXp = (w: World) => 1 + w.bestLevel('academia') * F.academyXp

/* ------------------------------------------------------------ postos avançados */

/** O ponto está no domínio do castelo ou de um posto pronto? */
export function inDomain(w: World, id: BuildingId, x: number, z: number) {
  if (id === 'posto') return Math.hypot(x, z) < HALF - 12
  return Math.hypot(x, z) <= BALANCE.castle.buildRadius(w.castle.level) || w.buildings.some(b => b.type === 'posto' && b.ready && Math.hypot(b.x - x, b.z - z) <= F.outpost + b.level * F.outpostStep)
}

/* ------------------------------------------------------------ altar de runas */

export function fortWaveCleared(w: World, n: number) {
  const l = w.bestLevel('altar_runas')
  if (!l) return
  w.mats.po = (w.mats.po ?? 0) + l
  if (n % Math.max(2, F.runeEvery - l)) return
  const r = w.rng.pick(Object.keys(RUNES) as RuneId[])
  w.runes[r] = (w.runes[r] ?? 0) + 1
  w.notice(`O altar gravou: ${RUNES[r].name}`, 'epico', 'rune-stone')
}

/* ------------------------------------------------------------ fila de obras, lotes e automações */

export const queuedAt = (w: World, cx: number, cz: number) => w.queue.find(q => q.cx === cx && q.cz === cz)
const at = (w: World, q: QueueItem) => w.buildings.find(b => b.cx === q.cx && b.cz === q.cz)

export function enqueue(w: World, q: QueueItem): string | null {
  if (w.queue.length >= QUEUE_MAX) return `A fila aceita ${QUEUE_MAX} obras`
  const old = queuedAt(w, q.cx, q.cz)
  if (old && old.k === 'nivel' && q.k === 'nivel') {
    const b = at(w, q)
    if (!b || old.to >= maxLevelFor(w, b)) return 'Nível máximo na fila'
    old.to++
    return null
  }
  if (old) return 'Já está na fila'
  if (w.seat) q.s = w.seat
  w.queue.push(q)
  return null
}
/** Nada é cobrado ao entrar na fila, então sair dela não custa nem devolve. */
export const dequeue = (w: World, i: number) => void w.queue.splice(i, 1)

export function queueUpgrade(w: World, b: Building): string | null {
  if (b.level >= maxLevelFor(w, b)) return b.level >= b.def.maxLevel ? 'Nível máximo' : 'Evolua o castelo primeiro'
  return enqueue(w, { k: 'nivel', cx: b.cx, cz: b.cz, to: b.level + 1 })
}
export function queueBuild(w: World, type: BuildingId, cx: number, cz: number, turn: number, level: number): string | null {
  const err = validatePlacement(w, type, cx, cz, turn)
  if (err) return err
  if (overlapsQueue(w, type, cx, cz, turn)) return 'Já existe uma obra na fila aqui'
  return enqueue(w, { k: 'obra', type, cx, cz, turn, level: Math.min(level, maxBuildLevel(w, type)) })
}
export function overlapsQueue(w: World, type: BuildingId, cx: number, cz: number, turn: number) {
  const [fw, fd] = footprint(type, turn)
  return w.queue.some((q) => {
    if (q.k !== 'obra') return false
    const [qw, qd] = footprint(q.type, q.turn)
    return cx < q.cx + qw && q.cx < cx + fw && cz < q.cz + qd && q.cz < cz + fd
  })
}
export function queueCost(w: World, q: QueueItem): Cost {
  if (q.k === 'obra') return buildCost(w, q.type, q.level)
  const b = at(w, q)
  return b ? upCost(w, b) : {}
}

/** Executa a fila em ordem. O primeiro item sem recursos segura os demais: assim dá para juntar para algo caro. */
export function updateQueue(w: World, dt: number) {
  w.queueT -= dt
  if (w.queueT > 0) return
  w.queueT = 0.5
  w.each(() => runQueue(w))
}
/** As obras que o jogador em foco pediu: cada um paga e espera pelas suas. */
function runQueue(w: World) {
  automate(w)
  for (let i = 0; i < w.queue.length; i++) {
    const q = w.queue[i]!
    if ((q.s ?? 0) !== w.seat) continue
    if (q.k === 'nivel') {
      const b = at(w, q)
      if (!b || b.level >= q.to || (b !== w.castle && b.level >= b.def.maxLevel)) { w.queue.splice(i--, 1); continue }
      if (b.buildT > 0 || b.level >= maxLevelFor(w, b)) continue
      if (!w.canAfford(queueCost(w, q))) return
      upgradeBuilding(w, b.id)
      if (b.level >= q.to) w.queue.splice(i--, 1)
      return
    }
    // no combate a obra nova custa mais caro: espera a preparação
    if (w.wave.phase === 'combate') continue
    if (!w.canAfford(queueCost(w, q))) return
    const err = validatePlacement(w, q.type, q.cx, q.cz, q.turn)
    if (err) {
      if (err === 'Inimigos no local') continue
      w.queue.splice(i--, 1)
      w.notice(`${BUILDINGS[q.type].name} saiu da fila: ${err.toLowerCase()}`, 'ruim', 'hammer-nails')
      continue
    }
    w.queue.splice(i, 1)
    placeBuilding(w, q.type, q.cx, q.cz, q.turn, q.level)
    const b = w.buildings[w.buildings.length - 1]!
    if (q.ring) b.ring = true
    return
  }
}

/** Construção destruída: o material raro é recuperado e, se pedido, a obra volta para a fila. */
export function onBuildingLost(w: World, b: Building) {
  refundMat(w, b)
  if (!w.auto.rebuild || b === w.castle || b.def.mat) return
  const i = w.queue.findIndex(q => q.k === 'nivel' && q.cx === b.cx && q.cz === b.cz)
  if (i >= 0) w.queue.splice(i, 1)
  enqueue(w, { k: 'obra', type: b.type, cx: b.cx, cz: b.cz, turn: b.turn, level: Math.min(b.level, maxBuildLevel(w, b.type)), ...(b.ring ? { ring: true } : {}) })
}

/** Muros automáticos: evolui o mais fraco, mas só quando sobra o dobro do preço. */
function automate(w: World) {
  if (!w.auto.walls || w.wave.phase === 'combate' || w.queue.length) return
  let best: Building | null = null
  for (const b of w.buildings) if ((b.type === 'muralha' || b.type === 'portao') && b.buildT <= 0 && b.level < Math.min(w.castle.level, b.def.maxLevel) && (!best || b.level < best.level)) best = b
  if (!best) return
  const c = upCost(w, best)
  if ((Object.keys(c) as ResourceKey[]).every(k => w.res[k] >= c[k]! * F.reserve)) upgradeBuilding(w, best.id)
}

/** Iguais que podem subir um nível agora, do mais baixo para o mais alto. */
export const batchOf = (w: World, b: Building) => w.buildings.filter(x => x.type === b.type && w.owns(x) && x.buildT <= 0 && x.level < maxLevelFor(w, x)).sort((a, c) => a.level - c.level || a.id - c.id)
export function batchCost(w: World, b: Building): Cost {
  const sum: Cost = {}
  for (const x of batchOf(w, b)) {
    const c = upCost(w, x)
    for (const k of Object.keys(c) as ResourceKey[]) sum[k] = (sum[k] ?? 0) + c[k]!
  }
  return sum
}
/** Evolui um nível em todas as iguais, até onde o dinheiro alcançar. Devolve quantas subiram. */
export function upgradeBatch(w: World, b: Building) {
  let n = 0
  for (const x of batchOf(w, b)) if (!upgradeBuilding(w, x.id)) n++
  return n
}

/** Células em linha reta entre dois pontos, para erguer muros de uma vez. */
export function lineCells(a: { cx: number; cz: number }, b: { cx: number; cz: number }) {
  const dx = b.cx - a.cx
  const dz = b.cz - a.cz
  const along = Math.abs(dx) >= Math.abs(dz)
  const n = Math.min(40, Math.abs(along ? dx : dz))
  const s = Math.sign(along ? dx : dz)
  return Array.from({ length: n }, (_, i) => (along ? { cx: a.cx + s * (i + 1), cz: a.cz } : { cx: a.cx, cz: a.cz + s * (i + 1) }))
}
export function placeLine(w: World, type: BuildingId, from: { cx: number; cz: number }, to: { cx: number; cz: number }, level: number) {
  let n = 0
  let err: string | null = null
  for (const c of lineCells(from, to)) {
    const e = placeBuilding(w, type, c.cx, c.cz, 0, level)
    if (!e) n++
    else if (e === 'Recursos insuficientes') { err = e; break } else err = e
  }
  return { n, err: n ? null : err }
}

/* ------------------------------------------------------------ cancelamento */

/** Desiste da obra em andamento e devolve exatamente o que foi pago por ela. */
export function cancelWork(w: World, id: number): string | null {
  const b = w.buildingById.get(id)
  if (!b || b.buildT <= 0 || !b.paid) return 'Nada para cancelar'
  if (!w.owns(b)) return OTHERS
  for (const k of Object.keys(b.paid.cost) as ResourceKey[]) w.res[k] += b.paid.cost[k]!
  if (b.paid.fresh) {
    refundMat(w, b)
    w.removeBuilding(b)
  }
  else {
    b.level--
    b.maxHp = hpFor(w, b)
    // a obra dava um pouco de vida: sem isso, evoluir e cancelar seria reparo grátis
    b.hp = Math.min(b.hp, b.paid.hp, b.maxHp)
    b.armor = b.def.armor + (b.level - 1) * 4
    b.buildT = 0
    b.paid = null
  }
  w.nav.dirty = true
  w.recalc()
  w.emit({ t: 'dust', x: b.x, z: b.z, n: 8 })
  return null
}

/** O material raro volta inteiro: uma Torre Dracônica perdida pode ser refeita. */
export function refundMat(w: World, b: Building) {
  const m = b.def.mat
  if (m) w.mats[m] = (w.mats[m] ?? 0) + 1
}
export const cellPos = (q: QueueItem) => {
  const [fw, fd] = q.k === 'obra' ? footprint(q.type, q.turn) : [1, 1]
  return { x: (q.cx + fw / 2) * CELL - HALF, z: (q.cz + fd / 2) * CELL - HALF }
}
