import { Howl, Howler } from 'howler'
import type { SfxId } from './events'

export type MusicId = 'menu' | 'campo' | 'noite' | 'batalha' | 'chefe'
export type AmbientId = 'ambiente' | 'ambiente_noite' | 'chuva'
/** [volume, variação de tom, intervalo mínimo em ms] */
const SFX: Record<SfxId, [number, number, number]> = {
  espada: [0.32, 0.14, 60], impacto: [0.36, 0.16, 55], escudo: [0.4, 0.12, 80], flecha: [0.26, 0.16, 60], flecha_hit: [0.24, 0.16, 70], canhao: [0.6, 0.1, 90],
  explosao: [0.6, 0.14, 90], fogo: [0.4, 0.12, 100], gelo: [0.4, 0.1, 110], raio: [0.4, 0.12, 110], magia: [0.36, 0.12, 80], cura: [0.42, 0.06, 200],
  construir: [0.5, 0.06, 150], pronto: [0.5, 0.03, 200], destruir: [0.7, 0.1, 180], moeda: [0.3, 0.1, 70], nivel: [0.75, 0, 400], carta: [0.55, 0.03, 100],
  chefe: [0.9, 0, 1000], wave: [0.75, 0, 1000], vitoria: [0.8, 0, 1000], derrota: [0.9, 0, 1000], morte: [0.3, 0.2, 90], heroi_morte: [0.8, 0, 800],
  esquiva: [0.36, 0.1, 120], cavalo: [0.34, 0.1, 260], passo: [0.13, 0.2, 190], clique: [0.4, 0.05, 40], erro: [0.4, 0, 160], item: [0.55, 0.04, 140],
  trombeta: [0.5, 0.03, 500], terremoto: [0.8, 0.06, 250],
  martelo: [0.22, 0.14, 120], evento: [0.7, 0, 800], mau_agouro: [0.75, 0, 800], noite: [0.7, 0, 1000], amanhecer: [0.65, 0, 1000], conquista: [0.85, 0, 600], rugido: [1, 0.05, 600], coruja: [0.2, 0.08, 4000],
}
const FREQUENT: SfxId[] = ['espada', 'impacto', 'escudo', 'flecha', 'flecha_hit', 'canhao', 'explosao', 'fogo', 'gelo', 'raio', 'magia', 'moeda', 'morte', 'passo', 'clique', 'construir', 'cavalo']

/** sons muito repetidos têm mais de uma gravação */
const TAKES: Partial<Record<SfxId, number>> = { espada: 3, impacto: 3, flecha: 3, flecha_hit: 3, morte: 3, passo: 3, martelo: 3 }
/** anúncios que abaixam a música por um instante (segundos) */
const DUCK: Partial<Record<SfxId, number>> = { rugido: 2.6, chefe: 3, wave: 2, nivel: 1.4, vitoria: 2, conquista: 1.8, noite: 2.6, amanhecer: 2.2, mau_agouro: 2.2, evento: 1.6, heroi_morte: 2, terremoto: 1 }
/** trechos calmos tocam mais baixo que os de combate */
const MUSIC_VOL: Record<MusicId, number> = { menu: 0.55, campo: 0.46, noite: 0.4, batalha: 0.58, chefe: 0.6 }
const AMB_VOL: Record<AmbientId, number> = { ambiente: 0.35, ambiente_noite: 0.42, chuva: 0.4 }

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

  setVolumes(music: number, sfx: number) {
    this.musicVol = music
    this.sfxVol = sfx
    if (this.playing) this.music.get(this.playing)?.volume(this.musicLevel())
    for (const [id, h] of this.amb) if (this.ambWant.includes(id)) h.volume(AMB_VOL[id] * sfx)
  }

  private musicLevel() {
    return this.musicVol * (this.playing ? MUSIC_VOL[this.playing] : 0.55)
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
    if (!id) return
    let m = this.music.get(id)
    if (!m) {
      m = new Howl({ src: [`/audio/musica/${id}.mp3`], loop: true, volume: 0 })
      this.music.set(id, m)
    }
    if (!m.playing()) m.play()
    m.fade(0, this.musicLevel(), 1600)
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
      h.fade(0, AMB_VOL[id] * this.sfxVol, 1800)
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
    clearTimeout(this.duckT)
    this.sfx.clear()
    this.music.clear()
    this.amb.clear()
    this.playing = null
  }
}
