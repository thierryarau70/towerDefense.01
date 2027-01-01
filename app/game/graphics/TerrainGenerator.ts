import * as THREE from 'three'
import { makeNoise, Rng } from '../core/math'
import { EXT, type WorldMap } from '../core/WorldMap'
import { makeSkin } from './ground'
import { NOISE, SHARED } from './materials'
import { PIXEL } from './pixel'
import { REACH } from './WaterRenderer'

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
  // neve, cinza e areia clara quase não têm cor: lá o capim seco não pode amarelar o chão
  const sat = (c: THREE.Color) => Math.min(1, ((Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / (Math.max(c.r, c.g, c.b) || 1)) * 2)
  const tint = Math.min(sat(A), sat(B)) ** 2
  // relevo pintado: cristas mais claras e baixadas mais escuras, mesmo onde a malha e a luz não mostram
  const cell = (EXT * 2) / n
  const hs = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hs[j * n + i] = map.groundHeight(i * cell - EXT, j * cell - EXT)
  const H = (i: number, j: number) => hs[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]!
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i / n) * EXT * 2 - EXT
      const z = (j / n) * EXT * 2 - EXT
      const a = noise(x * 0.05, z * 0.05, 3)
      const f = noise(x * 0.036 + 200, z * 0.036 + 200, 2)
      const t = Math.min(1, Math.max(0, (a - 0.3) * 1.7)) * 0.75 + (f > 0.5 ? Math.min(0.5, (f - 0.5) * 3) : 0)
      const crest = H(i, j) - (H(i - 3, j) + H(i + 3, j) + H(i, j - 3) + H(i, j + 3)) / 4
      const v = (0.93 + noise(x * 0.5, z * 0.5) * 0.14) * (1 + Math.max(-0.13, Math.min(0.1, crest * 0.09)))
      // manchas largas de capim seco e de capim viçoso: quebram a repetição sem competir com as unidades
      const dry = Math.max(-1, Math.min(1, (noise(x * 0.017 + 90, z * 0.017 - 40, 2) - 0.5) * 4)) * tint
      const k = (j * n + i) * 4
      img.data[k] = (A.r + (B.r - A.r) * t) * v * (1 + dry * 0.075) * 255
      img.data[k + 1] = (A.g + (B.g - A.g) * t) * v * 255
      img.data[k + 2] = (A.b + (B.b - A.b) * t) * v * (1 - dry * 0.1) * 255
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
  for (const s of [1, -1]) {
    road(0.5, '#000000', 0.13, s)
    road(0.3, '#ffffff', 0.05, s * 1.45)
  }
  road(1, '#ffffff', 0.06)
  // beira da estrada: capim avançando sobre a terra, terra solta na grama e pedrinhas
  const edge = (from: number, to: number) => (): [number, number] => {
    const all = (map as unknown as { roads: { x: number; z: number }[][] }).roads
    const r = all[Math.floor(rng.range(0, all.length))]!
    const i = Math.min(r.length - 2, Math.floor(rng.range(0, r.length - 1)))
    const [a, b] = [r[i]!, r[i + 1]!]
    const k = rng.range(0, 1)
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
    const off = rng.range(from, to) * (rng.range(0, 1) < 0.5 ? 1 : -1)
    return [a.x + (b.x - a.x) * k - ((b.z - a.z) / l) * off, a.z + (b.z - a.z) * k + ((b.x - a.x) / l) * off]
  }
  if ((map as unknown as { roads: unknown[] }).roads.length) {
    speck(2600, 0.2, 0.75, [p.grassA, p.grassB], 0.45, edge(2.3, 3.1))
    speck(1100, 0.15, 0.5, [p.dirt], 0.45, edge(2.7, 4.6))
    speck(900, 0.08, 0.2, [p.rock, p.rockTop], 0.6, edge(1.9, 3.3))
  }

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
  const skin = makeSkin(map, n)
  for (let i = 0; i < pos.count; i++) pos.setY(i, skin.h[i]!)
  geo.computeVertexNormals()
  const tex = paintGround(map, texSize)
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0 })
  const detail = texSize > 1024
  if (detail) mat.defines = { ...mat.defines, EB_DETAIL: 1 }
  if (PIXEL) mat.defines = { ...mat.defines, EB_PIXEL: 1 }
  const dirt = new THREE.Color(map.def.palette.dirt)
  const sand = new THREE.Color(map.def.palette.sand)
  const rockA = new THREE.Color(map.def.palette.rock)
  const rockB = new THREE.Color(map.def.palette.rockTop)
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: SHARED.uTime, uCloud: SHARED.uCloud, uYard: SHARED.uYard, uEra: SHARED.uEra, uDirt: { value: dirt }, uSand: { value: sand }, uGrassA: { value: new THREE.Color(map.def.palette.grassA) }, uGrassB: { value: new THREE.Color(map.def.palette.grassB) } })
    s.uniforms.uRockA = { value: rockA }
    s.uniforms.uRockB = { value: rockB }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying float vSl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = position; vSl = normal.y;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTp; varying float vSl; uniform vec3 uRockA; uniform vec3 uRockB;
