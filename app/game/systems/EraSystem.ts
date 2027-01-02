import { heroNear } from './CrewSystem'
import { biomeAt, dressed } from '../data/biomes'
import type { MapDef } from '../data/maps'
import type { World } from '../core/World'
import { cellIndex, toCell } from '../core/WorldMap'
import { BALANCE } from '../data/balance'
import { isNight } from '../data/daynight'
import { eraAt, rulesAt, type Boon, type EraRule } from '../data/eras'

import type { Entry, Mark, WaveContext, WaveKind } from '../data/waves'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import { addTelegraph } from './BossSystem'
import { addZone, damage, heal } from './CombatSystem'
import { sealTear, tearStep, type Tear } from './RiftSystem'
import { warm } from './TerritorySystem'
import { addMorale } from './VeteranSystem'

const E = BALANCE.era

export type Rift = Tear
export interface Blight { x: number; z: number; r: number; t: number }
export interface Decision { w: number; e: string; o: string }
/** Estado das eras. Vai inteiro para o salvamento. */
export interface EraState {
  /** histórico das últimas waves: tipos e lado principal */
  kinds: WaveKind[]
  sides: number[]
  rifts: Rift[]
  blight: Blight[]
  /** segundos até o próximo rasante */
  pass: number
  /** lado mais fraco, decidido quando a reserva chega */
  weak: number
  /** quanto a próxima horda muda por causa do que o jogador fez (1 = nada) */
  alert: number
  tick: number
  boons: Boon[]
  /** decisões tomadas nos eventos, da mais antiga à mais nova */
  log: Decision[]
  /** torres iluminadas durante o eclipse */
  lit: boolean
  /** anoitecer forçado em curso */
  forced: boolean
}
export const initEra = (): EraState => ({ kinds: [], sides: [], rifts: [], blight: [], pass: E.pass.every, weak: -1, alert: 1, tick: 0, boons: [], log: [], lit: false, forced: false })

/** Regras em vigor. Na preparação já valem as da próxima wave, que é a que está na tela. */
export const activeRules = (w: World): EraRule[] => withRules(w, rulesAt(eraWave(w), w.opts.seed))
export const eraWave = (w: World) => (w.wave.phase === 'prep' ? w.rules.level(w.wave.plan.wave) : w.level)
/** Cenário de agora. Na preparação já é o da próxima wave. A campanha fica no cenário do capítulo. */
export const biomeOf = (w: World) => w.rules.mode.id === 'campanha' ? w.map.def.id : biomeAt(w.map.def.id, eraWave(w), w.opts.seed)
/** O mapa como deve ser desenhado agora. */
export const lookOf = (w: World): MapDef => dressed(w.map.def, biomeOf(w))
export const hasRule = (w: World, r: EraRule) => activeRules(w).includes(r)
export const workSpeed = (w: World) => (hasRule(w, 'obras') ? E.works : 1)

/** Escuridão forçada por um eclipse ou por um ataque noturno. */
export const darkened = (w: World) => (w.event?.id === 'eclipse' && !!w.event.on) || (w.wave.phase === 'combate' && w.wave.plan.kind === 'noturno')
export const naturalNight = (w: World) => (w.dayCycle || w.rules.night) && isNight(w.clock)

export const waveContext = (w: World, next: number): WaveContext => ({ kinds: w.era.kinds, sides: w.era.sides, rules: withRules(w, rulesAt(w.rules.level(next), w.opts.seed)), alert: w.era.alert })
/** As regras da era mais as que o modo ou a dificuldade mantêm sempre ligadas. */
const withRules = (w: World, r: EraRule[]) => (w.rules.rules.length ? [...new Set([...r, ...w.rules.rules])] : r)

/* ------------------------------------------------------------------ começo e fim de wave */

