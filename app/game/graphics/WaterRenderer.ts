import * as THREE from 'three'
import { EXT, type WorldMap } from '../core/WorldMap'
import { RIVER_Y } from './Decals'
import { NOISE, SHARED } from './materials'

/** os rios podem cruzar o mapa na diagonal */
export const REACH = EXT * 1.45
/** meia largura onde a água deixa de existir; o terreno a esconde antes disso */
const WIDE = 9
/** distância do centro em que o desenho antigo terminava: as bordas de gelo, lava e nuvem continuam nela */
const BANK = 7
/** colunas de uma margem à outra: a profundidade é medida em cada uma */
const COLS = 12
/** quantos andarilhos agitam a água ao mesmo tempo, nos mapas de água rasa */
export const WADERS = 8

const KIND = { agua: 0, gelo: 1, lava: 2, areia: 3, lodo: 4, nuvem: 5, vazio: 6 } as const

const PARS = /* glsl */`
varying vec3 vWw; varying vec3 vWf; varying vec4 vWt;
`

/** Água (ou gelo, lava, areia, lodo, nuvem) acompanhando o leito, com profundidade, reflexo do céu e sombras. */
export class WaterRenderer {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  private wade = Array.from({ length: WADERS }, () => new THREE.Vector3(0, 0, 0))

