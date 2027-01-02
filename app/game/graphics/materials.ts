import * as THREE from 'three'
import { foliageAtlas } from './foliage'
import { PIXEL } from './pixel'

/** Uniformes compartilhados por todos os materiais do jogo. */
export const SHARED = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uNight: { value: 0 },
  uHero: { value: new THREE.Vector3() },
  uOcc: { value: 1 },
  /** raio do recorte de folhagem em volta do alvo da câmera */
  uOccR: { value: 1 },
  uRim: { value: new THREE.Color(0.3, 0.36, 0.42) },
  /** intensidade das sombras de nuvens */
  uCloud: { value: 0.16 },
  /** alcance do calçamento de pedra em volta do castelo, em metros */
  uYard: { value: 11 },
  /** cobertura da era sobre chão e folhagem: cor e quanto cobre */
  uEra: { value: new THREE.Vector4(1, 1, 1, 0) },
  /** direção de onde vem a luz principal e a cor dela, para o que deixa luz passar */
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunC: { value: new THREE.Color(1, 1, 1) },
  uLeaf: { value: null as THREE.Texture | null },
  /** câmera afastada, de 0 a 1: personagens ganham luz própria e a tela, nitidez */
  uFar: { value: 0 },
  /** aumento visual dos personagens com a câmera afastada; alcance e colisão não mudam */
  uBig: { value: 1 },
}

/** Superfícies com textura procedural (o terceiro componente de `aSurf`). */
export const SURF = { liso: 0, pedra: 1, madeira: 2, pano: 3, telha: 4, palha: 5, folha: 6, rocha: 7, couro: 8, metal: 9, malha: 10, casca: 11, pele: 12, erva: 13, folhagem: 14, agulha: 15, fogo: 16 } as const

/** Ruídos e superfícies usados por modelos e pelo terreno. */
export const NOISE = /* glsl */`
float eH(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float eN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(eH(i), eH(i+vec2(1,0)), f.x), mix(eH(i+vec2(0,1)), eH(i+vec2(1,1)), f.x), f.y); }
/* metros cobertos por um pixel: cada detalhe só some quando já não cabe na tela, e não a uma distância fixa */
float ePx = 0.;
float eF(vec2 p, float f){ float k = smoothstep(.5, 1.25, ePx * f); return k >= 1. ? .5 : mix(eN(p), .5, k); }
/* junta entre peças: alarga até um pixel e clareia na mesma medida, sem serrilhar */
float eJ(float a, float b, float d, float cell){ return mix(smoothstep(a, b + ePx * .5, d), .85, clamp(ePx / cell * 2.6, 0., .75)); }
/* o relevo é calculado em blocos de 2x2 pixels: de longe viraria pontilhado, e a cor já dá conta */
float eRelief(){ return mix(1., .15, smoothstep(.02, .07, ePx)); }
vec3 eBump(vec3 N, vec3 vp, float h, float k){
  vec3 dx = dFdx(vp), dy = dFdy(vp);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * N - k * g);
}
float eCloud(vec2 p, float t){ return smoothstep(.42, .72, eN(p*.021 + t*vec2(.012,.006)) * .7 + eN(p*.055 + t*vec2(.02,.004)) * .3); }
`

