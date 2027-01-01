import * as THREE from 'three'
import { lerpAngle } from '../core/math'
import { lookOf } from '../systems/EraSystem'
import type { World } from '../core/World'
import { HALF } from '../core/WorldMap'
import { InstancedBatch } from './InstancedBatch'
import { SHARED, type MaterialSet } from './materials'
import { birdGeo, deerGeo, foxGeo, frogGeo, rabbitGeo } from './models/fauna'
import type { QualityDef } from './quality'

interface Kind { geo: () => THREE.BufferGeometry; n: number; scale: number; walk: number; run: number; hop?: boolean; wet?: boolean }
interface Life { birds: [string, string, string | null]; night: boolean; ground: Kind[]; wings?: [string, string][] }

const deer = (coat: string, belly: string, horn: string, glow = 0, n = 4): Kind => ({ geo: () => deerGeo({ coat, belly, horn, glow }), n, scale: 0.95, walk: 1.1, run: 9.5 })
const hare = (c: string, belly: string, n = 5): Kind => ({ geo: () => rabbitGeo(c, belly), n, scale: 1.05, walk: 1.2, run: 7.5, hop: true })
/** Quem vive em cada território. `night`: voadores que só saem no escuro. */
const LIFE: Record<string, Life> = {
  esmeralda: { birds: ['#3d4450', '#565f6e', '#d9a441'], night: false, ground: [deer('#8a5c34', '#e6d6b8', '#cdb98c'), hare('#8c7355', '#efe6d4')], wings: [['#2a2018', '#f0b43a'], ['#1f2430', '#6fa8e8']] },
  gelida: { birds: ['#e6ebf0', '#b9c6d2', '#3a3f48'], night: false, ground: [deer('#b7a890', '#f2efe6', '#8a7a62'), hare('#eef2f5', '#ffffff')] },
  cinzas: { birds: ['#17161a', '#242329', '#3a3632'], night: false, ground: [foxGeoKind('#5a4a42', '#2a2422', '#8a7a70', 2)] },
  deserto: { birds: ['#4a3626', '#33261b', '#d8b060'], night: false, ground: [foxGeoKind('#d8a860', '#8a5c30', '#f2e2bc', 3), hare('#c9a468', '#efe0bc', 3)] },
  pantano: { birds: ['#2a2f2c', '#3b423d', '#a89a5a'], night: false, ground: [{ geo: () => frogGeo('#5f8a34'), n: 9, scale: 1.2, walk: 1, run: 4, hop: true, wet: true }], wings: [['#2a3a20', '#a8d84a']] },
  lua: { birds: ['#1b1826', '#2c2740', null], night: true, ground: [deer('#3d4a78', '#9fb4e8', '#a9c8ff', 0.9, 3)], wings: [['#20283a', '#9fd0ff']] },
  celestial: { birds: ['#ffffff', '#f1ead6', '#e0a83a'], night: false, ground: [deer('#efe6d2', '#ffffff', '#f0c95a', 0.5, 3)], wings: [['#fff4d0', '#ffd76a']] },
  abismo: { birds: ['#140e1c', '#2a1838', null], night: true, ground: [] },
}
function foxGeoKind(c: string, dark: string, belly: string, n: number): Kind { return { geo: () => foxGeo(c, dark, belly), n, scale: 1, walk: 1.5, run: 9 } }

interface Beast { k: number; x: number; z: number; rot: number; dir: number; go: number; t: number; walk: number; flee: number }
const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler(0, 0, 0, 'YXZ')
const P = new THREE.Vector3()
const S = new THREE.Vector3()
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** Bichos do mapa: pura ambientação. Não ocupam lugar, não são alvo e fogem de quem chega perto. */
export class FaunaRenderer {
  readonly beasts: Beast[] = []
  private lots: InstancedBatch[] = []
  private kinds: Kind[]
  private bird: InstancedBatch | null = null
  private flies: InstancedBatch[] = []
  private flocks: { x: number; z: number; r: number; a: number; v: number; y: number; n: number }[] = []
  private flitters: { lot: number; x: number; z: number; a: number; seed: number }[] = []
  private think = 0
  private life: Life