uniform float uTime; uniform float uCloud; uniform float uYard; uniform vec4 uEra; uniform vec3 uDirt; uniform vec3 uSand; uniform vec3 uGrassA; uniform vec3 uGrassB;
${NOISE}
/* pedras irregulares: x = distância à borda, y = identidade da pedra */
vec2 cobble(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); float h = eH(i + g); vec2 r = g + .5 + (vec2(h, eH(i + g + 9.)) - .5) * .62 - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
  return vec2(sqrt(b) - sqrt(a), id); }`)
      .replace('#include <map_fragment>', `
#ifdef EB_DETAIL
// contornos pintados ganham dentes miúdos de perto, em vez da borda lisa da textura
vec2 wob = vec2(eN(vTp.xz*.8), eN(vTp.xz*.8 + 31.)) + vec2(eN(vTp.xz*2.9 + 5.), eN(vTp.xz*2.9 + 47.))*.45 - .725;
diffuseColor *= texture2D(map, vMapUv + wob * ${(1.1 / (EXT * 2)).toFixed(6)});
#else
#include <map_fragment>
#endif
ePx = max(length(dFdx(vTp.xz)), length(dFdy(vTp.xz)));
float dt = eF(vTp.xz*3.1, 3.1)*.6 + eF(vTp.xz*9.7, 9.7)*.4;
float gH = 0.;
float dk = 1. - smoothstep(.05, .2, min(distance(diffuseColor.rgb, uDirt), distance(diffuseColor.rgb, uSand)));
#ifdef EB_PIXEL
// terra e mato de mapas escuros são quase da mesma cor: vale de qual dos dois o ponto está mais perto, e não a distância em si
{ float near = min(distance(diffuseColor.rgb, uDirt), distance(diffuseColor.rgb, uSand)); float wild = min(distance(diffuseColor.rgb, uGrassA), distance(diffuseColor.rgb, uGrassB)); dk = 1. - smoothstep(.34, .6, near / max(near + wild, 1e-4)); }
#endif
#ifdef EB_DETAIL
{
  // relvado em tufos, terra com pedrinhas e calçamento do pátio
  vec2 q = vTp.xz; float bl = eF(q*vec2(13., 7.) + eN(q*2.)*4., 13.); float cl = eF(q*1.7, 1.7) * .6 + eF(q*4.3, 4.3) * .4;
  float gr = cl*.16 + bl*.05; float gt = .74 + cl*.36 + bl*.2;
  vec2 pc = cobble(q*2.6); float ps = mix(smoothstep(.1, .34, pc.x) * step(.8, pc.y), .13, smoothstep(.25, .6, ePx*2.6));
  float dl = eF(q*2.6, 2.6); float dr = dl*.05 + ps*.03 + eF(q*19., 19.)*.012; float dtn = .8 + dl*.24 + ps*.1;
  float tone = mix(gt, dtn, dk); gH = mix(gr, dr, dk);
#ifdef EB_PIXEL
  {
    // em vez de degradês: tufos em três tons chapados e lajes gastas no leito da estrada
    float tf = cl * .7 + bl * .3; tone = mix(tf < .4 ? .58 : tf < .58 ? .86 : tf < .72 ? 1.1 : 1.42, dtn, dk);
    vec2 cb = cobble(q*vec2(.95, 1.25) + (eN(q*.7)-.5)*.6); float e = smoothstep(.07, .13, cb.x); float keep = smoothstep(.3, .42, eN(q*.33 + 11.) + dk*.16);
    float lit = .78 + floor(cb.y*3.)*.2; vec3 sc = mix(uDirt, uRockB, .3 + cb.y*.25) * mix(.34, lit * 1.12, e); float rk2 = smoothstep(.75, .95, dk) * keep;
    diffuseColor.rgb = mix(diffuseColor.rgb, sc, rk2); tone = mix(tone, .9 + step(.62, dl)*.16, rk2); gH = mix(gH, e*.1, rk2);
  }
#endif
  float ed = max(abs(q.x), abs(q.y)) * .55 + length(q) * .45 + (eN(q*.5) - .5) * 5.;
  float yk = 1. - smoothstep(uYard - 1.2, uYard + 1.2, ed);
  float sk = (1. - smoothstep(uYard, uYard + 3.4, ed)) * (1. - dk); diffuseColor.rgb = mix(diffuseColor.rgb, uDirt * (.82 + cl*.3), sk*.4);
  if (yk > 0.) { vec2 cb = cobble(q*1.35 + (eN(q*.9)-.5)*.5); float e = eJ(.03, .2, cb.x*.74, .74); float worn = smoothstep(.35, .62, eN(q*.45 + 7.));
    vec3 sc = mix(uRockA, uRockB, .45 + cb.y*.5) * (.72 + cb.y*.42) * mix(.48, 1., e); float w = yk * (1. - worn*.45);
#ifdef EB_PIXEL
    sc = mix(uRockA, uRockB, .2 + floor(cb.y*3.)*.3) * vec3(.9, .86, 1.12) * mix(.3, 1.08, smoothstep(.07, .13, cb.x*.74)); w = yk * (1. - worn*.25);
#endif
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