const SURF_FN = /* glsl */`
/* devolve a altura em metros; tone multiplica a cor */
float eSurf(float s, vec2 uv, out float tone){
  if (s < .5) { float f = eF(uv*13., 13.); tone = .94 + .12*f; return f*.006; }
  if (s < 1.5) {
    uv += (eF(uv*2.3, 2.3) - .5) * .07;
    float rh = .36; float r = floor(uv.y/rh);
    float bw = .62 + eH(vec2(r, 3.)) * .3; float ux = uv.x + eH(vec2(r, 7.)) * bw; float c = floor(ux/bw);
    vec2 f = vec2(fract(ux/bw)*bw, fract(uv.y/rh)*rh);
    float d = min(min(f.x, bw-f.x), min(f.y, rh-f.y));
    float e = eJ(.004, .05, d, .36);
    float g = eF(uv*9., 9.)*.6 + eF(uv*23., 23.)*.4;
    tone = mix(.5, .84 + eH(vec2(c, r))*.3, e) * (.86 + .26*g);
    return e*.045 + g*.016 + eH(vec2(r, c))*.012*e;
  }
  if (s < 2.5) {
    float w = .27; float c = floor(uv.x/w); float f = fract(uv.x/w)*w; float d = min(f, w-f);
    float e = eJ(.002, .02, d, .27);
    float g = eF(vec2(uv.x*34. + eN(uv*vec2(4.,1.3))*5., uv.y*2.2 + c*9.), 34.);
    float k = eF(vec2(uv.x*9., uv.y*.9 + c*5.), 9.);
    tone = mix(.48, .8 + eH(vec2(c, 2.))*.22, e) * (.78 + .32*g) * (.9 + .2*k);
    return e*.02 + g*.009;
  }
  if (s < 3.5) {
    float f = sin(uv.x*70.)*sin(uv.y*70.)*(1.-smoothstep(.08,.3,fwidth(uv.x*70.)+fwidth(uv.y*70.))); float g = eF(uv*vec2(7., 2.), 7.);
    tone = .9 + g*.18 + f*.03; return g*.03 + f*.0012;
  }
  if (s < 4.5) {
    float rh = .3, bw = .26; float r = floor(uv.y/rh); float ux = uv.x + mod(r, 2.)*bw*.5; float c = floor(ux/bw);
    vec2 f = vec2(fract(ux/bw) - .5, fract(uv.y/rh));
    float lip = f.y - f.x*f.x*.9;
    float e = eJ(-.02, .1, lip, .3) * smoothstep(.5, .42, abs(f.x));
    tone = (.72 + eH(vec2(c, r))*.42) * mix(.5, 1., e) * (.86 + .24*(1.-f.y)) * (.92 + .14*eF(uv*18., 18.));
    return e*.028 + (1.-f.y)*.034;
  }
  if (s < 5.5) {
    float g = eF(vec2(uv.x*46., uv.y*4.5), 46.); float b = fract(uv.y/.55 + eN(uv*vec2(3.,.5))*.35);
    tone = (.68 + g*.5) * (.76 + .3*b); return g*.022 + b*.05;
  }
  if (s < 6.5) {
    float a = eF(uv*6.5, 6.5), b = eF(uv*17. + 7., 17.); float g = a*.55 + b*.45;
    tone = .56 + g*.86; return g*.16;
  }
  if (s < 7.5) {
    float a = eF(uv*1.7, 1.7), b = eF(uv*5.3 + 3., 5.3), c = eF(uv*15., 15.);
    float k = smoothstep(.09, .0, abs(eN(uv*1.25 + b*.5) - .5));
    tone = (.72 + a*.26 + b*.2 + c*.14) * (1. - k*.42); return a*.12 + b*.06 + c*.02 - k*.05;
  }
  if (s < 8.5) {
    float g = eF(uv*21., 21.)*.6 + eF(uv*47., 47.)*.4; tone = .84 + g*.28; return g*.007;
  }
  if (s < 9.5) {
    float g = eF(uv*38., 38.); float a = eF(uv*9., 9.); float c = smoothstep(.62, .8, eF(uv*vec2(5., 21.) + 9., 21.));
    tone = .86 + g*.05 + a*.16 - c*.1; return a*.004 + g*.0006;
  }
  if (s < 10.5) {
    vec2 q = uv*vec2(26., 30.); q.x += mod(floor(q.y), 2.)*.5; vec2 f = fract(q) - .5;
    float d = abs(length(f) - .3); float e = mix(smoothstep(.2, .05, d), .45, smoothstep(.25, .7, ePx*28.));
    tone = .55 + e*.62; return e*.006;
  }
  if (s < 11.5) {
    float g = eF(vec2(uv.x*15. + eF(uv*3., 3.)*2., uv.y*2.6), 15.); tone = .6 + g*.62; return g*.05;
  }
  float g = eF(uv*26., 26.); float a = eF(uv*6., 6.); tone = .92 + g*.05 + a*.1; return g*.0008;
}
`

/**
 * Passada dos bípedes. O pé no chão anda para trás na mesma velocidade em que o corpo avança, por isso não desliza.
 * `pace` ajusta a fase que vem da simulação: abaixo de 1 dá passadas mais longas e menos passos por segundo;
 * `reach` é meia passada por fração de apoio, em unidades do modelo. Os dois andam juntos: mudou um, `passada.test.ts` cobra o outro;
 * `walk` e `run` são a fração do ciclo com o pé no chão.
 */
export const GAIT = { pace: 0.8, reach: 1.84, ease: 0.33, walk: 0.5, run: 0.24 }
const f = (v: number) => v.toFixed(4)

