import * as THREE from 'three'
import { menuClock, MenuScene, type MenuLook } from './MenuScene'
import { BUILDINGS } from '../data/buildings'
import { BALANCE } from '../data/balance'
import { WORLD_EVENTS } from '../data/worldEvents'
import { BOSSES } from '../data/enemies'
import type { BossId, BuildingId, Cost, SkillSlot } from '../data/types'
import { GameScene } from '../graphics/SceneManager'
import { guessQuality, scaleFloor, sharpness, QUALITY, type QualityId } from '../graphics/quality'
import { PIXEL, setPixel } from '../graphics/pixel'
import { Building } from '../entities/Building'
import type { Unit } from '../entities/Unit'
import { FOE, type Actor } from '../entities/Actor'
import { wrapAngle } from './math'
import { biomeOf } from '../systems/EraSystem'
import { channeling, grounded, enduring } from '../entities/Boss'
import { veiled } from '../systems/BossModSystem'
import { bossPhases } from '../systems/BossSystem'
import { LATE_BANDS } from '../data/bossLate'
import { buildCost, createCastleRing, maxBuildLevel, moveBlocked, moveBuilding, placeBuilding, snap, validateMove, validatePlacement } from '../systems/ConstructionSystem'
import { overlapsQueue, placeLine, queueBuild } from '../systems/FortressSystem'
import { SQUADS, squadCount } from '../systems/SquadSystem'
import { COMMANDS, FORMATIONS, setCommand, setFormation, type FormationId } from '../systems/FormationSystem'
import { autoSkill, skillReady } from '../systems/HeroSystem'
import { openCards } from '../systems/ProgressionSystem'
import { choiceReady } from '../systems/SpecSystem'
import { poiOptions, usePoi } from '../systems/PoiSystem'
import { startWave } from '../systems/WaveSystem'
import { PALETTES } from '../data/controls'
import { brokenBridge, bridgeCost, rebuildBridge } from '../systems/TerritorySystem'
import { buyFromMerchant, merchantAction } from '../systems/WorldEventSystem'
import { FalaDirector, type Fala } from './falas'
import { AudioManager } from './AudioManager'
import { ambientFor, intruder, musicFor, tension, type MusicId } from './score'
import type { GameEvent } from './events'
import { InputManager, type KeyAction } from './InputManager'
import type { Settings } from './SaveManager'
import { deserialize, serialize, type RunSnapshot } from './Serializer'
import { World, type WorldOptions } from './World'

/** Pausas em que o teclado, o toque e o mouse não comandam o herói. */
const DEAF: PauseReason[] = ['pausa', 'painel', 'cartas', 'fim', 'girar', 'carga']
/** Seta na borda da tela. */
export interface EdgeAlert { id: string; icon: string; tone: string; name: string; x: number; z: number; px: number; py: number; rot: number; m: number }
const MARK_ICON = { general: 'flying-flag', campeao: 'crossed-swords', capitao: 'flying-flag', comboio: 'coins', batedor: 'sheikah-eye', furtivo: 'ghost' } as const
const MARK_NAME = { general: 'General', campeao: 'Campeão', capitao: 'Capitão', comboio: 'Comboio', batedor: 'Batedor', furtivo: 'Assassino' } as const
export type PauseReason = 'pausa' | 'painel' | 'cartas' | 'caminho' | 'cena' | 'oculto' | 'contexto' | 'fim' | 'girar' | 'carga'
/** quanto a resolução sobe de cada vez no Automático */
const STEP = 0.125
export interface Diagnostics { fps: number; ms: number; p50: number; p95: number; losses: number; sim: number; calls: number; tris: number; entities: number; queued: number; mem: number; quality: QualityId; scale: number; geometries: number }
export interface EngineHooks {
  event: (e: GameEvent) => void
  action: (a: KeyAction) => void
  hud: () => void
  interact: (kind: 'building', id: number) => void
  save: () => void
  context: (lost: boolean) => void
  /** câmera assumiu ou devolveu o controle */
  cine: (on: boolean) => void
  /** a partida entrou numa dezena nova: o cenário precisa ser trocado */
  biome: (id: string) => void
  /** alguém vai falar daqui a `delay` segundos */
  fala: (f: Fala, delay: number) => void
}
export type Interactable = { kind: 'poi' | 'building' | 'mercador' | 'ponte'; id: number; label: string; cost?: Cost; alt?: { id: string; label: string } } | null

const TICK = BALANCE.tick

/**
 * Orquestra simulação, cena, entrada e áudio. Não conhece Vue:
 * a interface recebe avisos pelos ganchos e lê o estado algumas vezes por segundo.
 */
/** Duração da apresentação do chefe, em segundos (a faixa com o nome acompanha). */
export const BOSS_INTRO = 4.6

export class GameEngine {
  readonly renderer: THREE.WebGLRenderer
  readonly input: InputManager
  readonly audio = new AudioManager()
  world: World | null = null
  scene: GameScene | null = null
  mode: 'menu' | 'jogo' | 'vazio' = 'vazio'
  speed = 1
  private clock: Worker | null = null
  quality: QualityId
  settings: Settings
  /** `line` liga o modo em linha; `from` é a ponta já marcada */
  build: { type: BuildingId; level: number; turn: number; cx: number; cz: number; err: string | null; line: boolean; from: { cx: number; cz: number } | null; move?: number } | null = null
  hooks: EngineHooks
  private scoreKey = ''
  /** câmera lenta do golpe final, silêncio da trilha e espera do espólio, em segundos reais */
  private slowT = 0
  private hushT = 0
  private spoilT = 0
  private track: MusicId | null = null
  private owlT = 0
  private alarmT = 0
  private falas = new FalaDirector()
  readonly pauses = new Set<PauseReason>()
  readonly diag: Diagnostics = { fps: 60, ms: 16, p50: 0, p95: 0, losses: 0, sim: 0, calls: 0, tris: 0, entities: 0, queued: 0, mem: 0, quality: 'media', scale: 1, geometries: 0 }
  private acc = 0
  private last = 0
  private raf = 0
  private hudT = 0
  private saveT = 0
  private fpsT = 0
  private frames = 0
  /** instante em que o próximo quadro pode sair */
  private due = 0
  private times = new Float32Array(240)
  private timeN = 0
  private scale = 1
  /** até onde a resolução pode subir além do padrão; baixa de vez quando o aparelho não aguenta */
  private top = Infinity
  private rose = false
  /** quadros por segundo antes de aliviar; -1 quando aliviar não ajudou e a imagem voltou ao normal */
  private eased = 0
  /** a cena já foi liberada por perda de contexto */
  private gone = false
  private slow = 0
  private wantLower = false
  /** entrada do chefe: animada com a simulação parada */
  private intro: { u: Unit; t: number; roar: boolean } | null = null
  private stepT = 0
  private ray = new THREE.Raycaster()
  private disposed = false
  private ro: ResizeObserver
  private ac = new AbortController()

