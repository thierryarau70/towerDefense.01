import { EVO_MAP } from '../data/evolutions'
import * as THREE from 'three'
import type { World } from '../core/World'
import { clamp, lerp, lerpAngle, smoothstep, wrapAngle } from '../core/math'
import { SETS, type EquipSlot, type Item } from '../data/equipment'
import type { ClassId, Rarity } from '../data/types'
import type { Hero } from '../entities/Hero'
import type { Unit } from '../entities/Unit'
import { grounded } from '../entities/Boss'
import { veiled } from '../systems/BossModSystem'
import { leaping } from '../systems/MovementSystem'
import { surface } from './ground'
import { InstancedBatch } from './InstancedBatch'
import type { MaterialSet } from './materials'
import type { SpecId } from '../data/specs'
import { BOSS_MODELS, buildUnit, ENEMY_MODELS, EXTRA_MODELS, heroModel, rankModel, TROOP_MODELS, type HeroLook, type UnitModel } from './models/units'
import type { QualityDef } from './quality'

const MODELS: Record<string, UnitModel> = { ...TROOP_MODELS, ...ENEMY_MODELS, ...BOSS_MODELS, ...EXTRA_MODELS }
const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler(0, 0, 0, 'YXZ')
const P = new THREE.Vector3()
const S = new THREE.Vector3()

interface Corpse { def: string; x: number; y: number; z: number; rot: number; scale: number; t: number; dur: number; vx: number; vz: number; dir: number; big: boolean; flying: boolean; move: number; own: number; phase: number }

const RARE_METAL: Partial<Record<Rarity, string>> = { raro: '#7d9fd4', epico: '#9c7fd6', lendario: '#eec25a', mitico: '#e2645c' }
const RARE_GLOW: Partial<Record<Rarity, string>> = { raro: '#6fb4ff', epico: '#b98aff', lendario: '#ffcf5a', mitico: '#ff6a55' }
const RARE_CAPE: Partial<Record<Rarity, string>> = { incomum: '#3f6b3a', raro: '#27509c', epico: '#5a2f8c', lendario: '#a8781f', mitico: '#8e1f26' }
const ORDER: Rarity[] = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico']

/** Máquinas e feras de quatro patas não dão o passo à frente do golpe. */
const STILL = new Set(['ariete', 'catapulta', 'catapulta_ini', 'montado', 'cavalaria', 'dragao', 'ignarys'])

/** Leva o instante do acerto (`hit`, de 0 a 1 do golpe) para o meio da animação, onde a arma chega ao alvo. */
export function warp(anim: number, hit: number) {
  if (anim <= 0) return 0
  const q = 1 - anim
  return 1 - (q < hit ? (q / hit) * 0.5 : 0.5 + ((q - hit) / (1 - hit)) * 0.5)
}
/** Golpe entre dois passos da simulação; um golpe novo não volta pelo anterior. */
/** Identidade do boneco para a espera, guardada no resto da fração do estilo (o shader lê em `own`). */
const own = (id: number) => ((id * 0.618034) % 1) * 0.19
const between = (p: number, c: number, a: number) => (c > p ? c : lerp(p, c, a))
/** Avanço do corpo na hora do golpe, em metros. */
function lunge(anim: number) {
  if (anim <= 0) return 0
  const q = 1 - anim
  return q < 0.36 ? -0.1 * smoothstep(0, 0.36, q) : q < 0.54 ? lerp(-0.1, 0.34, ((q - 0.36) / 0.18) ** 2) : 0.34 * (1 - smoothstep(0.6, 1, q))
}

/** Aparência do herói a partir do nível e do equipamento. */
export function heroLook(cls: ClassId, level: number, eq: Partial<Record<EquipSlot, Item>>, spec: SpecId | null = null, hideHelm = false, evos: string[] = []): HeroLook {
  const tier = level >= 30 ? 4 : level >= 20 ? 3 : level >= 12 ? 2 : level >= 5 ? 1 : 0
  const rk = (s: EquipSlot) => (eq[s] ? ORDER.indexOf(eq[s]!.rarity) + 1 : 0)
  const chest = eq.peitoral
  const cape = eq.capa
  return {
    cls, spec, ...(evos.length ? { evoTier: evos.length, evo: EVO_MAP[evos.at(-1)!]!.look } : {}), tier, helmTier: rk('capacete'), shieldTier: rk('escudo'), bootsTier: rk('botas'),
    armorColor: chest ? (chest.set ? SETS[chest.set].color : RARE_METAL[chest.rarity]) : undefined,
    capeColor: cape ? (cape.set ? SETS[cape.set].color : RARE_CAPE[cape.rarity]) : undefined,
    weaponGlow: eq.arma ? RARE_GLOW[eq.arma.rarity] : undefined, hideHelm,
    gear: { helm: rk('capacete'), chest: rk('peitoral'), gloves: rk('luvas'), boots: rk('botas'), shield: rk('escudo'), neck: rk('colar'), cape: rk('capa'), rings: [rk('anel1'), rk('anel2')], heart: eq.colar?.unique === 'coracao' },
  }
}

