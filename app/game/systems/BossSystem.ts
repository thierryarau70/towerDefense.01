import { bossHero } from './CrewSystem'
import type { World } from '../core/World'
import type { SfxId } from '../core/events'
import { BALANCE } from '../data/balance'
import { BOSS_PHASES, type BossAbility, type BossDef, type BossPartId } from '../data/enemies'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { DamageType } from '../entities/Projectile'
import { barLife, coolDown, grounded, poiseFor, setMode } from '../entities/Boss'
import type { Unit } from '../entities/Unit'
import { wrapAngle } from '../core/math'
import { act, followField } from './AISystem'
import { damage, heal, knock } from './CombatSystem'
import { edgeDist, pointToActor } from './CollisionSystem'
import { canAct } from './MovementSystem'
import { frenzy, modImpact, updateBossMods } from './BossModSystem'
import { spawnFoe } from './WaveSystem'

/** Aviso no chão antes de um golpe poderoso: dá tempo de esquivar. */
export interface Telegraph {
  id: number
  shape: 'circulo' | 'cone' | 'linha' | 'anel'
  x: number
  z: number
  rot: number
  /** raio externo ou meia-largura da linha */
  r: number
  inner: number
  len: number
  angle: number
  t: number
  total: number
  dmg: number
  effect: NonNullable<BossAbility['effect']>
  owner: Unit | null
  /** ainda acompanha o alvo: o desenho fica mais fraco até travar */
  aiming: boolean
  /** derruba soldados por tantos segundos */
  stun: number
  /** muda quando a área se move, para a tela redesenhar */
  rev: number
  /** eco de um modificador: não gera outro eco */
  echo: boolean
  /** sorteio de quem percebe o aviso: depende só da partida, nunca do processo */
  seed: number
}
type Optional = 'total' | 'inner' | 'len' | 'angle' | 'aiming' | 'stun' | 'rev' | 'seed' | 'echo'
let tid = 1

export function addTelegraph(w: World, t: Omit<Telegraph, Optional | 'id'> & Partial<Pick<Telegraph, Optional>>) {
  const made: Telegraph = { inner: 0, len: 0, angle: 0, aiming: false, stun: 0, rev: 0, echo: false, seed: Math.round(w.time * 30) + w.telegraphs.length, total: t.t, ...t, id: tid++ }
  w.telegraphs.push(made)
  return made
}

export function insideTelegraph(t: Telegraph, x: number, z: number, pad: number): boolean {
  const dx = x - t.x
  const dz = z - t.z
  const d = Math.sqrt(dx * dx + dz * dz)
  switch (t.shape) {
    case 'circulo': return d <= t.r + pad
    case 'anel': return d <= t.r + pad && d >= t.inner - pad
    case 'cone': return d <= t.r + pad && (d < 1.5 || Math.abs(wrapAngle(Math.atan2(dx, dz) - t.rot)) <= t.angle / 2 + pad / Math.max(1, d))
    case 'linha': {
      const s = Math.sin(t.rot)
      const c = Math.cos(t.rot)
      const along = dx * s + dz * c
      const side = Math.abs(dx * c - dz * s)
      return along >= -pad && along <= t.len + pad && side <= t.r + pad
    }
  }
}

const TYPE: Record<Telegraph['effect'], DamageType> = { fogo: 'fogo', gelo: 'gelo', raio: 'raio', terra: 'fisico', sombra: 'arcano' }

/** O som do golpe diz a forma e o elemento dele. */
function hitSound(t: Telegraph): SfxId {
  if (t.shape === 'cone') return t.effect === 'fogo' && t.r >= 12 ? 'sopro' : 'corte'
  if (t.stun && t.shape === 'circulo') return 'queda'
  return t.effect === 'terra' ? 'terremoto' : t.effect === 'raio' ? 'raio' : t.effect === 'sombra' ? 'sombra' : t.effect === 'gelo' ? 'gelo' : 'explosao'
}

