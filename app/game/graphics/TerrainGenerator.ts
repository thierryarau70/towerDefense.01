import * as THREE from 'three'
import { makeNoise, Rng } from '../core/math'
import { EXT, type WorldMap } from '../core/WorldMap'
import { RIVER_Y } from './Decals'
import { NOISE, SHARED } from './materials'

/** Pinta o chão (grama, estradas, margens, clareiras) em um canvas: barato e com aparência ilustrada. */
function paintGround(map: WorldMap, size: number): THREE.CanvasTexture {
  const p = map.def.palette
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const g = cv.getContext('2d')!
  const S = size / (EXT * 2)
  const X = (v: number) => (v + EXT) * S

  const n = 256
  const base = document.createElement('canvas')
  base.width = base.height = n
  const bg = base.getContext('2d')!
  const img = bg.createImageData(n, n)
  const noise = makeNoise(map.def.seed + 31)
  const A = new THREE.Color(p.grassA).convertLinearToSRGB()
  const B = new THREE.Color(p.grassB).convertLinearToSRGB()
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i / n) * EXT * 2 - EXT
      const z = (j / n) * EXT * 2 - EXT
      const a = noise(x * 0.05, z * 0.05, 3)
      const f = noise(x * 0.036 + 200, z * 0.036 + 200, 2)
      const t = Math.min(1, Math.max(0, (a - 0.3) * 1.7)) * 0.75 + (f > 0.5 ? Math.min(0.5, (f - 0.5) * 3) : 0)
      const v = 0.93 + noise(x * 0.5, z * 0.5) * 0.14
      const k = (j * n + i) * 4
      img.data[k] = (A.r + (B.r - A.r) * t) * v * 255
      img.data[k + 1] = (A.g + (B.g - A.g) * t) * v * 255
      img.data[k + 2] = (A.b + (B.b - A.b) * t) * v * 255
      img.data[k + 3] = 255
    }
  }
  bg.putImageData(img, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.drawImage(base, 0, 0, size, size)

  const rng = new Rng(map.def.seed + 3)
  const speck = (count: number, r0: number, r1: number, colors: string[], alpha: number, where?: () => [number, number]) => {
    g.globalAlpha = alpha
    for (let i = 0; i < count; i++) {
      g.fillStyle = colors[i % colors.length]!
      const [x, z] = where ? where() : [rng.range(-EXT, EXT), rng.range(-EXT, EXT)]
      const r = rng.range(r0, r1) * S
      g.beginPath()
      g.ellipse(X(x), X(z), r, r * rng.range(0.5, 1), rng.range(0, 3), 0, 6.3)
      g.fill()
    }
    g.globalAlpha = 1
  }
  speck(3200, 0.4, 2.2, [p.grassA, p.grassB, p.leafB, p.leafC], 0.13)

  // margens do rio
  const river = (w: number, c: string, a: number) => {
    g.globalAlpha = a
    g.strokeStyle = c
    g.lineWidth = w * S
    g.lineJoin = g.lineCap = 'round'
    map.rivers.forEach((_, i) => {
      g.beginPath()
      for (let u = -REACH; u <= REACH; u += 2) { const q = map.riverPoint(i, u); g[u === -REACH ? 'moveTo' : 'lineTo'](X(q.x), X(q.z)) }
      g.stroke()
    })
    for (const l of map.lakes) {
      g.fillStyle = c
      g.beginPath()
      g.arc(X(l.x), X(l.z), (l.r - 3.6 + w / 2) * S, 0, 6.3)
      g.fill()
    }
    g.globalAlpha = 1
  }
  river(17, p.sand, 0.28)
  river(14, p.sand, 0.5)
  river(11.5, p.sand, 0.9)
  river(8.5, p.rock, 0.8)

  // estradas com bordas irregulares e sulcos de roda
  const road = (w: number, c: string, a: number, off = 0) => {
    g.globalAlpha = a
    g.strokeStyle = c
    g.lineWidth = w * S
    for (const r of (map as unknown as { roads: { x: number; z: number }[][] }).roads) {
      g.beginPath()
      r.forEach((q, i) => {
        const nx = r[Math.min(i + 1, r.length - 1)]!
        const pv = r[Math.max(0, i - 1)]!
        const dx = nx.x - pv.x
        const dz = nx.z - pv.z
        const l = Math.hypot(dx, dz) || 1
        g[i ? 'lineTo' : 'moveTo'](X(q.x + (-dz / l) * off + Math.sin(i * 1.7) * 0.25), X(q.z + (dx / l) * off + Math.cos(i * 1.3) * 0.25))
      })
      g.stroke()
    }
    g.globalAlpha = 1
  }
  road(7.6, p.dirt, 0.22)
  road(6.2, p.dirt, 0.4)
  road(5, p.dirt, 0.95)
  road(0.55, '#000000', 0.1, 1)
  road(0.55, '#000000', 0.1, -1)
  road(1.1, '#ffffff', 0.05)

  // pátio da base e clareiras dos pontos de interesse
  const patch = (x: number, z: number, r: number, c: string, a: number) => {
    const q = g.createRadialGradient(X(x), X(z), r * S * 0.35, X(x), X(z), r * S)
    q.addColorStop(0, c)
    q.addColorStop(1, `${c}00`)
    g.globalAlpha = a
    g.fillStyle = q
    g.fillRect(X(x - r), X(z - r), r * 2 * S, r * 2 * S)
    g.globalAlpha = 1
  }
  patch(0, 0, 27, p.dirt, 0.72)
  patch(0, 0, 15, p.sand, 0.5)
  for (const q of map.pois) patch(q.x, q.z, q.kind === 'bau' ? 2.6 : 8, p.dirt, 0.75)
  for (const r of map.rocks) patch(r.x, r.z, 2.6, p.dirt, 0.45)
  for (const t of map.trees) if (t.solid) patch(t.x, t.z, 2.4, '#1c2410', 0.38)
  speck(620, 0.07, 0.2, [p.rock, p.rockTop, p.dirt], 0.5, () => {
    const a = rng.range(0, 6.28)
    const r = rng.range(3, 26)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function createTerrain(map: WorldMap, texSize: number, step: number) {
  const n = Math.round((EXT * 2) / step)
  const geo = new THREE.PlaneGeometry(EXT * 2, EXT * 2, n, n)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) pos.setY(i, map.groundHeight(pos.getX(i), pos.getZ(i)))
  geo.computeVertexNormals()
  const tex = paintGround(map, texSize)
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0 })
  const detail = texSize > 1024
  if (detail) mat.defines = { ...mat.defines, EB_DETAIL: 1 }
  const dirt = new THREE.Color(map.def.palette.dirt)
  const sand = new THREE.Color(map.def.palette.sand)
  const rockA = new THREE.Color(map.def.palette.rock)
  const rockB = new THREE.Color(map.def.palette.rockTop)
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: SHARED.uTime, uCloud: SHARED.uCloud, uYard: SHARED.uYard, uEra: SHARED.uEra, uDirt: { value: dirt }, uSand: { value: sand } })
    s.uniforms.uRockA = { value: rockA }
    s.uniforms.uRockB = { value: rockB }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying float vSl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = position; vSl = normal.y;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTp; varying float vSl; uniform vec3 uRockA; uniform vec3 uRockB;