const VERT_PARS = /* glsl */`
attribute vec4 aBone;
attribute vec3 aPivot2;
attribute vec2 aMat;
attribute vec3 aSurf;
varying vec3 vSurf;
uniform float uTime;
uniform float uWind;
uniform float uBig;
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
/* golpe em quatro tempos: preparo que desacelera, descida que acelera, passagem do ponto e volta à guarda. O acerto cai em q = .5 */
float ebCurve(float q, float peak, float hit){
  if (q < .36) { float t = 1. - q / .36; return peak * (1. - t*t); }
  if (q < .54) { float t = (q - .36) / .18; return mix(peak, hit * 1.1, t*t*(1.6 - .6*t)); }
  if (q < .7) return mix(hit * 1.1, hit, (q - .54) / .16);
  return hit * (1. - smoothstep(.7, 1., q));
}
/* perna de dois segmentos: dado o tornozelo em relação ao quadril, devolve o giro da coxa e a dobra do joelho */
vec2 ebLeg(vec2 t, float l1, float l2){
  float d = clamp(length(t), .2, (l1 + l2) * .999);
  float k = 3.14159 - acos(clamp((l1*l1 + l2*l2 - d*d) / (2.*l1*l2), -1., 1.));
  return vec2(-atan(t.x, -t.y) - acos(clamp((l1*l1 + d*d - l2*l2) / (2.*l1*d), -1., 1.)), k);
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
    else {
      /* chama: um plano que encara a câmera, erguido mesmo quando vista de cima. aPivot2 traz a meia largura e a altura */
      mat4 mw = modelMatrix;
#ifdef USE_INSTANCING
      mw = modelMatrix * instanceMatrix;
#endif
      vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vec3 wu = normalize(vec3(0., 1., 0.) + cu * .7) * length(mw[0].xyz);
      mat3 im = transpose(mat3(mw)) / dot(mw[0].xyz, mw[0].xyz);
      float h = aSurf.y; float ph = pv.x * 7. + pv.z * 5.;
      float lean = (sin(uTime*3.1 + ph) * .1 + sin(uTime*7.3 + ph*2.) * .05) * h * uWind;
      p = pv + im * (cr * length(mw[0].xyz)) * (aSurf.x + lean) * aPivot2.x + im * wu * (h - .1) * aPivot2.y;
      n = im * normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
    }
    return;
  }
#if defined(EB_ANIM) && !defined(EB_STATIC)
  float ph = iAnim.x, dead = max(0., -iAnim.y), q = 1. - iAnim.z;
  /* quem cai correndo traz em iAnim.z negativo o quanto andava: a passada se desfaz na queda, sem salto */
  float mv = iAnim.z < 0. ? -iAnim.z * (1. - smoothstep(0., .5, dead)) : max(0., iAnim.y);
  /* parte inteira: estilo da arma; fração: qual dos três golpes */
  float st = floor(iAnim.w + .01), s4 = fract(iAnim.w + .0005) * 4., vr = floor(s4);
  /* o que sobra da fração identifica o boneco. A espera usa isto, nunca a fase do passo: a fase dispara ao arrancar e parar, e a pose tremeria junto */
  float own = fract(s4) * 7.854;
  float on = step(.0001, iAnim.z);
  float env = on * smoothstep(0., .14, q) * (1. - smoothstep(.72, 1., q));
  /* a fração do osso marca os bípedes: só eles têm pé plantado */
  float two = step(.1, fract(aBone.w));
  ph *= mix(1., ${f(GAIT.pace)}, two);
  float run = smoothstep(.55, 1., mv), rest = 1. - mv;
  float sw = sin(ph) * mv, cw = cos(ph) * mv;
  if (id > 8.5 && id < 9.5) { ebRotX(p, n, pv, ph * .9); return; }
  if (id > 9.5 && id < 10.5) { ebRotX(p, n, pv, on * ebCurve(q, .25, -1.75)); return; }
  if (id > 10.5 && id < 11.5) { p.z += on * ebCurve(q, -.8, .9); return; }
  if (id > 6.5 && id < 8.5) {
    float sd = id < 7.5 ? 1. : -1.; float d = abs(p.x - pv.x);
    float fl = sin(uTime*5.2 + ph*.3 - d*.45);
    ebRotZ(p, n, pv, sd * (fl * .55 + .18)); p.y += sin(uTime*5.2) * -.12; return;
  }
  if (id > 11.5 && id < 12.5) { float d = length(p.xz - pv.xz); ebRotY(p, n, pv, sin(uTime*1.8 - d*.5) * .1 * (1. + d*.25)); return; }
  float melee = st < .5 || (st > 2.5 && st < 4.5) ? 1. : 0.;
  float hitK = on * ebCurve(q, -.35, 1.) * melee;
  float breath = sin(uTime*1.7 + own) * (1. - .7*mv), shift = clamp(sin(uTime*.4 + own*1.7) * 1.6, -1., 1.);
  /* o peso descansa em uma perna por alguns segundos e passa para a outra */
  shift *= (1.5 - .5*shift*shift) * rest;
  /* ajeitar a arma ou o escudo, de vez em quando, cada um na sua hora */
  vec2 fid = smoothstep(vec2(.88), vec2(1.), vec2(sin(uTime*.33 + own*2.9), sin(uTime*.27 + own*4.1))) * rest * (1. - env);
  /* sobe e desce duas vezes por passada: caminhando é mais alto na passagem, correndo é mais alto no salto */
  float fly = smoothstep(.05, .7, mv), tap = max(0., iFx.x - .3) / .7;
  /* o susto entra em rampa e passa; antes saltava em um quadro */
  tap = tap * (1. - tap) * 4.;
  float bob = cos(ph*2.) * mv * mix(.03, -.05, run) - .02*run;
  vec2 pel = vec2(0.);
  if (two > .5) {
    /* andando: mais baixo logo após o apoio, mais alto depois da passagem. Correndo: mais baixo no meio do apoio */
    bob = mix(cos(ph*2. - .8) * .022, cos(ph*2. - ${f(GAIT.run * Math.PI * 2)}) * .036, fly) * mv;
    float guard = st > 4.5 ? env : 0.;
    pel = vec2(-cw*.022 + shift*.028, bob - .02*rest - mix(.055, .068, run) * smoothstep(0., .5, mv) - max(0., hitK)*rest*.075 - env*.03 - guard*.05 - tap*.03) * (1. - dead);
  }
  bool leg = (id > 3.5 && id < 5.5) || (id > 13.5 && id < 15.5);
  if (leg) {
    bool shin = id > 13.5;
    float sd = (id < 4.5 || (shin && id < 14.5)) ? 1. : -1.;
    vec3 hip = shin ? aPivot2 : pv;
    if (two > .5) {
      vec3 kn = shin ? pv : aPivot2;
      /* pé: no apoio anda para trás em linha reta; no ar volta em arco. Túnica encurta a passada */
      float gt = hip.z > .03 ? .4 : 1., lv = smoothstep(0., .4, mv) * gt;
      float du = mix(${f(GAIT.walk)}, ${f(GAIT.run)}, fly), half_ = ${f(GAIT.reach)} * du * mv / (${f(GAIT.ease)} + ${f(1 - GAIT.ease)}*mv) * smoothstep(0., .45, mv) * gt;
#ifdef USE_INSTANCING
      /* gigante dá menos passos por metro: a fase já vem dividida pela raiz da escala */
      float big = length(instanceMatrix[0].xyz);
      half_ /= sqrt(max(.64, big)) * mix(uBig, 1., smoothstep(1.5, 2.4, big));
#endif
      float t = fract((ph - 1.5708 + (sd < 0. ? 3.14159 : 0.)) / 6.28319);
      float fz, fy, fp;
      if (t < du) { float s = t / du, heel = smoothstep(.55, 1., s); fz = mix(half_, -half_, s); fy = heel*.075*lv; fp = heel*.6*lv - (1. - smoothstep(0., .22, s)) * .22 * lv * (1. - run); }
      else { float s = (t - du) / (1. - du); fz = mix(-half_, half_, s*s*(3. - 2.*s)) - half_ * .7 * (1. - du) / du * s*(1. - s)*(1. - 2.*s); fy = (.075*(1. - s)*(1. - s) + sin(3.14159*pow(s, .8)) * mix(.09, .2, run)) * lv; fp = (.6*(1. - s) + sin(3.14159*s)*.5*run - .22*s*(1. - run)) * lv; }
      /* parado: um pé um pouco à frente, e o que está sem peso relaxa com o calcanhar leve */
      float loose = max(0., -shift*sd);
      fz += (sd*.04 + loose*.045) * rest; fy += loose*.014*rest; fp += loose*.13*rest;
      /* golpe e guarda: abre a base. O corpo avança no golpe, então o pé de trás recua o mesmo tanto e fica plantado */
      fz += ((sd > 0. ? .14 : -.3) * max(0., hitK) + sd*.07*env + (st > 4.5 ? sd*.1*env : 0.)) * rest * gt;
      vec2 j = ebLeg(vec2(fz, .09 + fy - hip.y - pel.y), hip.y - kn.y, kn.y - .09);
      j = mix(j, vec2(-.5 - sd*.12, 1.1 + sd*.2), dead);
      if (shin) {
        ebRotX(p, n, vec3(kn.x, .09, kn.z), (fp - j.x - j.y) * (1. - dead) * (1. - smoothstep(.07, .17, p.y)));
        ebRotX(p, n, kn, j.y);
      }
      ebRotX(p, n, hip, j.x);
      ebRotZ(p, n, hip, (sd*.045*rest - pel.x) / .83);
      p.xy += pel;
      return;
    }
    /* bípedes avançam a perna no golpe e flexionam o joelho; montarias só andam */
    float bi = 1. - step(.2, abs(hip.z));
    float gait = abs(hip.z) > .03 && bi > .5 ? .5 : 1.;
    float step1 = hitK * bi * rest * gait;
    float dip = max(0., step1) * .3 + dead * .9 + env * .12 * bi;
    float a = -sin(ph)*sd * mv * gait * mix(.62, .82, run) - .1*mv - dip*.55 - step1 * (sd > 0. ? .42 : -.34);
    if (shin) {
      float c = max(0., cos(ph + .35) * sd);
      ebRotX(p, n, pv, c*sqrt(c) * mv * gait * mix(.85, 1.6, run) + .16*mv + .05 + dip*1.15 + max(0., step1) * (sd > 0. ? .5 : .1));
    }
    ebRotX(p, n, hip, a);
    ebRotZ(p, n, hip, sd * .035 * rest * bi);
    p.y += bob - max(0., step1) * .06;
    p.x += (-cw * .025 + shift * .012) * bi;
    return;
  }
  bool held = id > 17.5 && id < 19.5;
  bool armL = (id > 1.5 && id < 2.5) || (id > 15.5 && id < 16.5) || (id > 17.5 && id < 18.5);
  bool armR = (id > 2.5 && id < 3.5) || (id > 16.5 && id < 17.5) || (id > 18.5 && id < 19.5);
  if (armL || armR) {
    bool fore = id > 15.5;
    vec3 sh = fore ? aPivot2 : pv;
    float sd = armL ? 1. : -1.;
    /* o antebraço chega um pouco depois do braço */
    float a = sin(ph) * sd * mv * (two > .5 ? mix(.34, .5, run) * (armR ? .75 : 1.) : mix(.42, .75, run)) - (armL ? .14 : .2) * rest + breath * .025;
    float el = -.5*rest - (.5 + .6*run + mix(.3, .2, two)*sin(ph - .55) * -sd) * mv - breath * .03;
    float az = sd * (.09 + .05*run + breath*.012), ay = 0.;
    if (two > .5) {
      /* braços soltos seguem o peso do corpo; de vez em quando a mão ajeita o que segura */
      float fg = armL ? fid.y : fid.x;
      a += shift*.035 - fg*.08; el -= fg*.2 + shift*sd*.03; ay = -sd * fg * .08;
    }
    /* armas longas: as duas mãos no cabo */
    if (st > 3.5 && st < 4.5 && abs(sh.x) < .52) { a = mix(a, armR ? -.6 : -1.05, .9); el = mix(el, armR ? -.8 : -.75, .9); ay = armR ? .5 : -.66; az = 0.; }
    if (on > .5) {
      float ta = a, te = el, ty = 0., tz = az;
      if (st < .5) {
        if (armR) {
          if (vr < .5) { ta = ebCurve(q, -2.75, -.5); te = ebCurve(q, -1.25, -.12) - .08; tz = ebCurve(q, -.25, .22); }
          else if (vr < 1.5) { ta = -1.32; te = ebCurve(q, -1.25, -.1) - .08; ty = ebCurve(q, -1.35, 1.); }
          else { ta = -1.15 + ebCurve(q, .25, -.3); te = ebCurve(q, -1.5, -.1) - .08; ty = ebCurve(q, 1.05, -1.1); }
        } else { ta = -.6 + ebCurve(q, -.35, .35); te = -.95; ty = .15; }
      } else if (st < 1.5) {
        float pull = smoothstep(.04, .42, q) * (1. - smoothstep(.49, .54, q)), kick = smoothstep(.49, .54, q) * (1. - smoothstep(.56, .85, q));
        if (armL) { ta = -1.52 + kick*.12; te = -.05; ty = .5; }
        else { ta = -1.4 + kick*.35; te = -.35 - 1.45*pull; ty = .5 - .62*pull; tz = -.1 - .5*pull; }
      } else if (st < 2.5) {
        /* o cajado sobe ao lado da cabeça, não através do chapéu */
        if (armR) { ta = ebCurve(q, -1.95, -1.35); te = ebCurve(q, -.55, -.12) - .1; tz = ebCurve(q, -.5, -.06); }
        else { ta = ebCurve(q, -1.1, -1.5); te = ebCurve(q, -1.3, -.15) - .1; tz = .1 + ebCurve(q, .5, .1); }
      } else if (st < 3.5) {
        if (armR) { ta = ebCurve(q, .5, -1.3); te = ebCurve(q, -1.7, -.08); } else { ta = -.75 + ebCurve(q, .15, -.55); te = -.75 + ebCurve(q, -.2, .5); }
      } else if (st < 4.5) {
        if (vr < 1.5) { ta = ebCurve(q, -2.85, -.45) - (armL ? .2 : 0.); te = ebCurve(q, -1., -.2); }
        else { ta = -1.25 - (armL ? .12 : 0.); te = ebCurve(q, -.9, -.25); ty = ebCurve(q, -1.1, .95); }
        ty -= sd*.52; tz = -sd*.38*cos(ta + te*.5);
      } else { ta = armL ? -1.45 : .35; te = armL ? -.75 : -1.2; ty = armL ? -.35 : 0.; }
      a = mix(a, ta, env); el = mix(el, te, env); ay = mix(ay, ty, env); az = mix(az, tz, env);
    }
    /* caindo: os braços se soltam */
    a = mix(a, -2.1 - sd*.35, dead); el = mix(el, -.35, dead); az += sd * .7 * dead;
    if (held) {
      /* punho: elevação que a arma deve ter no golpe (0 = deitada para a frente); escudo e arco ficam em pé */
      float t;
      if (armL) t = (a + el) * .3 * (1. - env);
      else {
        float e0 = st > 1.5 && st < 3.5 ? 1.3 : .95, e1 = e0;
        if (st < .5 || (st > 3.5 && st < 4.5)) e1 = vr < .5 || (st > 3.5 && vr < 1.5) ? e0 + ebCurve(q, 1.7, -1.1) : .08 + (e0 - .08) * smoothstep(.72, 1., q);
        else if (st < 2.5) e1 = e0 + ebCurve(q, .55, -.7);
        else e1 = .06;
        t = mix(.45 - e0, a + el, .3 * (1. - env));
        t = mix(t, .45 - e1, env);
      }
      t = mix(t, a + el, dead);
      ebRotX(p, n, vec3(pv.x, pv.y + (pv.y - sh.y) * 1.074, pv.z), t - a - el);
      /* parada, a lâmina abre para fora e não cobre o rosto */
      if (armR && st < 3.5) ebRotZ(p, n, vec3(pv.x, pv.y + (pv.y - sh.y) * 1.074, pv.z), (st < 1.5 ? .3 : .14) * (1. - env) * (1. - dead));
    }
    if (fore) ebRotX(p, n, pv, el);
    ebRotX(p, n, sh, a);
    ebRotY(p, n, sh, ay);
    ebRotZ(p, n, sh, az);
  }
  float up = 1.;
  if (id < .5) up = pv.y > .1 ? smoothstep(pv.y - .12, pv.y + .42, p.y) : 0.;
  /* cabeça de montaria e de dragão fica presa ao corpo, que não se inclina */
  float bp = id > .5 && id < 1.5 ? 1. - step(.2, abs(pv.z)) : 1.;
  up *= bp;
  float lean = two > .5 ? .07*mv + .11*run : .1*mv + .16*run, flinch = tap * mix(.2, .12, two);
  /* o peito enche ao respirar */
  if (two > .5 && id < .5) p.xz *= 1. + vec2(.014, .04) * breath * (1. - smoothstep(.0, .2, abs(p.y - 1.34))) * (1. - dead);
  float twist = sin(ph) * mv * mix(.17, .13, two) + shift * .035, pitch = lean + breath*.014 - flinch;
  if (on > .5) {
    if (melee > .5) { float wide = vr > .5 ? (vr < 1.5 ? 1.25 : (st < .5 ? -1.05 : 1.2)) : 1.; twist += ebCurve(q, -.62, .55) * wide; pitch += ebCurve(q, -.16, .3); }
    else if (st < 1.5) { twist -= .5*env; pitch -= .05*env; }
    else if (st < 2.5) pitch += ebCurve(q, -.2, .24);
    /* lança empurra o corpo inteiro; o escudo só fecha a guarda */
    else pitch += (st < 4.5 ? .42 : .2)*env;
  }
  /* saia, manto e tabardo: a coxa da frente empurra o pano, o resto fica para trás e balança */
  if (id > 12.5 && id < 13.5) {
    float d = clamp((pv.y + .04 - p.y) / .6, 0., 1.5), dd = d * d / (1. + .6 * d * d * step(.8, d)), fr = smoothstep(-.06, .1, p.z), side = smoothstep(-.1, .1, p.x);
    float legF = mix(-sin(ph), sin(ph), side) * mv;
    p.z += dd * (max(0., legF) * .15 * fr + min(0., legF) * .13 * (1. - fr) - (.03*mv + .07*run) * (1. - fr * .5));
    p.x += dd * (sin(uTime*1.7 + own + p.z*3.) * .012 * uWind + cw * .03 - twist * .07);
    p.z += dd * sin(uTime*2.3 + own + p.x*7.) * .012 * uWind;
    p.y += dd * (.012 + max(0., legF) * .05 * fr) * mv + dd * max(0., hitK) * .03;
  }
  if (id > 5.5 && id < 6.5) { float d = clamp((pv.y - p.y) / 1.1, 0., 1.4);
    /* ondas que descem pela capa */
    float wv = d * 7. - uTime * (2.6 + 4.2*mv) + p.x * 3.5 + ph * .2; p.z += sin(wv) * d * (.022 + .05*mv) * uWind; n = normalize(n + vec3(0., cos(wv) * d * (.1 + .22*mv) * uWind, 0.)); ebRotX(p, n, pv, (.1 + .26*mv + .26*run + max(0., hitK)*.35 + sin(uTime*3.4 + ph*.5 + p.x*2.) * (.05 + .08*mv) - bob*2.) * (.4 + .55*d) - lean*.6); ebRotY(p, n, pv, (-twist*.55 + sin(ph - .8)*.1*mv) * d); }
  if (id > .5 && id < 1.5) {
    /* penacho, ponta do chapéu e barba seguem com atraso */
    float bk = max(0., pv.z - .15 - p.z) * bp, be = max(0., pv.y - .03 - p.y) * step(.0, p.z - pv.z) * bp;
    p.x += (sin(uTime*2.9 + own) * .1 * uWind - twist * .7) * bk + sin(uTime*2.1 + own) * .07 * uWind * be;
    p.y += (bob * 2.4 + sin(uTime*3.7 + own) * .07 * uWind + .22 * run) * bk;
    p.z -= (.12*mv + .3*run) * be;
    /* a cabeça olha em volta parada e se mantém na linha do horizonte correndo */
    ebRotY(p, n, pv, -twist*.7*bp + sin(uTime*.47 + own*2.3) * sin(uTime*.21 + own) * mix(.22, .34, bp) * rest * (1. - env));
    ebRotX(p, n, pv, (-lean*.75 - flinch*.8 - .5*dead)*bp + breath*.02 + bob*.9);
  }
  if (id < 19.5) {
    vec3 hp = vec3(0., .92, 0.);
    ebRotY(p, n, vec3(0.), twist * up - sin(ph)*mv*.07*(1. - up) * step(.1, pv.y) * bp);
    ebRotX(p, n, hp, pitch * up);
    /* o tronco compensa a perna que carrega o peso */
    ebRotZ(p, n, hp, (cw*.045 + shift*mix(-.03, .035, two)) * up);
  }
  if (two > .5) { p.xy += pel * step(.1, pv.y); p.y += breath * .007 * up; return; }
  p.x += (-cw*.025 + shift*.012) * step(.1, pv.y) * bp;
  p.y += bob - max(0., hitK) * rest * .06 * step(.1, pv.y) * bp + breath * .007 * up;
#endif
}
`