export function updateTelegraphs(w: World, dt: number) {
  if (!w.telegraphs.length) return
  // quem preparava o golpe caiu: o aviso some na hora
  w.telegraphs = w.telegraphs.filter(t => !t.owner || t.owner.alive)
  for (const t of w.telegraphs) {
    // chefe atordoado no meio do preparo: o golpe espera junto com ele
    if (t.owner?.boss && !canAct(t.owner)) continue
    t.t -= dt
    if (t.t > 0) continue
    // investida: o aviso só mostra o caminho, o dano vem da corrida
    if (!t.dmg) continue
    const type = TYPE[t.effect]
    const cx = t.shape === 'linha' ? t.x + Math.sin(t.rot) * t.len * 0.5 : t.shape === 'cone' ? t.x + Math.sin(t.rot) * t.r * 0.5 : t.x
    const cz = t.shape === 'linha' ? t.z + Math.cos(t.rot) * t.len * 0.5 : t.shape === 'cone' ? t.z + Math.cos(t.rot) * t.r * 0.5 : t.z
    if (t.shape === 'linha') for (let i = 1; i <= 5; i++) w.emit({ t: 'boom', x: t.x + (Math.sin(t.rot) * t.len * i) / 5, z: t.z + (Math.cos(t.rot) * t.len * i) / 5, r: t.r * 1.2, type })
    else if (t.shape === 'cone') for (let i = 0; i < 6; i++) {
      const a = t.rot + (i / 5 - 0.5) * t.angle * 0.8
      const q = t.r * (0.4 + 0.45 * ((i * 7) % 3) / 2)
      w.emit({ t: 'boom', x: t.x + Math.sin(a) * q, z: t.z + Math.cos(a) * q, r: 2.4, type })
    }
    else if (t.shape === 'anel') {
      w.emit({ t: 'ring', x: t.x, z: t.z, r: t.r, color: 0xffb060 })
      for (let i = 0; i < 8; i++) w.emit({ t: 'boom', x: t.x + Math.sin(i * 0.785) * (t.r + t.inner) * 0.5, z: t.z + Math.cos(i * 0.785) * (t.r + t.inner) * 0.5, r: 1.8, type })
    }
    else w.emit({ t: 'boom', x: cx, z: cz, r: t.r, type })
    w.emit({ t: 'shake', v: Math.min(0.5, 0.12 + t.r * 0.03) })
    w.sfx(hitSound(t), cx, cz)
    const reach = Math.max(t.r, t.len) + 1
    const list: Actor[] = []
    const hit: Actor[] = []
    w.hash.query(t.x, t.z, reach, ALLY, list)
    for (const a of list) {
      if (!insideTelegraph(t, a.x, a.z, a.radius * 0.6)) continue
      damage(w, a, t.dmg, { type, from: t.owner })
      hit.push(a)
      knock(a, t.x, t.z, 8)
      if (t.stun && a.kind === 'soldier') (a as Unit).stunT = Math.max((a as Unit).stunT, t.stun)
    }
    modImpact(w, t, hit)
    for (const b of w.buildings.slice()) {
      if (!b.alive) continue
      const q = pointToActor(t.x, t.z, b)
      if (q > reach) continue
      if (insideTelegraph(t, b.x, b.z, Math.max(b.hw, b.hd))) damage(w, b, t.dmg * 0.7, { type, from: t.owner, siege: t.owner?.siege ?? 1 })
    }
  }
  w.telegraphs = w.telegraphs.filter(t => t.t > 0)
}

/** Cancela o que o chefe preparava e apaga os avisos dele. */
function cancelCast(w: World, u: Unit) {
  const s = u.boss!
  s.cast = null
  s.dash = null
  w.telegraphs = w.telegraphs.filter(t => t.owner !== u)
}

/** Ao sair de um salto ou de uma corrida o chefe não pode ficar dentro de uma muralha. */
function land(w: World, u: Unit) {
  if (u.flying) return
  const p = w.nav.nearestFree(u.x, u.z, FOE)
  if (Math.hypot(p.x - u.x, p.z - u.z) > 2) {
    u.x = p.x
    u.z = p.z
  }
}

export const bossPhases = (d: BossDef) => d.phases ?? BOSS_PHASES
/** fase correspondente à vida: 1 é a inicial */
export function phaseAt(d: BossDef, ratio: number) {
  let n = 1
  for (const p of bossPhases(d)) if (ratio <= p.at) n++
  return n
}

