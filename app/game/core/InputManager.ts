import type { SkillSlot } from '../data/types'
import { bindOf, KEY_IDS, type Binds, type KeyId } from '../data/controls'
import { FORMATIONS } from '../systems/FormationSystem'

export type KeyAction =
  | { a: 'skill'; slot: SkillSlot } | { a: 'dodge' } | { a: 'interact'; alt?: boolean } | { a: 'build' } | { a: 'inventory' } | { a: 'pause' } | { a: 'troops' }
  | { a: 'command'; i: number } | { a: 'formation'; i: number } | { a: 'squad' } | { a: 'rotate' } | { a: 'wave' } | { a: 'auto' } | { a: 'speed' } | { a: 'debug' } | { a: 'escape' }
  | { a: 'map' } | { a: 'castle' } | { a: 'radial'; on: boolean }
  | { a: 'click'; x: number; y: number } | { a: 'cancel' }

const EDITABLE = /^(INPUT|TEXTAREA|SELECT)$/

/** Teclado, mouse e toque. Guarda o estado contínuo e dispara ações discretas por `onAction`. */
export class InputManager {
  /** direção na tela: x para a direita, y para cima */
  moveX = 0
  moveY = 0
  attack = false
  block = false
  /** última posição do ponteiro em pixels; null quando se joga por toque */
  pointer: { x: number; y: number } | null = null
  touch = false
  rotate = 0
  onAction: (a: KeyAction) => void = () => {}
  onZoom: (k: number) => void = () => {}
  onYaw: (d: number) => void = () => {}
  onDrag: (x: number, y: number) => void = () => {}
  /** quando verdadeiro, toques na tela posicionam a construção */
  placing = false
  enabled = true
  /** código da tecla → ação */
  private map = new Map<string, KeyId>()
  private codes = new Map<KeyId, string>()
  private keys = new Set<string>()
  private joy = { x: 0, y: 0 }
  private pts = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>()
  private pinch = 0
  private twist = 0
  private orbit: { x: number } | null = null
  private down: { x: number; y: number; t: number } | null = null
  private ac = new AbortController()

