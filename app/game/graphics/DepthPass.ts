import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { SHARED } from './materials'
import { PIXEL } from './pixel'

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

/**
 * Contorno de um pixel, por dentro da figura: a borda escurece na cor dela mesma e a quina voltada para a câmera clareia.
 * Gente vem marcada na transparência e leva contorno cheio; cenário leva só nas bordas grandes.
 */
const OUTLINE = `
  float z0 = vz(vUv); bool man = texture2D(tCol, vUv).a < .75;
  float zl = vz(vUv - vec2(uFull.x, 0.)), zr = vz(vUv + vec2(uFull.x, 0.)), zd = vz(vUv - vec2(0., uFull.y)), zu = vz(vUv + vec2(0., uFull.y));
  float gap = max(max(zl, zr), max(zd, zu)) - z0; float px = z0 * uP.y * uFull.y * 2.;
  float lim = man ? px * 3. + .12 : px * 5. + .55;
  float ex = smoothstep(lim, lim * 1.5, gap);
  c.rgb = mix(c.rgb, c.rgb * vec3(.2, .15, .28) + vec3(.004, .002, .009), ex * (man ? .92 : .72));
  float bulge = max(zl + zr, zd + zu) * .5 - z0;
  if (ex < .1) c.rgb *= 1. + .4 * smoothstep(px * .7, px * 1.6, bulge) * (man ? 1. : .8);
`

/**
 * Sombra de contato a partir da profundidade (metade da resolução, com desfoque que respeita bordas),
 * somada a um leve acabamento de cor. Funciona com os modelos animados na GPU porque só lê a profundidade final.
 */
export class DepthPass extends Pass {
  private ao: THREE.WebGLRenderTarget
  private blur: THREE.WebGLRenderTarget
  private quad = new FullScreenQuad()
  private common
  private mAo: THREE.ShaderMaterial
  private mBlur: THREE.ShaderMaterial
  private mOut: THREE.ShaderMaterial