  constructor(parent: THREE.Object3D, private w: World, mats: MaterialSet, q: QualityDef) {
    const f = q.fauna
    this.life = LIFE[lookOf(w).id] ?? LIFE.esmeralda!
    const shadow = q.shadow > 0
    const lot = (g: THREE.BufferGeometry, cap: number, s: boolean) => new InstancedBatch(g, mats.unit, mats.unitDepth, cap, s, parent)
    for (let i = 0; i < f.flocks; i++) this.flocks.push({ x: rnd(-50, 50), z: rnd(-50, 50), r: rnd(18, 34), a: rnd(0, 6), v: (i % 2 ? -1 : 1) * rnd(5.5, 7), y: rnd(9, 13), n: f.birds })
    if (f.flocks) this.bird = lot(birdGeo(...this.life.birds), f.flocks * f.birds, shadow)
    this.kinds = this.life.ground.filter(() => f.beasts > 0)
    this.kinds.forEach((k, i) => {
      const n = Math.ceil(k.n * f.beasts)
      this.lots.push(lot(k.geo(), n, shadow))
      for (let j = 0; j < n; j++) {
        const b: Beast = { k: i, x: 0, z: 0, rot: rnd(0, 6), dir: 0, go: 0, t: rnd(0, 3), walk: rnd(0, 9), flee: 0 }
        this.settle(b, j ? this.beasts.at(-1) : undefined)
        this.beasts.push(b)
      }
    })
    if (f.beasts) (this.life.wings ?? []).forEach((c, i) => {
      const n = Math.ceil(5 * f.beasts)
      this.flies.push(lot(birdGeo(c[0], c[1], null), n, false))
      for (let j = 0; j < n; j++) this.flitters.push({ lot: i, x: rnd(-30, 30), z: rnd(-30, 30), a: rnd(0, 6), seed: rnd(0, 99) })
    })
  }

  private free(x: number, z: number, wet = false) {
    const m = this.w.map
    const r = m.riverDist(x, z)
    return Math.abs(x) < HALF - 3 && Math.abs(z) < HALF - 3 && (wet ? r > 4.8 && r < 14 : r > 7) && !m.isTerrainSolid(x, z)
  }

  /** Novo lugar longe da fortaleza; os do mesmo bando ficam juntos. */
  private settle(b: Beast, mate?: Beast) {
    const k = this.kinds[b.k]!
    for (let i = 0; i < 60; i++) {
      const x = mate && i < 20 ? mate.x + rnd(-5, 5) : rnd(4 - HALF, HALF - 4)
      const z = mate && i < 20 ? mate.z + rnd(-5, 5) : rnd(4 - HALF, HALF - 4)
      if (Math.hypot(x, z) < 42 || !this.free(x, z, k.wet)) continue
      b.x = x
      b.z = z
      b.flee = 0
      return
    }
  }

  private scared(b: Beast) {
    const { w } = this
    let best = 100
    let from: { x: number; z: number } | null = null
    const look = (u: { x: number; z: number }) => { const d = (u.x - b.x) ** 2 + (u.z - b.z) ** 2; if (d < best) { best = d; from = u } }
    if (w.hero.alive) look(w.hero)
    for (const u of w.enemies) if (u.alive) look(u)
    for (const u of w.soldiers) if (u.alive) look(u)
    if (!from) return
    const f = from as { x: number; z: number }
    b.flee = 2.6
    b.go = 1
    b.dir = Math.atan2(b.x - f.x, b.z - f.z) + rnd(-0.4, 0.4)
  }

