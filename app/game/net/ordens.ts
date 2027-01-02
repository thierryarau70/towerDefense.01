/**
 * Tudo o que um jogador pode fazer na partida além de andar, cada ação com nome e argumentos simples. No solo a interface chama
 * direto; no cooperativo o pedido vai ao servidor e todos executam na mesma hora. Quem decide se pode são as regras do jogo:
 * aqui só se confere o formato, porque o pedido pode vir de um cliente adulterado.
 */
import type { CommandId, World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { DutyId } from '../data/army'
import { DUTIES } from '../data/army'
import { BUILDINGS } from '../data/buildings'
import { EQUIP_SLOTS, type EquipSlot } from '../data/equipment'
import { FORTS, REPAIR, type FortId, type RepairPriority } from '../data/fortress'
import type { RelicId } from '../data/journey'
import { RUNES, type RuneId } from '../data/runes'
import { SPECS, type SpecId } from '../data/specs'
import { TROOPS } from '../data/troops'
import type { BuildingId, Cost, SkillSlot, TroopId } from '../data/types'
import type { Building } from '../entities/Building'
import { hireBuilder } from '../systems/BuilderSystem'
import { answer } from '../systems/ChoiceSystem'
import { donate } from '../systems/CrewSystem'
import { buildCost, moveBuilding, placeBuilding, repairAll, repairBuilding, sellBuilding, upgradeBuilding } from '../systems/ConstructionSystem'
import { trade } from '../systems/EconomySystem'
import { evolve } from '../systems/EvolutionSystem'
import { carveRune, crownItem, dismantle, fuseItem, pullRune, refineItem, reforgeItem, setRune } from '../systems/ForgeSystem'
import { COMMANDS, FORMATIONS, setCommand, setFormation, setSquad, type FormationId } from '../systems/FormationSystem'
import { cancelWork, chooseFort, dequeue, placeLine, queueBuild, queueUpgrade, upgradeBatch } from '../systems/FortressSystem'
import { answerJourney, dropRelic, skipGoal } from '../systems/JourneySystem'
import { equipItem, findItem, forgeItem, sellItem, sellMany, unequipItem } from '../systems/LootSystem'
import { usePoi } from '../systems/PoiSystem'
import { chooseCard, rerollCards } from '../systems/ProgressionSystem'
import { dismiss, recruit } from '../systems/RecruitSystem'
import { chooseSpec, postponeSpec } from '../systems/SpecSystem'
import { rebuildBridge } from '../systems/TerritorySystem'
import { startWave } from '../systems/WaveSystem'
import { buyFromMerchant } from '../systems/WorldEventSystem'

type Out = string | null
const BAD = 'Pedido inválido'
const NONE = 'Não está mais disponível'
const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi
const word = (v: unknown, max = 40): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const key = <T extends object>(t: T, k: unknown): k is keyof T & string => typeof k === 'string' && Object.hasOwn(t, k)
const cell = (v: unknown): v is number => int(v, 0, 1000)
const uids = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 60 && v.every(u => word(u))

/** Uma obra que o jogador comanda. */
const work = (w: World, id: unknown, fn: (b: Building) => Out): Out => { const b = w.buildingById.get(id as number); return !b ? NONE : !w.owns(b) ? 'Esta obra é de outro jogador' : fn(b) }
const soldier = (w: World, sid: unknown) => w.mine.find(u => u.alive && !u.summoned && u.sid === sid)
const near = (w: World, x: number, z: number, r: number) => w.hero.alive && Math.hypot(w.hero.x - x, w.hero.z - z) < r

export const ORDENS = {
  /* construção */
  obra: (w: World, t: BuildingId, cx: number, cz: number, turn: number, level = 1): Out => {
    if (!key(BUILDINGS, t) || !cell(cx) || !cell(cz) || !int(turn, 0, 3) || !int(level, 1, 99)) return BAD
    if (w.canAfford(buildCost(w, t, level))) return placeBuilding(w, t, cx, cz, turn, level)
    const err = queueBuild(w, t, cx, cz, turn, level)
    if (!err) w.notice(`${BUILDINGS[t].name} na fila: começa quando houver recursos`, 'bom', 'hammer-nails')
    return err
  },
  linha: (w: World, t: BuildingId, ax: number, az: number, bx: number, bz: number, level = 1): Out => {
    if (!key(BUILDINGS, t) || ![ax, az, bx, bz].every(cell) || !int(level, 1, 99)) return BAD
    const r = placeLine(w, t, { cx: ax, cz: az }, { cx: bx, cz: bz }, level)
    if (r.n && r.err) w.notice(`${r.n} erguidas. ${r.err}`, 'info', 'hammer-nails')
    return r.n ? null : r.err ?? 'Escolha a outra ponta da linha'
  },
  mover: (w: World, id: number, cx: number, cz: number, turn: number): Out => (cell(cx) && cell(cz) && int(turn, 0, 3) ? moveBuilding(w, id, cx, cz, turn) : BAD),
  evoluir: (w: World, id: number): Out => upgradeBuilding(w, id),
  evoluirTodas: (w: World, id: number): Out => work(w, id, b => (upgradeBatch(w, b) ? null : 'Recursos insuficientes')),
  porNaFila: (w: World, id: number): Out => work(w, id, b => queueUpgrade(w, b)),
  tirarDaFila: (w: World, cx: number, cz: number): Out => { const i = w.queue.findIndex(q => q.cx === cx && q.cz === cz && (w.seats.length < 2 || (q.s ?? 0) === w.seat)); return i < 0 ? NONE : (dequeue(w, i), null) },
  cancelar: (w: World, id: number): Out => cancelWork(w, id),
  vender: (w: World, id: number): Out => sellBuilding(w, id),
  reparar: (w: World, id: number): Out => repairBuilding(w, id),
  repararTudo: (w: World): Out => repairAll(w),
  fortaleza: (w: World, id: FortId): Out => (key(FORTS, id) ? chooseFort(w, id) : BAD),
  construtor: (w: World): Out => hireBuilder(w),
  reparoAuto: (w: World, on: boolean): Out => { w.autoRepair = on === true; return null },
  primeiro: (w: World, k: RepairPriority): Out => { if (!key(REPAIR, k)) return BAD; w.repairFirst = k; return null },
  automacao: (w: World, k: 'rebuild' | 'walls', on: boolean): Out => { if (k !== 'rebuild' && k !== 'walls') return BAD; w.auto[k] = on === true; return null },
  trocar: (w: World, k: 'wood' | 'stone' | 'crystals', mode: 'comprar' | 'vender', n: number): Out => {
    if (!['wood', 'stone', 'crystals'].includes(k) || (mode !== 'comprar' && mode !== 'vender') || !int(n, 1, 1e6)) return BAD
    return trade(w, k, mode, n) ? null : mode === 'comprar' ? 'Ouro insuficiente' : 'Quantidade insuficiente'
  },
  doar: (w: World, to: number, c: Cost): Out => (int(to, 0, 3) && !!c && typeof c === 'object' ? donate(w, to, c) : BAD),
  /* exército */
  recrutar: (w: World, t: TroopId): Out => (key(TROOPS, t) ? recruit(w, t) : BAD),
  dispensar: (w: World, sid: number): Out => { const u = soldier(w, sid); return u ? (dismiss(w, u), null) : NONE },
  ordem: (w: World, c: CommandId, squad = 0): Out => { if (!COMMANDS.some(q => q.id === c) || !int(squad, 0, 3)) return BAD; setCommand(w, c, squad); return null },
  formacao: (w: World, f: FormationId, squad = 0): Out => { if (!FORMATIONS.some(q => q.id === f) || !int(squad, 0, 3)) return BAD; setFormation(w, f, squad); return null },
  soldado: (w: World, sid: number, o: { fav?: boolean; nome?: string; funcao?: DutyId; grupo?: number }): Out => {
    const u = soldier(w, sid)
    if (!u) return NONE
    if (!o || typeof o !== 'object') return BAD
    if (typeof o.fav === 'boolean') u.fav = o.fav
    if (typeof o.nome === 'string') u.name = o.nome.replace(/\s+/g, ' ').trim().slice(0, 24)
    if (key(DUTIES, o.funcao)) u.duty = o.funcao
    if (int(o.grupo, 0, 3)) setSquad(u, o.grupo)
    return null
  },
  esquadroes: (w: World): Out => {
    // um por função: linha, distância e suporte, cavalaria e cerco
    for (const u of w.mine) { const r = TROOPS[u.def as TroopId]?.role; if (r) setSquad(u, r === 'frente' ? 1 : r === 'distancia' || r === 'suporte' ? 2 : 3) }
    return null
  },
  /* herói */
  carta: (w: World, id: string): Out => { if (!w.cardChoices?.some(c => c.id === id)) return NONE; chooseCard(w, id); return null },
  outras: (w: World): Out => (rerollCards(w) ? null : 'Não dá para trocar agora'),
  caminho: (w: World, id: string | null): Out => { if (id === null) postponeSpec(w); else if (key(SPECS, id)) return chooseSpec(w, id as SpecId) ? null : NONE; else return word(id) && evolve(w, id) ? null : NONE; return null },
  equipar: (w: World, uid: string, slot: EquipSlot | null = null): Out => (word(uid) && (slot === null || EQUIP_SLOTS.some(q => q.id === slot)) ? (equipItem(w, uid, slot ?? undefined), null) : BAD),
  desequipar: (w: World, slot: EquipSlot): Out => (!EQUIP_SLOTS.some(q => q.id === slot) ? BAD : unequipItem(w, slot) ? null : 'Mochila cheia'),
  venderItem: (w: World, uid: string): Out => (word(uid) ? (sellItem(w, uid), null) : BAD),
  venderItens: (w: World, l: string[]): Out => (uids(l) ? (sellMany(w, l), null) : BAD),
  desmontar: (w: World, l: string[]): Out => (uids(l) ? (dismantle(w, l), null) : BAD),
  marcar: (w: World, uid: string, k: 'fav' | 'lock', on: boolean): Out => { const it = word(uid) ? findItem(w, uid) : undefined; if (!it || (k !== 'fav' && k !== 'lock')) return NONE; it[k] = on === true; return null },
  venderAuto: (w: World, n: number): Out => { if (!int(n, 0, 9)) return BAD; w.autoSell = n; return null },
  aprimorar: (w: World, uid: string): Out => forgeItem(w, uid),
  refinar: (w: World, uid: string): Out => refineItem(w, uid),
  reforjar: (w: World, uid: string): Out => reforgeItem(w, uid),
  fundir: (w: World, uid: string): Out => fuseItem(w, uid),
  coroar: (w: World, uid: string): Out => crownItem(w, uid),
  runaPor: (w: World, uid: string, r: RuneId): Out => (key(RUNES, r) ? setRune(w, uid, r) : BAD),
  runaTirar: (w: World, uid: string, i: number): Out => (int(i, 0, 9) ? pullRune(w, uid, i) : BAD),
  runaGravar: (w: World, r: RuneId): Out => (key(RUNES, r) ? carveRune(w, r) : BAD),
  /* mundo */
  lugar: (w: World, id: number, op: string | null = null): Out => { const p = w.map.pois.find(q => q.id === id); return !p || !near(w, p.x, p.z, BALANCE.hero.interactRadius + 1.5) ? 'Chegue mais perto' : usePoi(w, p, op ?? undefined) },
  mercador: (w: World): Out => (w.event && near(w, w.event.x, w.event.z, BALANCE.hero.interactRadius + 2.5) ? buyFromMerchant(w) : 'Chegue mais perto'),
  ponte: (w: World): Out => rebuildBridge(w),
  evento: (w: World, id: string): Out => answer(w, id),
  jornada: (w: World, id: string): Out => answerJourney(w, id),
  largarReliquia: (w: World, id: string): Out => dropRelic(w, id as RelicId),
  pularObjetivo: (w: World): Out => skipGoal(w),
  chamar: (w: World): Out => { startWave(w, true); return null },
}
export type Ordem = keyof typeof ORDENS
type Rest<T> = T extends (w: World, ...a: infer A) => unknown ? A : never
export type Args<K extends Ordem> = Rest<(typeof ORDENS)[K]>

export function ordenar(w: World, k: string, a: unknown[]): Out {
  if (!Object.hasOwn(ORDENS, k)) return BAD
  return (ORDENS[k as Ordem] as (w: World, ...a: unknown[]) => Out)(w, ...a)
}

/** Movimento e botões segurados: direção, mira (nula é automática) e um número com os botões (1 ataque, 2 ataque automático, 4 escudo). */
export function andar(w: World, mx: unknown, mz: unknown, ax: unknown, az: unknown, b: unknown) {
  const n = (v: unknown, m: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : 0)
  const x = n(mx, 1); const z = n(mz, 1); const d = Math.max(1, Math.sqrt(x * x + z * z))
  const i = w.input
  i.mx = x / d
  i.mz = z / d
  i.aim = typeof ax === 'number' && typeof az === 'number' ? { x: n(ax, 400), z: n(az, 400) } : null
  const f = int(b, 0, 7) ? b : 0
  i.attack = !!(f & 1); i.autoAttack = !!(f & 2); i.block = !!(f & 4)
}
export const SLOTS: SkillSlot[] = ['q', 'e', 'c', 'r']
