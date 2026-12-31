import * as THREE from 'three'

/** Uniformes compartilhados por todos os materiais do jogo. */
export const SHARED = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uNight: { value: 0 },
  uHero: { value: new THREE.Vector3() },
  uOcc: { value: 1 },
}

const VERT_PARS = /* glsl */`
attribute vec4 aBone;
attribute vec3 aPivot2;
attribute vec2 aMat;
uniform float uTime;
uniform float uWind;
varying vec2 vMat;
varying vec3 vWorldP;
#ifdef EB_ANIM
attribute vec4 iAnim;
attribute vec4 iFx;
varying vec4 vFx;
#endif
void ebRotX(inout vec3 p, inout vec3 n, vec3 pv, float a){ float c=cos(a), s=sin(a); p-=pv; p.yz=vec2(p.y*c-p.z*s, p.y*s+p.z*c); p+=pv; n.yz=vec2(n.y*c-n.z*s, n.y*s+n.z*c); }
void ebRotY(inout vec3 p, inout vec3 n, vec3 pv, float a){ float c=cos(a), s=sin(a); p-=pv; p.xz=vec2(p.x*c+p.z*s, -p.x*s+p.z*c); p+=pv; n.xz=vec2(n.x*c+n.z*s, -n.x*s+n.z*c); }
void ebRotZ(inout vec3 p, inout vec3 n, vec3 pv, float a){ float c=cos(a), s=sin(a); p-=pv; p.xy=vec2(p.x*c-p.y*s, p.x*s+p.y*c); p+=pv; n.xy=vec2(n.x*c-n.y*s, n.x*s+n.y*c); }
float ebCurve(float q, float peak, float hit){
  if (q < .45) return mix(0., peak, smoothstep(0., .45, q));
  if (q < .62) return mix(peak, hit, (q-.45)/.17);
  return mix(hit, 0., smoothstep(.62, 1., q));
}
void ebPose(inout vec3 p, inout vec3 n){
  float id = floor(aBone.w + .5);
  vec3 pv = aBone.xyz;
  if (id > 19.5) {
    if (id < 20.5) { float d = length(p.xz - pv.xz) + (pv.y - p.y) * .25; float w = sin(uTime*4.2 - d*2.6 + pv.y) * d * .13 * uWind; p.z += w; p.y += cos(uTime*3.1 - d*2.) * d * .04; n = normalize(n + vec3(w*1.4, 0., 0.)); }
    else if (id < 21.5) { float h = max(0., p.y - pv.y); p.x += sin(uTime*1.5 + pv.x + p.z*.6) * h * .035 * uWind; p.z += cos(uTime*1.2 + pv.z + p.x*.6) * h * .025 * uWind; }
    else if (id < 22.5) { ebRotY(p, n, pv, uTime*1.1); p.y += sin(uTime*1.7) * .09; }
    else if (id < 23.5) { float h = max(0., p.y - pv.y); float k = .82 + .18*sin(uTime*13. + pv.x*7.) + .12*sin(uTime*21. + pv.z*5.); p.y = pv.y + h*k; p.x += sin(uTime*11. + h*5. + pv.x) * h * .16; p.z += cos(uTime*9. + h*4. + pv.z) * h * .12; }
#ifdef EB_ANIM
    else if (id < 24.5) { ebRotY(p, n, pv, iAnim.x); p.xz -= vec2(sin(iAnim.x), cos(iAnim.x)) * iAnim.z * iAnim.z * .28; }
#endif
    else if (id < 25.5) { p.y += sin(uTime*2. + pv.x*3.) * .1; }
    return;
  }
#ifdef EB_ANIM
  float ph = iAnim.x, mv = iAnim.y, q = 1. - iAnim.z, st = iAnim.w;
  float sw = sin(ph) * mv;
  float idle = sin(uTime*1.9 + ph) * (1. - mv);
  if (id > 8.5 && id < 9.5) { ebRotX(p, n, pv, ph * .9); return; }
  if (id > 9.5 && id < 10.5) { ebRotX(p, n, pv, iAnim.z > 0. ? ebCurve(q, .25, -1.75) : 0.); return; }
  if (id > 10.5 && id < 11.5) { p.z += iAnim.z > 0. ? ebCurve(q, -.8, .9) : 0.; return; }
  if (id > 6.5 && id < 8.5) {
    float sd = id < 7.5 ? 1. : -1.; float d = abs(p.x - pv.x);
    float fl = sin(uTime*5.2 + ph*.3 - d*.45);
    ebRotZ(p, n, pv, sd * (fl * .55 + .18)); p.y += sin(uTime*5.2) * -.12; return;
  }
  if (id > 11.5 && id < 12.5) { float d = length(p.xz - pv.xz); ebRotY(p, n, pv, sin(uTime*1.8 - d*.5) * .1 * (1. + d*.25)); return; }
  bool leg = (id > 3.5 && id < 5.5) || (id > 13.5 && id < 15.5);
  if (leg) {
    float sd = (id < 4.5 || (id > 13.5 && id < 14.5)) ? 1. : -1.;
    float a = -sw * sd * .78;
    if (id > 13.5) { ebRotX(p, n, pv, max(0., sin(ph*1. + (sd > 0. ? 1.9 : 5.04))) * 1.15 * mv + .06); pv = aPivot2; }
    ebRotX(p, n, pv, a);
    p.y += abs(cos(ph)) * .07 * mv;
    return;
  }
  bool armL = (id > 1.5 && id < 2.5) || (id > 15.5 && id < 16.5);
  bool armR = (id > 2.5 && id < 3.5) || (id > 16.5 && id < 17.5);
  float twist = 0.;
  if (armL || armR) {
    vec3 sh = id > 15.5 ? aPivot2 : pv;
    float a = (armL ? sw : -sw) * .55 + idle * .035;
    float el = -.38 - .25*mv - idle*.03;
    float az = armL ? .1 : -.1;
    if (iAnim.z > 0.) {
      if (st < .5) { if (armR) { a = ebCurve(q, -2.75, -.35) ; el = ebCurve(q, -1.1, -.05) - .15; } else a -= .35; }
      else if (st < 1.5) { if (armL) { a = -1.5; el = -.05; } else { a = -1.35 ; el = -.4 - 1.5 * smoothstep(0., .4, q) * (1. - smoothstep(.45, .52, q)); } }
      else if (st < 2.5) { a = ebCurve(q, -2.2, -1.35); el = -.3; }
      else if (st < 3.5) { if (armR) { a = ebCurve(q, .35, -1.25); el = ebCurve(q, -1.5, -.1); } else a -= .3; }
      else { a = ebCurve(q, -2.9, -.3); el = ebCurve(q, -.9, -.1); }
    } else if (st > 3.5) { a = armR ? -.55 : -.7; el = -.75; }
    if (id > 15.5) ebRotX(p, n, pv, el);
    ebRotX(p, n, sh, a);
    ebRotZ(p, n, sh, az);
  }
  if (iAnim.z > 0. && (st < .5 || st > 2.5)) twist = ebCurve(q, -.55, .5);
  if (id > 5.5 && id < 6.5) { float d = clamp((pv.y - p.y) / 1.1, 0., 1.4); ebRotX(p, n, pv, (.12 + .62*mv + sin(uTime*3.4 + ph*.5 + p.x*2.) * (.05 + .07*mv)) * (.35 + .75*d)); }
  if (id > .5 && id < 1.5) ebRotX(p, n, pv, idle*.04 + (iAnim.z > 0. ? ebCurve(q, -.12, .22) : 0.) - .1*mv);
  if (id < 17.5) {
    ebRotY(p, n, vec3(0.), twist);
    ebRotX(p, n, vec3(0., pv.y > 0. ? .8 : .8, 0.), .13*mv);
  }
  p.y += abs(cos(ph)) * .07 * mv + idle * .012 * step(.9, p.y);
#endif
}
`