/** Desenha herói, soldados, inimigos e chefes com instâncias animadas na GPU. */
/** O corpo do chefe mostra o estado dele: no ar, caído de joelhos, ofegante ou juntando força. */
export function bossPose(u: Unit, time: number) {
  const s = u.boss!
  const k = s.total > 0 ? 1 - s.t / s.total : 0
  // asas rasgadas: o corpo não sai mais do chão
  if (s.parts.asas === 0) return { y: -2.5 * (s.mode === 'quebrado' ? Math.min(1, k * 7) : 1), tilt: s.mode === 'quebrado' ? 0.5 * Math.min(1, k * 7, (1 - k) * 7) : s.mode === 'preparo' ? -0.16 * Math.min(1, k * 4) : 0, sway: 0 }
  if (leaping(u)) {
    const lock = s.def.abilities[s.cast!.i]!.lock ?? s.total
    // mergulho do dragão: desce do voo até o chão
    if (s.def.flying) return { y: -2.5 * Math.min(1, Math.max(0, 1 - s.t / lock)) ** 2, tilt: 0.35, sway: 0 }
    return { y: Math.sin(Math.PI * Math.min(1, Math.max(0, 1 - s.t / lock))) * 5.5, tilt: 0.25, sway: 0 }
  }
  // entra e sai da pose sem estalo
  const ease = Math.min(1, k * 7, (1 - k) * 7)
  const rise = Math.min(1, (1 - k) * 7)
  if (s.mode === 'quebrado') return { y: s.def.flying ? -2.5 * ease : -0.22 * u.scale * ease, tilt: 0.5 * ease, sway: Math.sin(time * 3) * 0.05 }
  if (s.mode === 'recuperacao') return { y: grounded(s) && s.def.flying ? -2.5 * rise : 0, tilt: 0.2 * ease, sway: Math.sin(time * 6) * 0.02 }
  if (s.mode === 'preparo') return { y: 0, tilt: -0.16 * Math.min(1, k * 4), sway: s.cast?.locked ? Math.sin(time * 46) * 0.02 : 0 }
  if (s.mode === 'transicao') return { y: 0, tilt: -0.22 * ease, sway: Math.sin(time * 40) * 0.025 }
  return null
}

export class UnitRenderer {
  private hi = new Map<string, InstancedBatch>()
  private lo = new Map<string, InstancedBatch>()
  private corpses: Corpse[] = []
  private hero: InstancedBatch | null = null
  private heroKey = ''
  private heroStyle = 0
  private heroDeath = 0
  private face = 0
  private bank = 0
  readonly heroPos = new THREE.Vector3()
  /** durante a cena do chefe, tira da frente quem estiver entre a câmera e ele */
  clear: { x: number; z: number; cx: number; cz: number } | null = null

  constructor(private parent: THREE.Object3D, private mats: MaterialSet, private q: QualityDef) {}

  private batch(def: string, hi: boolean): InstancedBatch {
    const map = hi ? this.hi : this.lo
    let b = map.get(def)
    if (!b) {
      const [id, rank] = def.split('@')
      const own = MODELS[id!] ?? MODELS.recruta!
      const m = rank ? rankModel(own, +rank) : own
      b = new InstancedBatch(buildUnit(m, hi || (this.q.lodNear > 0 && 'medio')), this.mats.unit, this.mats.unitDepth, def in BOSS_MODELS ? 2 : 16, this.q.shadow > 0, this.parent)
      map.set(def, b)
    }
    return b
  }

  /** Pausa curta no impacto: só o desenho deste boneco para; a simulação e os controles seguem. */
  private held = new WeakMap<object, { walk: number; atk: number; on: boolean }>()
  private freeze(u: { stopT: number }, walk: number, atk: number) {
    let h = this.held.get(u)
    if (!h) this.held.set(u, h = { walk, atk, on: false })
    if (u.stopT > 0 && h.on) return h
    h.on = u.stopT > 0
    h.walk = walk
    h.atk = atk
    return h
  }