export function updateBosses(w: World, dt: number) {
  for (const u of w.enemies) {
    if (!u.alive || !u.boss) continue
    const s = u.boss
    const B = BALANCE.boss
    s.rageT -= dt
    s.wardT -= dt
    updateBossMods(w, u, dt)
    if (s.def.flying) {
      const down = grounded(s)
      if (down && u.flying) {
        u.flying = false
        land(w, u)
      }
      u.flying = !down
    }
    s.calm += dt
    coolDown(s, dt)
    s.ctrlT -= dt
    if (s.ctrlT <= 0) s.ctrl = 0
    if (s.calm > B.poiseCalm && s.mode !== 'quebrado') s.poise = Math.min(s.poiseMax, s.poise + s.poiseMax * B.poiseRegen * dt)

    const bar = Math.ceil(u.hp / barLife(u) - 1e-9)
    if (bar < s.bar) breakBar(w, u, bar)
    // um golpe pode cruzar dois limites: a fase só anda para a frente e avisa uma vez
    const phase = phaseAt(s.def, u.hp / u.maxHp)
    if (phase > s.phase) {
      enterPhase(w, u, phase)
      continue
    }
    if (s.poise <= 0 && s.mode !== 'quebrado' && s.mode !== 'transicao') {
      breakPoise(w, u)
      continue
    }
    if (!canAct(u)) {
      u.hasWp = false
      continue
    }

    if (s.dash) {
      runDash(w, u, dt)
      continue
    }
    if (s.mode === 'preparo') {
      prepare(w, u, dt)
      continue
    }
    if (s.mode !== 'livre') {
      u.hasWp = false
      u.windup = -1
      s.t -= dt
      if (s.t > 0) continue
      if (s.mode === 'quebrado') {
        s.breaks++
        s.poise = s.poiseMax = poiseFor(u, s.breaks)
      }
      setMode(s, 'livre', 0)
      const a = s.def.abilities[s.force]
      if (a) {
        const f = s.force
        s.force = -1
        startCast(w, u, f, pickTarget(w, u) ?? w.castle)
      }
      continue
    }

    const t = pickTarget(w, u)
    const speed = (s.phase >= 3 ? 1.35 : s.phase === 2 ? 1.15 : 1) * frenzy(u) * (1 + B.peril.pace * (s.bars - 1) + s.late.pace)
    for (let i = 0; i < s.cds.length; i++) s.cds[i]! -= dt * speed
    s.gap -= dt * (1 + B.peril.pace * (s.bars - 1) + s.late.pace)
    const near = t ?? (edgeDist(u, w.castle) < 12 ? w.castle : w.nearestBuilding(u.x, u.z, 7, b => !b.def.walkable))
    // em dupla, um espera o outro terminar: sempre sobra uma saída
    const busy = w.enemies.some(o => o !== u && o.alive && (o.boss?.mode === 'preparo' || o.boss?.mode === 'execucao'))
    if (near && u.windup < 0 && s.gap <= 0 && !busy) {
      const i = chooseAbility(w, u, near)
      if (i >= 0) {
        startCast(w, u, i, near)
        continue
      }
    }

    u.thinkT -= dt
    if (u.thinkT <= 0) {
      u.thinkT = 0.2
      moveBoss(w, u, t)
    }
    act(w, u, dt)
  }
}

function enterPhase(w: World, u: Unit, phase: number) {
  const s = u.boss!
  const p = bossPhases(s.def)[phase - 2]!
  cancelCast(w, u)
  s.phase = phase
  s.force = p.opens ?? -1
  s.poise = s.poiseMax
  s.cds = s.cds.map(c => Math.min(c, 2.5))
  s.gap = 0
  setMode(s, 'transicao', BALANCE.boss.shiftTime)
  if (phase >= 3) s.rageT = Math.max(s.rageT, 5)
  w.notice(`${s.def.name} ${p.name}!`, 'ruim', 'crowned-skull')
  w.emit({ t: 'phase', unit: u, phase })
  w.emit({ t: 'ring', x: u.x, z: u.z, r: 9, color: 0xff5040 })
  w.emit({ t: 'pillar', x: u.x, z: u.z, r: 3, color: 0xff5040 })
  w.emit({ t: 'shake', v: 0.6 })
  w.sfx(s.def.voice, u.x, u.z)
  const list: Actor[] = []
  w.hash.query(u.x, u.z, 8, ALLY, list)
  for (const a of list) {
    knock(a, u.x, u.z, 14)
    if (a.kind === 'soldier') (a as Unit).stunT = Math.max((a as Unit).stunT, 0.8)
  }
}