const FRAG_PARS = /* glsl */`
varying vec2 vMat;
varying vec3 vWorldP;
uniform float uNight;
uniform vec3 uHero;
uniform float uOcc;
#ifdef EB_ANIM
varying vec4 vFx;
#endif
float ebDither(vec2 c){ return fract(52.9829189 * fract(dot(floor(c), vec2(.06711056, .00583715)))); }
`

function patch(m: THREE.Material, anim: boolean, occlude: boolean, depth: boolean) {
  m.defines = { ...(m.defines ?? {}) }
  if (anim) m.defines.EB_ANIM = 1
  if (occlude) m.defines.EB_OCCLUDE = 1
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SHARED)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', depth
        ? '#include <begin_vertex>\nvec3 ebN = vec3(0.,1.,0.);\nebPose(transformed, ebN);\nvMat = aMat;\n#ifdef EB_ANIM\nvFx = iFx;\n#endif\n'
        : '#include <begin_vertex>\ntransformed = ebP;\n')
    if (!depth) {
      s.vertexShader = s.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 ebP = position;
ebPose(ebP, objectNormal);
vMat = aMat;
#ifdef EB_ANIM
vFx = iFx;
#endif`)
        .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wp = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wp = instanceMatrix * wp;
#endif
vWorldP = (modelMatrix * wp).xyz; }`)
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
    const cut = /* glsl */`