uniform float uTime; uniform float uCloud; uniform float uYard; uniform vec4 uEra; uniform vec3 uDirt; uniform vec3 uSand;
${NOISE}
/* pedras irregulares: x = distância à borda, y = identidade da pedra */
vec2 cobble(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); float h = eH(i + g); vec2 r = g + .5 + (vec2(h, eH(i + g + 9.)) - .5) * .62 - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
  return vec2(sqrt(b) - sqrt(a), id); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
ePx = max(length(dFdx(vTp.xz)), length(dFdy(vTp.xz)));
float dt = eF(vTp.xz*3.1, 3.1)*.6 + eF(vTp.xz*9.7, 9.7)*.4;
float gH = 0.;
float dk = 1. - smoothstep(.05, .2, min(distance(diffuseColor.rgb, uDirt), distance(diffuseColor.rgb, uSand)));
#ifdef EB_DETAIL
{
  // relvado em tufos, terra com pedrinhas e calçamento do pátio
  vec2 q = vTp.xz; float bl = eF(q*vec2(13., 7.) + eN(q*2.)*4., 13.); float cl = eF(q*1.7, 1.7) * .6 + eF(q*4.3, 4.3) * .4;
  float gr = cl*.16 + bl*.05; float gt = .74 + cl*.36 + bl*.2;
  vec2 pc = cobble(q*2.6); float ps = mix(smoothstep(.1, .34, pc.x) * step(.8, pc.y), .13, smoothstep(.25, .6, ePx*2.6));
  float dl = eF(q*2.6, 2.6); float dr = dl*.05 + ps*.03 + eF(q*19., 19.)*.012; float dtn = .8 + dl*.24 + ps*.1;
  float tone = mix(gt, dtn, dk); gH = mix(gr, dr, dk);
  float ed = max(abs(q.x), abs(q.y)) * .55 + length(q) * .45 + (eN(q*.5) - .5) * 5.;
  float yk = 1. - smoothstep(uYard - 1.2, uYard + 1.2, ed);
  if (yk > 0.) { vec2 cb = cobble(q*1.35 + (eN(q*.9)-.5)*.5); float e = eJ(.03, .2, cb.x*.74, .74); float worn = smoothstep(.35, .62, eN(q*.45 + 7.));
    vec3 sc = mix(uRockA, uRockB, .45 + cb.y*.5) * (.72 + cb.y*.42) * mix(.48, 1., e); float w = yk * (1. - worn*.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, sc, w*.86); tone = mix(tone, .9 + dt*.2, w); gH = mix(gH, e*.09 + dt*.015, w); }
  diffuseColor.rgb *= tone;
}
#else
diffuseColor.rgb *= .86 + dt*.28;
#endif
float rk = smoothstep(.93, .74, vSl) * smoothstep(1.2, 4., vTp.y);
rk = max(rk, smoothstep(13., 19., vTp.y + dt*4.));
float cr = eN(vTp.xz*.9 + vTp.y*.6)*.6 + eF(vTp.xz*2.7 + vTp.y*1.9, 2.7)*.4;
diffuseColor.rgb = mix(diffuseColor.rgb, mix(uRockA, uRockB, smoothstep(7., 20., vTp.y + dt*5.)) * (.6 + cr*.75), rk);
gH = mix(gH, cr*.7, rk);
if (uEra.a > .01) { float en = eN(vTp.xz*.16)*.6 + eF(vTp.xz*.9, .9)*.4; float ec = uEra.a * smoothstep(.12, .72, en + uEra.a*.35) * (1. - dk*.35); diffuseColor.rgb = mix(diffuseColor.rgb, uEra.rgb * (.72 + dt*.5), ec); }
diffuseColor.rgb *= 1. - uCloud * eCloud(vTp.xz, uTime);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef EB_DETAIL
normal = eBump(normal, -vViewPosition, gH, eRelief());
#endif`)
  }
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = true
  mesh.renderOrder = -10
  mesh.matrixAutoUpdate = false
  return mesh
}

