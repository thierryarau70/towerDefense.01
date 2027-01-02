import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { lookOf } from '../systems/EraSystem'
import { MAPS } from '../data/maps'
import type { World } from '../core/World'
import type { MenuScene } from '../core/MenuScene'
import { eraAt, eraGround, eraWeather } from '../data/eras'
import { activeRules, eraWave } from '../systems/EraSystem'
import { clockAt, NIGHT } from '../data/daynight'
import { towerRange } from '../systems/DaySystem'
import { DepthPass } from './DepthPass'
import { LightPools } from './LightPools'
import { Rng, smoothstep } from '../core/math'
import { CELL, HALF, type Poi } from '../core/WorldMap'
import { BUILDINGS } from '../data/buildings'
import type { BuildingId } from '../data/types'
import { footprint } from '../entities/Building'
import { poiActive, type PoiState } from '../systems/PoiSystem'
import { BuildingRenderer } from './BuildingRenderer'
import { CameraController } from './CameraController'
import { Decal, SHAPE } from './Decals'
import { EffectsRenderer } from './EffectsRenderer'
import { LightingManager, metalEnv } from './LightingManager'
import { createMaterials, SHARED, type MaterialSet } from './materials'
import { bridgeGeo, bushGeo, caravanGeo, clutterGeo, flowerGeo, grassGeo, poiGeo, postGeo, rockGeo, ruinGeo, shoreGeo, treeGeo } from './models/props'
import { OverlayRenderer } from './OverlayRenderer'
import { blockFor, PIXEL, somber } from './pixel'
import { PixelPass } from './PixelPass'
import { ParticleManager } from './ParticleManager'
import { handheld, QUALITY, type QualityId } from './quality'
import { StaticField } from './StaticField'
import { createTerrain } from './TerrainGenerator'
import { WaterRenderer } from './WaterRenderer'
import { LandRenderer } from './LandRenderer'
import { FaunaRenderer } from './FaunaRenderer'
import { ScarRenderer } from './ScarRenderer'
import { landTree } from './models/lands'
import { heroLook, UnitRenderer } from './UnitRenderer'
import { WeatherManager } from './WeatherManager'

export interface Ghost { type: BuildingId; cx: number; cz: number; turn: number; level: number; ok: boolean }

/** maior força de um ponto na conta do brilho; fogo e magia ficam por volta de 2 a 4 */
const BLOOM_TOP = '6.0'
/** chefes cuja aura é de sombra; a dos outros é de brasa */
const DARK = new Set(['corvo', 'ossario', 'valthor', 'aetherion'])
const GLOOM = new THREE.Color('#2a2233')
const FLOWERS: Record<string, string[]> = {
  cinzas: ['#a0452a', '#6a5a80'], gelida: ['#cfe6ff', '#8fb8e8'], deserto: ['#e2557a', '#f0c04a'], pantano: ['#b9c46a', '#8a6fb0'],
  lua: ['#9fc4ff', '#c9a0ff', '#eef2ff'], celestial: ['#ffffff', '#ffd76a', '#ffb0c8'], abismo: ['#b45cff', '#5a3a8a'],
  outono: ['#d8642c', '#e8b43a', '#8f3a2a'], florada: ['#ffc4d8', '#ffffff', '#e889b0'],
}

/** Uma cena por partida: monta o mapa, os renderizadores e tudo que precisa ser descartado depois. */
export class GameScene {
  readonly scene = new THREE.Scene()
  readonly camera: CameraController
  readonly mats: MaterialSet
  readonly particles: ParticleManager
  readonly units: UnitRenderer
  readonly buildings: BuildingRenderer
  readonly effects: EffectsRenderer
  readonly overlay: OverlayRenderer
  readonly light: LightingManager
  readonly weather: WeatherManager
  ghost: Ghost | null = null
  selected: number | null = null
  menu: MenuScene | null = null
  private fields: StaticField[] = []
  private pois: { p: Poi; mesh: THREE.Mesh; look: string }[] = []
  private land: LandRenderer
  private water: WaterRenderer
  readonly scars: ScarRenderer
  readonly fauna: FaunaRenderer
  private bridges: THREE.Mesh[] = []
  /** campo e posição de cada árvore do mapa, para tirar as que queimam */
  private treeAt: [StaticField, number][] = []
  private burnt = 0
  private pools: LightPools
  private caravan: THREE.Mesh | null = null
  private depth: DepthPass | null = null
  private yard = 0
  /** chefe em destaque durante a apresentação */
  star: { x: number; y: number; z: number } | null = null
  private owned: { dispose: () => void }[] = []
  private composer: EffectComposer | null = null
  private bloom: UnrealBloomPass | null = null
  private pixel: PixelPass | null = null
  private lines = 1
  private cullKey = ''
  private hand = handheld()
  private shadowTick = false
  private frustum = new THREE.Frustum()
  private vp = new THREE.Matrix4()
  private ghostKey = ''
  private poiT = 0
  /** o mapa como está desenhado nesta cena */
  readonly def: World['map']['def']
  private vale: World['map']
  readonly q

