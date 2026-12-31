import { Howl, Howler } from 'howler'
import type { SfxId } from './events'

export type MusicId = 'menu' | 'batalha' | 'chefe'
/** [volume, variação de tom, intervalo mínimo em ms] */
const SFX: Record<SfxId, [number, number, number]> = {
  espada: [0.32, 0.14, 60], impacto: [0.36, 0.16, 55], escudo: [0.4, 0.12, 80], flecha: [0.26, 0.16, 60], flecha_hit: [0.24, 0.16, 70], canhao: [0.6, 0.1, 90],
  explosao: [0.6, 0.14, 90], fogo: [0.4, 0.12, 100], gelo: [0.4, 0.1, 110], raio: [0.4, 0.12, 110], magia: [0.36, 0.12, 80], cura: [0.42, 0.06, 200],
  construir: [0.5, 0.06, 150], pronto: [0.5, 0.03, 200], destruir: [0.7, 0.1, 180], moeda: [0.3, 0.1, 70], nivel: [0.75, 0, 400], carta: [0.55, 0.03, 100],
  chefe: [0.9, 0, 1000], wave: [0.75, 0, 1000], vitoria: [0.8, 0, 1000], derrota: [0.9, 0, 1000], morte: [0.3, 0.2, 90], heroi_morte: [0.8, 0, 800],
  esquiva: [0.36, 0.1, 120], cavalo: [0.34, 0.1, 260], passo: [0.13, 0.2, 190], clique: [0.4, 0.05, 40], erro: [0.4, 0, 160], item: [0.55, 0.04, 140],
  trombeta: [0.5, 0.03, 500], terremoto: [0.8, 0.06, 250],
}
const FREQUENT: SfxId[] = ['espada', 'impacto', 'escudo', 'flecha', 'flecha_hit', 'canhao', 'explosao', 'fogo', 'gelo', 'raio', 'magia', 'moeda', 'morte', 'passo', 'clique', 'construir', 'cavalo']

/** Som só é inicializado depois da primeira interação, como exigem iOS e Android. */
export class AudioManager {
  private sfx = new Map<SfxId, Howl>()
  private music = new Map<MusicId, Howl>()
  private amb: Howl | null = null
  private ambOn = false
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
    for (const id of FREQUENT) this.load(id)
    if (this.want) this.playMusic(this.want)
    if (this.ambOn) this.ambient(true)
  }

  private load(id: SfxId) {
    let h = this.sfx.get(id)
    if (!h) {
      h = new Howl({ src: [`/audio/sfx/${id}.mp3`], volume: 1, pool: 6 })
      this.sfx.set(id, h)
    }
    return h
  }

  setVolumes(music: number, sfx: number) {
    this.musicVol = music
    this.sfxVol = sfx
    if (this.playing) this.music.get(this.playing)?.volume(this.musicLevel())
    this.amb?.volume(0.35 * sfx)
  }

  private musicLevel() {
    return this.musicVol * 0.55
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
    const h = this.load(id)
    const n = h.play()
    h.volume(v, n)
    if (vary) h.rate(1 + (Math.random() - 0.5) * 2 * vary, n)
    if (pan) h.stereo(pan, n)
    this.active++
    const done = () => { this.active = Math.max(0, this.active - 1) }
    h.once('end', done, n)
    h.once('playerror', done, n)
  }

  playMusic(id: MusicId | null) {
    this.want = id
    if (!this.ready || id === this.playing) return
    if (this.playing) {
      const old = this.music.get(this.playing)!
      old.fade(old.volume() as number, 0, 1200)
      const name = this.playing
      setTimeout(() => {
        if (this.playing !== name) old.stop()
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

  ambient(on: boolean) {
    this.ambOn = on
    if (!this.ready) return
    if (on) {
      this.amb ??= new Howl({ src: ['/audio/ambiente.mp3'], loop: true, volume: 0.35 * this.sfxVol })
      if (!this.amb.playing()) this.amb.play()
    } else this.amb?.stop()
  }

  /** Segundo plano: silencia tudo sem perder a posição da música. */
  suspend(on: boolean) {
    this.suspended = on
    Howler.mute(on)
  }

  dispose() {
    for (const h of this.sfx.values()) h.unload()
    for (const h of this.music.values()) h.unload()
    this.amb?.unload()
    this.sfx.clear()
    this.music.clear()
    this.amb = null
    this.playing = null
  }
}
