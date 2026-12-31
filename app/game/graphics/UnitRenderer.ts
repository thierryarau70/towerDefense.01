import * as THREE from 'three'
import type { World } from '../core/World'
import { lerp, lerpAngle } from '../core/math'
import { SETS, type EquipSlot, type Item } from '../data/equipment'
import type { ClassId, Rarity } from '../data/types'
import type { Hero } from '../entities/Hero'
import type { Unit } from '../entities/Unit'
import { InstancedBatch } from './InstancedBatch'
import type { MaterialSet } from './materials'
import { BOSS_MODELS, buildUnit, ENEMY_MODELS, EXTRA_MODELS, heroModel, TROOP_MODELS, type HeroLook, type UnitModel } from './models/units'
import type { QualityDef } from './quality'

const MODELS: Record<string, UnitModel> = { ...TROOP_MODELS, ...ENEMY_MODELS, ...BOSS_MODELS, ...EXTRA_MODELS }
const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler(0, 0, 0, 'YXZ')
const P = new THREE.Vector3()
const S = new THREE.Vector3()

interface Corpse { def: string; x: number; y: number; z: number; rot: number; scale: number; t: number; dur: number; big: boolean; flying: boolean; phase: number }

const RARE_METAL: Partial<Record<Rarity, string>> = { raro: '#7d9fd4', epico: '#9c7fd6', lendario: '#eec25a', mitico: '#e2645c' }
const RARE_GLOW: Partial<Record<Rarity, string>> = { raro: '#6fb4ff', epico: '#b98aff', lendario: '#ffcf5a', mitico: '#ff6a55' }
const RARE_CAPE: Partial<Record<Rarity, string>> = { incomum: '#3f6b3a', raro: '#27509c', epico: '#5a2f8c', lendario: '#a8781f', mitico: '#8e1f26' }
const ORDER: Rarity[] = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico']

/** Aparência do herói a partir do nível e do equipamento. */
export function heroLook(cls: ClassId, level: number, eq: Partial<Record<EquipSlot, Item>>): HeroLook {
  const tier = level >= 30 ? 4 : level >= 20 ? 3 : level >= 12 ? 2 : level >= 5 ? 1 : 0
  const rk = (s: EquipSlot) => (eq[s] ? ORDER.indexOf(eq[s]!.rarity) + 1 : 0)
  const chest = eq.peitoral
  const cape = eq.capa
  return {
    cls, tier, helmTier: rk('capacete'), shieldTier: rk('escudo'), bootsTier: rk('botas'),
    armorColor: chest ? (chest.set ? SETS[chest.set].color : RARE_METAL[chest.rarity]) : undefined,
    capeColor: cape ? (cape.set ? SETS[cape.set].color : RARE_CAPE[cape.rarity]) : undefined,
    weaponGlow: eq.arma ? RARE_GLOW[eq.arma.rarity] : undefined,
  }
}

/** Desenha herói, soldados, inimigos e chefes com instâncias animadas na GPU. */
export class UnitRenderer {
  private hi = new Map<string, InstancedBatch>()
  private lo = new Map<string, InstancedBatch>()
  private corpses: Corpse[] = []
  private hero: InstancedBatch | null = null
  private heroKey = ''
  private heroStyle = 0
  private heroDeath = 0
  readonly heroPos = new THREE.Vector3()
  /** durante a cena do chefe, tira da frente quem estiver entre a câmera e ele */
  clear: { x: number; z: number; cx: number; cz: number } | null = null

  constructor(private parent: THREE.Object3D, private mats: MaterialSet, private q: QualityDef) {}

  private batch(def: string, hi: boolean): InstancedBatch {
    const map = hi ? this.hi : this.lo
    let b = map.get(def)
    if (!b) {
      const m = MODELS[def] ?? MODELS.recruta!
      b = new InstancedBatch(buildUnit(m, hi), this.mats.unit, this.mats.unitDepth, def in BOSS_MODELS ? 2 : 16, this.q.shadow > 0, this.parent)
      map.set(def, b)
    }
    return b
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
      def: u.look ?? u.def, x: u.x, y: this.unitY(w, u, u.x, u.z), z: u.z, rot: u.rot, scale: u.scale, t: 0, dur: u.boss ? 3.4 : 1.5, big: !!u.boss, flying: u.flying, phase: u.walk,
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
    return w.map.height(x, z) + (u.flying ? 2.6 : 0)
  }