/** Uma barra de vida acabou: ele se ergue de novo, empurra quem está perto e ataca mais rápido por um tempo. */
function breakBar(w: World, u: Unit, left: number) {
  const s = u.boss!
  s.bar = left
  s.rageT = Math.max(s.rageT, 4)
  w.emit({ t: 'barra', unit: u, left })
  w.notice(left > 1 ? `${s.def.name} perdeu uma barra de vida. Restam ${left}` : `Última barra de vida de ${s.def.name}!`, 'epico', 'broken-heart')
  w.emit({ t: 'ring', x: u.x, z: u.z, r: 8, color: 0xffb040 })
  w.emit({ t: 'pillar', x: u.x, z: u.z, r: 2.4, color: 0xffb040 })
  w.emit({ t: 'shake', v: 0.5 })
  w.sfx('quebra', u.x, u.z)
  const list: Actor[] = []
  w.hash.query(u.x, u.z, 7, ALLY, list)
  for (const a of list) knock(a, u.x, u.z, 10)
  // com uma fase logo adiante, a pausa é a dela; com a postura no chão, o jogador não perde a abertura
  const next = bossPhases(s.def)[s.phase - 1]
  if (s.mode === 'quebrado' || (next && left / s.bars - next.at < 0.05)) return
  cancelCast(w, u)
  s.gap = 0
  setMode(s, 'transicao', BALANCE.boss.shiftTime * 0.6)
}

/** Uma parte do corpo cedeu: o golpe que dependia dela acaba ali, e sem asas o chefe despenca. */
export function breakPart(w: World, u: Unit, id: BossPartId) {
  const s = u.boss!
  const cast = s.def.abilities[s.cast?.i ?? -1]
  if (id === 'asas' && s.mode !== 'quebrado' && s.mode !== 'transicao') s.poise = 0
  else if (cast?.part === id) finish(w, u, 0.5)
  w.notice(s.def.parts![id]!.broke, 'epico', 'broken-bone')
  w.emit({ t: 'ring', x: u.x, z: u.z, r: 7, color: 0xffb060 })
  w.emit({ t: 'shake', v: 0.4 })
  w.sfx('quebra', u.x, u.z)
}

function breakPoise(w: World, u: Unit) {
  const s = u.boss!
  cancelCast(w, u)
  s.poise = 0
  s.rageT = Math.min(s.rageT, 0)
  s.wardT = 0
  setMode(s, 'quebrado', s.bars > 1 ? BALANCE.boss.firm.down : BALANCE.boss.brokenTime)
  w.notice(`Postura de ${s.def.name} quebrada! Ataque!`, 'epico', 'broken-shield')
  w.emit({ t: 'ring', x: u.x, z: u.z, r: 6, color: 0xffe08a })
  w.emit({ t: 'shake', v: 0.35 })
  w.sfx('quebra', u.x, u.z)
}

/** Golpes de alcance buscam o herói mesmo fora do corpo a corpo: é ele quem precisa se mexer. */
function aimFor(w: World, u: Unit, a: BossAbility, t: Actor): Actor {
  const h = bossHero(w, u)
  const d = Math.hypot(h.x - u.x, h.z - u.z)
  if (!h.alive || (a.kind !== 'salto' && a.kind !== 'pouso' && a.kind !== 'chuva') || d > (a.length ?? 20) || d < 2) return t
  return h
}