export function eraWaveStart(w: World) {
  const s = w.era
  const p = w.wave.plan
  s.kinds = [...s.kinds, p.kind ?? 'marcha'].slice(-6)
  s.sides = [...s.sides, p.sides[0] ?? 0].slice(-6)
  s.weak = -1
  s.alert = 1
  s.pass = E.pass.every * 0.5
  s.rifts = []
  const n = w.level
  const era = eraAt(n)
  // rifts primeiro: a fila já conta com elas
  if (p.spawns.some(q => q.from === 'fenda')) openRifts(w, p.sides)
  if (p.kind === 'colapso' && !w.land.on && !(w.map.def.land.phase.night && !w.night)) w.land.t = 0
  // em modos que pulam níveis a era pode começar no meio do salto
  if (w.wave.n <= 1 || eraAt(Math.max(1, w.rules.level(w.wave.n - 1))) !== era) w.emit({ t: 'era', id: era.id })
  else if (n > 101 && (n - 101) % 10 === 0 && w.rules.mode.level === undefined) w.emit({ t: 'era', id: era.id })
  if (hasRule(w, 'memoria')) spirits(w)
}

export function eraWaveEnd(w: World) {
  const s = w.era
  s.rifts = []
  const gone = s.boons.filter(b => b.until <= w.wave.n)
  if (!gone.length) return
  s.boons = s.boons.filter(b => b.until > w.wave.n)
  w.recalc()
}

function openRifts(w: World, sides: number[]) {
  for (let i = 0; i < 2; i++) {
    const c = w.map.spawns[sides[i % sides.length]!]!
    const a = Math.atan2(c.x, c.z) + (i ? 0.45 : -0.45)
    const r = reach(w) + E.rift.gap
    const p = w.nav.nearestFree(Math.sin(a) * r, Math.cos(a) * r, FOE)
    w.era.rifts.push({ x: p.x, z: p.z, seal: 0 })
    w.emit({ t: 'pillar', x: p.x, z: p.z, r: 4, color: 0xc0305a })
  }
  w.notice('Fendas se abriram no vale: soltam criaturas e curam a horda. Fique sobre elas para fechar', 'ruim', 'portal')
  w.sfx('mau_agouro')
}

/** Último Cerco: o memorial volta a campo; sem nomes nele, os reis antigos mandam a guarda. */
function spirits(w: World) {
  const names = w.memorial.slice(0, E.spirits)
  const list = names.length ? names.map(m => ({ d: m.d, l: Math.min(BALANCE.army.maxLevel, 8 + m.r * 3) })) : Array.from({ length: 6 }, () => ({ d: 'guarda' as const, l: w.recruitLevel() }))
  list.forEach((m, i) => {
    const a = (i / list.length) * 6.283
    const u = w.addSoldier(m.d, w.castle.x + Math.sin(a) * 15, w.castle.z + Math.cos(a) * 15, m.l)
    u.summoned = u.guest = true
    u.ghostT = E.spiritTime
    w.emit({ t: 'pillar', x: u.x, z: u.z, r: 1, color: 0xbfe0ff })
  })
  w.notice(names.length ? `${names.length} caídos do memorial voltaram para o último cerco` : 'A guarda dos reis antigos atendeu ao chamado', 'epico', 'angel-wings')
}

/* ------------------------------------------------------------------ entradas */

/** Distância da muralha ao centro, com folga. */
const reach = (w: World) => w.buildings.reduce((m, b) => (b.ring ? Math.max(m, Math.hypot(b.x, b.z)) : m), 30)

/** Lado das estradas com menos força de torre. Empate fica com o primeiro. */
export function weakSide(w: World): number {
  const k = [0, 0, 0, 0]
  for (const b of w.buildings) {
    if (!b.def.attack || b === w.castle || !b.alive) continue
    for (let i = 0; i < 4; i++) {
      const s = w.map.spawns[i]!
      const l = Math.hypot(s.x, s.z) || 1
      const d = (b.x * s.x + b.z * s.z) / l
      if (d > 0) k[i]! += d * (0.5 + b.level * 0.5)
    }
  }
  return k.indexOf(Math.min(...k))
}