const fragPars = () => /* glsl */`
varying vec2 vMat;
varying vec3 vWorldP;
uniform float uNight;
uniform vec3 uHero;
uniform float uOcc;
uniform float uOccR;
uniform vec3 uRim;
uniform float uCloud;
uniform float uFar;
uniform float uTime;
uniform vec4 uEra;
uniform vec3 uSun;
uniform vec3 uSunC;
uniform sampler2D uLeaf;
varying vec3 vSurf;
#ifdef EB_ANIM
varying vec4 vFx;
#endif
${NOISE}
${SURF_FN}
float ebDither(vec2 c){ ${PIXEL ? 'return mod(floor(c.x) + floor(c.y), 2.) < 1. ? .3 : .7;' : ''} return fract(52.9829189 * fract(dot(floor(c), vec2(.06711056, .00583715)))); }
/* o que não é sólido: recorte da folha e forma da chama. x = cobertura, y = tom da folha ou miolo da chama */
vec2 eCut(vec3 s){
  if (s.z < 13.5) return vec2(1.);
  if (s.z < 15.5) {
    vec2 uv = vec2((clamp(s.x, .002, .998) + (s.z > 14.5 ? 1. : 0.)) * .5, s.y);
    vec2 t = texture2D(uLeaf, uv).rg;
    /* ao encolher, a máscara média cai e a copa ficaria rala: a compensação mantém o volume de longe */
    float lod = max(0., log2(max(length(dFdx(s.xy)), length(dFdy(s.xy))) * 256.));
    return vec2(smoothstep(.34, .62, t.y * (1. + lod * (s.z > 14.5 ? .2 : .3))), t.x);
  }
  float ph = fract(s.z) * 40.; float x = s.x, y = s.y;
  float a = eN(vec2(x*1.7 + ph, y*2.3 - uTime*2.7)), b = eN(vec2(x*4.3 - ph, y*4.6 - uTime*4.9));
  x += (a - .5) * (.25 + y) * .95;
  float w = .74 * pow(max(0., 1. - y), .72) * smoothstep(-.06, .2, y + .04);
  float f = 1. - abs(x) / max(.001, w) - (b - .35) * (.25 + y*1.15);
  return vec2(smoothstep(.0, .16, f), smoothstep(.15, .85, f - y*.35));
}
`