/** os rios podem cruzar o mapa na diagonal */
const REACH = EXT * 1.45
/** Faixa de água (ou gelo, ou lava) acompanhando o leito do rio. */
export function createRiver(map: WorldMap) {
  const reach = map.def.shape ? REACH : EXT
  const seg = Math.round(reach * 0.804)
  const w = 7
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  map.rivers.forEach((_, n) => {
    const at = pos.length / 3
    for (let i = 0; i <= seg; i++) {
      const u = -reach + (i / seg) * reach * 2
      const q = map.riverPoint(n, u)
      for (const k of [-1, 1]) {
        pos.push(q.x + q.nx * w * k, RIVER_Y, q.z + q.nz * w * k)
        uv.push(u, k)
      }
      if (i < seg) {
        const a = at + i * 2
        idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
      }
    }
  })
  // lagos: discos em anéis, com a borda no mesmo lugar do desenho da água do rio
  for (const l of map.lakes) {
    const at = pos.length / 3
    const N = 40
    const rings = [0, 0.5, 0.8, 1]
    for (const k of rings) for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2
      const r = k * (l.r + 3.4)
      pos.push(l.x + Math.cos(a) * r, RIVER_Y, l.z + Math.sin(a) * r)
      // acima de 1,5 o desenho da água usa a posição no chão, e não o comprimento do rio
      uv.push(0, k + 2)
    }
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) {
      const a = at + k * (N + 1) + i
      const b = a + N + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  const kind = { agua: 0, gelo: 1, lava: 2, areia: 3, lodo: 4, nuvem: 5, vazio: 6 }[map.def.riverKind]
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uCol: { value: new THREE.Color(map.def.palette.water) }, uKind: { value: kind } }]),
    vertexShader: `varying vec2 vUv; varying vec3 vP;
#include <fog_pars_vertex>
void main(){ vUv = uv; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime; uniform vec3 uCol; uniform float uKind; uniform float uNight;
#define uLight mix(vec3(1.), vec3(.3,.36,.5), uNight)
#include <fog_pars_fragment>
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
void main(){
  bool lake = vUv.y > 1.5;
  float edge = lake ? vUv.y - 2. : abs(vUv.y);
  vec2 w = lake ? vec2(vP.x, vP.z/7.) : vUv;
  float sp = (lake ? .25 : 1.) * (uKind < .5 ? 1. : uKind < 1.5 ? 0. : uKind < 3.5 ? .25 : uKind < 4.5 ? .12 : .5);
  vec2 q = vec2(w.x*.35 - uTime*sp*.9, w.y*1.7);
  float a = n2(q*1.6 + n2(q*2.3 + uTime*.2*sp)*1.5);
  float b = n2(vec2(w.x*1.4 - uTime*sp*1.9, w.y*5.));
  vec3 c; float al = 1.;
  if (uKind < .5) {
    c = mix(uCol*.55, uCol*1.35, a);
    float bank = edge + (b - .5)*.09 + (a - .5)*.05;
    c = mix(c, uCol*1.5 + vec3(.05,.12,.1), smoothstep(.55, .9, edge)*.6);
    float foam = smoothstep(.87, .9, bank) * smoothstep(.96, .92, bank);
    float spark = smoothstep(.62, .74, a*b*1.5);
    c += (foam*.45 + spark*.22) * vec3(.85,.95,1.);
    c *= uLight; al = .9 * smoothstep(1., .9, edge);
  } else if (uKind < 1.5) {
    float cr = smoothstep(.03, .0, abs(n2(vP.xz*.55)-.5)) + smoothstep(.02, .0, abs(n2(vP.xz*1.3+9.)-.5))*.6;
    c = mix(uCol, vec3(.92,.98,1.), a*.6 + cr*.6) * uLight; al = .95 * smoothstep(1., .9, edge);
  } else if (uKind > 2.5 && uKind < 3.5) {
    // areia movediça: ondas finas que se fecham em redemoinho
    float rip = sin((vP.x + n2(vP.xz*.25)*7.)*1.9 + w.y*3. - uTime*.5)*.5 + .5;
    c = mix(uCol*.72, uCol*1.18, rip*.55 + a*.45) * uLight; al = .92 * smoothstep(1., .72, edge);
  } else if (uKind > 3.5 && uKind < 4.5) {
    // lodo: manchas de alga e bolhas
    vec2 g = vP.xz*.9; vec2 id = floor(g); float ph = fract(uTime*.35 + h2(id)*9.);
    float bub = step(.72, h2(id+3.)) * smoothstep(.05, .0, abs(length(fract(g)-.5) - ph*.3)) * (1.-ph);
    c = mix(uCol*.32, uCol*.62, a) + uCol*.3*smoothstep(.35,.85,b) + bub*uCol*.9;
    c *= uLight; al = .9 * smoothstep(1., .8, edge);
  } else if (uKind > 4.5 && uKind < 5.5) {
    // vão das nuvens
    float cl = n2(q*.9 + vec2(uTime*.06, 0.)) * .6 + a * .4;
    c = mix(uCol*.5, vec3(.9,.92,.95), smoothstep(.3, .85, cl)) * uLight; al = .97 * smoothstep(1., .82, edge);
  } else if (uKind > 5.5) {
    // rasgo do vazio: fundo negro com veios violeta
    float v = smoothstep(.07, .0, abs(a - .5)) + smoothstep(.05, .0, abs(b - .5))*.35;
    float star = step(.994, h2(floor(vP.xz*9.)));
    c = mix(vec3(.015,.0,.035), uCol*.5, smoothstep(.5,.95,edge)) + uCol*v*1.7 + star*vec3(.7,.5,1.); al = smoothstep(1., .92, edge);
  } else {
    float cr = smoothstep(.35, .75, a);
    c = mix(vec3(.18,.05,.03), uCol*1.7, cr) + vec3(1.,.7,.2)*smoothstep(.7,.95,a)*.9; al = smoothstep(1., .9, edge);
  }
  gl_FragColor = vec4(c, al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`,
  })
  mat.uniforms.uTime = SHARED.uTime
  mat.uniforms.uNight = SHARED.uNight
  const m = new THREE.Mesh(geo, mat)
  m.renderOrder = -9
  m.frustumCulled = false
  return m
}