  constructor(readonly map: WorldMap, sky: Record<'uLow' | 'uHigh', { value: THREE.Color }>, rich: boolean) {
    const kind = KIND[map.def.riverKind]
    const mat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, metalness: 0, roughness: kind === 0 ? 0.24 : kind === 1 ? 0.5 : kind === 4 ? 0.4 : 0.95 })
    mat.defines = { ...mat.defines, W_KIND: kind }
    if (rich) mat.defines.W_RICH = 1
    if (map.shallow) mat.defines.W_WADE = WADERS
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: SHARED.uTime, uNight: SHARED.uNight, uSunC: SHARED.uSunC, uLow: sky.uLow, uHigh: sky.uHigh, uCol: { value: new THREE.Color(map.def.palette.water) }, uWade: { value: this.wade } })
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}\nattribute vec3 aFlow; attribute vec4 aTan;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWw = position; vWf = aFlow; vWt = aTan;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${PARS}
uniform float uTime; uniform float uNight; uniform vec3 uCol; uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uSunC;
#ifdef W_WADE
uniform vec3 uWade[W_WADE];
#endif
${NOISE}
/* ondulação: p corre com o rio; some onde já não cabe no pixel, para não cintilar de longe */
float wWave(vec2 p, float t){
  float a = eF(p*vec2(.55, .9) + vec2(-t*.5, t*.12), .9) * .62 + eF(p*vec2(1.5, 2.1) + vec2(-t*1.1, -t*.3), 2.1) * .28;
#ifdef W_RICH
  a += eF(p*vec2(4.1, 5.3) + vec2(-t*1.9, t*.7), 5.3) * .11;
#endif
  return a;
}
float wWeb(vec2 p, float t){ p += (vec2(eN(p*.9 + t*.1), eN(p*.9 - t*.1 + 5.)) - .5) * 1.2; float a = eN(p*1.35 + vec2(t*.32, -t*.2)), b = eN(p*1.35 + vec2(-t*.27, t*.31) + 11.); return smoothstep(.055, .0, abs(a - b)); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
ePx = max(length(dFdx(vWw.xz)), length(dFdy(vWw.xz)));
vec3 wEm = vec3(0.); vec3 wN = vec3(0., 1., 0.);
{
  float dep = vWf.z, edge = vWf.y; bool lake = vWt.w > 1.5; vec2 tg = vWt.xy, nr = vec2(-tg.y, tg.x);
  vec2 f = lake ? vWw.xz : vWf.xy * vec2(1., ${BANK}.);
  edge = abs(edge);
  float rest = lake ? .3 : 1.; vec3 c; float al = 1.;
#if W_KIND == 0 || W_KIND == 4
  float t = uTime * rest * (W_KIND == 4 ? .18 : 1.);
  float e = .16 + ePx * .7; float h0 = wWave(f, t);
  vec2 g = vec2(wWave(f + vec2(e, 0.), t) - h0, wWave(f + vec2(0., e), t) - h0) / e * (W_KIND == 4 ? .1 : .3);
  #ifdef W_WADE
  for (int i = 0; i < W_WADE; i++) if (uWade[i].z > 0.) { vec2 q = vWw.xz - uWade[i].xy; float d = length(q); float w = exp(-d*.9) * uWade[i].z; g += (lake ? q : vec2(dot(q, tg), dot(q, nr))) / max(d, .1) * cos(d*6. - uTime*7.) * w * .55; }
  #endif
  vec2 gw = tg * g.x + nr * g.y; if (lake) gw = g;
  wN = normalize(vec3(-gw.x, 1., -gw.y));
  vec3 V = normalize(cameraPosition - vWw);
  /* o terreno corta a água em linha reta: um recuo irregular devolve a margem natural */
  float cove = eN(vWw.xz*.55 + 3.) * .6 + eN(vWw.xz*1.5) * .4; dep -= cove * .34 * smoothstep(.9, .1, dep);
  float d = max(0., dep + (h0 - .5) * .1);
  #if W_KIND == 4
  float body = 1. - exp(-d * 3.2); c = mix(uCol * .5, uCol * .2, body) * (.8 + h0 * .5); al = .55 + .42 * body;
  vec2 bg = vWw.xz*.9, id = floor(bg); float ph = fract(uTime*.35 + eH(id)*9.); c += uCol * step(.72, eH(id+3.)) * smoothstep(.05, .0, abs(length(fract(bg)-.5) - ph*.3)) * (1.-ph) * .6;
  float alga = smoothstep(.54, .68, eN(vWw.xz*.5 + eN(vWw.xz*1.3)*1.4) * .68 + eN(vWw.xz*3.1 + eN(vWw.xz*1.7)*2.) * .32); c = mix(c, vec3(.16, .24, .06), alga * .7); al = mix(al, .97, alga);
  #else
  /* a cor vem da coluna de água: clara e transparente na margem, funda no meio */
  float body = 1. - exp(-d * 1.55); c = mix(uCol * 1.25 + vec3(.02, .08, .06), uCol * .58, smoothstep(.1, 1., body)); al = .16 + .8 * body;
  float web = wWeb(f * vec2(.8, 1.), t) * smoothstep(.95, .15, d) * smoothstep(.02, .22, d); c += (uCol + .12) * web * .42; al = min(1., al + web * .1);
  /* espuma só onde a lâmina fica rasa, quebrada pelo ruído e empurrada pelo vaivém */
  float br = eF(vWw.xz*2.4 + vec2(uTime*.18, -uTime*.11), 2.4) * .6 + eF(vWw.xz*6.1 - uTime*.2, 6.1) * .4;
  float lap = d - .03 - .045 * sin(uTime*1.3 + f.x*.6 + br*3.);
  float foam = smoothstep(.15, .02, lap) * smoothstep(.4, .66, br + smoothstep(.07, .0, lap)*.2) * .8;
  foam = clamp(foam, 0., 1.); c = mix(c, vec3(.86, .93, .95), foam * .82); al = max(al, foam * .9);
  #endif
  vec3 R = reflect(-V, normalize(vec3(-gw.x*.22, 1., -gw.y*.22))); float ry = max(R.y, 0.);
  vec3 sk = mix(uLow, uHigh * 1.5, pow(smoothstep(0., .75, ry), .7)); sk = mix(sk, uCol * (.35 + dot(sk, vec3(.4))), .6);
  float cl = eN(R.xz / (ry + .16) * 1.3 + uTime*.012) * .62 + eN(R.xz / (ry + .16) * 3.1) * .38; sk = mix(sk, uLow * 1.15 + uSunC * .07, smoothstep(.45, .85, cl) * .32);
  float fr = .05 + .93 * pow(1. - max(0., dot(V, wN)), 4.);
  #if W_KIND == 0
  fr *= 1. - foam;
  #else
  fr *= .7;
  #endif
  wEm = sk * fr * .8; c *= 1. - fr; al = max(al, fr);
  #ifdef W_WADE
  for (int i = 0; i < W_WADE; i++) if (uWade[i].z > 0.) { float q = length(vWw.xz - uWade[i].xy); c += vec3(.3,.34,.26) * smoothstep(.75, 1., cos(q*6. - uTime*7.)) * exp(-q*1.15) * uWade[i].z * .5; }
  #endif
  al *= smoothstep(0., .06, dep) * smoothstep(${(WIDE / BANK).toFixed(4)}, ${((WIDE - 1.2) / BANK).toFixed(4)}, edge);
#elif W_KIND == 1
  float a = eN(vWw.xz*.5 + eN(vWw.xz*1.1)*1.5), hh = eN(vWw.xz*.55), h2 = eN(vWw.xz*1.3+9.);
  float cr = smoothstep(.02, .0, abs(hh - .5)) + smoothstep(.016, .0, abs(h2 - .5))*.6;
  float dk = smoothstep(.2, 1.5, dep), sn = smoothstep(.5, .74, eN(vWw.xz*.27 + 4. + eN(vWw.xz*.8)*1.3) * .74 + eF(vWw.xz*2.3 + eN(vWw.xz*1.1)*2., 2.3) * .26);
  /* gelo escuro e liso no fundo, com a neve soprada por cima */
  c = mix(mix(uCol, vec3(.8,.92,.97), a*.5), uCol * vec3(.34, .52, .62), dk * (1. - a*.4) * .75); c = mix(c, vec3(.9,.97,1.), cr*.55); c = mix(c, vec3(.62,.7,.78), sn * .8);
  #ifdef W_RICH
  { float e = .12; vec2 q = vWw.xz; wN = normalize(vec3((eN(q*.9) - eN(q*.9 + vec2(e, 0.)))*.35, 1., (eN(q*.9) - eN(q*.9 + vec2(0., e)))*.35)); }
  #endif
  vec3 V = normalize(cameraPosition - vWw), R = reflect(-V, wN); float fr = (.1 + .9 * pow(1. - max(0., dot(V, wN)), 4.)) * (1. - sn) * .7;
  wEm = mix(uLow, uHigh * 1.5, pow(smoothstep(0., .75, max(R.y, 0.)), .7)) * fr; c *= 1. - fr;
  al = .95 * smoothstep(1., .9, edge);
#else
  float sp = W_KIND == 2 ? .25 : W_KIND == 3 ? .25 : .5;
  vec2 w = lake ? vec2(vWw.x, vWw.z/7.) : vWf.xy, q = vec2(w.x*.35 - uTime*sp*rest*.9, w.y*1.7);
  float a = eN(q*1.6 + eN(q*2.3 + uTime*.2*sp)*1.5), b = eN(vec2(w.x*1.4 - uTime*sp*rest*1.9, w.y*5.));
  #if W_KIND == 3
  float rip = sin((vWw.x + eN(vWw.xz*.25)*7.)*1.9 + w.y*3. - uTime*.5)*.5 + .5;
  c = mix(uCol*.72, uCol*1.18, rip*.55 + a*.45); al = .92 * smoothstep(1., .72, edge); wN = normalize(vec3(cos((vWw.x + eN(vWw.xz*.25)*7.)*1.9 + w.y*3. - uTime*.5)*.22, 1., 0.));
    #ifdef W_WADE
  for (int i = 0; i < W_WADE; i++) if (uWade[i].z > 0.) { float q = length(vWw.xz - uWade[i].xy); c *= 1. + .25 * cos(q*5. - uTime*3.) * exp(-q*.9) * uWade[i].z; }
    #endif
  #elif W_KIND == 2
  /* crosta que racha: escura e iluminada por fora, brasa nas fendas */
  float vein = smoothstep(.16, .0, abs(a - .5)) + smoothstep(.72, .95, a);
  float cru = eF(vWw.xz*2.1, 2.1) * .6 + eF(vWw.xz*6.3, 6.3) * .4; c = vec3(.05,.03,.028) * (.5 + cru); al = smoothstep(1., .9, edge);
  wEm = uCol * (.12 + vein * 1.7 * (.75 + .5*b)) + vec3(1.,.62,.16) * smoothstep(.8, .98, a) * 1.1; c *= 1. - clamp(vein, 0., 1.);
  #elif W_KIND == 5
  float cl = eN(q*.9 + vec2(uTime*.06, 0.)) * .6 + a * .4; c = vec3(0.);
  wEm = mix(uCol*.5, vec3(.9,.92,.95), smoothstep(.3, .85, cl)) * mix(vec3(1.), vec3(.3,.36,.5), uNight); al = .97 * smoothstep(1., .82, edge);
  #else
  float v = smoothstep(.07, .0, abs(a - .5)) + smoothstep(.05, .0, abs(b - .5))*.35, star = step(.994, eH(floor(vWw.xz*9.))); c = vec3(0.);
  wEm = mix(vec3(.015,.0,.035), uCol*.5, smoothstep(.5,.95,edge)) + uCol*v*1.7 + star*vec3(.7,.5,1.); al = smoothstep(1., .92, edge);
  #endif
#endif
  if (al < .004) discard;
  diffuseColor = vec4(c, clamp(al, 0., 1.));
}`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);')
        // o sol bate forte: sem conter o reflexo direto, ele vira mancha branca
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= .3;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += wEm;')
    }
    mat.customProgramCacheKey = () => `agua-${kind}-${rich}-${map.shallow}`
    const m = this.mesh = new THREE.Mesh(build(map), mat)
    m.receiveShadow = true
    m.renderOrder = -9
    m.frustumCulled = false
  }

  /** Quem anda na água rasa deixa anéis. Nos outros mapas ninguém entra no rio. */
  stir(units: Iterable<{ x: number; z: number; alive: boolean; flying?: boolean }>) {
    if (!this.map.shallow) return
    let n = 0
    for (const u of units) {
      if (n >= WADERS) break
      if (u.alive && !u.flying && this.map.riverDist(u.x, u.z) < 5.2 && !this.map.onBridge(u.x, u.z)) this.wade[n++]!.set(u.x, u.z, 1)
    }
    while (n < WADERS) this.wade[n++]!.z = 0
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}

/** aFlow = (metros ao longo do rio, margem de -1 a 1, profundidade); aTan = (direção do rio, 0, 2 nos lagos). */
function build(map: WorldMap) {
  const reach = map.def.shape ? REACH : EXT
  const seg = Math.round(reach * 0.804)
  const pos: number[] = []
  const flow: number[] = []
  const tan: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  const put = (x: number, z: number, u: number, k: number, tx: number, tz: number, lake: number) => {
    pos.push(x, RIVER_Y, z)
    nor.push(0, 1, 0)
    flow.push(u, k, RIVER_Y - map.groundHeight(x, z))
    tan.push(tx, tz, 0, lake)
  }
  map.rivers.forEach((_, n) => {
    const at = pos.length / 3
    for (let i = 0; i <= seg; i++) {
      const u = -reach + (i / seg) * reach * 2
      const q = map.riverPoint(n, u)
      // tangente perpendicular à margem, no mesmo sentido em que `u` cresce
      for (let j = 0; j <= COLS; j++) {
        const k = (j / COLS) * 2 - 1
        put(q.x + q.nx * WIDE * k, q.z + q.nz * WIDE * k, u, (k * WIDE) / BANK, q.nz, -q.nx, 0)
      }
      if (i < seg) for (let j = 0; j < COLS; j++) {
        const a = at + i * (COLS + 1) + j
        const b = a + COLS + 1
        idx.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
  })
  for (const l of map.lakes) {
    const at = pos.length / 3
    const N = 48
    const R = l.r + 3.4
    const rings = [0, 0.3, 0.5, 0.65, 0.78, 0.9, 1, 1.12]
    for (const k of rings) for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2
      put(l.x + Math.cos(a) * k * R, l.z + Math.sin(a) * k * R, 0, k, 1, 0, 2)
    }
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) {
      const a = at + k * (N + 1) + i
      const b = a + N + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3))
  geo.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 4))
  geo.setIndex(idx)
  return geo
}