/** Onde a próxima unidade entra. */
export function entryPoint(w: World, side: number, from: Entry | undefined): { x: number; z: number; spread: number } {
  const s = w.era
  if (side < 0) {
    if (s.weak < 0) {
      s.weak = weakSide(w)
      w.notice('A reserva inimiga ataca pelo seu lado mais fraco', 'ruim', 'rally-the-troops')
      w.sfx('trombeta', w.map.spawns[s.weak]!.x, w.map.spawns[s.weak]!.z)
    }
    side = s.weak
  }
  const c = w.map.spawns[side]!
  const a = Math.atan2(c.x, c.z)
  if (from === 'fenda' && s.rifts.length) {
    const r = s.rifts[side % s.rifts.length]!
    return { x: r.x, z: r.z, spread: 2 }
  }
  if (from === 'mata' || from === 'solo' || from === 'ceu') {
    const q = a + w.rng.range(-0.6, 0.6)
    const r = reach(w) + (from === 'mata' ? w.rng.range(22, 34) : from === 'solo' ? w.rng.range(9, 15) : w.rng.range(14, 32))
    return { x: Math.sin(q) * r, z: Math.cos(q) * r, spread: 2.5 }
  }
  return { x: c.x, z: c.z, spread: 3.5 }
}

/** Depois de criada: a unidade que sai do chão ou cai do céu chega atordoada, e o papel dela entra em vigor. */
export function arrive(w: World, u: Unit, from: Entry | undefined, mark: Mark | undefined, side: number) {
  if (from === 'solo' || from === 'ceu') {
    u.stunT = from === 'solo' ? E.dig : E.fall
    w.emit({ t: 'dust', x: u.x, z: u.z, n: 9 })
    if (from === 'ceu') { w.emit({ t: 'pillar', x: u.x, z: u.z, r: 1.1, color: 0xff8a5a }); w.sfx('queda', u.x, u.z) }
  }
  if (!mark) return
  u.mark = mark
  u.side = side
  if (mark === 'furtivo') u.hid = true
  if (mark === 'campeao') {
    u.hp = u.maxHp = Math.round(u.maxHp * E.champion.hp)
    u.dmg *= E.champion.dmg
    u.goldValue *= 4
    u.scale *= 1.12
  } else if (mark === 'capitao') u.hp = u.maxHp = Math.round(u.maxHp * E.captainHp)
  else if (mark === 'general') u.hp = u.maxHp = Math.round(u.maxHp * E.general.hp)
  else if (mark === 'comboio') {
    u.hp = u.maxHp = Math.round(u.maxHp * E.convoy.hp)
    u.speed *= E.convoy.speed
    u.goldValue *= E.convoy.gold
  }
}

/** Papel de uma unidade recarregada: a vida já vem do salvamento, o resto é refeito. */
export function restoreMark(u: Unit, mark: Mark, side: number, seen: number) {
  u.mark = mark
  u.side = side
  u.castCd = seen
  const c = mark === 'campeao'
  if (c) { u.dmg *= E.champion.dmg; u.goldValue *= 4; u.scale *= 1.12 }
  if (mark === 'comboio') { u.speed *= E.convoy.speed; u.goldValue *= E.convoy.gold }
}

/* ------------------------------------------------------------------ quem tem papel na wave */

/** Chamado quando um inimigo cai. */
export function markDown(w: World, u: Unit, type: string) {
  const p = w.wave.plan
  if (u.mark === 'capitao') {
    const left = p.spawns.splice(w.wave.cursor)
    const stay = left.filter(s => s.boss || s.side !== u.side || s.mark === 'capitao')
    p.spawns.push(...stay)
    const n = left.length - stay.length
    w.notice(n ? `Capitão derrubado: ${n} inimigos daquele lado recuaram` : 'Capitão derrubado', 'epico', 'flying-flag')
    w.sfx('reforco')
  } else if (u.mark === 'campeao') {
    for (const e of w.enemies) if (e.alive && !e.camp && !e.boss) e.stunT = Math.max(e.stunT, E.champion.stun)
    addMorale(w, 12)
    w.notice('O campeão caiu e a horda hesita', 'epico', 'crossed-swords')
    w.sfx('brado', u.x, u.z)
  } else if (u.mark === 'general') {
    addMorale(w, 5)
    w.notice('Um general inimigo caiu', 'bom', 'flying-flag')
  } else if (u.mark === 'comboio') w.notice('Comboio saqueado', 'epico', 'coins')
  if (!u.boss && !u.flying && !u.stray && type !== 'fogo' && type !== 'sagrado' && u.burnT <= 0 && w.era.blight.length < E.blight.max && hasRule(w, 'praga') && w.rng.chance(E.blight.chance) && !warm(w, u.x, u.z))
    w.era.blight.push({ x: u.x, z: u.z, r: E.blight.r, t: E.blight.t })
}