/** Herói por perto (ou que provocou), depois a tropa mais próxima ao alcance. */
function pickTarget(w: World, u: Unit): Actor | null {
  const h = bossHero(w, u)
  const d = Math.hypot(h.x - u.x, h.z - u.z)
  let t: Actor | null = null
  if (h.alive && (d < 15 || (u.tauntT > 0 && d < 26))) t = h
  t ??= w.hash.nearest(u.x, u.z, 14, ALLY)
  if (t && !u.flying && !u.projectile && !w.nav.clearLine(u.x, u.z, t.x, t.z, FOE)) t = null
  return t
}

/**
 * Escolhe entre os golpes prontos: nunca repete o último se houver outro, prefere golpe de grupo
 * quando está cercado e os de alcance quando o alvo está longe.
 */
function chooseAbility(w: World, u: Unit, t: Actor): number {
  const s = u.boss!
  const crowd = w.hash.query(u.x, u.z, 8, ALLY, scratch)
  const ready: number[] = []
  for (let i = 0; i < s.def.abilities.length; i++) {
    const a = s.def.abilities[i]!
    if (s.cds[i]! > 0 || s.phase + w.rules.early < a.phase || s.phase > (a.until ?? 9) || !inReach(u, a, aimFor(w, u, a, t))) continue
    if (a.crowd && crowd < a.crowd && t.kind !== 'building') continue
    if (a.part && s.parts[a.part] === 0) continue
    if (a.back && !behind(u, a)) continue
    ready.push(i)
  }
  if (ready.length > 1 && ready.includes(s.last)) ready.splice(ready.indexOf(s.last), 1)
  if (!ready.length) return -1
  const far = edgeDist(u, t) > 6
  return w.rng.weighted(ready, (i) => {
    const a = s.def.abilities[i]!
    return 1 + (a.back ? 3 : 0) + (a.crowd && crowd >= a.crowd ? 1.5 : 0) + (far && (a.kind === 'salto' || a.kind === 'pouso' || a.kind === 'investida' || a.kind === 'linha') ? 1.5 : 0)
  }) ?? ready[0]!
}
const scratch: Actor[] = []
/** alguém nas costas, ao alcance do golpe para trás? (usa quem já está em `scratch`) */
const behind = (u: Unit, a: BossAbility) => scratch.some(o => o.alive && o.kind !== 'building' && Math.hypot(o.x - u.x, o.z - u.z) < a.radius! && Math.abs(wrapAngle(Math.atan2(o.x - u.x, o.z - u.z) - u.rot - Math.PI)) < a.angle! / 2)

const TURN = 2.6
/** golpes em que o corpo do chefe vai até a marca */
const jumps = (a: BossAbility) => a.kind === 'salto' || a.kind === 'pouso'

