import { Howl, Howler } from 'howler'
import type { SfxId } from './events'
import { admit, DUCK, DUCKED, levelOf, MUSIC_VOL, nextTake, SFX, TAKES, type Voice } from './mix'
import { THEME } from './score'
import type { AmbientId, MusicId } from './score'

const FREQUENT: SfxId[] = ['espada', 'impacto', 'escudo', 'flecha', 'flecha_hit', 'arco', 'besta', 'cajado', 'maca', 'maca_hit', 'canhao', 'explosao', 'fogo', 'gelo', 'raio', 'magia', 'moeda', 'morte', 'passo', 'clique', 'construir', 'cavalo', 'trava', 'hit_pedra', 'hit_madeira', 'critico', 'perfeita', 'tropa_golpe', 'tropa_baque', 'ferido', 'confirmar', 'voltar', 'erro']

/** avisos raros: entram na memória aos poucos depois dos frequentes, para o primeiro não chegar atrasado */
const ALERTS: SfxId[] = ['wave', 'wave_fim', 'perigo', 'elite', 'aviso', 'chefe', 'carta', 'nivel', 'item', 'heroi_morte', 'mau_agouro', 'destruir', 'quebra', 'queda', 'carga', 'canalizar', 'guarda', 'invocar', 'rugido', 'brado', 'risada', 'rugido_dragao', 'rugido_pedra', 'pronto', 'evoluir', 'reparo', 'recruta', 'pausar', 'retomar', 'compra', 'esquiva', 'arco_forte', 'arco_leque']
/** um som perdido pelo navegador não pode ocupar lugar para sempre */
const STALE = 7000
interface Live extends Voice { h: Howl; n: number }

/** camada que abre com o perigo, gravada no mesmo compasso da música de base */
const LAYER: Partial<Record<MusicId, string>> = { batalha: 'batalha_forte', assalto: 'assalto_forte', chefe: 'chefe_forte', lenda: 'lenda_forte', tema_brakk: 'tema_brakk_forte', tema_corvo: 'tema_corvo_forte', tema_ossario: 'tema_ossario_forte', tema_galdor: 'tema_galdor_forte', tema_darius: 'tema_darius_forte', tema_valthor: 'tema_valthor_forte', tema_aetherion: 'tema_aetherion_forte' }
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
  /** até quando o anúncio atual segura a música e a massa */
  private duckEnd = 0
  private bus = false
  private take = new Map<SfxId, number>()
  private live: Live[] = []
  private uiVol = 0.8
  private soft = false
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
  private suspended = false
  private listener = { x: 0, z: 0, yaw: 0 }

  unlock() {
    if (this.ready) return
    this.ready = true
    Howler.autoSuspend = true
    for (const id of FREQUENT) for (let k = 1; k <= (TAKES[id] ?? 1); k++) this.load(id, k)
    ALERTS.forEach((id, i) => window.setTimeout(() => { if (this.ready) for (let k = 1; k <= (TAKES[id] ?? 1); k++) this.load(id, k) }, 1500 + i * 160))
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

  setVolumes(music: number, sfx: number, amb: number, voice: number, ui = sfx, soft = false) {
    this.uiVol = ui
    this.soft = soft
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
    return this.musicVol * (this.playing ? MUSIC_VOL[this.playing] : 0.5) * (performance.now() < this.duckEnd ? DUCKED.music : 1)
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
    if (!this.ready || this.suspended) return
    const now = performance.now()
    let dist = 0
    let pan = 0
    if (x !== undefined && z !== undefined) {
      const dx = x - this.listener.x
      const dz = z - this.listener.z
      dist = Math.hypot(dx, dz)
      pan = Math.max(-0.7, Math.min(0.7, (dx * Math.cos(this.listener.yaw) - dz * Math.sin(this.listener.yaw)) / 26))
    }
    const v = levelOf(id, { sfx: this.sfxVol, ui: this.uiVol, soft: this.soft, ducked: now < this.duckEnd, dist })
    if (v < 0.012) return
    if (this.live.some(l => now - l.at > STALE)) this.live = this.live.filter(l => now - l.at <= STALE)
    const ok = admit(this.live, id, v, now, this.soft)
    if (!ok) return
    if (ok !== true) this.cut(ok)
    const take = nextTake(id, this.take.get(id) ?? 0)
    this.take.set(id, take)
    const h = this.load(id, take)
    const n = h.play()
    h.volume(v, n)
    const { vary } = SFX[id]
    if (vary) h.rate(1 + (Math.random() - 0.5) * 2 * vary, n)
    if (pan) h.stereo(pan, n)
    if (DUCK[id]) this.duck(DUCK[id]!)
    const l: Live = { id, v, at: now, h, n }
    this.live.push(l)
    const done = () => this.drop(l)
    h.once('end', done, n)
    h.once('playerror', done, n)
  }

  private drop(l: Live) {
    const i = this.live.indexOf(l)
    if (i >= 0) this.live.splice(i, 1)
  }

  /** Cala uma voz em um instante, sem estalo, para dar lugar a outra mais importante. */
  private cut(l: Live) {
    this.drop(l)
    l.h.fade(l.v, 0, 50, l.n)
    window.setTimeout(() => l.h.stop(l.n), 60)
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

  /** Abaixa a trilha inteira, base e camada, por `s` segundos. Um anúncio curto não encurta o que já está valendo. */
  private duck(s: number) {
    const now = performance.now()
    const end = now + s * 1000
    if (end <= this.duckEnd) return
    const on = now < this.duckEnd
    this.duckEnd = end
    if (!on) this.level(180)
    clearTimeout(this.duckT)
    this.duckT = window.setTimeout(() => {
      this.duckEnd = 0
      this.level(900)
    }, s * 1000)
  }

  /** Leva base e camada, aos poucos, ao volume que vale agora. */
  private level(ms: number) {
    const m = this.playing && this.music.get(this.playing)
    if (m) m.fade(m.volume() as number, this.musicLevel(), ms)
    const l = this.layer
    if (l?.on) l.h.fade(l.h.volume() as number, this.layerLevel(), ms)
  }

  playMusic(id: MusicId | null) {
    this.want = id
    if (!this.ready || id === this.playing) return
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
    this.live.length = 0
    this.sfx.clear()
    this.music.clear()
    this.amb.clear()
    this.playing = null
  }
}