  constructor(readonly canvas: HTMLCanvasElement, settings: Settings, hooks: EngineHooks) {
    this.settings = settings
    this.hooks = hooks
    this.quality = settings.quality === 'auto' ? guessQuality() : settings.quality
    // a suavização das bordas é do alvo da cena (SceneManager); a tela só recebe a imagem pronta
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.02
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.info.autoReset = false
    this.input = new InputManager(canvas)
    this.input.onAction = a => this.action(a)
    this.input.onZoom = k => this.mode === 'jogo' && this.scene?.camera.addZoom(k)
    this.input.onYaw = (d) => {
      if (this.mode === 'jogo' && this.scene) this.scene.camera.yawGoal += d
    }
    this.input.onDrag = (x, y) => this.dragBuild(x, y)
    const o = { signal: this.ac.signal }
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.pause('contexto')
      this.hooks.save()
      // com o contexto perdido, liberar a cena não toca na GPU; depois seria tarde
      this.scene?.dispose()
      this.gone = true
      this.diag.losses++
      this.hooks.context(true)
    }, o)
    canvas.addEventListener('webglcontextrestored', () => {
      this.rebuildScene()
      this.resume('contexto')
      this.hooks.context(false)
    }, o)
    document.addEventListener('visibilitychange', () => this.visibility(document.hidden), o)
    // outra janela na frente: a partida segue, mas nenhuma tecla fica presa
    window.addEventListener('blur', () => this.input.reset(true), o)
    window.addEventListener('pagehide', () => this.hooks.save(), o)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas.parentElement ?? canvas)
    this.applySettings(settings)
    this.last = performance.now()
    this.raf = requestAnimationFrame(t => this.frame(t))
  }

  /* ------------------------------------------------------------ ciclo de vida */

  /** Prende os shaders dos materiais já compilados: a cena seguinte usa os mesmos e abre sem recompilar. */
  private pinned = new WeakSet<object>()
  private keepShaders() {
    for (const p of this.renderer.info.programs ?? []) {
      // os de ShaderMaterial mudam de identidade a cada cena e não seriam reaproveitados
      if ((p as unknown as { type: string }).type === 'ShaderMaterial' || this.pinned.has(p)) continue
      p.usedTimes++
      this.pinned.add(p)
    }
  }

  private get pixelWanted() { return this.mode === 'menu' || this.settings.look === 'pixel' }

  private setWorld(w: World) {
    if (!this.gone) {
      this.keepShaders()
      this.scene?.dispose()
    }
    this.gone = false
    this.scene = null
    this.world = w
    this.renderer.shadowMap.enabled = QUALITY[this.quality].shadow > 0
    setPixel(this.pixelWanted)
    // a página inteira amplia sem borrar; no desenho clássico a tela precisa da suavização
    this.canvas.style.imageRendering = PIXEL ? '' : 'auto'
    this.scene = new GameScene(this.renderer, w, this.quality)
    this.build = null
    this.input.placing = false
    this.acc = 0
    this.applySettings(this.settings)
    this.resize()
  }

  /** Cena do menu: o reino da conta, com gente trabalhando e a câmera passeando. */
  menu: MenuScene | null = null
  startMenu(look: MenuLook) {
    const m = this.menu = new MenuScene(look, new Date().getHours(), (x, z) => {
      this.scene?.particles.spark(x, m.world.map.height(x, z) + 0.95, z, 'fogo', 5)
      // só se ouve a bigorna quando a câmera está nela
      if (m.name === 'ferreiro') this.audio.play('martelo')
    })
    this.pauses.clear()
    this.mode = 'menu'
    this.setWorld(m.world)
    this.scene!.menu = m
    this.audio.hush()
    this.audio.playMusic('menu')
    this.audio.ambient([])
  }

  /* criar o mundo e montar a cena são passos separados: a tela de carregamento respira entre eles */
  newWorld(o: WorldOptions) { return new World({ ...o, maxActive: QUALITY[this.quality].maxActive }) }
  savedWorld(s: RunSnapshot) { return deserialize(s, QUALITY[this.quality].maxActive) }

  /** Monta a cena da partida. O tempo só corre depois de `resume('carga')`. */
  begin(w: World) {
    this.pauses.clear()
    this.speed = 1
    this.mode = 'jogo'
    this.intro = null
    this.slowT = this.hushT = this.spoilT = 0
    this.squad = 0
    this.owlT = this.alarmT = 0
    this.setWorld(w)
    this.input.reset()
    this.saveT = 0
    this.score(true)
    if (w.cardChoices) this.pause('cartas')
    if (document.hidden) this.pause('oculto')
    this.pause('carga')
    this.hooks.hud()
  }

  snapshot(): RunSnapshot | null {
    return this.mode === 'jogo' && this.world && !this.world.over && this.world.rules.mode.id !== 'sandbox' ? serialize(this.world) : null
  }

  pause(r: PauseReason) {
    this.pauses.add(r)
    if (r === 'cena') this.hooks.cine(true)
    this.input.enabled = !DEAF.some(k => this.pauses.has(k))
    this.input.attack = false
  }

  resume(r: PauseReason) {
    if (this.pauses.delete(r) && r === 'cena') this.hooks.cine(false)
    this.input.enabled = !DEAF.some(k => this.pauses.has(k))
    this.last = performance.now()
  }

  /** Pede os gráficos de volta ao navegador. Devolve se conseguiu. */
  async retryContext(): Promise<boolean> {
    const gl = this.renderer.getContext()
    if (!gl.isContextLost()) return true
    try { gl.getExtension('WEBGL_lose_context')?.restoreContext() } catch { /* perda real: só o navegador devolve */ }
    for (let i = 0; i < 20 && gl.isContextLost(); i++) await new Promise(r => setTimeout(r, 100))
    return !gl.isContextLost()
  }

  get cap() { return this.settings.battery ? 30 : this.settings.fps }

  get paused() { return this.pauses.size > 0 }

  /**
   * Página escondida. No computador a partida segue, com som: o navegador para de pedir quadros, então um relógio à parte
   * (em Worker, que não é desacelerado) chama o laço. No toque e no menu ela para, porque o aparelho suspende a página.
   */
  private visibility(hidden: boolean) {
    this.stopClock()
    if (hidden) {
      this.hooks.save()
      this.input.reset()
      if (this.mode === 'jogo' && !matchMedia('(pointer: coarse)').matches && this.startClock()) return
      this.audio.suspend(true)
      this.pause('oculto')
    } else {
      this.audio.suspend(false)
      if (!this.pauses.has('oculto')) return
      this.resume('oculto')
      // volta com o menu de pausa aberto: ninguém retorna direto para o meio da horda
      if (this.mode === 'jogo' && !this.paused && this.world && !this.world.over) this.hooks.action({ a: 'pause' })
    }
  }

  private startClock() {
    try {
      const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 60)'], { type: 'text/javascript' }))
      this.clock = new Worker(url)
      URL.revokeObjectURL(url)
      this.clock.onmessage = () => this.tick(performance.now())
      return true
    } catch { return false }
  }

  private stopClock() {
    this.clock?.terminate()
    this.clock = null
  }

  applySettings(s: Settings) {
    const saver = this.settings.battery !== s.battery
    this.settings = s
    this.input.setBinds(s.keys)
    this.audio.setVolumes(s.music, s.sfx, s.ambient, s.voice, s.ui, s.softSound)
    const sc = this.scene
    if (sc) {
      sc.camera.shakeScale = s.shake && !s.calm ? s.shakeK : 0
      sc.overlay.showNumbers = s.numbers
      sc.overlay.setPalette(s.palette)
      sc.overlay.setBars(s)
      sc.effects.danger = PALETTES[s.palette].danger
      sc.heroMark = s.heroMark
      sc.setCalm(s.calm)
      sc.light.cycle = s.dayNight || this.mode === 'menu'
      if (this.menu) { this.menu.still = s.menuStill || s.calm; this.menu.cut = s.skipScenes; this.menu.clock = menuClock(s.menuClock, new Date().getHours()) }
      if (this.world && this.mode === 'jogo') {
        this.world.dayCycle = s.dayNight
        this.world.autoSell = s.autoSell
      }
      if (sc.hideHelm !== s.hideHelm) {
        sc.hideHelm = s.hideHelm
        sc.refreshHero()
      }
      sc.weather.enabled = s.weather && !s.battery
    }
    const q = s.quality === 'auto' ? this.quality : s.quality
    if (q !== this.quality) {
      this.top = Infinity
      this.eased = 0
      this.setQuality(q)
    }
    else if (sc && this.pixelWanted !== PIXEL) {
      // estilos têm pesos diferentes: a resolução volta a ser medida do começo
      this.top = Infinity
      this.eased = 0
      this.scale = 1
      this.rebuildScene()
    } else if (saver && sc) this.resize()
  }

  setQuality(q: QualityId) {
    this.quality = q
    this.scale = 1
    if (this.world) {
      this.world.opts.maxActive = QUALITY[q].maxActive
      this.rebuildScene()
    }
  }

  /** Refaz a cena com o cenário da wave, mantendo câmera e obra em andamento. */
  redress() { this.rebuildScene() }

  private rebuildScene() {
    if (!this.world) return
    const c = this.scene?.camera
    const keep = c ? { z: c.zoomGoal, y: c.yawGoal } : null
    const menu = this.scene?.menu ?? null
    const b = this.build
    this.setWorld(this.world)
    this.scene!.menu = menu
    if (keep) {
      const n = this.scene!.camera
      n.zoomGoal = n.zoom = keep.z
      n.yawGoal = n.yaw = keep.y
    }
    if (b?.move !== undefined) this.beginMove(b.move)
    else if (b) this.beginBuild(b.type, b.level)
  }

  resize() {
    const p = this.canvas.parentElement ?? this.canvas
    const w = Math.max(1, p.clientWidth)
    const h = Math.max(1, p.clientHeight)
    const save = this.settings.battery ? 0.75 : 1
    // em pixel art quem encolhe é a cena, não a tela: barras e números seguem nítidos
    const pr = Math.min(window.devicePixelRatio || 1, sharpness(this.quality, w, h, window.devicePixelRatio).base * (PIXEL ? Math.max(1, this.scale) : this.scale)) * (PIXEL ? 1 : save)
    this.renderer.setPixelRatio(pr)
    this.renderer.setSize(w, h, false)
    this.scene?.resize(w, h, pr, Math.min(1, this.scale) * save)
    // mudar o tamanho apaga o canvas: redesenha já, para não piscar
    if (!this.pauses.has('contexto')) this.scene?.render(1, 0)
  }

  dispose() {
    this.disposed = true
    this.stopClock()
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.ac.abort()
    this.input.dispose()
    this.audio.dispose()
    this.scene?.dispose()
    this.scene = null
    this.world = null
    this.renderer.dispose()
  }

  /* ------------------------------------------------------------ laço principal */

  private frame(now: number) {
    if (this.disposed) return
    this.raf = requestAnimationFrame(t => this.frame(t))
    this.tick(now)
  }

  private tick(now: number) {
    if (this.disposed) return
    if (this.pauses.has('oculto') || this.pauses.has('contexto')) return
    const idle = this.pauses.has('pausa') || this.pauses.has('painel')
    // limite escolhido nos ajustes; com menus abertos 20 quadros bastam
    const cap = idle ? 20 : this.cap
    if (cap) {
      const gap = 1000 / cap
      if (now < this.due - 1.5) return
      // mantém o compasso: sem isso 45 viraria 30 numa tela de 60 Hz
      this.due = Math.max(now, this.due + gap)
    }
    const raw = (now - this.last) / 1000
    this.last = now
    const dt = Math.min(0.1, Math.max(0, raw))
    const t0 = performance.now()
    let alpha = 1
    if (this.world && this.scene) {
      if (this.mode === 'menu') {
        this.acc += dt
        while (this.acc >= TICK) {
          this.acc -= TICK
          this.menu?.step(TICK)
        }
        alpha = this.acc / TICK
      } else {
        if (!this.paused) {
          this.sampleInput(dt)
          // andar devolve a câmera ao herói
          if (this.scene.look && ((this.lookT -= dt) <= 0 || Math.hypot(this.world.input.mx, this.world.input.mz) > 0.3)) this.scene.look = null
          // construir desacelera o tempo; assim dá para posicionar com calma no celular
          this.slowT = Math.max(0, this.slowT - dt)
          this.acc += dt * (this.slowT > 0 ? 0.22 : this.speed) * (this.build ? 0.35 : this.ordering && this.settings.slowOrders ? 0.3 : 1)
          let n = 0
          // teto de passos por quadro: em 3x precisa de mais para não atrasar em aparelho lento
          const most = this.speed > 2 ? 9 : 6
          while (this.acc >= TICK && n < most) {
            this.world.step(TICK)
            this.acc -= TICK
            n++
            if (this.world.over) break
          }
          if (n === most) this.acc = 0
          // o letreiro da vitória termina antes de o espólio abrir
          this.spoilT = Math.max(0, this.spoilT - dt)
          if ((this.world.pendingLevels > 0 || this.world.spoils.length) && this.spoilT <= 0 && !this.world.cardChoices && !this.scene.camera.inCinematic) {
            openCards(this.world)
            if (this.world.cardChoices) this.pause('cartas')
            this.hooks.hud()
          } else if (!this.world.cardChoices && !this.world.hold && !this.scene.camera.inCinematic && choiceReady(this.world)) {
            this.pause('caminho')
            this.hooks.hud()
          } else if (!this.intro && !this.scene.camera.inCinematic && this.scene.def.id !== biomeOf(this.world)) this.hooks.biome(biomeOf(this.world))
        }
        alpha = this.paused ? 1 : this.acc / TICK
        if (!idle) this.hushT = Math.max(0, this.hushT - dt)
        if (!idle) this.speak(this.falas.tick(dt, this.world))
        this.consume()
        if (this.intro) this.playIntro(dt)
        if (this.pauses.has('cena') && !this.scene.camera.inCinematic) this.resume('cena')
      }
      this.diag.sim = performance.now() - t0
      const s = this.scene
      if (s.menu) {
        s.camera.frame(s.menu.shot(s.camera.cam.aspect))
      }
      this.renderer.info.reset()
      s.render(alpha, idle ? 0 : dt)
      this.world.events.length = 0
    }
    this.measure(dt, now)
    this.hudT -= dt
    if (this.mode === 'jogo' && this.hudT <= 0) {
      this.hudT = 0.1
      this.hooks.hud()
    }
    if (this.mode === 'jogo' && !this.paused && (this.saveT += dt) > 20) {
      this.saveT = 0
      this.hooks.save()
    }
  }

  private playIntro(dt: number) {
    const i = this.intro!
    const s = this.scene!
    const { u } = i
    i.t += dt
    if (!s.camera.inCinematic || !u.alive) {
      u.spawnAnim = 0
      u.attackAnim = 0
      this.intro = null
      s.star = null
      return
    }
    u.move = 0
    u.spawnAnim = Math.min(1, Math.max(0, 1 - (i.t - 0.25) / 0.8))
    const r = i.t - 1.35
    u.attackAnim = r > 0 && r < 1.5 ? 1 - r / 1.5 : 0
    if (r > 0.55 && !i.roar) {
      i.roar = true
      this.audio.play(BOSSES[u.def as BossId].voice)
      s.camera.shake(0.75)
      s.effects.handle({ t: 'dust', x: u.x, z: u.z, n: 26 }, s.overlay)
      s.effects.handle({ t: 'ring', x: u.x, z: u.z, r: 9, color: new THREE.Color(BOSSES[u.def as BossId].color).getHex() }, s.overlay)
    }
  }

  /** Trilha e ambiente conforme o momento: exploração, noite, combate, chefe e tempestade. */
  private score(force = false) {
    const w = this.world!
    this.audio.intensity(tension(w))
    const m = this.hushT > 0 ? null : musicFor(w, this.track)
    const amb = ambientFor(w)
    const key = `${m}${amb}`
    if (key === this.scoreKey && !force) return
    this.scoreKey = key
    if (m) this.track = m
    this.audio.playMusic(m)
    this.audio.ambient(amb)
  }

  private consume() {
    const w = this.world!
    const s = this.scene!
    this.score()
    this.audio.setListener(w.hero.alive ? w.hero.x : w.castle.x, w.hero.alive ? w.hero.z : w.castle.z, s.camera.yaw)
    for (const e of w.events) {
      switch (e.t) {
        case 'sfx': this.audio.play(e.id, e.x, e.z); break
        // golpe que o herói sente de verdade, não cada arranhão
        case 'dmg': if (e.team === 0 && e.v > w.hero.maxHp * 0.015) this.audio.play('ferido'); break
        case 'boss': {
          const d = BOSSES[e.id]
          if (this.settings.skipScenes) { this.audio.play(d.voice, e.x, e.z); break }
          // de frente e de baixo para cima, afastando o bastante para o modelo inteiro caber
          const f = s.units.frame(e.unit.def, d.scale)
          const y = s.units.unitY(w, e.unit, e.x, e.z) + f.mid
          const cam = s.camera.cam
          const t = Math.tan((cam.fov * Math.PI) / 360)
          const dist = Math.max(f.height / 0.58, f.width / 0.8 / cam.aspect) / (2 * t) + f.depth * 0.5
          s.camera.cinematic(e.x, y, e.z, BOSS_INTRO, dist, e.unit.rot + 0.42, 0.2)
          s.star = { x: e.x, y, z: e.z }
          this.intro = { u: e.unit, t: 0, roar: false }
          // a trilha cala, ele ruge e só então a música dele entra
          this.hushT = 2.1
          this.pause('cena')
          break
        }
        case 'castleup':
          if (this.settings.skipScenes) break
          s.camera.cinematic(0, 2, 0, 3.4, 50, undefined, 0.72)
          s.star = null
          this.pause('cena')
          s.camera.shake(0.3)
          break
        case 'bossdown':
          this.slowT = this.settings.skipScenes ? 0 : 1.3
          this.hushT = 4.5
          this.spoilT = 4
          break
        case 'barra': s.camera.shake(0.4); break
        case 'levelup': s.refreshHero(); break
        case 'world': s.camera.shake(e.on && WORLD_EVENTS[e.id].tone === 'ruim' ? 0.25 : 0); break
        case 'waveclear':
          this.audio.play('wave_fim')
          if (this.wantLower) this.lowerQuality()
          break
        case 'gameover':
          this.audio.play('derrota')
          break
        case 'checkpoint': this.hooks.save(); break
      }
      // o chefe ruge primeiro e fala depois
      this.speak(this.falas.hear(e, w), e.t === 'boss' && this.intro ? 2.3 : 0)
      this.hooks.event(e)
    }
    // inimigo na área do castelo: avisa de que lado, e de novo só depois de uma trégua
    if (!this.paused && w.time > this.alarmT) {
      const foe = intruder(w)
      this.alarmT = w.time + (foe ? 16 : 0.5)
      if (foe) this.audio.play('perigo', foe.x, foe.z)
    }
    if (!this.paused && w.night && w.time > this.owlT) {
      this.owlT = w.time + 14 + Math.random() * 26
      this.audio.play('coruja')
    }
    const h = w.hero
    if (!this.paused && h.alive && h.move > 0.4 && (this.stepT -= h.move * 0.02 * this.speed) <= 0) {
      this.stepT = 0.36
      this.audio.play('passo')
    }
  }

  private speak(f: Fala | null, delay = 0) {
    if (!f || (this.settings.voice <= 0 && !this.settings.captions)) return
    this.audio.speak(`${f.id}_${f.take + 1}`, delay)
    this.hooks.fala(f, delay)
  }

  private measure(dt: number, now: number) {
    this.frames++
    this.times[this.timeN++ % this.times.length] = dt * 1000
    this.fpsT += dt
    if (this.fpsT < 1) return
    const d = this.diag
    d.fps = Math.round(this.frames / this.fpsT)
    d.ms = +((this.fpsT / this.frames) * 1000).toFixed(1)
    const v = Array.from(this.times.subarray(0, Math.min(this.timeN, this.times.length))).sort((a, b) => a - b)
    d.p50 = +(v[v.length >> 1] ?? 0).toFixed(1)
    d.p95 = +(v[Math.floor(v.length * 0.95)] ?? 0).toFixed(1)
    this.frames = 0
    this.fpsT = 0
    const i = this.renderer.info
    const w = this.world
    d.calls = i.render.calls
    d.tris = i.render.triangles
    d.geometries = i.memory.geometries
    d.entities = w ? w.enemies.length + w.soldiers.length + w.buildings.length + w.projectiles.filter(p => p.active).length : 0
    d.queued = w && w.wave.phase === 'combate' ? w.wave.plan.spawns.length - w.wave.cursor : 0
    d.mem = Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576)
    d.quality = this.quality
    d.scale = this.scale
    if (!this.paused && now > 4000) this.adapt(d.fps, this.settings.quality === 'auto')
  }

  /**
   * Com folga, a imagem sobe da densidade padrão até a do aparelho. Sem ela, o Automático primeiro reduz a resolução e,
   * se não bastar, desce um nível entre as waves; na qualidade escolhida à mão só o que subiu volta atrás.
   */
  private adapt(fps: number, auto: boolean) {
    const goal = Math.min(48, (this.cap || 60) * 0.9)
    if (fps < goal) {
      // muito abaixo da meta: vai direto à menor resolução em vez de descer aos poucos
      const far = fps < goal * 0.5
      this.slow = Math.max(0, this.slow) + 1
      // à mão, espera mais: a imagem só cai se a lentidão persistir
      if (this.slow >= (auto || this.scale > 1 ? 2 : 4) || (far && (auto || this.slow >= 2))) {
        this.slow = 0
        // subiu e não aguentou: não tenta de novo nesta sessão
        if (this.scale > 1) this.top = this.scale - STEP
        // recuperou e caiu de novo: fica onde aguenta, em vez de ir e voltar
        else if (this.rose) this.top = this.scale - STEP
        this.rose = false
        // borrar a tela é o último recurso: antes disso vale descer um nível de qualidade
        const floor = !auto && this.eased < 0 ? 1 : scaleFloor(this.quality, auto, far)
        if (this.scale > floor + 0.02) {
          if (!auto && this.scale === 1) this.eased = fps
          this.scale = far ? floor : Math.max(this.scale > 1 ? 1 : floor, this.scale - 0.125)
          this.resize()
        } else if (!auto && this.eased > 0 && this.scale < 1 && fps < this.eased * 1.1) {
          // menos pontos e a mesma lentidão (economia de energia do aparelho, por exemplo): devolve a nitidez
          this.eased = -1
          this.scale = this.top = 1
          this.resize()
        } else if (auto && fps < goal * 0.75) {
          this.wantLower = true
          if (this.mode === 'menu') this.lowerQuality()
        }
      }
    } else {
      this.slow = Math.max(-6, this.slow - 1)
      const top = this.settings.battery ? 1 : Math.min(this.top, sharpness(this.quality, this.canvas.clientWidth, this.canvas.clientHeight, window.devicePixelRatio).peak)
      if (this.slow <= -6 && this.scale < top && fps > Math.min(goal + 8, (this.cap || 60) * 0.94) && this.diag.p95 < 1500 / (this.cap || 60)) {
        this.slow = 0
        this.scale = Math.min(this.scale < 1 ? Math.min(1, top) : top, this.scale + STEP)
        this.rose = true
        this.resize()
      }
    }
  }

  private lowerQuality() {
    this.wantLower = false
    if (this.quality === 'baixa') return
    this.setQuality(this.quality === 'alta' ? 'media' : 'baixa')
  }

  /* ------------------------------------------------------------ entrada */

  private sampleInput(dt: number) {
    const w = this.world!
    const cam = this.scene!.camera
    this.input.sample()
    if (this.input.rotate) cam.yawGoal += this.input.rotate * dt * 1.8
    const s = Math.sin(cam.yaw)
    const c = Math.cos(cam.yaw)
    const { moveX: x, moveY: y } = this.input
    w.input.mx = x * c - y * s
    w.input.mz = -x * s - y * c
    const hold = this.input.attack && !this.build
    w.input.attack = hold || this.touchAttack
    w.input.block = this.input.block || this.touchBlock
    w.input.autoAttack = this.settings.autoAttack && !this.build
    const p = this.input.pointer
    // com ataque automático ligado, o mouse só mira enquanto o botão está pressionado
    const aim = p && !this.build && (hold || !this.settings.autoAttack || this.castAim > 0) ? this.pick(p.x, p.y, w.map.height(w.hero.x, w.hero.z)) : null
    w.input.aim = aim && this.settings.autoAttack && this.castAim <= 0 && this.wasted(aim) ? null : aim
    this.castAim = Math.max(0, this.castAim - dt)
    if (this.settings.autoSkills && !this.build) this.autoSkill(dt)
  }

  /** Com o tiro automático, apontar para o vazio tendo inimigo por perto não desperdiça golpe: vale o mais próximo. */
  private wasted(aim: { x: number; z: number }) {
    const h = this.world!.hero
    const to = Math.atan2(aim.x - h.x, aim.z - h.z)
    const l: Actor[] = []
    this.world!.hash.query(h.x, h.z, h.stats.range + (h.def.attack.kind === 'melee' ? 4.1 : 1.5), FOE, l)
    return l.length > 0 && !l.some(a => Math.abs(wrapAngle(Math.atan2(a.x - h.x, a.z - h.z) - to)) < 0.4)
  }

  private castAim = 0
  touchAttack = false
  touchBlock = false

  /** tempo até a próxima tentativa de habilidade automática */
  private autoT = 0
  private autoAim: { x: number; z: number } | null = null
  private autoSkill(dt: number) {
    const { input } = this.world!
    // em tela rápida há quadros sem passo da simulação: a mira espera junto com a habilidade
    if (this.autoAim && input.skills.length) { input.aim = this.autoAim; return }
    this.autoAim = null
    this.autoT -= dt
    if (this.autoT > 0) return
    this.autoT = 0.3
    const q = autoSkill(this.world!)
    if (!q) return
    input.skills.push(q.slot)
    // a mira é o inimigo, e não onde o mouse ficou parado
    input.aim = this.autoAim = { x: q.x, z: q.z }
  }

  /** menu de ordens aberto com a câmera lenta ligada */
  ordering = false

  private lookT = 0
  /** A câmera visita um ponto e volta quando o herói anda ou o tempo acaba. */
  lookAt(p: { x: number; z: number } | null, time = 6) {
    if (this.scene) this.scene.look = p
    this.lookT = time
  }

  toggleCastle() {
    if (!this.world || !this.scene) return
    this.lookAt(this.scene.look ? null : { x: this.world.castle.x, z: this.world.castle.z + 5 }, 20)
  }

  private struck: { x: number; z: number; castle: boolean; t: number } | null = null
  /** Avisos de coisas importantes fora da tela: posição na borda, de 0 a 1, e direção. */
  alerts(): EdgeAlert[] {
    const w = this.world
    const sc = this.scene
    if (!w || !sc || sc.menu || !this.settings.edgeAlerts) return []
    for (const b of w.buildings) if (b.alive && b.flash > 0.3 && (!this.struck || this.struck.t < w.time - 0.5 || b === w.castle)) this.struck = { x: b.x, z: b.z, castle: b === w.castle, t: w.time }
    const list: Omit<EdgeAlert, 'px' | 'py' | 'rot' | 'm'>[] = []
    const put = (id: string, icon: string, tone: string, name: string, x: number, z: number) => list.push({ id, icon, tone, name, x, z })
    for (const u of w.enemies) if (u.alive && u.boss) put(`c${u.id}`, 'crowned-skull', '#ff5a48', BOSSES[u.def as keyof typeof BOSSES].name, u.x, u.z)
    if (this.struck && w.time - this.struck.t < 3) put('dano', this.struck.castle ? 'castle' : 'broken-shield', '#ff8470', this.struck.castle ? 'Castelo sob ataque' : 'Construção sob ataque', this.struck.x, this.struck.z)
    w.land.spots.forEach((r, i) => { if (r.kind === 'fenda') put(`v${i}`, 'portal', '#c07aff', 'Fenda', r.x, r.z) })
    w.era.rifts.forEach((r, i) => put(`f${i}`, 'portal', '#ff6a90', 'Fenda', r.x, r.z))
    for (const u of w.enemies) if (u.alive && !u.hid && u.mark && u.mark !== 'furtivo' && list.length < 7) put(`m${u.id}`, MARK_ICON[u.mark], '#ffcf5a', MARK_NAME[u.mark], u.x, u.z)
    const e = w.event
    if (e?.id === 'mercador') put('ev', 'coins', '#9ad06c', 'Mercador', e.x, e.z)
    if (e?.on && (e.id === 'vila' || e.id === 'reliquia')) put('ev', WORLD_EVENTS[e.id].icon, '#f3c74c', WORLD_EVENTS[e.id].name, e.x, e.z)
    for (const d of w.downed.slice(0, 2)) put(`d${d.s.i}`, 'heart-plus', '#ffd9c0', 'Ferido', d.x, d.z)
    if (sc.look && w.hero.alive) put('heroi', 'person', '#8fe08a', 'Herói', w.hero.x, w.hero.z)
    const out: EdgeAlert[] = []
    const cam = sc.camera.cam
    const from = sc.look ?? w.hero
    for (const q of list) {
      this.v.set(q.x, w.map.height(q.x, q.z) + 1, q.z).applyMatrix4(cam.matrixWorldInverse)
      const back = this.v.z > -0.5
      this.v.applyMatrix4(cam.projectionMatrix)
      const k = back ? -1 : 1
      const x = this.v.x * k
      const y = this.v.y * k
      if (!back && Math.abs(x) < 0.92 && Math.abs(y) < 0.88) continue
      // encosta na borda de um retângulo, seguindo a direção a partir do centro
      const s = 1 / Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.8, 1e-4)
      out.push({ ...q, px: (x * s + 1) / 2, py: (1 - y * s) / 2, rot: Math.atan2(x, y), m: Math.round(Math.hypot(q.x - from.x, q.z - from.z)) })
      if (out.length >= 6) break
    }
    return out
  }
  private v = new THREE.Vector3()

  /** Converte um ponto da tela em um ponto do terreno. */
  pick(sx: number, sy: number, y0: number): { x: number; z: number } | null {
    const r = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2(((sx - r.left) / r.width) * 2 - 1, -((sy - r.top) / r.height) * 2 + 1), this.scene!.camera.cam)
    const { origin: o, direction: d } = this.ray.ray
    if (d.y > -0.02) return null
    let y = y0
    let x = 0
    let z = 0
    for (let i = 0; i < 4; i++) {
      const t = (y - o.y) / d.y
      x = o.x + d.x * t
      z = o.z + d.z * t
      y = this.world!.map.height(x, z)
    }
    return { x, z }
  }

  private action(a: KeyAction) {
    if (a.a === 'debug') return this.hooks.action(a)
    if (this.mode !== 'jogo' || !this.world || !this.scene) return
    if (this.pauses.has('cena')) {
      this.scene.camera.skipCinematic()
      return
    }
    const w = this.world
    if (a.a === 'click') return this.click(a.x, a.y)
    if (this.build && (a.a === 'cancel' || a.a === 'escape')) return this.cancelBuild()
    if (this.build && a.a === 'rotate') return this.rotateBuild()
    if (!this.paused) {
      switch (a.a) {
        case 'skill': return this.cast(a.slot)
        case 'dodge': w.input.dodge = true; return
        case 'interact': return this.interact(a.alt)
        case 'command': return this.command(COMMANDS[a.i]!.id)
        case 'formation': this.formation(FORMATIONS[a.i]!.id); return
        case 'squad': this.nextSquad(); return
        case 'wave': startWave(w, true); this.hooks.hud(); return
        case 'castle': return this.toggleCastle()
      }
    }
    this.hooks.action(a)
  }

  cast(slot: SkillSlot) {
    const w = this.world
    if (!w || this.paused || !w.hero.alive) return
    const r = skillReady(w, slot)
    if (r === 'ok') {
      this.castAim = 0.15
      const p = this.input.pointer
      if (p) w.input.aim = this.pick(p.x, p.y, w.map.height(w.hero.x, w.hero.z))
      w.input.skills.push(slot)
    } else {
      this.audio.play('erro')
      if (r === 'mana') w.notice('Mana insuficiente', 'ruim', 'sparkles')
    }
  }

  dodge() {
    if (this.world && !this.paused) this.world.input.dodge = true
  }

  command(id: World['command']) {
    if (!this.world) return
    setCommand(this.world, id, this.squad)
    if (this.world.soldiers.length) this.speak(this.falas.say(`ordem_${id}`))
    this.hooks.hud()
  }

  formation(id: FormationId) {
    if (!this.world) return
    setFormation(this.world, id, this.squad)
    this.hooks.hud()
  }

  /** esquadrão que recebe as próximas ordens; 0 = exército inteiro */
  squad = 0
  pickSquad(n: number) {
    this.squad = n
    this.hooks.hud()
  }

  nextSquad() {
    const w = this.world
    if (!w) return
    for (let i = 1; i <= SQUADS + 1; i++) {
      const n = (this.squad + i) % (SQUADS + 1)
      if (!n || squadCount(w, n)) return this.pickSquad(n)
    }
  }

  /** O que está ao alcance do botão de interagir. */
  nearby(): Interactable {
    const w = this.world
    if (!w || !w.hero.alive) return null
    const h = w.hero
    let best: Interactable = null
    let bd: number = BALANCE.hero.interactRadius
    for (const p of w.map.pois) {
      const d = Math.hypot(p.x - h.x, p.z - h.z)
      if (d >= bd) continue
      const [o, alt] = poiOptions(w, p)
      if (o) {
        bd = d
        best = { kind: 'poi', id: p.id, label: o.label, cost: o.cost, alt }
      }
    }
    if (w.event?.id === 'mercador' && Math.hypot(w.event.x - h.x, w.event.z - h.z) < bd + 1) {
      const label = merchantAction(w)
      if (label) return { kind: 'mercador', id: 0, label }
    }
    if (best) return best
    if (brokenBridge(w)) return { kind: 'ponte', id: 0, label: 'Reconstruir a ponte', cost: bridgeCost(w) }
    const b = w.nearestBuilding(h.x, h.z, 3.2, q => q.type !== 'muralha') ?? w.nearestBuilding(h.x, h.z, 1.8)
    return b ? { kind: 'building', id: b.id, label: w.buildingName(b) } : null
  }

  interact(alt = false) {
    const n = this.nearby()
    const w = this.world
    if (!n || !w || (alt && !n.alt)) return
    if (n.kind !== 'building') {
      const err = n.kind === 'mercador' ? buyFromMerchant(w) : n.kind === 'ponte' ? rebuildBridge(w) : usePoi(w, w.map.pois.find(p => p.id === n.id)!, alt ? n.alt!.id : undefined)
      if (err) {
        this.audio.play('erro')
        w.notice(err, 'ruim', 'coins')
      }
      this.scene!.refreshHero()
      this.hooks.hud()
    } else this.hooks.interact('building', n.id)
  }

  private click(x: number, y: number) {
    const w = this.world!
    if (this.build) {
      if (!this.input.touch) this.confirmBuild()
      return
    }
    if (this.paused) return
    const p = this.pick(x, y, 0)
    if (!p || w.hash.nearest(p.x, p.z, 3.5, 1)) return
    // a silhueta das torres sobe na tela: testa também alguns metros à frente do clique
    const cam = this.scene!.camera
    for (const k of [0, 1.5, 3, 5]) {
      const b = w.nearestBuilding(p.x + Math.sin(cam.yaw) * k, p.z + Math.cos(cam.yaw) * k, 0.4, q => q.def.height >= k * 0.9)
      if (b) return this.hooks.interact('building', b.id)
    }
  }

  /** Botões de aproximar (abaixo de 1) e afastar a câmera. */
  get zoomGoal() { return this.scene?.camera.zoomGoal ?? 0 }
  addZoom(k: number) { if (this.mode === 'jogo') this.scene?.camera.addZoom(k) }

  /* ------------------------------------------------------------ construção */

  beginBuild(type: BuildingId, level = 1) {
    const w = this.world
    if (!w) return
    const h = w.hero
    const s = Math.sin(this.scene!.camera.yaw)
    const c = Math.cos(this.scene!.camera.yaw)
    this.build = { type, level: Math.min(level, maxBuildLevel(w, type)), turn: 0, cx: 0, cz: 0, err: null, line: false, from: null }
    this.input.placing = true
    this.input.attack = false
    const p = this.input.pointer && !this.input.touch ? this.pick(this.input.pointer.x, this.input.pointer.y, 0) : null
    this.moveBuild(p?.x ?? h.x - s * 6, p?.z ?? h.z - c * 6)
    // no toque não há ponteiro: começa no lugar livre mais próximo do herói
    if (!p) {
      search: for (let r = 5; r <= 15; r += 2.5) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + this.scene!.camera.yaw
          this.moveBuild(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r)
          if (!this.build.err) break search
        }
      }
    }
    this.hooks.hud()
  }

  /** Pega uma torre já erguida para pousar em outro lugar. */
  beginMove(id: number) {
    const w = this.world
    const o = w?.buildingById.get(id)
    if (!w || !o) return
    const err = moveBlocked(w, o)
    if (err) { this.audio.play('erro'); w.notice(err, 'ruim', 'hammer-nails'); return }
    this.build = { type: o.type, level: o.level, turn: o.turn, cx: o.cx, cz: o.cz, err: null, line: false, from: null, move: id }
    this.input.placing = true
    this.input.attack = false
    this.checkBuild()
    this.hooks.hud()
  }

  private dragBuild(x: number, y: number) {
    if (!this.build) return
    // no toque, a construção aparece acima do dedo
    const p = this.pick(x, this.input.touch ? y - 60 : y, 0)
    if (p) this.moveBuild(p.x, p.z)
  }

  private moveBuild(x: number, z: number) {
    const b = this.build!
    const c = snap(b.type, b.turn, x, z)
    b.cx = c.cx
    b.cz = c.cz
    this.checkBuild()
  }

  checkBuild() {
    const b = this.build
    if (!b || !this.world || !this.scene) return
    const o = b.move === undefined ? null : this.world.buildingById.get(b.move)
    // a torre que estava sendo movida caiu
    if (b.move !== undefined && !o) return this.cancelBuild()
    b.err = (o ? validateMove(this.world, o, b.cx, b.cz, b.turn) : validatePlacement(this.world, b.type, b.cx, b.cz, b.turn)) ?? (overlapsQueue(this.world, b.type, b.cx, b.cz, b.turn) ? 'Já existe uma obra na fila aqui' : null)
    this.scene.ghost = { ...b, ok: !b.err }
  }

  rotateBuild() {
    if (!this.build) return
    this.build.turn = (this.build.turn + 1) % 4
    this.checkBuild()
  }

  confirmBuild(): boolean {
    const b = this.build
    if (!b || !this.world) return false
    const w = this.world
    this.checkBuild()
    if (!this.build) return false
    let err: string | null
    if (b.move !== undefined) err = b.err ?? moveBuilding(w, b.move, b.cx, b.cz, b.turn)
    else if (b.line && b.from) {
      // o primeiro toque marca a ponta; o segundo ergue tudo entre as duas
      const r = placeLine(w, b.type, b.from, b, b.level)
      err = r.n ? null : r.err ?? 'Escolha a outra ponta da linha'
      if (r.n && r.err) w.notice(`${r.n} erguidas. ${r.err}`, 'info', 'hammer-nails')
      if (r.n) b.from = { cx: b.cx, cz: b.cz }
    } else if (b.err) err = b.err
    else if (w.canAfford(buildCost(w, b.type, b.level))) {
      err = placeBuilding(w, b.type, b.cx, b.cz, b.turn, b.level)
      if (!err && b.line) b.from = { cx: b.cx, cz: b.cz }
    } else {
      err = queueBuild(w, b.type, b.cx, b.cz, b.turn, b.level)
      if (!err) w.notice(`${BUILDINGS[b.type].name} na fila: começa quando houver recursos`, 'bom', 'hammer-nails')
    }
    if (err) {
      this.audio.play('erro')
      this.world.notice(err, 'ruim', 'hammer-nails')
      return false
    }
    // muralhas continuam em mãos para erguer uma linha inteira
    if (b.move === undefined && (b.type === 'muralha' || b.type === 'espinhos' || b.type === 'barricada')) this.checkBuild()
    else this.cancelBuild()
    this.hooks.hud()
    return true
  }

  /** Muralhas e barricadas: erguer uma linha inteira entre dois pontos. */
  toggleLine() {
    const b = this.build
    if (!b) return
    b.line = !b.line
    b.from = null
    this.hooks.hud()
  }

  cancelBuild() {
    this.build = null
    this.input.placing = false
    if (this.scene) this.scene.ghost = null
    this.hooks.hud()
  }

  select(id: number | null) {
    if (this.scene) this.scene.selected = id
  }

  bossInfo() {
    const w = this.world
    if (!w) return null
    // em dupla, a barra grande é de quem está mais perto do herói
    const all = w.enemies.filter(e => e.boss && e.alive).sort((a, b) => Math.hypot(a.x - w.hero.x, a.z - w.hero.z) - Math.hypot(b.x - w.hero.x, b.z - w.hero.z))
    const best = all[0]
    if (!best) return null
    const pair = all[1]
    const s = best.boss!
    return {
      pair: pair ? { name: BOSSES[pair.def as BossId].name, k: pair.hp / pair.maxHp } : null,
      id: best.def as BossId, hp: best.hp, max: best.maxHp, bars: s.bars, bar: s.bar, phase: s.phase, marks: bossPhases(s.def).map(p => p.at), mode: s.mode,
      late: s.late.band ? { band: s.late.band, name: LATE_BANDS[s.late.band - 1]!, hp: s.late.hp, dmg: s.late.dmg, grit: s.late.grit, phases: bossPhases(s.def).length + 1 } : null,
      cast: s.cast ? s.def.abilities[s.cast.i]!.name : '', left: s.total > 0 ? Math.max(0, s.t / s.total) : 0, poise: Math.max(0, s.poise / s.poiseMax),
      mods: s.mods, veil: veiled(best), weak: channeling(s), ward: s.mode === 'livre' && s.wardT > 0, tough: enduring(s), grounded: !!s.def.flying && grounded(s),
      parts: Object.entries(s.def.parts ?? {}).map(([id, p]) => ({ id, name: p.name, k: Math.max(0, (s.parts[id as 'asas'] ?? 0) / (best.maxHp * p.hp)) })),
    }
  }
}