function startCast(w: World, u: Unit, i: number, t: Actor, left?: number) {
  const s = u.boss!
  const a = s.def.abilities[i]!
  const again = left !== undefined
  const windup = a.windup * (again ? 0.75 : 1) * w.rules.windup * (1 - BALANCE.boss.peril.windup * (s.bars - 1))
  t = aimFor(w, u, a, t)
  const rot = a.back ? u.rot + Math.PI : Math.atan2(t.x - u.x, t.z - u.z)
  const d = Math.min(a.length ?? 22, Math.hypot(t.x - u.x, t.z - u.z))
  s.cast = { i, rot, x: u.x + Math.sin(rot) * d, z: u.z + Math.cos(rot) * d, locked: !a.lock, left: left ?? a.chain ?? 0 }
  s.last = i
  s.cds[i] = a.cd
  if (!a.back) u.rot = rot
  u.windup = -1
  u.hasWp = false
  if (!again) s.turn = (s.turn ?? 0) + 1
  setMode(s, 'preparo', windup)
  w.emit({ t: 'cast', name: a.name })
  if (a.weak) w.sfx('canalizar', u.x, u.z)
  const stand = u.range + 1
  const base = { x: u.x, z: u.z, rot, t: windup, dmg: u.dmg * a.dmg * (s.rageT > 0 ? 1.15 : 1), effect: a.effect ?? 'terra' as const, owner: u, stun: a.stun ?? 0, aiming: !!a.lock }
  if (a.dmg && !again) hunt(w, u, windup)
  switch (a.kind) {
    case 'circulo': {
      const q = Math.min(stand, d) * 0.7
      addTelegraph(w, { ...base, shape: 'circulo', x: u.x + Math.sin(rot) * q, z: u.z + Math.cos(rot) * q, r: a.radius! })
      break
    }
    case 'pouso':
    case 'salto': addTelegraph(w, { ...base, shape: 'circulo', x: s.cast.x, z: s.cast.z, r: a.radius! }); break
    case 'cone': addTelegraph(w, { ...base, shape: 'cone', r: a.radius!, angle: a.angle! }); break
    case 'linha': addTelegraph(w, { ...base, shape: 'linha', r: a.radius!, len: a.length! }); break
    case 'investida': addTelegraph(w, { ...base, shape: 'linha', r: a.radius!, len: a.length!, dmg: 0 }); break
    case 'chuva':
      for (let k = 0; k < a.count!; k++) {
        const q = k === 0 ? 0 : w.rng.range(2, 11)
        const ang = w.rng.range(0, 6.283)
        addTelegraph(w, { ...base, shape: 'circulo', x: t.x + Math.cos(ang) * q, z: t.z + Math.sin(ang) * q, r: a.radius!, t: windup + k * 0.12 })
      }
      break
    case 'aneis': {
      const R = a.radius!
      ;[[0, 0.38], [0.38, 0.7], [0.7, 1]].forEach(([n, o], k) =>
        addTelegraph(w, { ...base, shape: n === 0 ? 'circulo' : 'anel', inner: R * n!, r: R * o!, t: windup + k * 0.55 }))
      break
    }
    case 'cruz':
      // quatro faixas a partir do chefe e, logo depois, as quatro do meio: quem ficou entre as primeiras pisa onde elas já caíram
      for (let k = 0; k < 8; k++) addTelegraph(w, { ...base, shape: 'linha', rot: rot + (k % 4) * (Math.PI / 2) + (k > 3 ? Math.PI / 4 : 0), r: a.radius!, len: a.length!, t: windup + (k > 3 ? BALANCE.boss.late.step : 0) })
      break
    case 'colapso': {
      // de fora para dentro: o anel de fora cai primeiro, e a saída é ir para onde ele já passou
      const R = a.radius!
      ;[[0.7, 1], [0.38, 0.7], [0, 0.38]].forEach(([n, o], k) =>
        addTelegraph(w, { ...base, shape: n === 0 ? 'circulo' : 'anel', inner: R * n!, r: R * o!, t: windup + k * BALANCE.boss.late.step }))
      break
    }
    default: break
  }
}

/** Contra herói forte, cada golpe especial traz marcas aonde ele vai estar: correr em volta do chefe deixa de ser seguro. */
function hunt(w: World, u: Unit, windup: number) {
  const P = BALANCE.boss.peril
  const h = bossHero(w, u)
  const n = P.hunt.filter(k => u.boss!.bars >= k).length + (u.boss!.late.band >= BALANCE.boss.late.mark ? 1 : 0)
  if (!n || !h.alive || Math.hypot(h.x - u.x, h.z - u.z) > 26) return
  for (let k = 1; k <= n; k++) {
    const lead = 0.35 * k
    addTelegraph(w, { shape: 'circulo', x: h.x + h.vx * lead, z: h.z + h.vz * lead, rot: 0, r: P.mark.r, t: windup + P.mark.after + (k - 1) * P.mark.step, dmg: u.dmg * P.mark.dmg, effect: 'fogo', owner: u, echo: true })
  }
}