#ifdef EB_ANIM
if (vFx.z > 0. && ebDither(gl_FragCoord.xy) < vFx.z) discard;
#endif`
    if (depth) {
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${cut}`)
      return
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${cut}
#ifdef EB_OCCLUDE
if (uOcc > .5) {
  vec3 ab = uHero - cameraPosition; vec3 ap = vWorldP - cameraPosition;
  float t = dot(ap, ab) / dot(ab, ab);
  if (t < .95) { float d = length(ap - ab * t); float k = 1. - smoothstep(1.6, 3.4, d); if (vWorldP.y > uHero.y - .4 && ebDither(gl_FragCoord.xy) < k * .82) discard; }
}
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef EB_ANIM
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.82,.95), clamp(vFx.y, 0., 1.) * .7);
if (vFx.w > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vFx.w > 2.5 ? vec3(.35,.6,1.) : vFx.w > 1.5 ? vec3(1.,.16,.1) : vec3(.25,1.,.4), .62);
#endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .34, vMat.x);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x * .82;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vMat.y * (1. + uNight * .8);
#ifdef EB_ANIM
totalEmissiveRadiance += vec3(1., .55, .4) * vFx.x * .75;
if (vFx.w > 0.) totalEmissiveRadiance += (vFx.w > 2.5 ? vec3(.12,.3,.7) : vFx.w > 1.5 ? vec3(.7,.05,.03) : vec3(.05,.5,.12)) * .7;
#endif`)
  }
  m.customProgramCacheKey = () => `eb-${anim}-${occlude}-${depth}`
}

export interface MaterialSet { unit: THREE.MeshStandardMaterial; building: THREE.MeshStandardMaterial; prop: THREE.MeshStandardMaterial; unitDepth: THREE.MeshDepthMaterial; propDepth: THREE.MeshDepthMaterial }

export function createMaterials(): MaterialSet {
  const std = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 })
  const unit = std()
  patch(unit, true, false, false)
  const building = std()
  patch(building, true, true, false)
  const prop = std()
  patch(prop, false, true, false)
  const unitDepth = new THREE.MeshDepthMaterial()
  patch(unitDepth, true, false, true)
  const propDepth = new THREE.MeshDepthMaterial()
  patch(propDepth, false, false, true)
  return { unit, building, prop, unitDepth, propDepth }
}
