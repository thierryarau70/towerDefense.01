import * as THREE from 'three'
import { NOISE, SHARED } from './materials'

/** Abóbada do céu: degradê, sol ou lua, estrelas e nuvens. Acompanha a câmera. */
export class SkyDome {
  readonly u = {
    uTime: SHARED.uTime, uNight: SHARED.uNight, uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3(0, 1, 0) },
    uDisc: { value: new THREE.Color() }, uBlood: { value: 0 },
  }
  private mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }',
      fragmentShader: `varying vec3 vD; uniform float uTime; uniform float uNight; uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uDir; uniform vec3 uDisc; uniform float uBlood;
${NOISE}
void main(){
  vec3 d = normalize(vD); float h = max(d.y, 0.);
  vec3 c = mix(uLow, uHigh, pow(smoothstep(0., .75, h), .7));
  float s = max(dot(d, normalize(uDir)), 0.);
  c += uDisc * (pow(s, 6.) * .16 + pow(s, 60.) * .3);
  float disc = smoothstep(.9988, .9993, s);
  float crater = uNight > .5 ? .72 + .28 * eN(d.xz * 90.) : 1.;
  c = mix(c, uDisc * (uNight > .5 ? 1.7 : 3.2) * crater, disc);
  vec2 q = d.xz / (h + .16);
  float st = eH(floor(q * 95.)); vec2 f = fract(q * 95.) - .5;
  c += vec3(.8,.88,1.) * smoothstep(.988, 1., st) * smoothstep(.28, .0, length(f)) * uNight * smoothstep(.04, .3, h) * (.6 + .4 * sin(uTime * 2. + st * 900.));
  float cl = eN(q * 1.3 + uTime * .012) * .55 + eN(q * 3.1 + uTime * .02) * .3 + eN(q * 7. - uTime * .01) * .15;
  float k = smoothstep(.5, .74, cl) * smoothstep(.015, .22, h);
  c = mix(c, mix(uLow * 1.25 + uDisc * .16, uHigh * .6, uNight * .7), k * .72);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -100
    scene.add(this.mesh)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