/** Preparo: a mira acompanha o alvo devagar e trava antes do golpe. Depois de travada, não se move mais. */
function prepare(w: World, u: Unit, dt: number) {
  const s = u.boss!
  const c = s.cast!
  const a = s.def.abilities[c.i]!
  s.t -= dt
  u.hasWp = false
  u.attackAnim = Math.max(u.attackAnim, Math.min(1, s.t + 0.35))
  if (!c.locked) {
    const p = pickTarget(w, u)
    const t = p && aimFor(w, u, a, p)
    if (t) {
      const want = Math.atan2(t.x - u.x, t.z - u.z)
      c.rot += Math.max(-TURN * dt, Math.min(TURN * dt, wrapAngle(want - c.rot)))
      const reach = Math.min(a.length ?? 22, Math.hypot(t.x - u.x, t.z - u.z))
      const k = Math.min(1, dt * 5)
      c.x += (u.x + Math.sin(want) * reach - c.x) * k
      c.z += (u.z + Math.cos(want) * reach - c.z) * k
      u.rot = jumps(a) ? want : c.rot
    }
    c.locked = s.t <= a.lock!
    for (const g of w.telegraphs) {
      if (g.owner !== u || !g.aiming) continue
      if (jumps(a)) { g.x = c.x; g.z = c.z }
      else if (a.kind === 'circulo') {
        const q = Math.hypot(g.x - u.x, g.z - u.z)
        g.x = u.x + Math.sin(c.rot) * q
        g.z = u.z + Math.cos(c.rot) * q
      }
      g.rot = c.rot
      g.aiming = !c.locked
      g.rev++
    }
    if (c.locked) w.sfx(jumps(a) ? (u.flying ? 'asas' : 'salto') : 'trava', u.x, u.z)
  }
  // salto: no ar entre travar a mira e cair exatamente no centro da área
  if (jumps(a) && c.locked && s.t > 0) {
    const k = Math.min(1, dt / (s.t + dt))
    u.x += (c.x - u.x) * k
    u.z += (c.z - u.z) * k
  }
  if (s.t <= 0) release(w, u)
}

function release(w: World, u: Unit) {
  const s = u.boss!
  const c = s.cast!
  const a = s.def.abilities[c.i]!
  const B = BALANCE.boss
  switch (a.kind) {
    case 'pouso':
    case 'salto':
      u.x = c.x
      u.z = c.z
      land(w, u)
      w.emit({ t: 'dust', x: u.x, z: u.z, n: 20 })
      break
    case 'investida':
      s.dash = { t: a.length! / 26, vx: Math.sin(c.rot) * 26, vz: Math.cos(c.rot) * 26, dmg: u.dmg * a.dmg, hit: new Set(), radius: a.radius! }
      setMode(s, 'execucao', a.length! / 26)
      w.sfx(u.flying ? 'asas' : 'carga', u.x, u.z)
      return
    case 'invocar':
      if (w.enemies.length > 170) break
      for (let i = 0; i < a.count!; i++) {
        const g = (i / a.count!) * 6.283
        const e = spawnFoe(w, a.summon!, u.x + Math.cos(g) * 3.5, u.z + Math.sin(g) * 3.5)
        e.summoned = true
        if (a.mirror) {
          // ilusão: o rosto do chefe, a resistência de um sopro
          e.look = u.def
          e.scale = u.scale
          e.hp = e.maxHp = 1
        }
        e.goldValue *= 0.4
        e.xpValue *= 0.5
      }
      w.emit({ t: 'ring', x: u.x, z: u.z, r: 5, color: 0xd05040 })
      w.sfx(a.summon === 'esqueleto' && !a.mirror ? 'ossos' : 'invocar', u.x, u.z)
      break
    case 'guarda':
      s.wardT = B.ward.time
      w.emit({ t: 'ring', x: u.x, z: u.z, r: 4, color: 0x9fc4ff })
      w.sfx('guarda', u.x, u.z)
      break
    case 'comando':
      for (const e of w.enemies) if (e.alive && !e.boss && !e.camp && Math.hypot(e.x - u.x, e.z - u.z) < B.command.radius) e.hasteT = B.command.time
      w.emit({ t: 'ring', x: u.x, z: u.z, r: B.command.radius, color: 0xffb040 })
      w.sfx(u.def === 'brakk' ? 'chicote' : 'trombeta', u.x, u.z)
      break
    case 'furia':
      s.rageT = 8
      w.sfx(s.def.voice, u.x, u.z)
      w.emit({ t: 'ring', x: u.x, z: u.z, r: 5, color: 0xff4020 })
      break
    case 'cura':
      heal(w, u, barLife(u) * 0.07)
      w.emit({ t: 'pillar', x: u.x, z: u.z, r: 3, color: 0x58d6a0 })
      break
  }
  finish(w, u)
}

