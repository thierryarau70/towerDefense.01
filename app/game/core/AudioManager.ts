import { Howl, Howler } from 'howler'
import type { SfxId } from './events'
import { THEME } from './score'
import type { AmbientId, MusicId } from './score'

/** [volume, variação de tom, intervalo mínimo em ms] */
const SFX: Record<SfxId, [number, number, number]> = {
  espada: [0.32, 0.14, 60], impacto: [0.36, 0.16, 55], escudo: [0.4, 0.12, 80], flecha: [0.26, 0.16, 60], flecha_hit: [0.24, 0.16, 70], canhao: [0.6, 0.1, 90],
  arco: [0.42, 0.07, 60], arco_forte: [0.58, 0.05, 120], arco_leque: [0.5, 0.06, 120], besta: [0.3, 0.1, 70], cajado: [0.36, 0.1, 80], maca: [0.36, 0.1, 60], maca_hit: [0.46, 0.1, 55], catapulta: [0.55, 0.08, 120],
  explosao: [0.6, 0.14, 90], fogo: [0.4, 0.12, 100], gelo: [0.4, 0.1, 110], raio: [0.4, 0.12, 110], magia: [0.36, 0.12, 80], cura: [0.42, 0.06, 200],
  construir: [0.5, 0.06, 150], pronto: [0.5, 0.03, 200], destruir: [0.7, 0.1, 180], moeda: [0.3, 0.1, 70], nivel: [0.75, 0, 400], carta: [0.55, 0.03, 100],
  chefe: [0.9, 0, 1000], wave: [0.75, 0, 1000], vitoria: [0.8, 0, 1000], derrota: [0.9, 0, 1000], morte: [0.3, 0.2, 90], heroi_morte: [0.8, 0, 800],
  esquiva: [0.36, 0.1, 120], cavalo: [0.34, 0.1, 260], passo: [0.13, 0.2, 190], clique: [0.4, 0.05, 40], erro: [0.4, 0, 160], item: [0.55, 0.04, 140],
  trombeta: [0.5, 0.03, 500], terremoto: [0.8, 0.06, 250],
  martelo: [0.22, 0.14, 120], evento: [0.7, 0, 800], mau_agouro: [0.75, 0, 800], noite: [0.7, 0, 1000], amanhecer: [0.65, 0, 1000], conquista: [0.85, 0, 600], rugido: [1, 0.05, 600], coruja: [0.2, 0.08, 4000],
  trava: [0.5, 0.02, 200], corte: [0.6, 0.06, 150], salto: [0.6, 0.06, 300], queda: [0.85, 0.06, 250], carga: [0.7, 0.05, 400], sopro: [0.85, 0.05, 500], asas: [0.5, 0.08, 350],
  chicote: [0.65, 0.05, 300], ossos: [0.5, 0.1, 300], sombra: [0.55, 0.08, 150], guarda: [0.65, 0.04, 400], quebra: [0.85, 0, 500], invocar: [0.6, 0.05, 500], canalizar: [0.65, 0, 600],
  brado: [0.95, 0.04, 600], risada: [0.95, 0.04, 600], rugido_dragao: [1, 0.03, 600], rugido_pedra: [1, 0.03, 600],
  hit_pedra: [0.34, 0.14, 90], hit_madeira: [0.34, 0.14, 90], critico: [0.42, 0.08, 120], perfeita: [0.6, 0.03, 250], combo: [0.65, 0.03, 300], reforco: [0.8, 0, 1000], promocao: [0.7, 0, 500], sino: [0.75, 0, 1500], abatido: [0.9, 0, 2000], sela: [0.4, 0.08, 200],
}
const FREQUENT: SfxId[] = ['espada', 'impacto', 'escudo', 'flecha', 'flecha_hit', 'arco', 'besta', 'cajado', 'maca', 'maca_hit', 'canhao', 'explosao', 'fogo', 'gelo', 'raio', 'magia', 'moeda', 'morte', 'passo', 'clique', 'construir', 'cavalo', 'trava', 'hit_pedra', 'hit_madeira', 'critico', 'perfeita']