  constructor(private el: HTMLElement) {
    this.setBinds({})
    const o = { signal: this.ac.signal }
    window.addEventListener('keydown', e => this.key(e), o)
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      if (this.map.get(e.code) === 'ordens') this.onAction({ a: 'radial', on: false })
    }, o)
    window.addEventListener('blur', () => {
      this.reset(true)
      this.onAction({ a: 'radial', on: false })
    }, o)
    el.addEventListener('contextmenu', e => e.preventDefault(), o)
    el.addEventListener('pointerdown', e => this.pd(e), o)
    window.addEventListener('pointermove', e => this.pm(e), o)
    window.addEventListener('pointerup', e => this.pu(e), o)
    window.addEventListener('pointercancel', e => this.pu(e, true), o)
    el.addEventListener('wheel', (e) => {
      e.preventDefault()
      this.onZoom(e.deltaY > 0 ? 1.1 : 0.91)
    }, { signal: this.ac.signal, passive: false })
    // iOS: impede o zoom da página por gesto
    document.addEventListener('gesturestart', e => e.preventDefault(), o)
  }

  setBinds(b: Binds) {
    this.map.clear()
    this.codes.clear()
    for (const id of KEY_IDS) {
      this.map.set(bindOf(b, id), id)
      this.codes.set(id, bindOf(b, id))
    }
  }

  private held(id: KeyId) { return this.keys.has(this.codes.get(id)!) }

  setJoystick(x: number, y: number) {
    this.joy.x = x
    this.joy.y = y
  }

  /** `stick`: mantém o analógico, que sabe sozinho quando o dedo saiu */
  reset(stick = false) {
    this.keys.clear()
    this.attack = false
    this.block = false
    if (!stick) this.joy.x = this.joy.y = 0
    this.orbit = null
    this.pts.clear()
  }

  private key(e: KeyboardEvent) {
    if (EDITABLE.test((e.target as HTMLElement)?.tagName ?? '') || e.ctrlKey || e.metaKey || e.altKey) return
    const c = e.code
    if (c === 'F3') {
      e.preventDefault()
      return this.onAction({ a: 'debug' })
    }
    if (c === 'Escape' && !e.repeat) return this.onAction({ a: 'escape' })
    if (!this.enabled) {
      // painéis abertos: só as teclas que os fecham continuam valendo
      const k = this.map.get(c)
      if (!e.repeat && k === 'inventario') this.onAction({ a: 'inventory' })
      if (!e.repeat && k === 'pausa') this.onAction({ a: 'pause' })
      if (!e.repeat && k === 'mapa') this.onAction({ a: 'map' })
      return
    }
    if (c.startsWith('Arrow') || c === 'Space' || c === 'Tab') e.preventDefault()
    this.keys.add(c)
    if (e.repeat) return
    const k = this.map.get(c)
    if (k === 'r' && this.placing) return this.onAction({ a: 'rotate' })
    if (k === 'q' || k === 'e' || k === 'r' || k === 'c') return this.onAction({ a: 'skill', slot: k satisfies SkillSlot })
    const n = /^Digit(\d)$/.exec(c)
    // Alt e um número respondem ao cartão de decisão
    if (n && e.altKey) return
    if (n) {
      const i = Number(n[1]) - 1
      if (e.shiftKey) {
        if (i >= 0 && i < FORMATIONS.length) this.onAction({ a: 'formation', i })
      } else if (i >= 0 && i < 7) this.onAction({ a: 'command', i })
      return
    }
    switch (k) {
      case 'mapa': return this.onAction({ a: 'map' })
      case 'castelo': return this.onAction({ a: 'castle' })
      case 'ordens': return this.onAction({ a: 'radial', on: true })
      case 'esquiva': return this.onAction({ a: 'dodge' })
      case 'esquadrao': return this.onAction({ a: 'squad' })
      case 'interagir': return this.onAction({ a: 'interact', alt: e.shiftKey })
      case 'construir': return this.onAction({ a: 'build' })
      case 'inventario': return this.onAction({ a: 'inventory' })
      case 'pausa': return this.onAction({ a: 'pause' })
      case 'tropas': return this.onAction({ a: 'troops' })
      case 'wave': return this.onAction({ a: 'wave' })
      case 'auto': return this.onAction({ a: 'auto' })
      case 'velocidade': return this.onAction({ a: 'speed' })
    }
  }

  private pd(e: PointerEvent) {
    this.touch = e.pointerType === 'touch'
    if (e.pointerType === 'touch') {
      this.pointer = null
      // primeiro dedo na tela: o que sobrou de antes é toque cujo fim não chegou
      if (e.isPrimary) this.pts.clear()
      this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() })
      if (this.pts.size === 2) this.startPinch()
      if (this.placing && this.pts.size === 1) this.onDrag(e.clientX, e.clientY)
      return
    }
    this.pointer = { x: e.clientX, y: e.clientY }
    if (e.button === 0) {
      this.down = { x: e.clientX, y: e.clientY, t: performance.now() }
      if (!this.placing && this.enabled) this.attack = true
    } else if (e.button === 2 && this.placing) this.onAction({ a: 'cancel' })
    else if (e.button === 1 || e.button === 2) this.orbit = { x: e.clientX }
  }

  private pair() {
    const [a, b] = [...this.pts.values()]
    return [Math.hypot(a!.x - b!.x, a!.y - b!.y), Math.atan2(b!.y - a!.y, b!.x - a!.x)] as const
  }

  private startPinch() {
    [this.pinch, this.twist] = this.pair()
  }

  private pm(e: PointerEvent) {
    if (e.pointerType === 'touch') {
      const p = this.pts.get(e.pointerId)
      if (!p) return
      p.x = e.clientX
      p.y = e.clientY
      if (this.pts.size === 2) {
        const [d, a] = this.pair()
        if (this.pinch > 0) this.onZoom(this.pinch / Math.max(20, d))
        let t = a - this.twist
        if (t > Math.PI) t -= Math.PI * 2
        if (t < -Math.PI) t += Math.PI * 2
        this.onYaw(t)
        this.pinch = d
        this.twist = a
      } else if (this.placing) this.onDrag(p.x, p.y)
      return
    }
    this.pointer = { x: e.clientX, y: e.clientY }
    if (this.orbit) {
      this.onYaw((this.orbit.x - e.clientX) * 0.006)
      this.orbit.x = e.clientX
    }
    if (this.placing) this.onDrag(e.clientX, e.clientY)
  }

  private pu(e: PointerEvent, cancel = false) {
    if (e.pointerType === 'touch') {
      const p = this.pts.get(e.pointerId)
      this.pts.delete(e.pointerId)
      if (p && !cancel && !this.placing && performance.now() - p.t < 260 && Math.hypot(p.x - p.sx, p.y - p.sy) < 12) this.onAction({ a: 'click', x: p.x, y: p.y })
      return
    }
    if (e.button === 0) {
      this.attack = false
      const d = this.down
      this.down = null
      if (d && !cancel && performance.now() - d.t < 280 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) this.onAction({ a: 'click', x: e.clientX, y: e.clientY })
    } else this.orbit = null
  }

  /** Combina teclado e joystick virtual. */
  sample() {
    const k = this.keys
    let x = this.joy.x
    let y = this.joy.y
    if (this.held('esquerda') || k.has('ArrowLeft')) x -= 1
    if (this.held('direita') || k.has('ArrowRight')) x += 1
    if (this.held('frente') || k.has('ArrowUp')) y += 1
    if (this.held('tras') || k.has('ArrowDown')) y -= 1
    const l = Math.hypot(x, y)
    this.moveX = l > 1 ? x / l : x
    this.moveY = l > 1 ? y / l : y
    this.block = this.held('bloqueio') || (this.codes.get('bloqueio') === 'ShiftLeft' && k.has('ShiftRight'))
    this.rotate = (this.held('giraEsq') ? 1 : 0) - (this.held('giraDir') ? 1 : 0)
  }

  dispose() {
    this.ac.abort()
  }
}