/** Fim de um golpe: emenda o próximo da sequência ou fica exposto. */
function finish(w: World, u: Unit, extra = 0) {
  const s = u.boss!
  const c = s.cast!
  const a = s.def.abilities[c.i]!
  s.dash = null
  s.cast = null
  if (c.left > 0 && !extra) {
    const t = pickTarget(w, u)
    if (t) return startCast(w, u, c.i, t, c.left - 1)
  }
  s.gap = BALANCE.boss.gap[Math.min(s.phase, 3) - 1]! * w.rules.gap
  setMode(s, 'recuperacao', (a.recover ?? 0.6) + extra)
}

function runDash(w: World, u: Unit, dt: number) {
  const s = u.boss!
  const d = s.dash!
  d.t -= dt
  s.t = Math.max(0, d.t)
  const list: Actor[] = []
  w.hash.query(u.x, u.z, d.radius, ALLY, list)
  for (const a of list) {
    if (d.hit.has(a.id)) continue
    d.hit.add(a.id)
    damage(w, a, d.dmg, { type: 'fisico', from: u })
    knock(a, u.x, u.z, 14)
  }
  let crash = false
  if (!u.flying) {
    const b = w.nearestBuilding(u.x, u.z, d.radius * 0.8, x => !x.def.walkable && !d.hit.has(x.id))
    if (b) {
      d.hit.add(b.id)
      damage(w, b, d.dmg, { type: 'fisico', from: u, siege: u.siege })
      crash = b.alive
    }
  }
  w.emit({ t: 'dust', x: u.x, z: u.z, n: 2 })
  if (d.t > 0 && !crash) return
  land(w, u)
  if (crash) {
    // bateu de frente numa construção: perde o equilíbrio por mais tempo
    w.emit({ t: 'shake', v: 0.3 })
    s.poise -= s.poiseMax * 0.25
  }
  finish(w, u, crash ? 1.2 : 0)
}

function moveBoss(w: World, u: Unit, t: Actor | null) {
  if (t) {
    u.target = t
    const keep = u.boss!.def.keep ?? 0
    const d = Math.hypot(u.x - t.x, u.z - t.z)
    if (d < keep && d > 0.1) {
      // luta de longe: recua um pouco em vez de trocar golpes
      const p = w.nav.nearestFree(u.x + ((u.x - t.x) / d) * 5, u.z + ((u.z - t.z) / d) * 5, FOE)
      u.wpX = p.x
      u.wpZ = p.z
      u.hasWp = true
      return
    }
    if (edgeDist(u, t) > u.range * 0.8) {
      u.wpX = t.x
      u.wpZ = t.z
      u.hasWp = true
    } else {
      u.hasWp = false
    }
    return
  }
  const dC = edgeDist(u, w.castle)
  if (dC <= u.range * 0.9) {
    u.target = w.castle
    u.hasWp = false
    return
  }
  if (u.flying) {
    const b = w.nearestBuilding(u.x, u.z, u.range * 0.8, x => !!x.def.attack)
    u.target = b
    u.wpX = w.castle.x
    u.wpZ = w.castle.z
    u.hasWp = !b
    return
  }
  const block = followField(w, u, w.nav.toCastle, FOE)
  u.target = block
  if (block && edgeDist(u, block) <= u.range * 0.85) u.hasWp = false
}

function inReach(u: Unit, a: BossAbility, t: Actor) {
  const d = edgeDist(u, t)
  switch (a.kind) {
    case 'circulo':
    case 'cone': return d < (a.radius ?? 5) * 0.85
    case 'colapso':
    case 'aneis': return d < (a.radius ?? 8) * 0.8
    case 'cruz': return d < (a.length ?? 16) * 0.6
    case 'pouso': return d < (a.length ?? 22)
    case 'salto': return d > 3 && d < (a.length ?? 22)
    case 'linha':
    case 'investida': return d < (a.length ?? 12) * 0.9 && d > (a.kind === 'investida' ? 3 : -5)
    case 'cura': return u.hp < u.maxHp * 0.6
    default: return d < 20
  }
}
