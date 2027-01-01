import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { paletteTable } from './pixel'

/** Última passada: troca cada cor pela mais próxima da paleta e amplia a imagem pequena sem borrar. */
export class PixelPass extends Pass {
  private tab = paletteTable()
  private mat = new THREE.ShaderMaterial({
    uniforms: { tCol: { value: null as THREE.Texture | null }, tPal: { value: this.tab }, uBlock: { value: 1 }, uShift: { value: new THREE.Vector2() } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tCol; uniform sampler2D tPal; uniform float uBlock; uniform vec2 uShift;
float bayer(ivec2 p){ p &= 3; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[p.y*4 + p.x]) + .5) / 16. - .5; }
void main(){
  ivec2 hi = textureSize(tCol, 0) - 1; ivec2 p = clamp(ivec2(floor(gl_FragCoord.xy / uBlock + uShift)) + 1, ivec2(0), hi);
  vec3 c = clamp(texelFetch(tCol, p, 0).rgb, 0., 1.); float l = dot(c, vec3(.299, .587, .114));
  // sombra puxa para o violeta e luz para o âmbar, antes de escolher a cor
  c = mix(c, c * vec3(.9, .84, 1.16) + vec3(.012, .004, .03), 1. - smoothstep(.06, .42, l));
  c = mix(c, c * vec3(1.05, 1., .9), smoothstep(.45, .8, l));
  c = clamp((c - .5) * 1.1 + .5, 0., 1.);
  // pontilhado só o bastante para costurar dois tons vizinhos
  c = clamp(c + bayer(p) * .034, 0., 1.);
  ivec3 q = ivec3(c * 31. + .5);
  gl_FragColor = vec4(texelFetch(tPal, ivec2(q.b * 32 + q.r, q.g), 0).rgb, 1.);
}`,
  })
  private quad = new FullScreenQuad(this.mat)

  set block(n: number) { this.mat.uniforms.uBlock!.value = n }
  get shift(): THREE.Vector2 { return this.mat.uniforms.uShift!.value }

  override render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    this.mat.uniforms.tCol!.value = read.texture
    r.setRenderTarget(this.renderToScreen ? null : write)
    this.quad.render(r)
  }

  override dispose() {
    this.tab.dispose()
    this.mat.dispose()
    this.quad.dispose()
  }
}