  /** `taps` é quantas leituras a sombra de contato faz por pixel. */
  constructor(private cam: THREE.PerspectiveCamera, taps = 12) {
    super()
    const o = { depthBuffer: false, type: THREE.UnsignedByteType }
    this.ao = new THREE.WebGLRenderTarget(1, 1, o)
    this.blur = new THREE.WebGLRenderTarget(1, 1, o)
    this.common = { tDepth: { value: null as THREE.Texture | null }, uNF: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() } }
    const pars = `varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uNF; uniform vec2 uP; uniform vec2 uPx;
float vz(vec2 u){ float d = texture2D(tDepth, u).x; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
vec3 vp(vec2 u){ float z = vz(u); return vec3((u * 2. - 1.) * uP * z, -z); }`
    this.mAo = new THREE.ShaderMaterial({
      uniforms: this.common, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `${pars}
void main(){
  vec3 p = vp(vUv); if (-p.z > 260.) { gl_FragColor = vec4(1.); return; }
  vec3 r = vp(vUv + vec2(uPx.x, 0.)) - p, l = p - vp(vUv - vec2(uPx.x, 0.));
  vec3 u = vp(vUv + vec2(0., uPx.y)) - p, d = p - vp(vUv - vec2(0., uPx.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
  float R = 1.5 - p.z * .006; vec2 sr = R / (-p.z) / uP * .5; float o = 0.;
  for (int i = 0; i < ${taps}; i++) {
    float k = (float(i) + .5) / ${taps}.; float t = a + float(i) * 2.39996;
    vec3 v = vp(vUv + vec2(cos(t), sin(t)) * sr * sqrt(k)) - p;
    float q = dot(v, v); float f = max(0., 1. - q / (R * R));
    o += f * max(0., dot(v, n) - .03 + p.z * .0009) / (sqrt(q) + .02);
  }
  gl_FragColor = vec4(vec3(clamp(1. - o / ${taps}. * 2.3, 0., 1.)), 1.);
}`,
    })
    this.mBlur = new THREE.ShaderMaterial({
      uniforms: { ...this.common, tAo: { value: this.ao.texture } }, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `${pars} uniform sampler2D tAo;
void main(){
  float z = vz(vUv); float s = 0., w = 0.;
  for (int j = -2; j <= 1; j++) for (int i = -2; i <= 1; i++) {
    vec2 u = vUv + (vec2(float(i), float(j)) + .5) * uPx;
    float k = max(.001, 1. - abs(vz(u) - z) * 1.4); s += texture2D(tAo, u).r * k; w += k;
  }
  gl_FragColor = vec4(vec3(s / w), 1.);
}`,
    })
    this.mOut = new THREE.ShaderMaterial({
      uniforms: { ...this.common, tCol: { value: null }, tAo: { value: this.blur.texture }, uNight: SHARED.uNight, uFar: SHARED.uFar, uFull: { value: new THREE.Vector2() } }, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `${pars} uniform sampler2D tCol; uniform sampler2D tAo; uniform float uNight; uniform float uFar; uniform vec2 uFull;
void main(){
  vec4 c = texture2D(tCol, vUv);
  // realce de contorno que cresce com a distância, preso às cores vizinhas para não criar halo
  if (uFar > .01) {
    vec3 e = texture2D(tCol, vUv + vec2(uFull.x, 0.)).rgb, w = texture2D(tCol, vUv - vec2(uFull.x, 0.)).rgb;
    vec3 n = texture2D(tCol, vUv + vec2(0., uFull.y)).rgb, s = texture2D(tCol, vUv - vec2(0., uFull.y)).rgb;
    vec3 lo = min(c.rgb, min(min(e, w), min(n, s))), hi = max(c.rgb, max(max(e, w), max(n, s)));
    c.rgb = clamp(c.rgb + (c.rgb - (e + w + n + s) * .25) * .95 * uFar, lo * .8, hi * 1.15);
  }
  float a = mix(texture2D(tAo, vUv).r, 1., smoothstep(150., 250., vz(vUv)));
  // a sombra puxa levemente para o azul, como luz de céu
  c.rgb *= mix(vec3(.2, .22, .3), vec3(1.), a);
  float l = dot(c.rgb, vec3(.2126, .7152, .0722));
  c.rgb = max(vec3(0.), mix(vec3(l), c.rgb, 1.1));
  c.rgb = mix(c.rgb, c.rgb * c.rgb * 1.6, .1);
  vec2 q = vUv - .5; c.rgb *= 1. - dot(q, q) * mix(.42, .62, uNight);
  // a cena grava na transparência a cobertura das folhas: a tela final é sempre opaca
${PIXEL ? OUTLINE : ''}
  gl_FragColor = vec4(c.rgb, 1.);
}`,
    })
  }

  override setSize(w: number, h: number) {
    const x = Math.max(1, w >> 1)
    const y = Math.max(1, h >> 1)
    this.ao.setSize(x, y)
    this.blur.setSize(x, y)
    this.common.uPx.value.set(1 / x, 1 / y)
    this.mOut.uniforms.uFull!.value.set(1 / w, 1 / h)
  }

  private draw(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m
    r.setRenderTarget(to)
    this.quad.render(r)
  }

  override render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const c = this.cam
    this.common.tDepth.value = read.depthTexture
    this.common.uNF.value.set(c.near, c.far)
    const t = Math.tan((c.fov * Math.PI) / 360)
    this.common.uP.value.set(t * c.aspect, t)
    this.mOut.uniforms.tCol!.value = read.texture
    this.draw(r, this.mAo, this.ao)
    this.draw(r, this.mBlur, this.blur)
    this.draw(r, this.mOut, this.renderToScreen ? null : write)
  }

  override dispose() {
    this.ao.dispose()
    this.blur.dispose()
    for (const m of [this.mAo, this.mBlur, this.mOut]) m.dispose()
    this.quad.dispose()
  }
}
