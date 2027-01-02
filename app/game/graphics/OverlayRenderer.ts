import * as THREE from 'three'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import type { BarShow, Settings } from '../core/SaveManager'
import { PALETTES, type PaletteId } from '../data/controls'
import { lerp } from '../core/math'
import { SHARED } from './materials'
import { BossMarks } from './BossMarks'

const BAR_CAP = 640
const GLYPHS = '0123456789+-!kM'
const GLYPH_CAP = 420

/** Barras de vida e números de dano, tudo em dois draw calls. */
export class OverlayRenderer {
  private bars: THREE.InstancedMesh
  private bPos: THREE.InstancedBufferAttribute
  private bDat: THREE.InstancedBufferAttribute
  private nums: THREE.InstancedMesh
  private gA: THREE.InstancedBufferAttribute
  private gB: THREE.InstancedBufferAttribute
  private gC: THREE.InstancedBufferAttribute
  private gi = 0
  private tex: THREE.CanvasTexture
  showNumbers = true
  private show: Record<'hero' | 'allies' | 'foes' | 'works', BarShow> = { hero: 'auto', allies: 'auto', foes: 'auto', works: 'auto' }
  private look = { uSize: { value: 1 }, uMarks: { value: 0 } }
  private numSize = 1
  setBars(s: Pick<Settings, 'barSize' | 'barMarks' | 'barHero' | 'barAllies' | 'barFoes' | 'barWorks' | 'numSize'>) {
    this.look.uSize.value = s.barSize
    this.look.uMarks.value = s.barMarks ? 1 : 0
    this.numSize = s.numSize
    Object.assign(this.show, { hero: s.barHero, allies: s.barAllies, foes: s.barFoes, works: s.barWorks })
  }
  /** cores das barras: aliado, inimigo, elite e herói */
  private cols = ['normal'].map(() => [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()])[0]!
  /** desenhados numa passada própria, fora da imagem em pixel art */
  private own = false
  private bosses: BossMarks
  sharp() { this.own = true; for (const m of [this.bars, this.nums]) m.layers.set(1) }
  setPalette(p: PaletteId) {
    const q = PALETTES[p]
    ;[q.ally, q.foe, q.elite, q.hero].forEach((c, i) => this.cols[i]!.set(c).multiplyScalar(1.35))
  }