  /** Cria com antecedência os modelos da próxima wave, evitando engasgos no combate. */
  preload(defs: Iterable<string>, limit = 1): boolean {
    for (const d of defs) {
      if (!this.hi.has(d) && this.q.lodNear > 0) {
        this.batch(d, true)
        if (--limit <= 0) return false
      }
      if (!this.lo.has(d)) {
        this.batch(d, false)
        if (--limit <= 0) return false
      }
    }
    return true
  }

  setHero(look: HeroLook) {
    const key = JSON.stringify(look)
    if (key === this.heroKey) return false
    const first = !this.heroKey
    this.heroKey = key
    this.hero?.dispose()
    const m = heroModel(look)
    this.heroStyle = m.style
    this.hero = new InstancedBatch(buildUnit(m, true), this.mats.unit, this.mats.unitDepth, 1, this.q.shadow > 0, this.parent)
    return !first
  }

  onDeath(w: World, u: Unit) {
    if (this.corpses.length > 70) this.corpses.shift()
    this.corpses.push({
      def: u.look ?? u.def, x: u.x, y: this.unitY(w, u, u.x, u.z), z: u.z, rot: u.rot, scale: u.scale, t: 0, dur: u.boss ? 3.4 : 1.5, vx: u.boss ? 0 : u.kx * 0.55, vz: u.boss ? 0 : u.kz * 0.55, dir: u.hitT > 0 ? u.hitDir - u.rot : 0, big: !!u.boss, flying: u.flying, phase: u.walk + (u.id % 17) * 0.93, move: u.move, own: own(u.id),
    })
  }

  /** Tamanho real do modelo, para a câmera enquadrar qualquer chefe por inteiro. */
  frame(def: string, scale: number) {
    const g = this.batch(def, true).geo
    if (!g.boundingBox) g.computeBoundingBox()
    const b = g.boundingBox!
    return { height: (b.max.y - Math.max(0, b.min.y)) * scale, mid: ((b.max.y + Math.max(0, b.min.y)) / 2) * scale, width: (b.max.x - b.min.x) * scale, depth: (b.max.z - b.min.z) * scale }
  }

  unitY(w: World, u: Unit, x: number, z: number) {
    return surface(w.map, x, z) + (u.flying || u.boss?.def.flying ? 2.6 : 0)
  }