/** sons muito repetidos têm mais de uma gravação */
const TAKES: Partial<Record<SfxId, number>> = { espada: 3, impacto: 3, flecha: 3, flecha_hit: 3, arco: 3, arco_leque: 2, besta: 3, cajado: 3, maca: 3, maca_hit: 3, escudo: 3, fogo: 3, morte: 3, passo: 3, martelo: 3, hit_pedra: 3, hit_madeira: 3 }
/** anúncios que abaixam a música por um instante (segundos) */
const DUCK: Partial<Record<SfxId, number>> = { rugido: 2.6, brado: 1.6, risada: 2, rugido_dragao: 3, rugido_pedra: 2.4, quebra: 1.2, reforco: 1.8, sino: 2, chefe: 3, wave: 2, nivel: 1.4, vitoria: 2, conquista: 1.8, noite: 2.6, amanhecer: 2.2, mau_agouro: 2.2, evento: 1.6, heroi_morte: 2, terremoto: 1 }
/** trechos calmos tocam mais baixo que os de combate */
const MUSIC_VOL: Record<MusicId, number> = { menu: 0.55, campo: 0.46, preparo: 0.46, noite: 0.4, batalha: 0.58, cerco: 0.56, chefe: 0.6, lenda: 0.58, ascensao: 0.56, fim: 0.36, gloria: 0.56, tema_brakk: 0.74, tema_corvo: 0.68, tema_ossario: 0.74, tema_galdor: 0.68, tema_darius: 0.72, tema_valthor: 0.62, tema_aetherion: 0.68 }
/** camada que abre com o perigo, gravada no mesmo compasso da música de base */
const LAYER: Partial<Record<MusicId, string>> = { batalha: 'batalha_forte', chefe: 'chefe_forte', lenda: 'lenda_forte', tema_brakk: 'tema_brakk_forte', tema_corvo: 'tema_corvo_forte', tema_ossario: 'tema_ossario_forte', tema_galdor: 'tema_galdor_forte', tema_darius: 'tema_darius_forte', tema_valthor: 'tema_valthor_forte', tema_aetherion: 'tema_aetherion_forte' }
const LAYER_VOL = 0.62
const BOSS_MUSIC = new Set<MusicId>(Object.values(THEME))
/** músicas prontas na memória: cada uma ocupa dezenas de MB depois de decodificada */
const KEEP = 3
const AMB_VOL: Record<AmbientId, number> = { ambiente: 0.35, ambiente_noite: 0.42, ambiente_gelo: 0.38, ambiente_cinzas: 0.38, ambiente_deserto: 0.36, ambiente_pantano: 0.4, ambiente_lua: 0.4, ambiente_celestial: 0.34, ambiente_abismo: 0.4, chuva: 0.4, vendaval: 0.42 }

/** Som só é inicializado depois da primeira interação, como exigem iOS e Android. */
export class AudioManager {
  private sfx = new Map<string, Howl>()
  private music = new Map<MusicId, Howl>()
  private amb = new Map<AmbientId, Howl>()
  private ambWant: AmbientId[] = []
  private duckT = 0
  private bus = false
  private last = new Map<SfxId, number>()
  private want: MusicId | null = null
  private playing: MusicId | null = null
  private musicVol = 0.6
  private sfxVol = 0.8
  private ambVol = 0.8
  private voiceVol = 0.9
  private voice: Howl | null = null
  private voiceT = 0
  private layer: { of: MusicId; h: Howl; on: boolean } | null = null
  private heat = 0
  private recent: MusicId[] = []
  private ready = false
  private active = 0
  private suspended = false
  private listener = { x: 0, z: 0, yaw: 0 }

  unlock() {
    if (this.ready) return
    this.ready = true
    Howler.autoSuspend = true
    for (const id of FREQUENT) for (let k = 1; k <= (TAKES[id] ?? 1); k++) this.load(id, k)
    if (this.want) this.playMusic(this.want)
    this.ambient(this.ambWant)
    this.limiter()
  }

  /** Compressor no fim da cadeia: muitas explosões juntas não estouram o som. */
  private limiter() {
    const g = (Howler as unknown as { masterGain?: GainNode }).masterGain
    if (this.bus || !g || !Howler.ctx) return
    this.bus = true
    const c = Howler.ctx.createDynamicsCompressor()
    c.threshold.value = -14
    c.knee.value = 12
    c.ratio.value = 5
    c.attack.value = 0.004
    c.release.value = 0.18
    g.disconnect()
    g.connect(c)
    c.connect(Howler.ctx.destination)
  }