  constructor(private renderer: THREE.WebGLRenderer, readonly world: World, readonly quality: QualityId) {
    const q = this.q = QUALITY[quality]
    // mesmo terreno, com a roupa do cenário: só `def` muda
    this.def = PIXEL ? somber(lookOf(world)) : lookOf(world)
    const map = this.vale = Object.create(world.map, { def: { value: this.def } }) as World['map']
    this.camera = new CameraController()
    this.camera.ground = (x, z) => map.height(x, z)
    this.pools = new LightPools(this.scene)
    // sem alvo de ponto flutuante não há acabamento de tela nem várias amostras por pixel
    const post = (PIXEL || q.post !== 'nao') && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))
    this.mats = createMaterials(quality !== 'baixa', post && !PIXEL, post && PIXEL)
    this.light = new LightingManager(this.scene, map.def, q)
    const env = metalEnv(renderer, map.def)
    this.scene.environment = env.texture
    this.scene.environmentIntensity = 0.42
    this.owned.push(env)

    const ground = createTerrain(map, Math.min(q.ground, renderer.capabilities.maxTextureSize), q.terrainStep)
    this.water = new WaterRenderer(map, this.light.sky.u, quality !== 'baixa')
    this.scene.add(ground, this.water.mesh)
    this.owned.push(ground.geometry, ground.material as THREE.Material, this.water)
    this.owned.push((ground.material as THREE.MeshStandardMaterial).map!)

    const hi = q.lodNear > 0
    const shadow = q.shadow > 0
    const M = new THREE.Matrix4()
    const Q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const P = new THREE.Vector3()
    const S = new THREE.Vector3()
    for (let k = 0; k < 6; k++) {
      const list = map.trees.filter(t => t.kind === k)
      if (!list.length) continue
      const f = new StaticField(this.scene, landTree(map.def.land.flora, k, map.def.palette, hi, q.lush) ?? treeGeo(k, map.def.palette, hi, q.lush), this.mats, list.length, 10, shadow)
      list.forEach((t, i) => {
        f.add(M.compose(P.set(t.x, map.groundHeight(t.x, t.z) - 0.1, t.z), Q.setFromAxisAngle(up, t.rot), S.set(t.s, t.s * (0.92 + (t.rot % 1) * 0.2), t.s)))
        this.treeAt[map.trees.indexOf(t)] = [f, i]
      })
      this.fields.push(f)
    }
    for (let k = 0; k < 3; k++) {
      const list = map.rocks.filter(t => t.kind === k)
      if (!list.length) continue
      const f = new StaticField(this.scene, rockGeo(k, map.def.palette, hi), this.mats, list.length, 4, shadow)
      for (const t of list) f.add(M.compose(P.set(t.x, map.groundHeight(t.x, t.z), t.z), Q.setFromAxisAngle(up, t.rot), S.setScalar(t.s)))
      this.fields.push(f)
    }
    if (q.grass) this.addGrass(q.grass)
    this.addClutter()
    if (PIXEL) this.addPosts(shadow)

    for (const b of map.bridges) {
      const m = new THREE.Mesh(bridgeGeo(b.len, b.width), this.mats.prop)
      m.position.set(b.x, b.y, b.z)
      m.rotation.y = b.rot
      this.addProp(m, shadow)
      this.bridges.push(m)
    }
    for (const p of map.pois) {
      const m = new THREE.Mesh(poiGeo(p.kind), this.mats.prop)
      m.position.set(p.x, map.groundHeight(p.x, p.z), p.z)
      m.rotation.y = p.rot
      this.addProp(m, shadow)
      this.pois.push({ p, mesh: m, look: 'false,false' })
    }

    this.particles = new ParticleManager(quality === 'alta' ? 4200 : quality === 'media' ? 2400 : 1000)
    this.particles.density = q.particles
    this.scene.add(this.particles.group)
    this.units = new UnitRenderer(this.scene, this.mats, q)
    this.buildings = new BuildingRenderer(this.scene, this.mats, q, this.particles)
    this.effects = new EffectsRenderer(this.scene, world, this.mats, this.particles)
    this.overlay = new OverlayRenderer(this.scene)
    this.weather = new WeatherManager(this.scene, map.def, q.weather)
    this.weather.onThunder = () => { if (!this.calm) this.light.lightning() }
    this.land = new LandRenderer(this.scene, world, this.mats, this.bridges, this.particles)
    this.scars = new ScarRenderer(this.scene, world, this.mats, q, q.bloom)
    this.fauna = new FaunaRenderer(this.scene, world, this.mats, q)
    this.refreshHero()
    this.camera.snapTo(world.hero.x, map.height(world.hero.x, world.hero.z), world.hero.z)

    if (post) {
      const light = q.post === 'leve'
      const size = renderer.getSize(new THREE.Vector2())
      const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: PIXEL ? 0 : this.hand ? 2 : 4, depthTexture: new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType) })
      this.composer = new EffectComposer(renderer, rt)
      this.composer.addPass(new RenderPass(this.scene, this.camera.cam))
      this.depth = new DepthPass(this.camera.cam, light ? 7 : 12)
      this.composer.addPass(this.depth)
      this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.38, 0.55, 0.92)
      // teto por ponto: sem ele, um único reflexo fortíssimo (até 65504) vira um clarão que cobre a tela inteira
      const pass = this.bloom.materialHighPassFilter
      pass.fragmentShader = pass.fragmentShader.replace('65504.0', BLOOM_TOP)
      if (!pass.fragmentShader.includes(BLOOM_TOP)) console.warn('teto do brilho não aplicado')
      if (light) {
        // o brilho é borrado de qualquer jeito: metade do tamanho custa um quarto
        const size = this.bloom.setSize.bind(this.bloom)
        this.bloom.setSize = (w, h) => size(w / 2, h / 2)
      }
      this.composer.addPass(this.bloom)
      this.composer.addPass(new OutputPass())
      if (PIXEL) {
        this.composer.addPass(this.pixel = new PixelPass())
        // o compositor nasce com a escala da tela; aqui o tamanho já vem em pixels da arte, e aplicá-la de novo cortaria ou esticaria a cena
        this.composer.setPixelRatio(1)
        this.overlay.sharp()
      }
    }
  }

  private addProp(m: THREE.Mesh, shadow: boolean) {
    m.castShadow = shadow
    m.receiveShadow = true
    m.customDepthMaterial = this.mats.propDepth
    m.updateMatrix()
    m.matrixAutoUpdate = false
    this.scene.add(m)
    this.owned.push(m.geometry)
  }

  /** Tochas de um lado e do outro das estradas, só de enfeite: não colidem nem são alvo. */
  private addPosts(shadow: boolean) {
    const map = this.vale
    const at: { x: number; z: number; r: number }[] = []
    for (const road of (map as unknown as { roads: { x: number; z: number }[][] }).roads) {
      let run = 0
      for (let i = 1; i < road.length; i++) {
        const [a, b] = [road[i - 1]!, road[i]!]
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
        run += l
        if (run < 15) continue
        const s = at.length % 2 ? 1 : -1
        const x = b.x - ((b.z - a.z) / l) * 4.1 * s
        const z = b.z + ((b.x - a.x) / l) * 4.1 * s
        if (Math.hypot(x, z) < 27 || map.riverDist(x, z) < 6 || map.roadDist(x, z) < 3.4 || at.some(o => Math.hypot(o.x - x, o.z - z) < 11)) continue
        run = 0
        at.push({ x, z, r: Math.atan2(a.x - b.x, a.z - b.z) })
      }
    }
    const f = new StaticField(this.scene, postGeo(), this.mats, at.length, 2, shadow)
    for (const o of at) f.add(new THREE.Matrix4().makeRotationY(o.r).setPosition(o.x, map.groundHeight(o.x, o.z), o.z))
    this.fields.push(f)
    this.pools.posts = at.slice(0, 40)
  }

  private addGrass(n: number) {
    const map = this.vale
    const rng = new Rng(map.def.seed + 991)
    const M = new THREE.Matrix4()
    const Q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const P = new THREE.Vector3()
    const S = new THREE.Vector3()
    const g = new StaticField(this.scene, grassGeo(map.def.palette), this.mats, n, 1, false, 58, n > 4e4 ? 0.5 : 0.25)
    const colors = FLOWERS[map.def.id] ?? ['#f2f0dd', '#e8b43a', '#9a6fd0']
    const fl = colors.map(c => new StaticField(this.scene, flowerGeo(c), this.mats, Math.ceil(n / 30), 1, false, 48, 1.3))
    const cnt = colors.map(() => 0)
    let made = 0
    for (let t = 0; t < n * 5 && made < n; t++) {
      // três em cada quatro tufos ficam perto da fortaleza, onde a luta acontece
      const L = made % 4 ? 58 : HALF + 4
      const x = rng.range(-L, L)
      const z = rng.range(-L, L)
      const r = Math.hypot(x, z)
      if (r < 15 || (r < 24 && rng.next() > (r - 9) / 18)) continue
      // tufos em manchas, não espalhados por igual
      if (rng.next() > 0.25 + Math.max(0, Math.sin(x * 0.19 + z * 0.07) + Math.sin(z * 0.23 - x * 0.05)) * 0.6) continue
      if (map.riverDist(x, z) < 5.6 || map.roadDist(x, z) < 3.4) continue
      const h = map.groundHeight(x, z)
      if (h > 9) continue
      const s = rng.range(0.85, 1.75)
      M.compose(P.set(x, h - 0.03, z), Q.setFromAxisAngle(up, rng.range(0, 6.28)), S.set(s, s * rng.range(0.8, 1.25), s))
      g.add(M)
      made++
      if (made % 34 === 0) {
        const c = rng.int(0, colors.length - 1)
        if (cnt[c]! < Math.ceil(n / 30)) {
          cnt[c]!++
          fl[c]!.add(M.setPosition(x + 0.4, h - 0.02, z + 0.3))
        }
      }
    }
    this.fields.push(g, ...fl)
  }

  /** Arbustos, tocos e pedrinhas sem colisão, para o campo não parecer vazio. */
  private addClutter() {
    const map = this.vale
    const rng = new Rng(map.def.seed + 12)
    const M = new THREE.Matrix4()
    const Q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const geos = [bushGeo(map.def.palette, 0, this.q.lush), bushGeo(map.def.palette, 1, this.q.lush), clutterGeo(0, map.def.palette), clutterGeo(1, map.def.palette), clutterGeo(1, map.def.palette)]
    const per = 380
    const fs = geos.map((g, i) => new StaticField(this.scene, g, this.mats, per, 1.5, this.q.shadow > 0 && i < 3, 70))
    fs.forEach((f) => {
      for (let i = 0, t = 0; i < per && t < 1800; t++) {
        const x = rng.range(2 - HALF, HALF - 2)
        const z = rng.range(2 - HALF, HALF - 2)
        const r = Math.hypot(x, z)
        if (r < 24 || map.roadDist(x, z) < 3.8 || map.riverDist(x, z) < 5.4 || map.groundHeight(x, z) > 9) continue
        if (map.pois.some(p => Math.hypot(p.x - x, p.z - z) < 5)) continue
        const s = rng.range(0.7, 1.4)
        f.add(M.compose(new THREE.Vector3(x, map.groundHeight(x, z) - 0.04, z), Q.setFromAxisAngle(up, rng.range(0, 6.28)), new THREE.Vector3(s, s, s)))
        i++
      }
      this.fields.push(f)
    })
    // ruínas do reino antigo e vegetação de margem
    const scatter = (g: THREE.BufferGeometry, n: number, r: number, shadow: boolean, far: number, ok: (x: number, z: number) => boolean) => {
      const f = new StaticField(this.scene, g, this.mats, n, r, shadow, far)
      for (let i = 0, t = 0; i < n && t < n * 90; t++) {
        const x = rng.range(3 - HALF, HALF - 3)
        const z = rng.range(3 - HALF, HALF - 3)
        if (Math.hypot(x, z) < 40 || map.roadDist(x, z) < 5 || map.groundHeight(x, z) > 9 || !ok(x, z) || map.pois.some(p => Math.hypot(p.x - x, p.z - z) < 6)) continue
        const s = rng.range(0.8, 1.35)
        f.add(M.compose(new THREE.Vector3(x, map.groundHeight(x, z) - 0.05, z), Q.setFromAxisAngle(up, rng.range(0, 6.28)), new THREE.Vector3(s, s, s)))
        i++
      }
      this.fields.push(f)
    }
    for (let k = 0; k < 3; k++) scatter(ruinGeo(k, map.def.palette), 16, 2.5, this.q.shadow > 0, 1e9, (x, z) => map.riverDist(x, z) > 7 && !map.isTerrainSolid(x, z))
    const shore = this.q.grass ? shoreGeo(map.def.riverKind, map.def.palette) : null
    if (shore) scatter(shore, 260, 1, false, 80, (x, z) => { const d = map.riverDist(x, z); return d > 3.9 && d < 5.6 })
  }

  /** preferência do jogador: esconde o capacete sem tirar os atributos */
  hideHelm = false

  refreshHero() {
    const w = this.world
    return this.units.setHero(heroLook(w.hero.cls, w.hero.level, w.equipped, w.spec, this.hideHelm, w.evos))
  }

  /** `ease` só vale no desenho pixelado: a tela fica do mesmo tamanho e a cena é que tem menos linhas */
  resize(w: number, h: number, pr: number, ease = 1) {
    this.camera.resize(w, h)
    if (this.pixel) return this.resizePixel(w, h, pr, ease)
    this.particles.setScale(h * pr, this.camera.cam.fov)
    this.weather.setPixel((h * pr) / 900)
    if (this.composer) {
      this.composer.setPixelRatio(pr)
      this.composer.setSize(w, h)
    }
  }

  /** A cena é desenhada pequena, com dois pixels de sobra em cada eixo para o deslize fino da câmera. */
  private resizePixel(w: number, h: number, pr: number, ease: number) {
    const H = Math.floor(h * pr)
    const n = this.pixel!.block = blockFor(H, ease)
    this.lines = Math.ceil(H / n) + 2
    this.particles.setScale(this.lines, this.camera.cam.fov)
    this.weather.setPixel(this.lines / 900)
    this.composer!.setSize(Math.ceil(Math.floor(w * pr) / n) + 2, this.lines)
  }

  /** Prende a câmera à grade de pixels e devolve na ampliação o que sobrou: o cenário não cintila ao andar. */
  private snap() {
    const cam = this.camera.cam
    const t = (2 * this.camera.dist * Math.tan((cam.fov * Math.PI) / 360)) / this.lines
    const e = cam.matrixWorld.elements
    const x = cam.position.x * e[0]! + cam.position.y * e[1]! + cam.position.z * e[2]!
    const y = cam.position.x * e[4]! + cam.position.y * e[5]! + cam.position.z * e[6]!
    const fx = x / t - Math.round(x / t)
    const fy = y / t - Math.round(y / t)
    cam.position.x -= (e[0]! * fx + e[4]! * fy) * t
    cam.position.y -= (e[1]! * fx + e[5]! * fy) * t
    cam.position.z -= (e[2]! * fx + e[6]! * fy) * t
    cam.updateMatrixWorld()
    this.pixel!.shift.set(fx, fy)
  }

  /** ponto que a câmera observa no lugar do herói */
  look: { x: number; z: number } | null = null
  heroMark = true
  private mark: Decal | null = null
  private ring(on: boolean) {
    const h = this.units.heroPos
    if (!on) { if (this.mark) this.mark.mesh.visible = false; return }
    this.mark ??= new Decal(this.scene, this.world.map, false, 4)
    // mais forte no meio da multidão e de longe, quando o herói se perde
    const n = this.world.soldiers.length > 20 || this.camera.zoom > 50
    this.mark.mesh.visible = true
    this.mark.place(SHAPE.selecao, h.x, h.z, 0, 1.15 + Math.max(0, this.camera.zoom - 40) * 0.02, { color: '#ffe9a0', alpha: n ? 0.95 : 0.6 })
  }

  setCalm(on: boolean) {
    this.calm = on
    this.particles.density = QUALITY[this.quality].particles * (on ? 0.35 : 1)
    if (this.bloom) this.bloom.strength = on ? 0.15 : 0.38
  }
  calm = false

  /** Raio de visão aproximado em metros, usado para descartar o que está fora da tela. */
  get view() {
    return this.camera.dist * (this.camera.cam.aspect > 1.4 ? 1.35 : 1.15) + 12
  }

  private updateGhost() {
    const g = this.ghost
    const key = g ? `${g.type}${g.cx},${g.cz},${g.turn},${g.level}` : this.selected !== null ? `s${this.selected}:${this.world.buildingById.get(this.selected)?.level}:${this.world.night}` : ''
    if (key === this.ghostKey) return
    this.ghostKey = key
    this.effects.range.mesh.visible = this.effects.grid.mesh.visible = this.effects.mark.mesh.visible = false
    if (g) {
      const [fw, fd] = footprint(g.type, g.turn)
      const x = (g.cx + fw / 2) * CELL - HALF
      const z = (g.cz + fd / 2) * CELL - HALF
      this.effects.grid.place(SHAPE.grade, x, z, 0, 13, { color: '#f0e2b0', inner: fw % 2, alpha: 0.8 })
      const r = g.type === 'braseiro' ? NIGHT.brazier(g.level) : (BUILDINGS[g.type].attack?.range ?? 0) && BUILDINGS[g.type].attack!.range + (g.level - 1) * 0.6
      if (r) this.effects.range.place(SHAPE.alcance, x, z, 0, r, { color: '#ffe08a', alpha: 0.9 })
    } else if (this.selected !== null) {
      const b = this.world.buildingById.get(this.selected)
      if (!b) return
      this.effects.mark.place(SHAPE.selecao, b.x, b.z, 0, b.radius + 0.9, { color: '#ffd76a', alpha: 0.9 })
      const r = b.def.attack?.range
      if (r || b.type === 'braseiro') this.effects.range.place(SHAPE.alcance, b.x, b.z, 0, r ? towerRange(this.world, b) : NIGHT.brazier(b.level), { color: '#ffe08a', alpha: 0.9 })
    }
  }

  /** Desenha um quadro. `a` é a fração entre o passo de simulação anterior e o atual. */
  render(a: number, dt: number) {
    const w = this.world
    SHARED.uTime.value += dt
    const events = w.events
    this.effects.flushNumbers(dt, this.overlay)
    for (const e of events) {
      this.effects.handle(e, this.overlay)
      this.scars.handle(e)
      if (e.t === 'death') this.units.onDeath(w, e.unit)
      else if (e.t === 'collapse') this.buildings.onCollapse(e.b)
      else if (e.t === 'shake') this.camera.shake(e.v)
    }

    const h = w.hero
    if (!this.menu) {
      // com o herói caído, a câmera volta para a fortaleza
      const f = this.look
      const hx = f ? f.x : h.alive ? h.px + (h.x - h.px) * a : w.castle.x
      const hz = f ? f.z : h.alive ? h.pz + (h.z - h.pz) * a : w.castle.z + 5
      this.ring(h.alive && this.heroMark)
      this.camera.update(dt, hx, w.map.height(hx, hz), hz, !f && h.alive ? { x: h.vx * 0.16, z: h.vz * 0.16 - 1 } : { x: 0, z: 0 })
    }
    const cam = this.camera.cam
    cam.updateMatrixWorld()
    if (this.pixel) this.snap()
    const tg = this.camera.center
    const view = this.view
    const star = this.camera.inCinematic ? this.star : null
    const far = this.menu ? 0 : smoothstep(38, 100, this.camera.dist)
    SHARED.uFar.value = far
    SHARED.uBig.value = 1 + 0.42 * far
    this.units.clear = star ? { x: star.x, z: star.z, cx: cam.position.x, cz: cam.position.z } : null
    this.units.update(w, a, dt, tg.x, tg.z, this.menu ? 200 : view, true, cam.position, this.menu ? 0.38 : 1)
    this.buildings.update(w, dt, this.ghost)
    this.effects.update(a, dt)
    if (!this.menu) this.overlay.update(w, a, tg.x, tg.z, view)
    this.updateGhost()
    SHARED.uHero.value.copy(this.units.heroPos)
    SHARED.uHero.value.y += 1.2
    SHARED.uOcc.value = star || !(this.menu || !h.alive || this.camera.inCinematic) ? 1 : 0
    // de longe as árvores ficam sólidas: abrir o buraco em volta do herói faria a mata piscar
    SHARED.uOccR.value = star ? 2.4 : 1 - smoothstep(38, 60, this.camera.zoom)
    if (!star && SHARED.uOccR.value < 0.02) SHARED.uOcc.value = 0
    if (star) SHARED.uHero.value.set(star.x, star.y, star.z)
    const yard = 9 + Math.min(8, w.castle.level) * 2.1
    this.yard = this.yard ? this.yard + (yard - this.yard) * Math.min(1, dt * 1.5) : yard
    SHARED.uYard.value = this.yard
    const ev = this.menu ? null : w.event
    this.light.bloodGoal = ev?.id === 'lua' ? 1 : 0
    this.weather.force = ev?.id === 'tempestade' ? 'chuva' : ev?.id === 'nevoeiro' ? 'neblina' : (!this.menu && w.land.on && w.map.def.land.phase.weather) || null
    const era = eraAt(eraWave(w))
    this.light.eraGoal.set(era.tint)
    this.light.eraK = this.menu ? 0 : era.k
    // com um chefe vivo o mundo pega a cor dele, e mais a cada fase
    const foe = this.menu ? undefined : w.enemies.find(e => e.boss && e.alive)
    if (foe?.boss) {
      const last = foe.boss.phase >= 3 || (foe.boss.bars > 1 && foe.boss.bar === 1)
      this.light.eraGoal.set(foe.boss.def.color).lerp(GLOOM, 0.35)
      this.light.eraK = last ? 0.85 : foe.boss.phase > 1 ? 0.7 : 0.55
      if (dt > 0 && Math.random() < dt * (last ? 34 : 14) * (1 + foe.boss.late.band * 0.5)) {
        const a = Math.random() * 6.28
        const r = foe.radius + Math.random() * 2.2
        this.particles.ember(foe.x + Math.sin(a) * r, w.map.height(foe.x, foe.z) + Math.random() * 1.5, foe.z + Math.cos(a) * r, DARK.has(foe.def) ? 'arcano' : 'fogo')
      }
    }
    this.light.darkGoal = !this.menu && w.era.forced ? 1 : 0
    // num cenário novo a cor da era só tempera: o chão já é outro
    const land = MAPS[this.def.id]?.land.id ?? w.map.def.land.id
    const gr = eraGround(era, activeRules(w), land)
    this.light.groundGoal.set(gr[0])
    this.light.groundK = this.menu ? 0 : gr[1] * (this.def === w.map.def ? 1 : 0.4)
    this.weather.era = this.menu ? null : eraWeather(activeRules(w), land)
    this.showCaravan(ev?.id === 'mercador' ? ev : this.menu?.cart ?? null)
    this.light.update(dt, this.menu ? this.menu.clock : clockAt(w.time, w.map.def.land.night), SHARED.uTime.value, this.units.heroPos, tg, this.camera.dist, this.weather.haze)
    this.pools.update(w, ev?.id === 'mercador' ? { x: ev.x, z: ev.z, r: 6 } : null)
    this.weather.update(dt, tg)
    this.land.update(dt)
    if (w.map.shallow) this.water.stir([w.hero, ...w.enemies, ...w.soldiers])
    this.scars.update(dt, tg.x, tg.z, view)
    this.fauna.update(dt, tg.x, tg.z, this.menu ? 120 : view)
    this.burn()
    this.ambient(dt)
    this.particles.update()

    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    // recorta de novo a cada tantos metros, com folga igual: refazer a relva toda a cada passo engasgava o celular
    const st = Math.max(1, this.camera.dist / 16)
    const key = `${Math.round(cam.position.x / st)},${Math.round(cam.position.y / st)},${Math.round(cam.position.z / st)},${cam.rotation.y.toFixed(1)}`
    if (key !== this.cullKey) {
      this.cullKey = key
      this.frustum.setFromProjectionMatrix(this.vp)
      for (const f of this.fields) f.cull(this.frustum, tg.x, tg.z, Math.max(1, this.camera.zoom / 40), st)
    }
    // no celular a sombra é refeita quadro sim, quadro não: custa metade e não se nota
    const sh = this.renderer.shadowMap
    sh.autoUpdate = !this.hand
    if (this.hand && (this.shadowTick = !this.shadowTick || dt === 0)) sh.needsUpdate = true
    if (this.pixel) {
      cam.layers.set(0)
      this.composer!.render(dt)
      // barras de vida e números por cima, na resolução da tela
      const bg = this.scene.background
      this.scene.background = null
      this.renderer.autoClear = false
      cam.layers.set(1)
      this.renderer.render(this.scene, cam)
      cam.layers.set(0)
      this.renderer.autoClear = true
      this.scene.background = bg
    } else if (this.composer) this.composer.render(dt)
    else this.renderer.render(this.scene, cam)
  }

  private showCaravan(e: { x: number; z: number; rot?: number } | null) {
    if (!e) {
      if (this.caravan) this.caravan.visible = false
      return
    }
    if (!this.caravan) {
      this.caravan = new THREE.Mesh(caravanGeo(), this.mats.prop)
      this.addProp(this.caravan, this.q.shadow > 0)
    }
    const m = this.caravan
    if (m.visible && m.position.x === e.x && m.position.z === e.z) return
    m.visible = true
    m.position.set(e.x, this.world.map.height(e.x, e.z), e.z)
    m.rotation.y = e.rot ?? 0.5
    m.updateMatrix()
    m.matrixWorldNeedsUpdate = true
  }

  private burn() {
    const ash = this.world.land.ash
    if (this.burnt === ash.length) return
    while (this.burnt < ash.length) {
      const [f, i] = this.treeAt[ash[this.burnt++]!]!
      f.hide(i)
    }
    this.cullKey = ''
  }

  /** O ponto muda de cara ao ser tomado e some ao ser demolido. */
  private refreshPoi(o: GameScene['pois'][number], s: PoiState) {
    const look = `${s.claimed},${!!s.gone}`
    if (look === o.look) return
    o.look = look
    if (o.p.kind === 'mina' || o.p.kind === 'lenha' || o.p.kind === 'pedreira') return
    const g = s.gone ? rockGeo(2, this.def.palette, true) : poiGeo(o.p.kind, s.claimed)
    o.mesh.geometry.dispose()
    o.mesh.geometry = g
    this.owned.push(g)
  }

  private ambient(dt: number) {
    const w = this.world
    this.poiT -= dt
    if (this.poiT <= 0) {
      this.poiT = 0.4
      this.pois.forEach((o, i) => this.refreshPoi(o, w.pois[i]!))
      for (const { p, mesh } of this.pois) {
        const on = poiActive(w, p)
        if (p.kind === 'bau') mesh.visible = on
        else if (p.kind === 'santuario' && on) this.particles.ember(p.x, mesh.position.y + 1.6, p.z, 'gelo')
        else if (p.kind === 'acampamento') { this.particles.smoke(p.x, mesh.position.y + 1, p.z, 0.8); this.particles.ember(p.x, mesh.position.y + 0.7, p.z, 'fogo') }
        else if ((p.kind === 'fogueira' || p.kind === 'forja') && on) this.particles.smoke(p.x, mesh.position.y + 2, p.z, 0.8)
        else if (p.kind === 'altar' && on) this.particles.ember(p.x, mesh.position.y + 1.8, p.z, 'fogo')
        else if (p.kind === 'templo' && on) this.particles.ember(p.x, mesh.position.y + 1.8, p.z, 'sagrado')
        else if (p.kind === 'cemiterio' && !on) this.particles.ember(p.x + Math.random() * 6 - 3, mesh.position.y + 0.4, p.z + Math.random() * 5 - 3, 'veneno')
        else if (p.kind === 'portal' && on) this.particles.ember(p.x, mesh.position.y + 2.4, p.z, 'arcano')
        else if (p.kind === 'lenha' && on) this.particles.smoke(p.x, mesh.position.y + 1, p.z, 0.6)
      }
    }
    const h = w.hero
    if (h.alive && !this.menu) {
      if (h.dodgeT > 0 || h.dashT > 0) this.particles.dust(h.x, this.units.heroPos.y, h.z, 1)
      else if (h.move > 0.6 && Math.random() < dt * 7) this.particles.dust(h.x, this.units.heroPos.y, h.z, 1, 0.6)
    }
    for (const list of [w.enemies, w.soldiers]) {
      for (const u of list) {
        if (u.burnT > 0 && Math.random() < dt * 9) this.particles.ember(u.x, w.map.height(u.x, u.z) + 1, u.z)
        else if (u.poisonT > 0 && Math.random() < dt * 5) this.particles.ember(u.x, w.map.height(u.x, u.z) + 1, u.z, 'veneno')
        if (u.chargeT > 0 && Math.random() < dt * 14) this.particles.dust(u.x, w.map.height(u.x, u.z), u.z, 1)
      }
    }
  }

  dispose() {
    for (const f of this.fields) f.dispose()
    for (const o of this.owned) o.dispose()
    this.units.dispose()
    this.buildings.dispose()
    this.effects.dispose()
    this.overlay.dispose()
    this.particles.dispose()
    this.weather.dispose()
    this.land.dispose()
    this.scars.dispose()
    this.fauna.dispose()
    this.mark?.mesh.geometry.dispose()
    this.mark?.mesh.material.dispose()
    this.light.dispose()
    this.pools.dispose()
    this.depth?.dispose()
    this.pixel?.dispose()
    for (const m of Object.values(this.mats)) (m as THREE.Material).dispose()
    this.composer?.renderTarget1.dispose()
    this.composer?.renderTarget2.dispose()
    this.bloom?.dispose()
    this.scene.clear()
  }
}