  constructor(private parent: THREE.Object3D) {
    this.bosses = new BossMarks(parent, this.look.uSize)
    const quad = new THREE.PlaneGeometry(1, 1)
    this.bPos = new THREE.InstancedBufferAttribute(new Float32Array(BAR_CAP * 4), 4)
    this.bDat = new THREE.InstancedBufferAttribute(new Float32Array(BAR_CAP * 4), 4)
    const bg = quad.clone()
    bg.setAttribute('aP', this.bPos)
    bg.setAttribute('aD', this.bDat)
    this.bars = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { uCol: { value: this.cols }, ...this.look },
      vertexShader: `attribute vec4 aP; attribute vec4 aD; uniform float uSize; varying vec2 vU; varying vec4 vD; varying float vW; varying float vH;
/* aD.w: altura própria, para torre e muralha. Com a câmera longe todas crescem, senão viram um risco; tropa e inimigo crescem menos, para a onda cheia não virar só barra */
void main(){ vU = uv; vD = aD; vec4 mv = viewMatrix * vec4(aP.xyz, 1.); float s = clamp(-mv.z / 40., 1., aD.w > 0. || aD.y > 2.5 ? 1.9 : 1.55) * uSize; vH = (aD.w > 0. ? aD.w : aD.y > 2.5 ? .4 : .27) * s; vW = aP.w * s; mv.xy += position.xy * vec2(vW, vH); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vD; varying float vW; varying float vH; uniform vec3 uCol[4]; uniform float uMarks;
void main(){ float h = vH; vec2 px = vec2(vU.x*vW, vU.y*h); float b = h * .16; float m = min(min(px.x, px.y), min(vW - px.x, h - px.y));
vec3 c = vD.y < .5 ? uCol[0] : vD.y < 1.5 ? uCol[1] : vD.y < 2.5 ? uCol[2] : uCol[3];
/* moldura escura com um fio claro por dentro: a barra se destaca na neve e na mata */
if (m < b) { gl_FragColor = vec4(m < b * .62 ? vec3(.02,.014,.01) : vec3(.72,.62,.42), .96); }
else { float f = step(vU.x, vD.x); float sh = step(vU.x, vD.z) * (1.-f); vec3 k = mix(vec3(.07,.045,.04), c*(.72+.5*vU.y) + .22*smoothstep(.55,.9,vU.y), f); 
/* marcas: um corte a cada quarto de vida em todas, e listras na barra de quem é inimigo */
if (uMarks > .5) { if (vD.y > .5 && vD.y < 2.5) k *= mix(1., .45, f * step(.5, fract((px.x + px.y) / h * .8))); float q = abs(fract(vU.x * 4. + .5) - .5) * vW * .25; if (vU.x > .1 && vU.x < .9 && q < h * .07) k = vec3(.02,.014,.01); }
k = mix(k, vec3(.85,.93,1.), max(sh, step(vU.x, vD.z)*.35)); gl_FragColor = vec4(k, .98); }
#include <colorspace_fragment>
}`,
    }), BAR_CAP)
    this.setPalette('normal')
    this.setup(this.bars, 10)
    this.bars.count = 0
    this.bars.visible = false

    const cv = document.createElement('canvas')
    cv.width = 64 * GLYPHS.length
    cv.height = 80
    const g = cv.getContext('2d')!
    g.font = '400 78px "Jersey 20", Georgia, serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    for (let i = 0; i < GLYPHS.length; i++) {
      g.lineWidth = 12
      g.strokeStyle = '#000'
      g.strokeText(GLYPHS[i]!, i * 64 + 32, 42)
      g.fillStyle = '#fff'
      g.fillText(GLYPHS[i]!, i * 64 + 32, 42)
    }
    this.tex = new THREE.CanvasTexture(cv)
    this.tex.minFilter = THREE.LinearMipmapLinearFilter
    this.tex.anisotropy = 4
    const mk = (n: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(GLYPH_CAP * n), n)
      a.setUsage(THREE.DynamicDrawUsage)
      return a
    }
    this.gA = mk(4)
    this.gB = mk(4)
    this.gC = mk(4)
    ;(this.gB.array as Float32Array).fill(-100)
    const ng = quad.clone()
    ng.setAttribute('aA', this.gA)
    ng.setAttribute('aB', this.gB)
    ng.setAttribute('aC', this.gC)
    this.nums = new THREE.InstancedMesh(ng, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { uTime: SHARED.uTime, uT: { value: this.tex } },
      vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; uniform float uTime; varying vec2 vU; varying vec4 vC;
void main(){ float k = (uTime - aB.x) / aB.y; if (k < 0. || k > 1.) { gl_Position = vec4(2.,2.,2.,1.); return; }
float s = aB.z * (k < .14 ? mix(.5, 1.45, k/.14) : mix(1.45, 1., smoothstep(.14,.3,k))) ;
vec3 p = aA.xyz; p.y += 2.1*k*(2.-k)*.8; vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += (position.xy*vec2(.8,1.) + vec2(aA.w*.56, 0.)) * s; gl_Position = projectionMatrix * mv;
vU = vec2((aB.w + uv.x) / ${GLYPHS.length}., uv.y); vC = vec4(aC.rgb, 1. - smoothstep(.62, 1., k)); }`,
      fragmentShader: `uniform sampler2D uT; varying vec2 vU; varying vec4 vC; void main(){ vec4 t = texture2D(uT, vU); gl_FragColor = vec4(vC.rgb * t.r, t.a * vC.a); }`,
    }), GLYPH_CAP)
    this.nums.count = GLYPH_CAP
    this.setup(this.nums, 11)
  }

  private setup(m: THREE.InstancedMesh, order: number) {
    m.frustumCulled = false
    m.renderOrder = order
    this.parent.add(m)
  }

  number(x: number, y: number, z: number, v: number, color: number, size: number, prefix = '', suffix = '') {
    if (!this.showNumbers) return
    const r = Math.max(1, Math.round(v))
    const s = prefix + (r >= 1e6 ? `${Math.round(r / 1e6)}M` : r >= 10000 ? `${Math.round(r / 1000)}k` : String(r)) + suffix
    const ox = (Math.random() - 0.5) * 0.9
    const A = this.gA.array as Float32Array
    const B = this.gB.array as Float32Array
    const C = this.gC.array as Float32Array
    for (let i = 0; i < s.length; i++) {
      const k = this.gi * 4
      A[k] = x + ox
      A[k + 1] = y
      A[k + 2] = z
      A[k + 3] = i - (s.length - 1) / 2
      B[k] = SHARED.uTime.value
      B[k + 1] = 0.85
      B[k + 2] = size * 1.35 * this.numSize
      B[k + 3] = GLYPHS.indexOf(s[i]!)
      C[k] = ((color >> 16) & 255) / 255
      C[k + 1] = ((color >> 8) & 255) / 255
      C[k + 2] = (color & 255) / 255
      this.gi = (this.gi + 1) % GLYPH_CAP
    }
    this.gA.needsUpdate = this.gB.needsUpdate = this.gC.needsUpdate = true
  }

  update(w: World, a: number, tx: number, tz: number, view: number) {
    let n = 0
    const P = this.bPos.array as Float32Array
    const D = this.bDat.array as Float32Array
    const put = (x: number, y: number, z: number, width: number, r: number, kind: number, shield: number, tall = 0) => {
      if (n >= BAR_CAP) return
      const k = n++ * 4
      P[k] = x
      P[k + 1] = y
      P[k + 2] = z
      P[k + 3] = width
      D[k] = r
      D[k + 1] = kind
      D[k + 2] = shield
      D[k + 3] = tall
    }
    const v2 = view * view
    const h = w.hero
    const show = this.show
    if (h.alive && show.hero !== 'nunca') put(lerp(h.px, h.x, a), w.map.height(h.x, h.z) + 3.2 * SHARED.uBig.value, lerp(h.pz, h.z, a), 2.5, h.hp / h.maxHp, 3, Math.min(1, h.shield / h.maxHp))
    for (const list of [w.enemies, w.soldiers]) {
      const when = list === w.enemies ? show.foes : show.allies
      if (when === 'nunca') continue
      for (const u of list) {
        if (!u.alive || u.boss || (when === 'auto' && u.hp >= u.maxHp * 0.999 && !u.elite && !u.mark && u.shield <= 0) || u.hid) continue
        const x = lerp(u.px, u.x, a)
        const z = lerp(u.pz, u.z, a)
        if ((x - tx) ** 2 + (z - tz) ** 2 > v2) continue
        put(x, w.map.height(x, z) + (u.flying ? 5 : 2.55 * u.scale * SHARED.uBig.value), z, Math.min(3, 1.15 + u.radius * 0.8), u.hp / u.maxHp, u.team === 0 ? 0 : u.elite || u.mark ? 2 : 1, Math.min(1, u.shield / u.maxHp))
      }
    }
    // chefe: barra larga sobre a cabeça, com o nome em cima
    this.bosses.update(w, a, this.own)
    if (show.foes !== 'nunca') for (const u of w.enemies) if (u.boss && u.alive && !u.hid) {
      const x = lerp(u.px, u.x, a)
      const z = lerp(u.pz, u.z, a)
      put(x, BossMarks.top(w, u, x, z), z, 7, u.hp / u.maxHp, 1, Math.min(1, u.shield / u.maxHp), 0.72)
    }
    // ferido: barra amarela do tempo que resta, com o resgate em branco por cima
    for (const q of w.downed) if ((q.x - tx) ** 2 + (q.z - tz) ** 2 < v2) put(q.x, w.map.height(q.x, q.z) + 1.3, q.z, 1.3, q.t / BALANCE.army.downTime, 2, q.help / BALANCE.army.rescueTime)
    // fenda sendo fechada: barra dourada que enche
    for (const r of w.era.rifts) if (r.seal > 0) put(r.x, w.map.height(r.x, r.z) + 5.4, r.z, 3.4, r.seal / BALANCE.era.rift.seal, 2, 0, 0.5)
    for (const q of w.land.spots) if (q.kind === 'fenda' && q.seal > 0) put(q.x, w.map.height(q.x, q.z) + 5.4, q.z, 3.4, q.seal / BALANCE.land.rift.seal, 2, 0, 0.5)
    if (show.works !== 'nunca') for (const b of w.buildings) {
      // torre mostra a vida sempre; o resto, só quando ferido. O castelo tem a barra dele no alto da tela
      if ((show.works === 'auto' && b.hp >= b.maxHp * 0.995 && !b.def.attack) || b === w.castle || (b.x - tx) ** 2 + (b.z - tz) ** 2 > v2) continue
      put(b.x, w.map.groundHeight(b.x, b.z) + b.def.height + (b.def.attack ? 1.5 : 0.7), b.z, b.def.attack ? 3.4 : Math.min(3.6, b.hw * 1.8), b.hp / b.maxHp, b.hp < b.maxHp * 0.35 ? 1 : 0, 0, b.def.attack ? 0.52 : 0.38)
    }
    this.bars.count = n
    this.bars.visible = n > 0
    for (const q of [this.bPos, this.bDat]) {
      q.clearUpdateRanges()
      q.addUpdateRange(0, n * 4)
      q.needsUpdate = true
    }
  }

  dispose() {
    for (const m of [this.bars, this.nums]) {
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
      m.dispose()
    }
    this.tex.dispose()
    this.bosses.dispose()
  }
}
