import * as THREE from 'three'
import type { WorldMap } from '../core/WorldMap'
import { surface } from './ground'
import { SHARED } from './materials'

/** Altura da superfície do rio: nada desenhado no chão pode ficar abaixo dela. */
export const RIVER_Y = -0.62

/** Formas desenhadas no chão, acompanhando o relevo. */
export const SHAPE = { circulo: 0, anel: 1, cone: 2, linha: 3, alcance: 4, grade: 5, onda: 6, selecao: 7 } as const

const FRAG = `
varying vec2 vL; uniform float uTime; uniform float uShape; uniform vec3 uColor; uniform float uProg; uniform float uR; uniform float uInner; uniform float uAngle; uniform float uLen; uniform float uAlpha; uniform float uEdge;
void main(){
  float d = length(vL); float a = 0.; float b = 9.;
  /* a borda nunca fica mais fina que dois pixels: sem isso ela some com a câmera longe ou em resolução baixa */
  float w = clamp(max(length(dFdx(vL)), length(dFdy(vL))) * 2. / .14, 1., max(1., uR * 1.4)); float e = .14 * w; float fill = .2 + .12 * min(1., (w - 1.) * .5);
  if (uShape < 1.5) {
    float inn = uShape > .5 ? uInner : 0.;
    if (d > uR || d < inn) discard;
    float p = inn + (uR - inn) * uProg;
    a = fill + .34 * step(d, p) + smoothstep(e, 0., abs(d - p)) * .5;
    a += smoothstep(e*1.4, 0., uR - d) + (uShape > .5 ? smoothstep(e*1.4, 0., d - inn) : 0.);
    b = uShape > .5 ? min(uR - d, d - inn) : uR - d;
  } else if (uShape < 2.5) {
    float ang = abs(atan(vL.x, vL.y));
    if (d > uR || ang > uAngle*.5) discard;
    a = fill + .34 * step(d, uR*uProg) + smoothstep(e*1.4, 0., uR - d) + smoothstep(e*1.4, 0., (uAngle*.5 - ang) * d);
    b = min(uR - d, (uAngle*.5 - ang) * d);
  } else if (uShape < 3.5) {
    if (abs(vL.x) > uR || vL.y < 0. || vL.y > uLen) discard;
    a = fill + .34 * step(vL.y, uLen*uProg) + smoothstep(e*1.4, 0., uR - abs(vL.x));
    float ch = fract((vL.y + abs(vL.x)*.7) * .35 - uTime*1.2); a += smoothstep(.72,.9,ch)*.3;
    b = min(uR - abs(vL.x), min(vL.y, uLen - vL.y)); a += smoothstep(e*1.4, 0., min(vL.y, uLen - vL.y));
  } else if (uShape < 4.5) {
    if (d > uR) discard;
    float s = step(.35, fract(atan(vL.x, vL.y) * uR * .32 + uTime*.35));
    a = .06 + smoothstep(.16 * w, .04 * w, abs(uR - .16 * w - d)) * (.35 + .65*s);
  } else if (uShape < 5.5) {
    if (d > uR) discard;
    vec2 g = abs(fract(vL * .5 + .5 * uInner) - .5) * 2.; float l = smoothstep(.94, .995, max(g.x, g.y));
    a = l * .5 * smoothstep(uR, uR*.35, d);
  } else if (uShape < 6.5) {
    float r = uR * (1. - pow(1. - uProg, 2.2)); float q = uR*.16*(1.-uProg) + .1 * w;
    a = smoothstep(q, 0., abs(d - r)) * (1. - uProg) * 1.2 + step(d, r) * .1 * (1. - uProg);
  } else {
    a = smoothstep(.12 * w, .03 * w, abs(uR - d)) + step(d, uR) * .1;
  }
  /* contorno escuro por dentro da borda acesa: o aviso se destaca na neve, na areia clara e no escuro */
  float k = uEdge * smoothstep(.15 * w, .2 * w, b) * smoothstep(.15 * w + .35, .15 * w + .21, b);
  gl_FragColor = vec4(mix(uColor * (.85 + .5 * a), vec3(.018, .008, .012), k * .92), mix(min(1., a), .9, k) * uAlpha);
  #include <colorspace_fragment>
}`

export class Decal {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  readonly u
  active = false
  life = 0
  total = 1
  /** versão da área que está desenhada */
  rev = 0

  constructor(parent: THREE.Object3D, readonly map: WorldMap, additive = false, readonly seg = 16) {
    const g = new THREE.PlaneGeometry(1, 1, seg, seg)
    g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array((seg + 1) * (seg + 1) * 2), 2))
    this.u = {
      uTime: SHARED.uTime, uShape: { value: 0 }, uColor: { value: new THREE.Color() }, uProg: { value: 0 }, uR: { value: 1 }, uInner: { value: 0 }, uAngle: { value: 0 }, uLen: { value: 0 }, uAlpha: { value: 1 }, uEdge: { value: 0 },
    }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec2 aL; varying vec2 vL; void main(){ vL = aL; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: FRAG,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.mesh.visible = false
    this.mesh.matrixAutoUpdate = false
    parent.add(this.mesh)
  }

  /** Posiciona e molda a malha ao terreno. */
  place(shape: number, x: number, z: number, rot: number, r: number, o: { len?: number; inner?: number; angle?: number; color: THREE.ColorRepresentation; alpha?: number; edge?: boolean }) {
    const len = o.len ?? 0
    const line = shape === SHAPE.linha
    const P = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
    const L = this.mesh.geometry.getAttribute('aL') as THREE.BufferAttribute
    const s = Math.sin(rot)
    const c = Math.cos(rot)
    const n = this.seg
    const e = r + 0.1
    // entre dois vértices o chão pode subir um pouco: quanto maior a área, maior a folga
    const lift = 0.09 + (Math.max(len, e * 2) / n) * 0.05
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const k = j * (n + 1) + i
        const lx = (i / n - 0.5) * 2 * e
        const lz = line ? (j / n) * len : (j / n - 0.5) * 2 * e
        const wx = x + lx * c + lz * s
        const wz = z - lx * s + lz * c
        P.setXYZ(k, wx, Math.max(surface(this.map, wx, wz), RIVER_Y + 0.06) + lift, wz)
        L.setXY(k, lx, lz)
      }
    }
    P.needsUpdate = L.needsUpdate = true
    this.u.uShape.value = shape
    this.u.uR.value = r
    this.u.uLen.value = len
    this.u.uInner.value = o.inner ?? 0
    this.u.uAngle.value = o.angle ?? 0
    this.u.uAlpha.value = o.alpha ?? 1
    this.u.uEdge.value = o.edge ? 1 : 0
    this.u.uProg.value = 0
    this.u.uColor.value.set(o.color)
    this.active = true
    this.mesh.visible = true
  }

  hide() {
    this.active = false
    this.mesh.visible = false
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}

export class DecalPool {
  readonly list: Decal[] = []
  constructor(private parent: THREE.Object3D, private map: WorldMap, private additive: boolean, private max = 28) {}
  get(): Decal {
    let d = this.list.find(q => !q.active)
    if (!d && this.list.length < this.max) this.list.push(d = new Decal(this.parent, this.map, this.additive))
    return d ?? this.list.reduce((a, b) => (a.life < b.life ? a : b))
  }
  dispose() {
    for (const d of this.list) d.dispose()
  }
}