  update(w: World, a: number, dt: number, tx: number, tz: number, view: number, showHero = true, far = 1) {
    for (const b of this.hi.values()) b.begin()
    for (const b of this.lo.values()) b.begin()
    const near2 = (this.q.lodNear / far) ** 2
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
      E.set(0, rot, u.stunT > 0 ? Math.sin(w.time * 12) * 0.06 : 0)
      M.compose(P.set(x, this.unitY(w, u, x, z), z), Q.setFromEuler(E), S.set(s, s, s))
      const def = u.look ?? u.def
      const b = this.batch(def, d2 < near2 || !!u.boss)
      b.push(M, u.walk, u.freezeT > 0 ? 0 : u.move, u.attackAnim, MODELS[def]?.style ?? 0,
        Math.max(u.boss ? u.flash * 0.3 : u.flash, u.boss && u.boss.rageT > 0 ? 0.25 : 0, u.elite ? 0.05 + Math.sin(w.time * 4) * 0.04 : 0),
        u.freezeT > 0 ? 1 : u.slowT > 0 ? 0.45 : 0, u.spawnAnim * 0.8, u.summoned && u.team === 0 ? 3 : 0)
    }
    for (const u of w.soldiers) if (u.alive) draw(u)
    for (const u of w.enemies) if (u.alive) draw(u)
    for (const k of w.builders) {
      const x = lerp(k.px, k.x, a)
      const z = lerp(k.pz, k.z, a)
      const d2 = (x - tx) ** 2 + (z - tz) ** 2
      if (d2 > view2) continue
      E.set(0, lerpAngle(k.prot, k.rot, a), 0)
      M.compose(P.set(x, w.map.height(x, z), z), Q.setFromEuler(E), S.setScalar(0.98))
      this.batch('construtor', d2 < near2).push(M, k.walk, k.move, k.swing, 0, 0, 0, 0, 0)
    }
    if (w.event?.id === 'mercador') {
      const { x, z } = w.event
      E.set(0, Math.atan2(w.hero.x - x - 1.9, w.hero.z - z - 1.6), 0)
      M.compose(P.set(x + 1.9, w.map.height(x + 1.9, z + 1.6), z + 1.6), Q.setFromEuler(E), S.setScalar(1))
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
      E.set(-fall * 1.45, c.rot, c.phase % 2 > 1 ? 0.25 * fall : -0.25 * fall)
      M.compose(P.set(c.x, c.y - drop + 0.12 * fall - Math.max(0, k - 0.6) * 1.2, c.z), Q.setFromEuler(E), S.setScalar(c.scale))
      this.batch(c.def, c.big).push(M, c.phase, 0, 0, 0, Math.max(0, 0.6 - k * 3), 0, Math.max(0, (k - 0.45) / 0.55), 0)
    }
    for (const b of this.hi.values()) b.end()
    for (const b of this.lo.values()) b.end()
    this.drawHero(w.hero, w, a, dt, showHero)
  }

  private drawHero(h: Hero, w: World, a: number, dt: number, show: boolean) {
    const b = this.hero
    if (!b) return
    b.begin()
    const x = lerp(h.px, h.x, a)
    const z = lerp(h.pz, h.z, a)
    const y = w.map.height(x, z)
    this.heroPos.set(x, y, z)
    this.heroDeath = h.alive ? 0 : this.heroDeath + dt
    if (show && (h.alive || this.heroDeath < 1.8)) {
      const f = h.alive ? 0 : Math.min(1, this.heroDeath * 2.4)
      const roll = h.dodgeT > 0 ? (1 - h.dodgeT / 0.38) * Math.PI * 2 : 0
      const s = 1.12 + Math.min(0.12, h.level * 0.003)
      const lift = roll ? Math.sin(roll / 2) * 0.35 : 0
      E.set(roll - f * 1.45, lerpAngle(h.prot, h.rot, a), 0)
      Q.setFromEuler(E)
      // gira em torno da cintura durante o rolamento
      P.set(0, roll ? 0.95 : 0, 0).applyQuaternion(Q)
      M.compose(new THREE.Vector3(x - P.x, y + (roll ? 0.95 : 0) - P.y + lift, z - P.z), Q, S.setScalar(s))
      const cast = h.castAnim > 0 && h.attackAnim <= 0
      b.push(M, h.walk, h.move, cast ? h.castAnim : h.attackAnim, cast ? 2 : this.heroStyle, Math.max(h.flash * 0.7, h.buffT > 0 ? 0.12 : 0), 0, h.alive ? 0 : Math.max(0, this.heroDeath - 0.8), 0)
    }
    b.end()
  }

  dispose() {
    for (const b of this.hi.values()) b.dispose()
    for (const b of this.lo.values()) b.dispose()
    this.hero?.dispose()
  }
}