/* quem já é enorme, como os chefes, não cresce mais */
const BIG = '#if defined(EB_ANIM) && !defined(EB_STATIC) && defined(USE_INSTANCING)\ntransformed *= mix(uBig, 1., smoothstep(1.5, 2.4, length(instanceMatrix[0].xyz)));\n#endif\n'

interface PatchOpts { soft?: boolean; anim?: boolean; occlude?: boolean; depth?: boolean; fixed?: boolean; detail?: boolean; mark?: boolean }

function patch(m: THREE.Material, { anim = false, occlude = false, depth = false, fixed = false, detail = false, soft = false, mark = false }: PatchOpts) {
  m.defines = { ...(m.defines ?? {}) }
  // transparência pela cobertura das amostras: bordas e sumiços lisos, sem ordenar nada
  if (soft) {
    m.defines.EB_SOFT = 1
    m.alphaToCoverage = true
  }
  if (anim) m.defines.EB_ANIM = 1
  // construções compartilham os lotes animados, mas o corpo delas nunca se mexe
  if (fixed) m.defines.EB_STATIC = 1
  if (detail) m.defines.EB_DETAIL = 1
  if (occlude) m.defines.EB_OCCLUDE = 1
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SHARED)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', depth
        ? '#include <begin_vertex>\nvec3 ebN = vec3(0.,1.,0.);\nebPose(transformed, ebN);\nvMat = aMat;\nvSurf = aSurf;\n#ifdef EB_ANIM\nvFx = iFx;\n#endif\n' + BIG
        : '#include <begin_vertex>\ntransformed = ebP;\n' + BIG)
    if (!depth) {
      s.vertexShader = s.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 ebP = position;
ebPose(ebP, objectNormal);
vMat = aMat;
vSurf = aSurf;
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${fragPars()}`)
    const cut = /* glsl */`
vec2 ebC = eCut(vSurf); float ebA = ebC.x;
#ifdef EB_ANIM
ebA *= 1. - clamp(vFx.z, 0., 1.);
#endif`
    const done = /* glsl */`
#ifdef EB_SOFT
/* o pontilhado só preenche o intervalo entre um degrau de cobertura e o seguinte */
if (ebA < .999) { ebA += (ebDither(gl_FragCoord.xy) - .5) * .24; if (ebA < .1) discard; }
diffuseColor.a = clamp(ebA, 0., 1.);
#else
if (ebA < .999 && ebA <= (vSurf.z > 13.5 ? .5 + (ebDither(gl_FragCoord.xy) - .5) * .5 : ebDither(gl_FragCoord.xy))) discard;
#endif`
    if (depth) {
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${cut}\nif (vSurf.z > 15.5 || ebA < .5 + (ebDither(gl_FragCoord.xy) - .5) * .6) discard;`)
      return
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${cut}
#ifdef EB_OCCLUDE
if (uOcc > .5) {
  vec3 ab = uHero - cameraPosition; vec3 ap = vWorldP - cameraPosition;
  float t = dot(ap, ab) / dot(ab, ab);
  /* a folhagem some até encostar no herói; gente e construção param antes, para não apagar quem luta ao lado */
  bool lf = abs(vSurf.z - 6.) < .5 || (vSurf.z > 13.5 && vSurf.z < 15.5);
  if (lf ? (1. - t) * length(ab) > .25 : t < .95) { float d = length(ap - ab * t); float k = 1. - smoothstep(1.6 * uOccR, 3.4 * uOccR, d); ${PIXEL ? 'if (lf && uOccR > .05) k = max(k, 1. - smoothstep(.42, .55, t));' : ''} if (vWorldP.y > uHero.y - .4) ebA *= 1. - k * (uOccR > 1.5 || lf ? 1. : .86); }
}
#endif
${done}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float ebTone = 1.; float ebH = 0.;
#ifdef EB_DETAIL
ePx = max(length(dFdx(vSurf.xy)), length(dFdy(vSurf.xy)));
if (vSurf.z > 13.5) ebH = 0.; else if (vMat.y < .3) ebH = eSurf(floor(vSurf.z + .5), vSurf.xy, ebTone);
#endif
if (vSurf.z > 15.5) diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1., .62, .42), min(vec3(1.3), diffuseColor.rgb + vec3(.3, .3, .14)), ebC.y);
else if (vSurf.z > 13.5) ebTone = (vSurf.z > 14.5 ? .3 : .42) + ebC.y * (vSurf.z > 14.5 ? .9 : .86);
${PIXEL && fixed ? 'diffuseColor.rgb *= vec3(.74, .69, .86);' : ''}
diffuseColor.rgb *= ebTone * (1. - uCloud * eCloud(vWorldP.xz, uTime));
if (uEra.a > .01 && (abs(vSurf.z - 6.) < .5 || (vSurf.z > 12.5 && vSurf.z < 15.5))) { float l = dot(diffuseColor.rgb, vec3(.3,.6,.1)); diffuseColor.rgb = mix(diffuseColor.rgb, uEra.rgb * (.45 + l * 2.2), uEra.a * (.55 + .45 * eN(vWorldP.xz * .35 + vWorldP.y))); }
#ifdef EB_STATIC
/* construção ferida: fuligem subindo da base e rachaduras que se abrem conforme a vida cai */
if (vFx.y > .12) {
  vec2 q = vec2(vWorldP.x + vWorldP.z, vWorldP.y + vWorldP.z * .31); float dm = smoothstep(.12, .95, vFx.y);
  float cr = abs(eN(q * 1.15 + eN(q * 3.7) * .9) - .5);
  diffuseColor.rgb *= 1. - .78 * smoothstep(.012 + .05 * dm, .0, cr) * step(vMat.y, .2);
  diffuseColor.rgb *= 1. - .5 * dm * smoothstep(.35, .75, eN(q * .55 + 7.));
}
#elif defined(EB_ANIM)
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.82,.95), clamp(vFx.y, 0., 1.) * .7);
#endif
#ifdef EB_ANIM
if (vFx.w > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vFx.w > 2.5 ? vec3(.35,.6,1.) : vFx.w > 1.5 ? vec3(1.,.16,.1) : vec3(.25,1.,.4), .62);
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef EB_DETAIL
normal = eBump(normal, -vViewPosition, ebH, eRelief());
#endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .3 + (1. - ebTone) * .5, vMat.x);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x * .82;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
/* brilho forte é comprimido: fogo e cristal mantêm a cor em vez de estourar em branco */
{ float gl = vMat.y < 1. ? vMat.y * (1. + uNight * .8) : 1. + (vMat.y - 1.) * .22 + uNight * .15; totalEmissiveRadiance += diffuseColor.rgb * gl; if (vMat.y >= 1.) diffuseColor.rgb *= .25; }
#if defined(EB_ANIM) && !defined(EB_STATIC)
/* gente se destaca do chão por um contorno de luz mais forte */
#define EB_RIM 2.5
totalEmissiveRadiance += diffuseColor.rgb * (${PIXEL ? '.2 + .6 * uNight' : '.11'} + .17 * uFar) * (1. - .6 * vMat.x);
#else
#define EB_RIM 1.
#endif
{ float rim = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.); totalEmissiveRadiance += (diffuseColor.rgb * .8 + .06) * uRim * EB_RIM * rim * rim * rim * (vSurf.z > 13.5 ? .3 : 1.) * (.55 + .45 * step(0., normal.y)); }
/* contra a luz, a folha acende por dentro */
if (vSurf.z > 12.5 && vSurf.z < 15.5) { vec3 sv = normalize((viewMatrix * vec4(uSun, 0.)).xyz); float back = max(0., .45 - dot(normal, sv)) * (.35 + .65 * pow(max(0., dot(-sv, normalize(vViewPosition))) , 2.)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.1, .55) * uSunC * back * .16; }
#ifdef EB_ANIM
totalEmissiveRadiance += vec3(1., .55, .4) * vFx.x * .75;
if (vFx.w > 0.) totalEmissiveRadiance += (vFx.w > 2.5 ? vec3(.12,.3,.7) : vFx.w > 1.5 ? vec3(.7,.05,.03) : vec3(.05,.5,.12)) * .7;
#endif`)
  }
  if (mark && anim && !fixed && !depth) {
    const before = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r)
      // marca de gente para o contorno do DepthPass
      s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = .5;')
    }
  }
  m.customProgramCacheKey = () => `eb-${anim}-${occlude}-${depth}-${fixed}-${detail}-${soft}-${mark}-${PIXEL}`
}