  update(w: World, a: number, dt: number, tx: number, tz: number, view: number, showHero = true, eye: THREE.Vector3 | null = null, lod = 1) {
    for (const b of this.hi.values()) b.begin()
    for (const b of this.lo.values()) b.begin()
    // de perto o modelo completo; além disso o médio, igual a olho nu nessa distância
    const lod2 = (this.q.lodNear * lod) ** 2
    const near = (x: number, z: number) => !eye || (x - eye.x) ** 2 + eye.y ** 2 + (z - eye.z) ** 2 < lod2
    const view2 = view * view
    const draw = (u: Unit) => {
      const x = lerp(u.px, u.x, a)
      const z = lerp(u.pz, u.z, a)
      const d2 = (x - tx) ** 2 + (z - tz) ** 2
      if (d2 > view2) return
      const c = this.clear
      if (c && !u.boss) {
        const lx = c.x - c.cx
        const lz = c.z - c.cz
        const l2 = lx * lx + lz * lz
        const k = ((x - c.cx) * lx + (z - c.cz) * lz) / l2
        if (k < 1.12 && Math.hypot(x - c.cx - lx * k, z - c.cz - lz * k) < 3.4) return
      }
      const rot = lerpAngle(u.prot, u.rot, a)
      // surgimento: cresce em meio segundo
      const sp = 1 - u.spawnAnim
      const s = u.scale * (u.spawnAnim > 0 ? 0.4 + 0.6 * sp : 1)
      const pose = u.boss ? bossPose(u, w.time) : null
      E.set(pose?.tilt ?? 0, rot, (u.stunT > 0 ? Math.sin(w.time * 12) * 0.06 : 0) + (pose?.sway ?? 0))
      M.compose(P.set(x, this.unitY(w, u, x, z) + (pose?.y ?? 0), z), Q.setFromEuler(E), S.set(s, s, s))
      const def = u.look ?? u.def
      const b = this.batch(u.rank >= 3 && u.team === 0 ? `${def}@${u.rank}` : def, !!u.boss || (lod2 > 0 && near(x, z)))
      const style = MODELS[def]?.style ?? 0
      const hold = this.freeze(u, lerp(u.pwalk, u.walk, a), warp(between(u.patk, u.attackAnim, a), 0.45))
      const atk = hold.atk
      if (u.hitT > 0 && !u.boss && u.freezeT <= 0) {
        // empurrão do tronco na direção do golpe
        const q = Math.sin((u.hitT / 0.18) * Math.PI) * (0.24 / Math.max(1, u.scale))
        const d = u.hitDir - rot
        E.set(Math.cos(d) * q, rot, -Math.sin(d) * q)
        M.compose(P, Q.setFromEuler(E), S)
      }
      if (atk > 0 && (style === 0 || style > 2) && !STILL.has(def)) {
        const f = lunge(atk) * s
        M.elements[12] += Math.sin(rot) * f
        M.elements[14] += Math.cos(rot) * f
      }
      // cada um no seu passo: a fase começa em um ponto diferente por unidade
      b.push(M, hold.walk + (u.id % 17) * 0.93, u.freezeT > 0 ? 0 : lerp(u.pmove, u.move, a), atk, style + ((u.swings + u.id) % 3) * 0.25 + own(u.id),
        Math.max(u.boss ? u.flash * 0.12 : u.flash, u.boss && u.boss.rageT > 0 ? 0.25 : 0, u.elite ? 0.05 + Math.sin(w.time * 4) * 0.04 : 0),
        u.freezeT > 0 ? 1 : u.slowT > 0 ? 0.45 : 0, u.spawnAnim * 0.8, (u.summoned && u.team === 0 && !u.look) || veiled(u) ? 3 : 0)
    }
    for (const u of w.soldiers) if (u.alive) draw(u)
    for (const u of w.enemies) if (u.alive && !u.hid) draw(u)
    for (const k of w.builders) {
      const x = lerp(k.px, k.x, a)
      const z = lerp(k.pz, k.z, a)
      const d2 = (x - tx) ** 2 + (z - tz) ** 2
      if (d2 > view2) continue
      E.set(0, lerpAngle(k.prot, k.rot, a), 0)
      M.compose(P.set(x, surface(w.map, x, z), z), Q.setFromEuler(E), S.setScalar(0.98))
      this.batch('construtor', lod2 > 0 && near(x, z)).push(M, lerp(k.pwalk, k.walk, a), k.move, warp(between(k.pswing, k.swing, a), 0.4), own(1), 0, 0, 0, 0)
    }
    // feridos no chão, de bruços, tremendo de leve
    for (const q of w.downed) {
      if ((q.x - tx) ** 2 + (q.z - tz) ** 2 > view2) continue
      E.set(-1.45 + Math.sin(w.time * 5 + q.x) * 0.03, q.s.i, 0.2)
      M.compose(P.set(q.x, surface(w.map, q.x, q.z) + 0.14, q.z), Q.setFromEuler(E), S.setScalar(1))
      this.batch(q.s.r >= 3 ? `${q.s.d}@${q.s.r}` : q.s.d, lod2 > 0 && near(q.x, q.z)).push(M, 0, -0.6, 0, 0, 0, 0, 0, 0)
    }
    if (w.event?.id === 'mercador') {
      const { x, z } = w.event
      E.set(0, Math.atan2(w.hero.x - x - 1.9, w.hero.z - z - 1.6), 0)
      M.compose(P.set(x + 1.9, surface(w.map, x + 1.9, z + 1.6), z + 1.6), Q.setFromEuler(E), S.setScalar(1))
      this.batch('mercador', true).push(M, w.time * 0.7, 0, 0, 2, 0, 0, 0, 0)
    }

    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i]!
      c.t += dt
      const k = c.t / c.dur
      if (k >= 1) {
        this.corpses.splice(i, 1)
        continue
      }
      const f = Math.min(1, k * (c.big ? 2.2 : 3))
      const fall = 1 - (1 - f) * (1 - f)
      const drop = c.flying ? Math.min(2.6, 9 * c.t * c.t) : 0
      // cai para longe do golpe; quem foi lançado gira no ar e para mais adiante
      const fly = Math.hypot(c.vx, c.vz)
      const slide = (1 - Math.exp(-c.t * 3.2)) / 3.2
      const face = Math.cos(c.dir) > -0.3 ? -1 : 1
      E.set(face * fall * 1.45, c.rot + (fly > 4 ? c.t * 4 * (1 - f * 0.5) : 0), c.phase % 2 > 1 ? 0.3 * fall : -0.3 * fall)
      const hop = fly > 4 ? Math.max(0, Math.sin(Math.min(1, c.t * 2.4) * Math.PI)) * 0.9 : 0
      M.compose(P.set(c.x + c.vx * slide, c.y - drop + hop + 0.12 * fall - Math.max(0, k - 0.6) * 1.2, c.z + c.vz * slide), Q.setFromEuler(E), S.setScalar(c.scale))
      this.batch(c.def, c.big).push(M, c.phase, -Math.min(1, f * 1.6) * (1 - 0.35 * fall), -c.move, c.own, Math.max(0, 0.6 - k * 3), 0, Math.max(0, (k - 0.45) / 0.55), 0)
    }
    for (const b of this.hi.values()) b.end()
    for (const b of this.lo.values()) b.end()
    this.drawHero(w.hero, w, a, dt, showHero)
  }

  private guard = 0
  private drawHero(h: Hero, w: World, a: number, dt: number, show: boolean) {
    const b = this.hero
    if (!b) return
    b.begin()
    const x = lerp(h.px, h.x, a)
    const z = lerp(h.pz, h.z, a)
    const y = surface(w.map, x, z)
    this.heroPos.set(x, y, z)
    this.heroDeath = h.alive ? 0 : this.heroDeath + dt
    if (show && (h.alive || this.heroDeath < 1.8)) {
      const f = h.alive ? 0 : Math.min(1, this.heroDeath * 2.4)
      const roll = h.dodgeT > 0 ? (1 - h.dodgeT / 0.38) * Math.PI * 2 : 0
      const s = (h.formT > 0 ? 1.14 : 1) * (1 + 0.02 * w.evos.length) * (1.12 + Math.min(0.12, h.level * 0.003))
      const lift = roll ? Math.sin(roll / 2) * 0.35 : 0
      const face = lerpAngle(h.prot, h.rot, a)
      // inclina para dentro da curva e se ajeita aos poucos
      const turn = h.alive && !roll ? clamp((wrapAngle(face - this.face) / Math.max(dt, 0.004)) * 0.028, -0.16, 0.16) * h.move : 0
      this.bank += (turn - this.bank) * Math.min(1, dt * 9)
      this.face = face
      E.set(roll - f * 1.45, face, -this.bank)
      Q.setFromEuler(E)
      // gira em torno da cintura durante o rolamento
      P.set(0, roll ? 0.95 : 0, 0).applyQuaternion(Q)
      M.compose(new THREE.Vector3(x - P.x, y + (roll ? 0.95 : 0) - P.y + lift, z - P.z), Q, S.setScalar(s))
      const cast = h.castAnim > 0 && h.attackAnim <= 0
      const bash = h.dashT > 0 && h.dashKind === 'investida'
      // o golpe comum acerta em 32% do movimento; as habilidades saem quase na hora
      // a guarda sobe e desce em poucos quadros, só no desenho: o bloqueio já vale no instante do botão
      const up = bash || h.blocking
      const swing = h.attackAnim > 0 || h.castAnim > 0
      this.guard = clamp(this.guard + (up ? dt / 0.08 : swing ? -1 : -dt / 0.14), 0, 1)
      const atk = this.guard > 0 ? 1 - 0.14 * this.guard : cast ? h.castAnim : warp(between(h.patk, h.attackAnim, a), h.castAnim > 0 ? 0.14 : 0.32)
      const still = 1 - Math.min(1, h.move * 1.5)
      if (atk > 0 && !this.guard && !roll && (this.heroStyle === 0 || this.heroStyle > 2)) {
        const f = lunge(atk) * still
        M.elements[12] += Math.sin(face) * f
        M.elements[14] += Math.cos(face) * f
      }
      const dead = h.alive ? 0 : Math.min(1, f * 1.6) * (1 - 0.35 * f)
      b.push(M, lerp(h.pwalk, h.walk, a), dead ? -dead : lerp(h.pmove, h.move, a), dead ? -h.move : this.freeze(h, 0, atk).atk, this.guard > 0 ? 5 : cast ? 2 : this.heroStyle + (h.swings % 3) * 0.25, Math.max(h.flash * 0.7, h.formT > 0 ? 0.16 : h.buffT > 0 ? 0.12 : 0), h.chillT > 0 ? 0.45 : 0, h.alive ? 0 : Math.max(0, this.heroDeath - 0.8), 0)
    }
    b.end()
  }

  dispose() {
    for (const b of this.hi.values()) b.dispose()
    for (const b of this.lo.values()) b.dispose()
    this.hero?.dispose()
  }
}