  private load(id: SfxId, take = 1) {
    const key = take > 1 ? `${id}_${take}` : id
    let h = this.sfx.get(key)
    if (!h) {
      h = new Howl({ src: [`/audio/sfx/${key}.mp3`], volume: 1, pool: 6 })
      this.sfx.set(key, h)
    }
    return h
  }

  setVolumes(music: number, sfx: number, amb: number, voice: number) {
    this.musicVol = music
    this.sfxVol = sfx
    this.ambVol = amb
    this.voiceVol = voice
    if (voice > 0) this.voice?.volume(voice)
    else this.hush()
    if (this.layer?.on) this.layer.h.volume(this.layerLevel())
    if (this.playing) this.music.get(this.playing)?.volume(this.musicLevel())
    for (const [id, h] of this.amb) if (this.ambWant.includes(id)) h.volume(AMB_VOL[id] * amb)
  }

  private musicLevel() {
    return this.musicVol * (this.playing ? MUSIC_VOL[this.playing] : 0.55)
  }

  private layerLevel() { return this.musicLevel() * LAYER_VOL * this.heat }

  /** Perigo de 0 a 1: a camada forte da música abre e fecha aos poucos. */
  intensity(v: number) {
    const k = Math.round(v * 5) / 5
    if (k === this.heat) return
    this.heat = k
    const l = this.layer
    if (l?.on) l.h.fade(l.h.volume() as number, this.layerLevel(), 1400)
  }

  /** Toca a camada exatamente no ponto em que a base está; só entra com as duas carregadas. */
  private syncLayer(id: MusicId, base: Howl) {
    const old = this.layer
    if (old?.of === id) return
    if (old) {
      this.layer = null
      old.h.fade(old.h.volume() as number, 0, 1100)
      setTimeout(() => old.h.unload(), 1200)
    }
    const src = LAYER[id]
    if (!src) return
    const l = { of: id, h: new Howl({ src: [`/audio/musica/${src}.mp3`], loop: true, volume: 0 }), on: false }
    this.layer = l
    const start = () => {
      if (l.on || this.layer !== l || base.state() !== 'loaded' || l.h.state() !== 'loaded' || !base.playing()) return
      l.on = true
      const n = l.h.play()
      l.h.seek(base.seek() as number, n)
      l.h.fade(0, this.layerLevel(), 1400)
    }
    l.h.once('load', start)
    base.on('play', start)
    if (base.state() !== 'loaded') base.once('load', start)
    start()
  }

  /** Descarrega as músicas que não tocam há mais tempo. */
  private trim(id: MusicId) {
    this.recent = [id, ...this.recent.filter(x => x !== id)]
    for (const x of this.recent.splice(KEEP)) {
      const h = this.music.get(x)
      this.music.delete(x)
      setTimeout(() => h?.unload(), 1400)
    }
  }

  setListener(x: number, z: number, yaw: number) {
    this.listener.x = x
    this.listener.z = z
    this.listener.yaw = yaw
  }

  play(id: SfxId, x?: number, z?: number) {
    if (!this.ready || this.sfxVol <= 0 || this.suspended) return
    const [vol, vary, gap] = SFX[id]
    const now = performance.now()
    if (now - (this.last.get(id) ?? -1e9) < gap || this.active > 22) return
    let v = vol * this.sfxVol
    let pan = 0
    if (x !== undefined && z !== undefined) {
      const dx = x - this.listener.x
      const dz = z - this.listener.z
      const d = Math.hypot(dx, dz)
      v *= Math.max(0, 1 - Math.max(0, d - 8) / 46)
      if (v < 0.012) return
      pan = Math.max(-0.7, Math.min(0.7, (dx * Math.cos(this.listener.yaw) - dz * Math.sin(this.listener.yaw)) / 26))
    }
    this.last.set(id, now)
    const h = this.load(id, TAKES[id] ? 1 + Math.floor(Math.random() * TAKES[id]!) : 1)
    const n = h.play()
    h.volume(v, n)
    if (vary) h.rate(1 + (Math.random() - 0.5) * 2 * vary, n)
    if (pan) h.stereo(pan, n)
    if (DUCK[id]) this.duck(DUCK[id]!)
    this.active++
    const done = () => { this.active = Math.max(0, this.active - 1) }
    h.once('end', done, n)
    h.once('playerror', done, n)
  }