/** Batedor: chega a uma distância segura, observa e some com a informação. Devolve se já decidiu o que fazer. */
export function scout(w: World, u: Unit): boolean {
  if (u.mark !== 'batedor' || Math.hypot(u.x, u.z) > reach(w) + E.scout.dist) return false
  const t = w.hash.nearest(u.x, u.z, 5, ALLY)
  if (t) return false
  u.target = null
  u.hasWp = false
  u.castCd += 0.3
  if (u.castCd < E.scout.time) return true
  u.alive = false
  w.era.alert = Math.min(E.scout.max, w.era.alert + E.scout.each)
  w.emit({ t: 'dust', x: u.x, z: u.z, n: 12 })
  w.notice(`Um batedor escapou: próxima horda ${Math.round((w.era.alert - 1) * 100)}% maior`, 'ruim', 'sheikah-eye')
  return true
}

/** O que falta fazer nesta wave, para a tela. */
export function waveGoal(w: World): string {
  const p = w.wave.plan
  if (w.wave.phase !== 'combate') return ''
  const on = (m: Mark) => w.enemies.reduce((n, e) => n + (e.alive && e.mark === m ? 1 : 0), 0) + p.spawns.slice(w.wave.cursor).reduce((n, s) => n + (s.mark === m ? 1 : 0), 0)
  const say = (m: Mark, one: string, many: string) => { const n = on(m); return n ? `${n === 1 ? one : `${n} ${many}`}` : '' }
  return [
    say('campeao', 'Derrube o campeão', 'campeões'), say('capitao', '1 capitão de pé', 'capitães de pé'), say('comboio', 'Destrua o comboio', 'comboios'),
    say('batedor', '1 batedor à solta', 'batedores à solta'), say('general', '1 general em campo', 'generais em campo'),
    w.era.rifts.length ? (w.era.rifts.length === 1 ? 'Feche a fenda' : `Feche as ${w.era.rifts.length} fendas`) : '',
  ].filter(Boolean).join(' · ')
}

/* ------------------------------------------------------------------ a cada passo */