export interface MaterialSet {
  unit: THREE.MeshStandardMaterial; building: THREE.MeshStandardMaterial; prop: THREE.MeshStandardMaterial
  /** o que gira em volta do herói: não some para abrir a visão dele */
  orbit: THREE.MeshStandardMaterial
  unitDepth: THREE.MeshDepthMaterial; buildingDepth: THREE.MeshDepthMaterial; propDepth: THREE.MeshDepthMaterial
}

/**
 * `detail` liga as texturas procedurais e o relevo (desligado na qualidade baixa).
 * `mark` assinala quem é gente na transparência da imagem, para o contorno do DepthPass; só serve com acabamento de tela.
 * `soft` exige um alvo com várias amostras por pixel; sem ele, a transparência é pontilhada.
 */
export function createMaterials(detail: boolean, soft = false, mark = false): MaterialSet {
  SHARED.uLeaf.value = foliageAtlas()
  const std = (o: PatchOpts) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 })
    patch(m, { ...o, detail, soft, mark })
    return m
  }
  const depth = (o: PatchOpts) => {
    const m = new THREE.MeshDepthMaterial()
    patch(m, { ...o, depth: true })
    return m
  }
  return {
    unit: std({ anim: true }), building: std({ anim: true, occlude: true, fixed: true }), prop: std({ occlude: true }), orbit: std({}),
    unitDepth: depth({ anim: true }), buildingDepth: depth({ anim: true, fixed: true }), propDepth: depth({}),
  }
}