  update(dt: number, tx: number, tz: number, view: number) {
    const time = SHARED.uTime.value
    const dark = SHARED.uNight.value > 0.5
    const v2 = (view + 10) ** 2
    const check = (this.think -= dt) <= 0
    if (check) this.think = 0.25
    for (const l of this.lots) l.begin()
    for (const b of this.beasts) {
      const k = this.kinds[b.k]!
      if (check) this.scared(b)
      if (b.flee > 0) b.flee -= dt
      else if ((b.t -= dt) <= 0) {
        b.go = b.go ? 0 : 1
        b.t = b.go ? rnd(1.5, 4) : rnd(2, 7)
        b.dir = b.rot + rnd(-1.3, 1.3)
      }
      const far = (b.x - tx) ** 2 + (b.z - tz) ** 2 > v2
      if (b.go) {
        const v = b.flee > 0 ? k.run : k.walk
        b.rot = lerpAngle(b.rot, b.dir, Math.min(1, dt * (b.flee > 0 ? 9 : 3)))
        const x = b.x + Math.sin(b.rot) * v * dt
        const z = b.z + Math.cos(b.rot) * v * dt
        if (this.free(x, z, k.wet)) { b.x = x; b.z = z } else {
          b.dir += rnd(1.4, 2.6)
          // encurralado fora da vista, reaparece em outro canto
          if (far && b.flee > 0) this.settle(b)
        }
        b.walk += dt * (b.flee > 0 ? 13 : 5)
      }
      if (far) continue
      const jump = k.hop && b.go ? Math.abs(Math.sin(b.walk * 0.9)) * (b.flee > 0 ? 0.35 : 0.16) : 0
      E.set(k.hop && b.go ? -Math.cos(b.walk * 1.8) * 0.16 : 0, b.rot, 0)
      M.compose(P.set(b.x, this.w.map.height(b.x, b.z) + jump, b.z), Q.setFromEuler(E), S.setScalar(k.scale))
      this.lots[b.k]!.push(M, b.walk, b.go ? (b.flee > 0 ? 1 : 0.45) : 0, 0, 0)
    }
    for (const l of this.lots) l.end()

    if (this.bird) {
      this.bird.begin()
      if (dark === this.life.night) for (const f of this.flocks) {
        f.a += (f.v / f.r) * dt
        // o bando deriva devagar na direção do que a câmera olha, sem nunca chegar a parar sobre ela
        f.x += (tx * 0.6 - f.x) * dt * 0.03
        f.z += (tz * 0.6 - f.z) * dt * 0.03
        for (let i = 0; i < f.n; i++) {
          const lag = Math.ceil(i / 2) * 1.3
          const a = f.a - (Math.sign(f.v) * lag) / f.r
          const r = f.r + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.1 + Math.sin(time * 0.7 + i) * 0.4
          const x = f.x + Math.cos(a) * r
          const z = f.z + Math.sin(a) * r
          E.set(Math.sin(time * 0.9 + i * 2) * 0.08, Math.atan2(-Math.sin(a) * f.v, Math.cos(a) * f.v), (f.v > 0 ? -1 : 1) * 0.28)
          M.compose(P.set(x, Math.max(0, this.w.map.groundHeight(x, z)) + f.y + Math.sin(time * 1.3 + i * 1.7) * 0.35, z), Q.setFromEuler(E), S.setScalar(0.95))
          this.bird.push(M, time * 9 + i * 11, 0, 0, 0)
        }
      }
      this.bird.end()
    }
    for (const l of this.flies) l.begin()
    if (!dark || this.life.night) for (const f of this.flitters) {
      // borboletas ficam por perto do que se vê; as que ficam para trás ressurgem na borda
      if ((f.x - tx) ** 2 + (f.z - tz) ** 2 > 32 ** 2) { const a = rnd(0, 6.28); f.x = tx + Math.cos(a) * 26; f.z = tz + Math.sin(a) * 26 }
      f.a += Math.sin(time * 1.7 + f.seed) * dt * 2.6
      f.x += Math.sin(f.a) * dt * 1.3
      f.z += Math.cos(f.a) * dt * 1.3
      E.set(-0.3, f.a, 0)
      M.compose(P.set(f.x, this.w.map.height(f.x, f.z) + 0.8 + Math.sin(time * 2.3 + f.seed) * 0.35, f.z), Q.setFromEuler(E), S.setScalar(0.24))
      this.flies[f.lot]!.push(M, time * 55 + f.seed, 0, 0, 0)
    }
    for (const l of this.flies) l.end()
  }

  dispose() {
    for (const l of [...this.lots, ...this.flies, ...(this.bird ? [this.bird] : [])]) l.dispose()
  }
}