const near: Actor[] = []
export function updateEra(w: World, dt: number) {
  const s = w.era
  for (let i = s.rifts.length - 1; i >= 0; i--) {
    const r = s.rifts[i]!
    const on = heroNear(w, r.x, r.z, E.rift.r)
    r.seal = on ? r.seal + dt : Math.max(0, r.seal - dt * 0.5)
    if (r.seal < E.rift.seal) { tearStep(w, r, dt); continue }
    s.rifts.splice(i, 1)
    sealTear(w, r.x, r.z)
  }
  if (w.wave.phase === 'combate' && !w.hold && hasRule(w, 'dragoes') && (s.pass -= dt) <= 0) {
    s.pass = E.pass.every
    strafe(w)
  }
  s.tick -= dt
  if (s.tick > 0) return
  s.tick = 0.5
  // facho de luz: no meio da mata a marca no chão some
  if (Math.floor(w.time / 2) !== Math.floor((w.time - 0.5) / 2)) for (const r of s.rifts) w.emit({ t: 'pillar', x: r.x, z: r.z, r: 2.4, color: 0xff2f5e })
  // a fenda cura a horda em volta dela
  for (const r of s.rifts) {
    w.hash.query(r.x, r.z, BALANCE.rift.aura.r, FOE, near)
    for (const a of near) if (!(a as Unit).boss) heal(w, a, a.maxHp * BALANCE.rift.aura.heal * s.tick, false)
  }
  const cold = hasRule(w, 'inverno')
  for (const a of [...w.heroes, ...w.soldiers]) a.cold = cold && a.alive && !warm(w, a.x, a.z)
  let generals = 0
  for (const u of w.enemies) {
    if (!u.alive) continue
    u.ward = false
    if (u.mark === 'general') generals++
    else if (u.mark === 'furtivo') u.hid = !warm(w, u.x, u.z) && !w.hash.nearest(u.x, u.z, E.sneak, ALLY)
    if (!u.camp && !u.stray && !u.boss && !u.flying && !u.flee) lost(w, u)
  }
  if (generals) for (const g of w.enemies) {
    if (!g.alive || g.mark !== 'general') continue
    const n = w.hash.query(g.x, g.z, E.general.r, FOE, near)
    for (let i = 0; i < n; i++) if (near[i] !== g && !(near[i] as Unit).boss) (near[i] as Unit).ward = true
  }
  for (let i = s.blight.length - 1; i >= 0; i--) {
    const b = s.blight[i]!
    if ((b.t -= 0.5) <= 0) { s.blight.splice(i, 1); continue }
    const n = w.hash.query(b.x, b.z, b.r, ALLY, near)
    for (let k = 0; k < n; k++) damage(w, near[k]!, near[k]!.maxHp * E.blight.hurt, { type: 'veneno', pure: true, dot: true })
  }
  const pact = s.boons.find(b => b.id === 'pacto')
  if (pact && w.wave.phase === 'combate' && Math.floor(w.time / E.pact) !== Math.floor((w.time - 0.5) / E.pact)) {
    const list = w.enemies.filter(e => e.alive && !e.camp && !e.hid)
    if (list.length) {
      const t = w.rng.pick(list)
      addZone(w, 'meteoro', t.x, t.z, 5, 1, 9, 42 * BALANCE.waves.hpScale(Math.max(1, w.level)), 'fogo')
      w.sfx('asas', t.x, t.z)
    }
  }
}

/** Dragão rasante: uma faixa de fogo atravessa onde há mais aliados. */
function strafe(w: World) {
  const list = [...w.heroes, ...w.soldiers].filter(a => a.alive)
  const t = list.length ? w.rng.pick(list) : w.castle
  const rot = w.rng.range(0, 6.283)
  const P = E.pass
  const dmg = P.dmg * BALANCE.waves.dmgScale(w.level)
  addTelegraph(w, { shape: 'linha', x: t.x - Math.sin(rot) * P.len * 0.5, z: t.z - Math.cos(rot) * P.len * 0.5, rot, r: P.r, len: P.len, t: P.warn, dmg, effect: 'fogo', owner: null })
  w.sfx('rugido_dragao', t.x, t.z)
  w.notice('Dragão em rasante: saia da faixa marcada', 'ruim', 'dragon-spiral')
}

/** Inimigo que não avança nem luta por muito tempo volta para a estrada. */
function lost(w: World, u: Unit) {
  if (u.target || u.stunT > 0 || u.freezeT > 0 || u.mark === 'batedor') { u.lostT = 0; return }
  const d = w.nav.toCastle.dist[cellIndex(toCell(u.x), toCell(u.z))]!
  if (d < u.bestD - 2) { u.bestD = d; u.lostT = 0; return }
  u.lostT += 0.5
  if (u.lostT < E.lost) return
  u.lostT = 0
  u.bestD = 1e9
  const s = w.map.spawns.slice(0, 4).reduce((a, b) => (Math.hypot(a.x - u.x, a.z - u.z) <= Math.hypot(b.x - u.x, b.z - u.z) ? a : b))
  const p = w.nav.nearestFree(s.x * 0.8, s.z * 0.8, FOE)
  u.setPos(p.x, p.z)
  w.emit({ t: 'dust', x: p.x, z: p.z, n: 6 })
  w.stats.unstuck = (w.stats.unstuck ?? 0) + 1
}

export const eraSpeed = (a: Actor) => (a.cold ? E.coldSpeed : 1)
/** Cerca de um general a horda aguenta mais. */
export const eraTaken = (u: Unit) => (u.ward ? E.general.taken : 1)