  /** Uma fala por vez, sem posição no espaço; a música baixa enquanto ela dura. Carrega só quando é dita. */
  speak(file: string, delay = 0) {
    this.hush()
    if (!this.ready || this.voiceVol <= 0 || this.suspended) return
    const h = this.voice = new Howl({ src: [`/audio/fala/${file}.mp3`], volume: this.voiceVol })
    const gone = () => {
      h.unload()
      if (this.voice === h) this.voice = null
    }
    h.once('end', gone)
    h.once('loaderror', gone)
    h.once('playerror', gone)
    this.voiceT = window.setTimeout(() => {
      h.once('play', () => this.duck(h.duration() + 0.2))
      h.play()
    }, delay * 1000)
  }

  /** Cala quem estiver falando. */
  hush() {
    clearTimeout(this.voiceT)
    const h = this.voice
    this.voice = null
    if (!h) return
    if (!h.playing()) return void h.unload()
    h.fade(h.volume() as number, 0, 160)
    setTimeout(() => h.unload(), 200)
  }

  private duck(s: number) {
    const m = this.playing && this.music.get(this.playing)
    if (!m) return
    clearTimeout(this.duckT)
    m.fade(m.volume() as number, this.musicLevel() * 0.35, 180)
    this.duckT = window.setTimeout(() => {
      if (this.playing && this.music.get(this.playing) === m) m.fade(m.volume() as number, this.musicLevel(), 900)
    }, s * 1000)
  }

  playMusic(id: MusicId | null) {
    this.want = id
    if (!this.ready || id === this.playing) return
    clearTimeout(this.duckT)
    if (this.playing) {
      const old = this.music.get(this.playing)!
      old.fade(old.volume() as number, 0, 1200)
      const name = this.playing
      setTimeout(() => {
        // pausada, e não parada: quando voltar, continua do mesmo trecho
        if (this.playing !== name) old.pause()
      }, 1250)
    }
    this.playing = id
    if (!id) {
      if (this.layer) {
        this.layer.h.unload()
        this.layer = null
      }
      return
    }
    this.trim(id)
    let m = this.music.get(id)
    if (!m) {
      m = new Howl({ src: [`/audio/musica/${id}.mp3`], loop: true, volume: 0 })
      this.music.set(id, m)
    }
    const boss = BOSS_MUSIC.has(id)
    if (!m.playing()) {
      // a de chefe entra de uma vez e do começo
      if (boss) m.seek(0)
      m.play()
    }
    m.fade(0, this.musicLevel(), boss ? 350 : 1600)
    this.syncLayer(id, m)
  }

  /** Camadas de ambiente: as pedidas entram aos poucos e as outras saem. */
  ambient(ids: AmbientId[]) {
    const old = this.ambWant
    this.ambWant = ids
    if (!this.ready) return
    for (const id of old) {
      const h = this.amb.get(id)
      if (ids.includes(id) || !h) continue
      h.fade(h.volume() as number, 0, 1800)
      setTimeout(() => { if (!this.ambWant.includes(id)) h.pause() }, 1850)
    }
    for (const id of ids) {
      let h = this.amb.get(id)
      if (h && old.includes(id) && h.playing()) continue
      if (!h) {
        h = new Howl({ src: [`/audio/${id}.mp3`], loop: true, volume: 0 })
        this.amb.set(id, h)
      }
      if (!h.playing()) h.play()
      h.fade(0, AMB_VOL[id] * this.ambVol, 1800)
    }
  }

  /** Segundo plano: silencia tudo sem perder a posição da música. */
  suspend(on: boolean) {
    this.suspended = on
    Howler.mute(on)
  }

  dispose() {
    for (const h of this.sfx.values()) h.unload()
    for (const h of this.music.values()) h.unload()
    for (const h of this.amb.values()) h.unload()
    this.hush()
    this.layer?.h.unload()
    this.layer = null
    clearTimeout(this.duckT)
    this.sfx.clear()
    this.music.clear()
    this.amb.clear()
    this.playing = null
  }
}
