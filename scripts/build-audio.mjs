/**
 * Gera os sons do jogo. Músicas, ambientes e a maior parte dos efeitos são síntese; armas, tiros e magias
 * são montados com gravações reais em domínio público (`scripts/sons`, créditos em docs/SONS.md).
 * Uso: node scripts/build-audio.mjs [filtro]   — requer ffmpeg com libmp3lame.
 */
import { execFile, execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const SR = 44100
const TAU = Math.PI * 2
let seed = 1
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const noise = () => rnd() * 2 - 1
const buf = s => new Float32Array(Math.ceil(s * SR))

/* ---------------------------------------------------------------- blocos */
function add(o, at, s, f) {
  const i0 = Math.floor(at * SR)
  const n = Math.floor(s * SR)
  for (let i = 0; i < n && i0 + i < o.length; i++) if (i0 + i >= 0) o[i0 + i] += f(i / SR, i / n)
}
/** tom com deslizamento de frequência e decaimento exponencial */
function tone(o, at, s, f0, f1, g, dec = 5, shape = 'sin') {
  let ph = 0
  add(o, at, s, (t, k) => {
    const f = f0 * Math.pow(f1 / f0, k)
    ph += f / SR
    const x = shape === 'sin' ? Math.sin(ph * TAU) : shape === 'tri' ? 1 - 4 * Math.abs((ph % 1) - 0.5) : shape === 'saw' ? 2 * (ph % 1) - 1 : ph % 1 < 0.5 ? 1 : -1
    return x * g * Math.exp(-dec * k) * Math.min(1, t * 400) * Math.min(1, (1 - k) * 12)
  })
}
/** ruído filtrado (passa-faixa de estado variável) com frequência deslizante */
function hiss(o, at, s, f0, f1, q, g, dec = 5, atk = 0.002) {
  let lo = 0
  let bp = 0
  add(o, at, s, (t, k) => {
    const f = Math.min(0.9, 2 * Math.sin((Math.PI * f0 * Math.pow(f1 / f0, k)) / SR))
    lo += f * bp
    const hp = noise() - lo - q * bp
    bp += f * hp
    return bp * g * Math.exp(-dec * k) * Math.min(1, t / atk) * Math.min(1, (1 - k) * 12)
  })
}
/** metal: parciais inarmônicos */
function metal(o, at, s, f, g, dec = 7, parts = [1, 1.51, 2.32, 2.89, 4.17, 5.43, 6.79]) {
  parts.forEach((p, i) => tone(o, at, s * (1 - i * 0.08), f * p * (1 + noise() * 0.004), f * p, (g / (1 + i * 0.7)), dec + i * 1.6))
}
/** corda dedilhada (Karplus-Strong) */
function pluck(o, at, f, s, g, bright = 0.5) {
  const N = Math.max(2, Math.round(SR / f))
  const d = new Float32Array(N)
  let p = 0
  for (let i = 0; i < N; i++) d[i] = p = p * (1 - bright) + noise() * bright
  let j = 0
  add(o, at, s, (t, k) => {
    const v = d[j]
    const nx = d[(j + 1) % N]
    d[j] = (v + nx) * 0.4982
    j = (j + 1) % N
    return v * g * Math.min(1, (1 - k) * 8)
  })
}
/** sala grande: oito filtros em pente amortecidos e quatro passa-tudo */
function reverb(x, wet = 0.25, size = 1, spread = 0) {
  const out = new Float32Array(x.length)
  for (const d of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
    const n = Math.round((d + spread) * size)
    const b = new Float32Array(n)
    const fb = 0.84
    let i = 0
    let lp = 0
    for (let k = 0; k < x.length; k++) {
      const v = b[i]
      lp = v * 0.62 + lp * 0.38
      b[i] = x[k] + lp * fb
      out[k] += v * 0.125
      i = (i + 1) % n
    }
  }
  for (const d0 of [556, 441, 341, 225]) {
    const d = d0 + spread
    const b = new Float32Array(d)
    let i = 0
    for (let k = 0; k < out.length; k++) {
      const v = b[i]
      const y = v - out[k] * 0.5
      b[i] = out[k] + v * 0.5
      out[k] = y
      i = (i + 1) % d
    }
  }
  for (let k = 0; k < x.length; k++) x[k] = x[k] * (1 - wet * 0.4) + out[k] * wet
  return x
}
/** golpe seco: estalo de ataque, corpo e subgrave */
function thump(o, at, f, g, s = 0.22) {
  tone(o, at, s, f * 2.6, f, g, 5.5)
  tone(o, at, s * 1.5, f * 0.75, f * 0.5, g * 0.7, 4)
  hiss(o, at, 0.018, 4200, 1800, 0.8, g * 0.7, 4, 0.0004)
}
/** rosnado: serra grave com formantes e tremor irregular */
function growl(o, at, s, f0, f1, g, rough = 26) {
  let ph = 0
  let w = 0
  const z = [[0, 0], [0, 0], [0, 0]]
  add(o, at, s, (t, k) => {
    w += 0.004 * (noise() - w)
    const f = f0 * Math.pow(f1 / f0, k) * (1 + w * 3)
    ph += f / SR
    const src = (2 * (ph % 1) - 1) * (0.62 + 0.38 * Math.sin(t * TAU * rough * (1 + w * 4))) + noise() * 0.5
    let y = 0
    ;[[320, 0.16, 1], [760, 0.2, 0.7], [1500, 0.3, 0.32]].forEach(([c, q, a], i) => {
      const e = z[i]
      const m = 2 * Math.sin((Math.PI * c * (1 + 0.35 * Math.sin(k * Math.PI))) / SR)
      e[0] += m * e[1]
      e[1] += m * (src - e[0] - q * e[1])
      y += e[1] * a
    })
    return y * g * Math.min(1, t / 0.09) * Math.pow(1 - k, 0.7)
  })
}
/** compressor suave de barramento, com os canais ligados */
function glue(ch, thr = 0.32, ratio = 2.6) {
  let pk = 0
  for (const x of ch) for (const v of x) pk = Math.max(pk, Math.abs(v))
  let e = 0
  for (let i = 0; i < ch[0].length; i++) {
    let l = 0
    for (const x of ch) l = Math.max(l, Math.abs(x[i]) / pk)
    e += (l - e) * (l > e ? 0.006 : 0.00012)
    const g = e > thr ? Math.pow(e / thr, 1 / ratio - 1) : 1
    for (const x of ch) x[i] *= g
  }
  return ch
}
function norm(x, peak = 0.9, drive = 1) {
  let m = 0
  for (const v of x) m = Math.max(m, Math.abs(v))
  const k = m ? drive / m : 1
  for (let i = 0; i < x.length; i++) x[i] = (Math.tanh(x[i] * k) / Math.tanh(drive)) * peak
  return x
}

/* ---------------------------------------------------------------- efeitos */
const FX = {
  canhao: [1.7, (o) => { hiss(o, 0, 0.05, 5200, 1500, 0.8, 1.3, 4, 0.0005); tone(o, 0, 0.9, 145, 30, 1.5, 4.6); hiss(o, 0, 0.7, 1700, 90, 0.7, 1.2, 5); hiss(o, 0.03, 1.5, 420, 60, 0.9, 0.7, 3.2); metal(o, 0.01, 0.5, 240, 0.12, 6); reverb(o, 0.34, 1.1) }],
  explosao: [2.1, (o) => { hiss(o, 0, 0.06, 6000, 1400, 0.8, 1.4, 4, 0.0005); tone(o, 0, 1.2, 105, 24, 1.5, 4); hiss(o, 0, 1.4, 2400, 60, 0.8, 1.4, 4.6); for (let i = 0; i < 26; i++) { const t = 0.08 + rnd() * 1.2; hiss(o, t, 0.03 + rnd() * 0.06, 700 + rnd() * 3200, 350, 0.6, 0.34 * (1 - t / 1.7), 6); if (i % 3 === 0) tone(o, t, 0.08, 180 + rnd() * 200, 70, 0.3 * (1 - t / 1.6), 6) } reverb(o, 0.36, 1.1) }],
  gelo: [1.2, (o) => { [2093, 2637, 3136, 3951, 4699, 6272].forEach((f, i) => tone(o, i * 0.028 + rnd() * 0.012, 0.75, f * 1.01, f, 0.2, 7)); hiss(o, 0, 0.42, 8000, 2300, 0.3, 0.6, 5); for (let i = 0; i < 9; i++) metal(o, 0.03 + rnd() * 0.3, 0.12, 3000 + rnd() * 3000, 0.08, 7, [1, 1.7]); tone(o, 0, 0.2, 180, 90, 0.4, 5); reverb(o, 0.42, 0.95) }],
  raio: [1.3, (o) => { let s = 0; add(o, 0, 0.5, (t, k) => { if (rnd() < 0.025) s = noise(); return (s * 0.8 + noise() * 0.45) * Math.exp(-6 * k) * (Math.sin(t * 610 + Math.sin(t * 90) * 4) > -0.3 ? 1 : 0.15) }); tone(o, 0, 0.22, 2400, 90, 0.4, 5, 'saw'); tone(o, 0.02, 0.7, 88, 32, 0.9, 4.4); hiss(o, 0.05, 1.1, 380, 70, 0.9, 0.7, 3.4); reverb(o, 0.3, 1) }],
  cura: [1.2, (o) => { [523, 659, 784, 1047].forEach((f, i) => { tone(o, i * 0.08, 0.9, f, f, 0.35, 5); tone(o, i * 0.08, 0.7, f * 2, f * 2, 0.1, 6) }); reverb(o, 0.4) }],
  construir: [0.95, (o) => { for (const [t, g] of [[0, 1], [0.21, 0.8], [0.43, 0.95]]) { thump(o, t, 150 + rnd() * 30, 0.8 * g, 0.1); hiss(o, t, 0.05, 2100, 700, 0.7, g, 6); pluck(o, t, 118 + rnd() * 24, 0.2, 0.7 * g, 0.9); metal(o, t, 0.12, 2600, 0.06 * g, 8, [1, 1.6]) } reverb(o, 0.2, 0.7) }],
  pronto: [1.1, (o) => { for (const [t, g] of [[0, 0.8], [0.17, 1]]) { metal(o, t, 0.7, 880, 0.4 * g, 7, [1, 1.51, 2.32, 2.89, 4.17]); thump(o, t, 96, 0.7 * g, 0.12) } brass(o, 0.2, 0.7, 146.8, 0.3); reverb(o, 0.3) }],
  destruir: [2.4, (o) => { thump(o, 0, 46, 1.3, 0.5); for (let i = 0; i < 44; i++) { const t = Math.pow(rnd(), 1.7) * 1.6; const g = 1 - t * 0.5; tone(o, t, 0.16, 80 + rnd() * 280, 42, 0.5 * g, 6); hiss(o, t, 0.05 + rnd() * 0.1, 450 + rnd() * 2200, 220, 0.8, 0.62 * g, 6) } hiss(o, 0, 2.1, 620, 70, 0.9, 0.8, 2.6); reverb(o, 0.3, 1.1) }],
  moeda: [0.4, (o) => { metal(o, 0, 0.34, 3300, 0.5, 8, [1, 1.62, 2.41]); metal(o, 0.055, 0.32, 4150, 0.5, 8, [1, 1.58, 2.3]) }],
  nivel: [2.4, (o) => { drum(o, 0, 1, 50); [146.8, 220, 293.7, 349.2].forEach((f, i) => { brass(o, i * 0.12, i === 3 ? 1.6 : 0.5, f, 0.34); tone(o, i * 0.12, 1.4, f * 2, f * 2, 0.1, 4) }); choir(o, 0.3, 1.9, 293.7, 0.14); metal(o, 0.36, 1.8, 293.7, 0.3, 4, [1, 1.19, 1.5, 2, 2.74]); drum(o, 0.36, 1, 58); reverb(o, 0.42, 1.1) }],
  carta: [0.9, (o) => { hiss(o, 0, 0.15, 1400, 3600, 0.5, 0.7, 3, 0.05); thump(o, 0.13, 120, 0.4, 0.06); metal(o, 0.14, 0.7, 440, 0.3, 6, [1, 1.5, 2, 2.74]); tone(o, 0.14, 0.6, 220, 220, 0.24, 4); reverb(o, 0.3, 0.8) }],
  chefe: [4.6, (o) => { for (const [f, g] of [[36.7, 0.5], [55, 0.6], [73.4, 0.5], [110, 0.4], [116.5, 0.3]]) brass(o, 0.1, 3.3, f, g, 0.5); choir(o, 0.5, 3, 110, 0.12); choir(o, 0.5, 3, 164.8, 0.08); for (const t of [0, 0.5, 0.75, 1.5, 2.25]) drum(o, t, 1.3, 44); metal(o, 1.5, 2.2, 210, 0.16, 4); hiss(o, 0, 3, 220, 60, 0.9, 0.4, 1.4, 0.4); reverb(o, 0.5, 1.3) }],
  wave: [3.4, (o) => { for (const d of [1, 1.003]) { brass(o, 0, 0.44, 146.8 * d, 0.45); brass(o, 0.47, 2, 220 * d, 0.5); brass(o, 0.47, 2, 146.8 * d, 0.32) } brass(o, 0.47, 2, 73.4, 0.35); drum(o, 0, 1.1, 56); drum(o, 0.47, 1.3, 48); drum(o, 0.7, 0.6, 62); reverb(o, 0.48, 1.3) }],
  vitoria: [2.6, (o) => { [[0, 293.7], [0.16, 370], [0.32, 440], [0.52, 587.3]].forEach(([t, f], i) => { brass(o, t, i === 3 ? 1.6 : 0.24, f, 0.5); pluck(o, t, f * 2, 0.8, 0.3) }); brass(o, 0.52, 1.6, 440, 0.32); brass(o, 0.52, 1.6, 370, 0.3); drum(o, 0.52, 0.9, 70); reverb(o, 0.4) }],
  derrota: [4, (o) => { [[0, 220], [0.6, 207.6], [1.2, 174.6], [1.9, 146.8]].forEach(([t, f], i) => { brass(o, t, i === 3 ? 1.9 : 0.66, f, 0.5, 0.12); brass(o, t, i === 3 ? 1.9 : 0.66, f / 2, 0.4, 0.12) }); drum(o, 0, 1, 50); drum(o, 1.9, 1.2, 42); reverb(o, 0.45, 1.25) }],
  morte: [0.6, (o) => { growl(o, 0, 0.32, 150 + rnd() * 50, 80, 0.9, 32); thump(o, 0.2, 58, 0.9, 0.16); hiss(o, 0.2, 0.16, 1300, 260, 0.8, 0.6, 6); reverb(o, 0.12, 0.5) }],
  heroi_morte: [2.6, (o) => { brass(o, 0, 0.7, 233, 0.5, 0.06); brass(o, 0.5, 1.7, 185, 0.5, 0.1); brass(o, 0.5, 1.7, 92.5, 0.4, 0.1); drum(o, 0, 1.2, 48); metal(o, 0.1, 0.9, 900, 0.2, 6); reverb(o, 0.45) }],
  esquiva: [0.32, (o) => { hiss(o, 0, 0.28, 500, 2600, 0.45, 0.9, 3, 0.07); hiss(o, 0.12, 0.16, 2600, 500, 0.6, 0.4, 5) }],
  cavalo: [0.62, (o) => { for (const [t, g] of [[0, 1], [0.13, 0.7], [0.3, 0.95], [0.43, 0.65]]) { tone(o, t, 0.07, 260, 90, g, 6); hiss(o, t, 0.05, 1200, 400, 0.8, g * 0.8, 6) } }],
  passo: [0.17, (o) => { hiss(o, 0, 0.09, 850 + rnd() * 300, 280, 0.9, 0.9, 5); tone(o, 0, 0.08, 120, 55, 0.7, 6); hiss(o, 0.045, 0.07, 2600, 1300, 0.5, 0.25, 5, 0.01) }],
  clique: [0.1, (o) => { thump(o, 0, 210, 0.5, 0.04); hiss(o, 0, 0.03, 1700, 700, 0.9, 0.7, 5, 0.0006); pluck(o, 0, 196, 0.07, 0.4, 0.5) }],
  erro: [0.34, (o) => { for (const [t, g] of [[0, 0.8], [0.11, 1]]) { thump(o, t, 98, 0.9 * g, 0.07); metal(o, t, 0.14, 466, 0.16 * g, 8, [1, 1.06, 1.41]); hiss(o, t, 0.04, 800, 300, 0.9, 0.6 * g, 5) } }],
  item: [1, (o) => { hiss(o, 0, 0.12, 700, 1900, 0.6, 0.7, 3, 0.02); metal(o, 0.06, 0.8, 587.3, 0.42, 6, [1, 1.5, 2.1, 3.2]); tone(o, 0.06, 0.8, 293.7, 293.7, 0.3, 4); metal(o, 0.16, 0.6, 880, 0.24, 6, [1, 1.5, 2.1]); reverb(o, 0.34, 0.9) }],
  trombeta: [1.2, (o) => { brass(o, 0, 0.2, 293.7, 0.6); brass(o, 0.21, 0.2, 293.7, 0.6); brass(o, 0.42, 0.55, 440, 0.7); reverb(o, 0.35) }],
  martelo: [0.34, (o) => { thump(o, 0, 170 + rnd() * 40, 0.8, 0.08); metal(o, 0, 0.3, 1900 + rnd() * 400, 0.2, 9); pluck(o, 0.003, 140, 0.14, 0.6, 0.9); reverb(o, 0.14, 0.5) }],
  evento: [2.4, (o) => { [293.7, 349.2, 440, 587.3].forEach((f, i) => { metal(o, i * 0.16, 1.5, f, 0.3, 4.5, [1, 1.5, 2, 2.74]); pluck(o, i * 0.16, f, 1, 0.3) }); flute(o, 0.6, 1.2, 440, 0.16); choir(o, 0.3, 1.9, 220, 0.16); reverb(o, 0.48, 1.2) }],
  mau_agouro: [3, (o) => { for (const [f, g] of [[73.4, 0.5], [77.8, 0.34], [110, 0.3]]) brass(o, 0, 2.2, f, g, 0.35); choir(o, 0.2, 2.2, 155.6, 0.12); drum(o, 0, 1.2, 44); drum(o, 1, 0.9, 44); metal(o, 0.02, 2, 170, 0.2, 4); reverb(o, 0.5, 1.3) }],
  noite: [4.4, (o) => { for (const t of [0, 1.35]) { metal(o, t, 2.8, 196, 0.42, 4.4, [0.5, 1, 1.19, 1.56, 2, 2.66, 3.01]); tone(o, t, 0.05, 900, 300, 0.4, 5) } choir(o, 0.4, 3.2, 146.8, 0.07); wolf(o, 1.7, 0.16); reverb(o, 0.5, 1.35) }],
  amanhecer: [3.6, (o) => { [[0, 293.7], [0.28, 370], [0.56, 440], [0.9, 587.3]].forEach(([t, f], i) => { flute(o, t, i === 3 ? 1.5 : 0.3, f * 2, 0.22); pluck(o, t, f, 1.3, 0.6) }); strings(o, 0, 3, 146.8, 0.24, 0.8); strings(o, 0.4, 2.6, 220, 0.18, 0.8); choir(o, 0.9, 2, 293.7, 0.08); reverb(o, 0.45, 1.2) }],
  conquista: [2.8, (o) => { [[0, 440], [0.13, 587.3], [0.26, 740], [0.42, 880]].forEach(([t, f], i) => { brass(o, t, i === 3 ? 1.5 : 0.2, f / 2, 0.42); pluck(o, t, f, 1.2, 0.5); tone(o, t, 1.1, f * 2, f * 2, 0.1, 5) }); brass(o, 0.42, 1.5, 293.7, 0.3); choir(o, 0.42, 1.7, 587.3, 0.07); drum(o, 0.42, 0.9, 62); metal(o, 0.42, 1.2, 3100, 0.09, 5, [1, 1.52, 2.3]); reverb(o, 0.42, 1.1) }],
  rugido: [3.2, (o) => { growl(o, 0, 2.3, 92, 46, 1.2, 24); growl(o, 0.05, 2, 139, 70, 0.8, 31); growl(o, 0.02, 1.6, 230, 120, 0.4, 41); tone(o, 0, 2, 60, 30, 0.9, 2.4); hiss(o, 0.05, 2, 900, 300, 0.8, 0.7, 2.6, 0.12); reverb(o, 0.42, 1.35) }],
  coruja: [2, (o) => { for (const [t, s, f] of [[0, 0.22, 392], [0.42, 0.14, 380], [0.6, 0.5, 372]]) flute(o, t, s, f, 0.5); reverb(o, 0.55, 1.35) }],
  terremoto: [2.6, (o) => { for (const t of [0, 0.16, 0.34]) { tone(o, t, 1.2, 80, 22, 1.2, 3.6); hiss(o, t, 0.9, 700, 50, 0.9, 1, 4.4) } hiss(o, 0, 2.3, 130, 45, 0.9, 1.2, 2); for (let i = 0; i < 26; i++) hiss(o, 0.15 + rnd() * 1.6, 0.06, 700 + rnd() * 1700, 280, 0.7, 0.34, 6); reverb(o, 0.3, 1.1) }],

  /* golpes de chefe: cada tipo de ataque se reconhece de olhos fechados */
  trava: [0.5, (o) => { metal(o, 0, 0.42, 1180, 0.45, 6, [1, 2.01, 3.03, 4.9]); metal(o, 0.07, 0.38, 1570, 0.5, 6, [1, 2.01, 3.03]); thump(o, 0, 88, 0.5, 0.1); reverb(o, 0.2, 0.6) }],
  corte: [0.9, (o) => { hiss(o, 0, 0.34, 320, 3600, 0.4, 1.1, 2.2, 0.09); hiss(o, 0.16, 0.4, 4200, 500, 0.4, 0.8, 4); metal(o, 0.17, 0.6, 980, 0.3, 6); tone(o, 0.12, 0.3, 120, 48, 0.9, 4); reverb(o, 0.24, 0.9) }],
  salto: [1, (o) => { thump(o, 0, 60, 1, 0.2); hiss(o, 0.02, 0.12, 1400, 300, 0.8, 0.9, 5); hiss(o, 0.06, 0.8, 260, 1900, 0.5, 0.8, 1.6, 0.25); tone(o, 0.06, 0.6, 70, 150, 0.35, 2) }],
  queda: [2, (o) => { hiss(o, 0, 0.05, 4200, 900, 0.8, 1.2, 4, 0.0005); tone(o, 0, 1.1, 96, 24, 1.6, 4); hiss(o, 0, 0.8, 1300, 70, 0.8, 1.2, 4.4); for (let i = 0; i < 24; i++) { const t = 0.12 + rnd() * 1; thump(o, t, 120 + rnd() * 180, 0.16 * (1 - t * 0.6), 0.06); hiss(o, t, 0.04, 1600 + rnd() * 1600, 500, 0.6, 0.25, 5) } reverb(o, 0.34, 1.15) }],
  carga: [1.3, (o) => { for (let i = 0; i < 9; i++) { const t = i * 0.115; thump(o, t, 62 + rnd() * 14, 0.55 + i * 0.05, 0.12); hiss(o, t, 0.05, 1100, 300, 0.8, 0.5, 5) } hiss(o, 0, 1.15, 240, 1200, 0.6, 0.8, 0.9, 0.3); reverb(o, 0.18, 0.8) }],
  sopro: [2.2, (o) => { hiss(o, 0, 0.28, 2600, 700, 0.35, 0.5, 2, 0.16); hiss(o, 0.18, 1.8, 260, 1300, 0.7, 1.5, 1.7, 0.12); hiss(o, 0.2, 1.7, 2600, 900, 0.5, 0.7, 2.2, 0.16); tone(o, 0.18, 1.5, 74, 40, 0.9, 1.8); for (let i = 0; i < 30; i++) hiss(o, 0.3 + rnd() * 1.3, 0.014 + rnd() * 0.02, 4600, 1800, 0.4, 0.4, 4, 0.0005); reverb(o, 0.26, 1.1) }],
  asas: [0.95, (o) => { hiss(o, 0, 0.42, 130, 520, 0.7, 1.4, 2, 0.13); hiss(o, 0.4, 0.46, 620, 130, 0.7, 1.2, 2.4, 0.08); tone(o, 0.05, 0.4, 46, 66, 0.9, 2); tone(o, 0.42, 0.4, 72, 36, 0.8, 3) }],
  chicote: [0.6, (o) => { hiss(o, 0, 0.16, 700, 6000, 0.35, 0.6, 0.6, 0.12); hiss(o, 0.15, 0.03, 9000, 3000, 0.5, 2.2, 5, 0.0003); tone(o, 0.15, 0.05, 2600, 300, 1, 6); reverb(o, 0.26, 1) }],
  ossos: [1.3, (o) => { for (let i = 0; i < 30; i++) { const t = Math.pow(rnd(), 1.25) * 0.95; const f = 620 + rnd() * 1300; pluck(o, t, f, 0.06, 0.8, 0.95); tone(o, t, 0.04, f * 1.6, f, 0.35, 6) } hiss(o, 0, 0.9, 380, 180, 0.8, 0.3, 2); reverb(o, 0.24, 0.8) }],
  sombra: [1.7, (o) => { hiss(o, 0, 0.3, 3600, 400, 0.5, 0.5, 1.2, 0.22); tone(o, 0.24, 1.1, 130, 27, 1.5, 3.6); hiss(o, 0.24, 0.9, 900, 90, 0.7, 1.1, 4); for (const f of [233, 246.9, 349]) choir(o, 0.1, 1.3, f, 0.16); reverb(o, 0.42, 1.25) }],
  guarda: [1, (o) => { thump(o, 0, 70, 1.1, 0.22); metal(o, 0, 0.9, 410, 0.55, 6, [1, 1.47, 2.09, 2.56, 3.9, 5.2]); metal(o, 0.13, 0.7, 540, 0.35, 7); reverb(o, 0.26, 0.9) }],
  quebra: [1.8, (o) => { hiss(o, 0, 0.07, 7200, 2000, 0.6, 1.4, 4, 0.0004); thump(o, 0, 54, 1.3, 0.34); for (let i = 0; i < 22; i++) { const t = Math.pow(rnd(), 1.6) * 0.75; metal(o, t, 0.24 + rnd() * 0.25, 1500 + rnd() * 3200, 0.13, 7, [1, 1.53, 2.37]) } for (const f of [392, 587.3, 784]) tone(o, 0.05, 1.3, f, f, 0.16, 4); reverb(o, 0.34, 1) }],
  invocar: [1.9, (o) => { tone(o, 0, 1.3, 60, 240, 0.7, 0.9); tone(o, 0.05, 1.2, 91, 362, 0.3, 0.9, 'tri'); hiss(o, 0, 1.2, 300, 2400, 0.35, 0.6, 0.5, 0.8); choir(o, 0.1, 1.6, 155.6, 0.2); choir(o, 0.1, 1.6, 233, 0.12); thump(o, 1.15, 50, 1.1, 0.3); reverb(o, 0.45, 1.25) }],
  canalizar: [2.6, (o) => { for (const [f, g] of [[110, 0.3], [164.8, 0.22], [220, 0.16], [311, 0.1]]) tone(o, 0, 2.5, f, f * 1.5, g, 0.2, 'tri'); add(o, 0, 2.5, (t, k) => noise() * 0.16 * k * (0.55 + 0.45 * Math.sin(t * TAU * (4 + k * 14)))); choir(o, 0, 2.5, 220, 0.14); reverb(o, 0.4, 1.1) }],
  /* vozes: um timbre por chefe */
  brado: [1.9, (o) => { growl(o, 0, 1.05, 128, 96, 1.2, 12); growl(o, 0.03, 0.95, 192, 140, 0.6, 15); brass(o, 0.12, 1.4, 98, 0.4); brass(o, 0.12, 1.4, 146.8, 0.3); metal(o, 0, 0.8, 620, 0.2, 7); reverb(o, 0.4, 1.3) }],
  risada: [2.5, (o) => { [0, 0.24, 0.46, 0.67, 0.87, 1.08].forEach((t, i) => { growl(o, t, 0.2, 210 - i * 14, 150 - i * 12, 1.1 - i * 0.1, 9); growl(o, t, 0.18, 322 - i * 20, 230 - i * 15, 0.4, 13) }); choir(o, 0, 2.2, 116.5, 0.12); reverb(o, 0.55, 1.4) }],
  rugido_dragao: [3.8, (o) => { growl(o, 0, 2.9, 74, 38, 1.3, 19); growl(o, 0.05, 2.5, 168, 74, 0.9, 27); add(o, 0.1, 2, (t, k) => { const f = 620 + 420 * Math.sin(Math.min(1, k * 1.8) * Math.PI); return Math.sin(t * TAU * f + 3 * Math.sin(t * TAU * 71)) * 0.34 * Math.sin(Math.PI * k) }); hiss(o, 0.05, 2.6, 1200, 300, 0.8, 0.8, 2, 0.16); tone(o, 0, 2.4, 52, 25, 1, 2); reverb(o, 0.46, 1.4) }],
  rugido_pedra: [3, (o) => { growl(o, 0, 2.2, 58, 34, 1.4, 15); growl(o, 0.04, 1.9, 87, 50, 0.8, 19); for (let i = 0; i < 34; i++) { const t = rnd() * 1.8; thump(o, t, 90 + rnd() * 120, 0.2, 0.08); hiss(o, t, 0.06, 900 + rnd() * 900, 300, 0.8, 0.3, 5) } reverb(o, 0.38, 1.25) }],
  /* combate: material atingido, crítico, esquiva no instante certo e bloqueio */
  critico: [0.7, (o) => { thump(o, 0, 62, 1.1, 0.2); hiss(o, 0, 0.05, 6500, 1800, 0.6, 1.3, 4, 0.0004); metal(o, 0.004, 0.55, 1900, 0.35, 7); hiss(o, 0.02, 0.18, 800, 240, 0.8, 0.8, 5); reverb(o, 0.18, 0.6) }],
  perfeita: [1.1, (o) => { hiss(o, 0, 0.26, 900, 5200, 0.35, 0.6, 1.4, 0.09); [1174.7, 1568, 2349].forEach((f, i) => tone(o, 0.05 + i * 0.045, 0.8, f, f, 0.3, 5)); metal(o, 0.05, 0.7, 2350, 0.16, 6); reverb(o, 0.36, 0.9) }],
  combo: [1.3, (o) => { [[0, 293.7], [0.07, 440], [0.14, 587.3], [0.21, 880]].forEach(([t, f]) => { pluck(o, t, f, 0.9, 0.7); tone(o, t, 0.8, f * 2, f * 2, 0.1, 5) }); thump(o, 0.21, 58, 1, 0.24); hiss(o, 0.21, 0.5, 3600, 500, 0.5, 0.5, 4); reverb(o, 0.3, 0.9) }],
  reforco: [2.4, (o) => { brass(o, 0, 0.3, 196, 0.5); brass(o, 0.32, 0.3, 293.7, 0.55); brass(o, 0.64, 1.2, 392, 0.55); brass(o, 0.64, 1.2, 293.7, 0.4); brass(o, 0.64, 1.2, 98, 0.35); for (const t of [0, 0.32, 0.64]) drum(o, t, 0.9, 58); reverb(o, 0.42, 1.2) }],
  promocao: [1.7, (o) => { [[0, 392], [0.11, 523], [0.22, 659], [0.36, 784]].forEach(([t, f]) => { brass(o, t, t > 0.3 ? 0.9 : 0.14, f / 2, 0.45); pluck(o, t, f, 0.8, 0.45) }); drum(o, 0.36, 0.8, 62); reverb(o, 0.34, 1) }],
  sino: [3.2, (o) => { metal(o, 0, 3, 262, 0.6, 3.6, [0.5, 1, 1.19, 1.5, 2, 2.74, 3.76]); tone(o, 0, 0.05, 1200, 500, 0.5, 5); reverb(o, 0.42, 1.3) }],
  /* avisos, obras e interface da fantasia sombria */
  /** fim de wave: duas trompas graves que se abrem sobre um sino, e o tambor que descansa */
  wave_fim: [3, (o) => { drum(o, 0, 1, 50); brass(o, 0, 0.5, 110, 0.4, 0.06); brass(o, 0.42, 1.7, 146.8, 0.44, 0.08); brass(o, 0.42, 1.7, 220, 0.3, 0.1); brass(o, 0.42, 1.7, 73.4, 0.3, 0.1); metal(o, 0.42, 2.4, 293.7, 0.24, 3.6, [0.5, 1, 1.19, 1.5, 2]); drum(o, 0.42, 1.1, 46); drum(o, 1.1, 0.5, 46); reverb(o, 0.42, 1.2) }],
  /** castelo evoluído: pedra que assenta, metais e coro */
  castelo: [3.8, (o) => { for (let i = 0; i < 24; i++) { const t = rnd() * 0.9; thump(o, t, 70 + rnd() * 70, 0.24 * (1 - t), 0.1); hiss(o, t, 0.07, 1500, 380, 0.8, 0.35, 5) } tone(o, 0, 1.1, 62, 34, 0.9, 2); thump(o, 0.95, 44, 1.5, 0.5); for (const [f, g] of [[73.4, 0.4], [146.8, 0.42], [220, 0.34], [293.7, 0.26], [440, 0.14]]) brass(o, 0.95, 2.2, f, g, 0.12); choir(o, 0.95, 2.6, 293.7, 0.13); metal(o, 0.95, 2.7, 220, 0.34, 3.2, [0.5, 1, 1.19, 1.5, 2, 2.74]); drum(o, 1.5, 0.8, 46); reverb(o, 0.44, 1.3) }],
  /** inimigo dentro da área do castelo: dois baques surdos e um sino rachado, curto */
  perigo: [1.5, (o) => { for (const t of [0, 0.2]) { thump(o, t, 52, 1.3, 0.26); drum(o, t, 0.8, 50) } metal(o, 0.2, 1.1, 311, 0.46, 5, [1, 1.06, 1.19, 1.98, 2.74]); metal(o, 0.2, 0.9, 233, 0.3, 5, [1, 1.41, 2.1]); reverb(o, 0.26, 0.9) }],
  /** horda especial ou elite: corrente arrastada e uma trompa torta */
  elite: [2.4, (o) => { for (let i = 0; i < 16; i++) metal(o, 0.03 + i * 0.05 + rnd() * 0.03, 0.14, 1500 + rnd() * 1300, 0.16, 8, [1, 1.6, 2.3]); brass(o, 0.2, 0.5, 103.8, 0.5, 0.05); brass(o, 0.68, 1.4, 98, 0.56, 0.06); brass(o, 0.68, 1.4, 138.6, 0.34, 0.08); growl(o, 0.7, 1.2, 82, 58, 0.5, 18); drum(o, 0.68, 1.2, 44); reverb(o, 0.38, 1.2) }],
  /** dez segundos para a wave */
  aviso: [0.8, (o) => { drum(o, 0, 1, 64); drum(o, 0.22, 0.7, 64); metal(o, 0, 0.5, 440, 0.16, 7, [1, 1.5, 2.1]); reverb(o, 0.2, 0.8) }],
  /** compra: a bolsa de moedas que bate na mesa */
  compra: [0.7, (o) => { thump(o, 0.02, 130, 0.5, 0.08); hiss(o, 0, 0.1, 900, 500, 0.9, 0.7, 5); for (let i = 0; i < 6; i++) metal(o, 0.03 + i * 0.035 + rnd() * 0.02, 0.28, 2100 + rnd() * 1300, 0.2, 8, [1, 1.62, 2.41]); reverb(o, 0.14, 0.6) }],
  pausar: [0.9, (o) => { hiss(o, 0, 0.3, 900, 220, 0.7, 0.5, 3, 0.02); metal(o, 0.02, 0.8, 196, 0.4, 5, [1, 1.5, 2, 2.74]); tone(o, 0, 0.4, 130, 65, 0.6, 4); reverb(o, 0.24, 0.8) }],
  retomar: [0.6, (o) => { hiss(o, 0, 0.22, 240, 1100, 0.7, 0.5, 2, 0.1); thump(o, 0.16, 82, 1, 0.16); metal(o, 0.16, 0.4, 293.7, 0.2, 6, [1, 1.5, 2]); reverb(o, 0.18, 0.7) }],
  /** chefe vencido: silêncio, um sino grave e o coro que se abre */
  abatido: [5.5, (o) => { drum(o, 0, 1.4, 36); metal(o, 0.02, 5, 131, 0.5, 2.6, [0.5, 1, 1.19, 1.5, 2, 2.74]); for (const [f, g] of [[146.8, 0.16], [220, 0.13], [293.7, 0.12], [370, 0.1]]) choir(o, 0.25, 4.4, f, g); brass(o, 0.4, 3, 73.4, 0.4, 0.5); brass(o, 0.4, 3, 110, 0.3, 0.5); reverb(o, 0.5, 1.4) }],
  sela: [0.5, (o) => { for (let i = 0; i < 5; i++) { pluck(o, i * 0.05 + rnd() * 0.02, 210 + rnd() * 120, 0.14, 0.5, 0.9) } hiss(o, 0, 0.3, 900, 2200, 0.5, 0.3, 2, 0.06) }],
}

/* ---------------------------------------------------------------- instrumentos */
function brass(o, at, s, f, g, atk = 0.05) {
  let p1 = 0
  let p2 = 0.3
  let lp = 0
  let l2 = 0
  add(o, at, s, (t, k) => {
    const vib = 1 + Math.sin(t * 33) * 0.004 * Math.min(1, t * 3)
    p1 += (f * vib) / SR
    p2 += (f * 1.004 * vib) / SR
    const env = Math.min(1, t / atk) * Math.min(1, (1 - k) * s * 7)
    const c = Math.min(0.5, (0.02 + 0.1 * env) * (1 + f / 600))
    lp += c * (2 * (p1 % 1) - 1 + 2 * (p2 % 1) - 1 - lp)
    l2 += c * (lp - l2)
    return l2 * g * env
  })
}
function strings(o, at, s, f, g, atk = 0.5) {
  const ph = [rnd(), rnd(), rnd()]
  const dt = [0.996, 1, 1.005]
  let lp = 0
  let l2 = 0
  const c = Math.min(0.35, 0.03 + f / 6500)
  add(o, at, s, (t) => {
    let v = 0
    for (let i = 0; i < 3; i++) v += 2 * ((ph[i] = (ph[i] + (f * dt[i]) / SR) % 1)) - 1
    lp += c * (v - lp)
    l2 += c * (lp - l2)
    return l2 * g * 0.5 * Math.min(1, t / atk) * Math.min(1, (s - t) / Math.min(s * 0.4, 0.7))
  })
}
function flute(o, at, s, f, g) {
  let ph = 0
  let n = 0
  add(o, at, s, (t) => {
    const vib = 1 + Math.sin(t * 31) * 0.006 * Math.min(1, t * 2.5)
    ph += (f * vib) / SR
    n += 0.2 * (noise() - n)
    const e = Math.min(1, t / 0.05) * Math.min(1, (s - t) / 0.08)
    return (Math.sin(ph * TAU) + 0.28 * Math.sin(ph * 2 * TAU) + 0.1 * Math.sin(ph * 3 * TAU) + n * 0.22) * g * e
  })
}
/** órgão de tubos: fundamentos, oitavas e quintas, com o sopro do fole no ataque */
function organ(o, at, s, f, g) {
  for (const [d, a] of [[0.5, 0.5], [1, 1], [2, 0.6], [3, 0.3], [4, 0.28], [6, 0.12], [8, 0.1]]) {
    let ph = rnd()
    add(o, at, s, (t) => {
      ph += (f * d * (1 + Math.sin(t * 36) * 0.0012)) / SR
      return Math.sin(ph * TAU) * g * a * Math.min(1, t / 0.035) * Math.min(1, (s - t) / 0.12)
    })
  }
  hiss(o, at, 0.05, 2600, 1400, 0.6, g * 0.25, 4, 0.004)
}
/** ossos: batida seca e afinada, como um xilofone */
function bone(o, at, f, g) {
  tone(o, at, 0.16, f, f * 0.995, g, 7)
  tone(o, at, 0.07, f * 2.76, f * 2.7, g * 0.55, 6)
  hiss(o, at, 0.012, 5200, 2600, 0.6, g * 0.6, 4, 0.0004)
}
function choir(o, at, s, f, g) {
  for (const [d, a] of [[1, 1], [2, 0.42], [3, 0.3], [4, 0.13], [5, 0.08]]) {
    let ph = rnd()
    const r = 0.004 * (rnd() - 0.5)
    add(o, at, s, (t) => {
      ph += (f * d * (1 + r + Math.sin(t * 28 + d) * 0.004)) / SR
      return Math.sin(ph * TAU) * g * a * Math.min(1, t / 0.8) * Math.min(1, (s - t) / 0.9)
    })
  }
}
function wolf(o, at, g) {
  let ph = 0
  add(o, at, 2.2, (t, k) => {
    const f = 300 + 210 * Math.sin(Math.min(1, k * 2.6) * Math.PI / 2) - 170 * Math.max(0, k - 0.62) * 2 + Math.sin(t * 34) * 5
    ph += f / SR
    return (Math.sin(ph * TAU) + 0.35 * Math.sin(ph * 2 * TAU) + 0.12 * Math.sin(ph * 3 * TAU)) * g * Math.min(1, t / 0.25) * Math.min(1, (1 - k) * 4)
  })
}
/** harpa e alaúde: duas cordas levemente desafinadas dão corpo */
function lute(o, at, f, s, g, bright = 0.5) {
  pluck(o, at, f, s, g * 0.62, bright)
  pluck(o, at + 0.004, f * 1.0035, s, g * 0.45, bright * 0.8)
  tone(o, at, 0.03, f * 3, f * 2, g * 0.12, 5)
}
function bass(o, at, s, f, g) {
  tone(o, at, s, f, f, g, 2.4)
  tone(o, at, s, f * 2, f * 2, g * 0.3, 3.4, 'tri')
}
function drum(o, at, g, f = 62) {
  tone(o, at, 0.75, f * 1.02, f * 0.86, 0.45 * g, 5)
  tone(o, at, 0.28, f * 3.7, f * 1.6, 0.25 * g, 6)
  hiss(o, at, 0.012, 3600, 1600, 0.8, 0.45 * g, 4, 0.0004)
  tone(o, at, 0.5, f * 2.3, f, 0.9 * g, 5)
  hiss(o, at, 0.07, 900, 250, 0.9, 0.6 * g, 6)
}
function tamb(o, at, g) {
  hiss(o, at, 0.09, 7800, 6200, 0.35, 0.35 * g, 5)
}

/* ---------------------------------------------------------------- música */
const MODE = { jonio: [0, 2, 4, 5, 7, 9, 11], dorico: [0, 2, 3, 5, 7, 9, 10], eolio: [0, 2, 3, 5, 7, 8, 10], frigio: [0, 1, 3, 5, 7, 8, 10], harmonico: [0, 2, 3, 5, 7, 8, 11], locrio: [0, 1, 3, 5, 6, 8, 10], mouro: [0, 1, 4, 5, 7, 8, 10] }
const hz = (root, mode, deg) => {
  const o = Math.floor(deg / 7)
  return root * Math.pow(2, o + MODE[mode][((deg % 7) + 7) % 7] / 12)
}
/** corta o subgrave inaudível, abre os agudos, comprime e limita os dois canais juntos */
function master(ch) {
  for (const x of ch) {
    let dc = 0
    let lp = 0
    for (let i = 0; i < x.length; i++) {
      dc += 0.004 * (x[i] - dc)
      const v = x[i] - dc
      lp += 0.42 * (v - lp)
      x[i] = v + (v - lp) * 0.7
    }
  }
  glue(ch)
  let m = 0
  for (const x of ch) for (const v of x) m = Math.max(m, Math.abs(v))
  for (const x of ch) for (let i = 0; i < x.length; i++) x[i] = (Math.tanh((x[i] / m) * 1.7) / Math.tanh(1.7)) * 0.86
  return ch
}
function song({ bpm, bars, root, mode, chords, melody, layers }) {
  const beat = 60 / bpm
  const len = bars * 4 * beat
  const L = buf(len + 3)
  const R = buf(len + 3)
  const D = buf(len + 3)
  const h = d => hz(root, mode, d)
  for (let b = 0; b < bars; b++) layers({ b, t: b * 4 * beat, beat, ch: chords[b % chords.length], h, L, R, D })
  let t = 0
  for (const [d, dur, inst] of melody) {
    if (d !== null && t < len) (inst === 'b' ? brass : flute)(inst === 'b' ? R : L, t, dur * beat * 0.95, h(d), inst === 'b' ? 0.3 : 0.24)
    t += dur * beat
  }
  reverb(L, 0.42, 1.12)
  reverb(R, 0.42, 1.12, 23)
  reverb(D, 0.14, 0.8)
  // a cauda da reverberação volta para o começo: a repetição não tem emenda audível
  const n = Math.floor(len * SR)
  const out = [new Float32Array(n), new Float32Array(n)]
  for (let i = 0; i < L.length; i++) {
    out[0][i % n] += L[i] + R[i] * 0.42 + D[i] * 0.9
    out[1][i % n] += R[i] + L[i] * 0.42 + D[i] * 0.9
  }
  return master(out)
}
const seq = s => s.trim().split(/\s+/).map((x) => { const [d, u, i] = x.split(':'); return [d === '-' ? null : Number(d), Number(u), i] })
const MUSIC = {
  menu: () => song({
    bpm: 76, bars: 24, root: 146.83, mode: 'dorico', chords: [0, 0, 3, 0, 5, 3, 4, 4],
    melody: seq(`-:16 4:2 5:1 4:1 2:2 0:2 3:2 4:1 3:1 1:4 4:2 5:1 7:1 6:2 4:2 5:1 4:1 2:1 1:1 0:4
      7:3 6:1 5:2 4:2 5:2 3:2 4:4 2:2 3:1 4:1 5:2 4:2 1:1 2:1 1:2 0:4 -:8 4:2 7:2 6:1 5:1 4:2 2:2 4:2 1:4 0:8`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      const arp = [0, 4, 7, 9, 7, 4, 2, 4]
      bass(D, t, 3.6 * beat, h(ch - 14), 0.24)
      for (let i = 0; i < 8; i++) lute(i % 2 ? L : R, t + i * beat * 0.5, h(ch + arp[i] - 7), 1.7, 0.42 * (i === 0 ? 1.2 : 1), 0.42)
      strings(L, t, 4 * beat + 0.4, h(ch - 7), 0.11)
      strings(R, t, 4 * beat + 0.4, h(ch - 3), 0.085)
      if (b >= 8) choir(R, t, 4 * beat + 0.4, h(ch), 0.045)
      if (b >= 4) { drum(D, t, 0.4, 58); drum(D, t + beat * 2.5, 0.22, 74); tamb(D, t + beat * 2, 0.4) }
    },
  }),
  batalha: () => song({
    bpm: 112, bars: 32, root: 146.83, mode: 'eolio', chords: [0, 0, 5, 6, 0, 3, 5, 4],
    melody: seq(`-:32 0:1.5:b 0:.5:b 2:1:b 4:1:b 4:3:b 3:1:b 5:1.5:b 4:.5:b 2:2:b 1:4:b 0:1.5:b 0:.5:b 2:1:b 4:1:b 7:3:b 6:1:b 5:1:b 4:1:b 3:2:b 4:4:b
      -:32 7:2 6:1 5:1 4:3 2:1 5:2 4:1 3:1 6:4 7:2 9:1 7:1 6:3 5:1 4:1 5:1 3:2 4:4`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      const p = [0, 0, 4, 0, 7, 4, 0, 4]
      for (let i = 0; i < 8; i++) {
        lute(R, t + i * beat * 0.5, h(ch + p[i] - 7), 0.5, 0.42, 0.6)
        bass(D, t + i * beat * 0.5, beat * 0.46, h(ch - 14), i % 4 === 0 ? 0.3 : 0.17)
        strings(L, t + i * beat * 0.5, beat * 0.42, h(ch - 7), i % 2 ? 0.13 : 0.2, 0.02)
      }
      strings(R, t, 4 * beat + 0.2, h(ch + 2), 0.09, 0.2)
      drum(D, t, 1, 56)
      drum(D, t + beat * 1.5, 0.55, 70)
      drum(D, t + beat * 2, 0.85, 56)
      drum(D, t + beat * 3, 0.5, 78)
      drum(D, t + beat * 3.5, 0.6, 70)
      for (let i = 0; i < 8; i++) tamb(D, t + i * beat * 0.5, i % 2 ? 0.5 : 0.28)
      if (b % 8 === 7) for (let i = 0; i < 4; i++) drum(D, t + beat * (3 + i * 0.25), 0.55 + i * 0.12, 84 - i * 8)
      if (b >= 16 && b < 24) choir(L, t, 4 * beat + 0.3, h(ch), 0.06)
    },
  }),
  /** segunda marcha de guerra: mais lenta e pesada, em frígio, para revezar com a `batalha` */
  assalto: () => song({
    bpm: 96, bars: 32, root: 130.81, mode: 'frigio', chords: [0, 0, 1, 0, 3, 1, 5, 1],
    melody: seq(`-:32 0:3:b 1:1:b 0:2:b -2:2:b 0:4:b -:4 3:3:b 4:1:b 3:2:b 1:2:b 0:4:b -:4
      -:16 7:3 8:1 7:2 5:2 4:4 -:4 3:2 4:2 5:2 4:2 1:4 0:4`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (const [q, g] of [[0, 0.34], [0.75, 0.2], [1.5, 0.26], [2, 0.3], [2.75, 0.2], [3.25, 0.22]]) {
        strings(L, t + q * beat, beat * 0.6, h(ch - 7), g, 0.02)
        strings(R, t + q * beat, beat * 0.6, h(ch - 3), g * 0.5, 0.03)
        bass(D, t + q * beat, beat * 0.55, h(ch - 14), g)
      }
      drum(D, t, 1.3, 44)
      drum(D, t + beat * 1.5, 0.7, 58)
      drum(D, t + beat * 2, 1.1, 44)
      drum(D, t + beat * 3.25, 0.6, 62)
      drum(D, t + beat * 3.5, 0.75, 54)
      if (b % 2 === 1) metal(D, t + beat * 2, 1.8, 262, 0.1, 4, [0.5, 1, 1.19, 1.5, 2])
      if (b >= 8) choir(b % 2 ? L : R, t, 4 * beat + 0.4, h(ch), 0.07)
      if (b >= 16) brass(R, t, 3.6 * beat, h(ch - 14), 0.16, 0.3)
      if (b % 8 === 7) for (let i = 0; i < 6; i++) drum(D, t + beat * (2.5 + i * 0.25), 0.4 + i * 0.12, 74 - i * 5)
    },
  }),
  campo: () => song({
    bpm: 88, bars: 24, root: 146.83, mode: 'dorico', chords: [0, 3, 0, 4, 5, 3, 0, 4],
    melody: seq(`-:16 7:1 6:.5 4:.5 5:2 4:1 2:1 0:2 2:1 3:1 4:3 2:1 1:4 7:1 8:.5 7:.5 6:2 5:1 4:1 5:2 4:1 2:1 3:2 1:4
      -:16 4:1 4:.5 5:.5 7:2 6:1 5:1 4:2 2:1 4:1 5:3 4:1 2:4 0:1 2:1 3:2 4:1 2:1 1:2 0:4`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (const [i, d] of [[0, 0], [1, 4], [1.5, 7], [2, 2], [3, 7], [3.5, 4]]) lute(i % 1 ? R : L, t + i * beat, h(ch + d - 7), 1.3, i === 0 ? 0.5 : 0.36, 0.45)
      bass(D, t, 1.9 * beat, h(ch - 14), 0.22)
      bass(D, t + 2 * beat, 1.8 * beat, h(ch - 10), 0.15)
      if (b >= 4) strings(R, t, 4 * beat + 0.3, h(ch - 3), 0.07)
      if (b >= 8) { drum(D, t, 0.35, 66); drum(D, t + beat * 1.5, 0.18, 88); drum(D, t + beat * 2.5, 0.24, 80); for (let i = 1; i < 4; i += 2) tamb(D, t + i * beat, 0.4) }
    },
  }),
  noite: () => song({
    bpm: 66, bars: 16, root: 130.81, mode: 'eolio', chords: [0, 5, 3, 4, 0, 6, 5, 4],
    melody: seq(`-:16 4:3 5:1 4:2 2:2 3:3 2:1 1:4 7:3 6:1 4:4 5:2 3:2 1:4 -:16`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      const a = [0, 7, 9, 7, 11, 9, 7, 4]
      for (let i = 0; i < 8; i++) if (i !== 3 || b % 2) lute(i % 2 ? L : R, t + i * beat * 0.5 + rnd() * 0.012, h(ch + a[i] - 7), 2.1, 0.32 * (i ? 0.8 : 1.2), 0.28)
      strings(L, t, 4 * beat + 0.6, h(ch - 7), 0.12, 0.9)
      strings(R, t, 4 * beat + 0.6, h(ch - 5), 0.07, 0.9)
      choir(b % 2 ? L : R, t, 4 * beat + 0.6, h(ch), 0.05)
      bass(D, t, 3.8 * beat, h(ch - 14), 0.28)
      if (b % 2 === 0) drum(D, t, 0.4, 46)
      if (b % 4 === 3) metal(D, t + 2 * beat, 2.6, 392, 0.05, 4)
    },
  }),
  chefe: () => song({
    bpm: 132, bars: 32, root: 130.81, mode: 'frigio', chords: [0, 0, 1, 0, 5, 1, 3, 1],
    melody: seq(`-:16 0:3:b 1:1:b 0:4:b 4:3:b 5:1:b 4:4:b 7:3:b 5:1:b 4:2:b 3:2:b 1:4:b 0:4:b
      -:32 0:1:b 0:1:b 1:2:b 3:4:b 5:2:b 4:2:b 1:4:b 7:4:b 8:4:b 5:4:b 4:4:b`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 8; i++) strings(i % 2 ? L : R, t + i * beat * 0.5, beat * 0.36, h(ch - 14 + (i === 3 || i === 6 ? 7 : 0)), 0.32, 0.015)
      bass(D, t, beat * 1.9, h(ch - 14), 0.34)
      bass(D, t + beat * 2, beat * 1.9, h(ch - 14), 0.3)
      brass(L, t, beat * 1.4, h(ch - 7), 0.3)
      choir(R, t, 4 * beat + 0.2, h(ch), 0.08)
      choir(L, t, 4 * beat + 0.2, h(ch + 4), 0.055)
      for (const [q, g, f] of [[0, 1.2, 46], [0.75, 0.6, 60], [1.5, 0.9, 50], [2, 1.1, 46], [2.75, 0.6, 60], [3, 0.7, 66], [3.5, 0.8, 56]]) drum(D, t + q * beat, g, f)
      for (let i = 0; i < 4; i++) tamb(D, t + i * beat + beat / 2, 0.55)
      if (b % 4 === 3) metal(D, t + beat * 3, 1.6, 320, 0.12, 5)
    },
  }),
}
Object.assign(MUSIC, {
  /** a trégua: tambor de coração e acordes que não se resolvem */
  preparo: () => song({
    bpm: 84, bars: 16, root: 146.83, mode: 'eolio', chords: [0, 5, 3, 4, 0, 5, 6, 4],
    melody: seq(`-:16 4:3:b 3:1:b 2:4:b 0:2:b 2:2:b 1:4:b 4:3 5:1 7:4 6:2 5:2 4:4 -:16`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 8; i++) lute(i % 2 ? L : R, t + i * beat * 0.5, h(ch + [0, 4, 0, 7, 0, 4, 2, 4][i] - 7), 0.7, i % 4 ? 0.26 : 0.42, 0.55)
      strings(L, t, 4 * beat + 0.3, h(ch - 7), 0.13, 0.5)
      strings(R, t, 4 * beat + 0.3, h(ch - 3), 0.08, 0.5)
      bass(D, t, 3.6 * beat, h(ch - 14), 0.26)
      drum(D, t, 0.7, 50); drum(D, t + beat * 0.34, 0.4, 50); drum(D, t + beat * 2, 0.6, 50); drum(D, t + beat * 2.34, 0.34, 50)
      if (b % 4 === 3) for (let i = 0; i < 6; i++) drum(D, t + beat * (2.5 + i * 0.25), 0.2 + i * 0.07, 82)
    },
  }),
  /** muralhas cedendo: o sino, o coro e a marcha pesada */
  cerco: () => song({
    bpm: 100, bars: 24, root: 130.81, mode: 'eolio', chords: [0, 0, 5, 4, 3, 0, 5, 4],
    melody: seq(`0:3:b 2:1:b 4:4:b 5:3:b 4:1:b 1:4:b 3:2:b 5:2:b 4:3:b 2:1:b 0:2:b 3:2:b 4:4:b
      7:4:b 6:2:b 4:2:b 5:4:b 4:2:b 1:2:b 3:3:b 2:1:b 0:4:b 5:2:b 7:2:b 8:4:b -:32`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 8; i++) strings(i % 2 ? L : R, t + i * beat * 0.5, beat * 0.44, h(ch - 7 + (i % 4 === 3 ? 2 : 0)), i % 2 ? 0.18 : 0.28, 0.02)
      choir(L, t, 4 * beat + 0.3, h(ch), 0.08)
      choir(R, t, 4 * beat + 0.3, h(ch + 2), 0.06)
      bass(D, t, beat * 1.9, h(ch - 14), 0.34)
      bass(D, t + beat * 2, beat * 1.9, h(ch - 14), 0.3)
      for (const [q, g, f] of [[0, 1.2, 44], [1, 0.7, 52], [1.5, 0.55, 64], [2, 1.1, 44], [3, 0.8, 52], [3.5, 0.6, 64], [3.75, 0.5, 70]]) drum(D, t + q * beat, g, f)
      if (b % 2 === 0) metal(D, t, 3, 261.6, 0.16, 4, [0.5, 1, 1.19, 1.5, 2, 2.74])
    },
  }),
  /** Ignarys e Aetherion: compasso largo, coro cheio e metais em oitavas */
  lenda: () => song({
    bpm: 120, bars: 32, root: 123.47, mode: 'frigio', chords: [0, 1, 0, 5, 3, 1, 5, 1],
    melody: seq(`0:4:b 1:4:b 4:6:b 3:2:b 5:4:b 4:2:b 1:2:b 0:8:b 7:4:b 8:4:b 7:3:b 5:1:b 4:4:b 3:4:b 1:4:b 5:4:b 1:4:b
      0:1:b 0:1:b 0:2:b 4:4:b 5:1:b 5:1:b 5:2:b 7:4:b 8:4:b 7:4:b 5:4:b 4:4:b 3:2:b 4:2:b 5:4:b 1:8:b 0:16:b`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) strings(i % 2 ? L : R, t + i * beat * 0.25, beat * 0.2, h(ch - 7 + [0, 0, 4, 0, 1, 0, 4, 0][i % 8]), i % 4 ? 0.15 : 0.27, 0.01)
      for (const k of [0, 2, 4]) { choir(L, t, 4 * beat + 0.3, h(ch + k), 0.07); choir(R, t, 4 * beat + 0.3, h(ch + k + 7), 0.035) }
      brass(R, t, beat * 2.6, h(ch - 14), 0.42)
      brass(L, t, beat * 2.6, h(ch - 7), 0.3)
      bass(D, t, beat * 3.8, h(ch - 14), 0.4)
      for (const [q, g, f] of [[0, 1.4, 40], [0.5, 0.6, 58], [1.5, 1, 44], [2, 1.2, 40], [2.5, 0.6, 58], [3, 0.9, 50], [3.25, 0.6, 62], [3.5, 0.8, 56], [3.75, 0.7, 68]]) drum(D, t + q * beat, g, f)
      if (b % 4 === 0) metal(D, t, 3, 185, 0.22, 4)
    },
  }),
  /** depois da wave 100: a batalha vira outra coisa, mais clara e mais alta */
  ascensao: () => song({
    bpm: 126, bars: 32, root: 164.81, mode: 'dorico', chords: [0, 3, 5, 4, 0, 6, 3, 4],
    melody: seq(`-:16 7:2:b 8:1:b 9:1:b 11:4:b 9:2:b 8:2:b 7:4:b 4:2:b 5:1:b 7:1:b 9:4:b 8:3:b 7:1:b 4:4:b
      -:32 11:2 9:1 8:1 7:3 8:1 9:2 11:2 12:4 11:2 9:2 7:4 8:1 7:1 5:2 4:4 0:2:b 4:2:b 7:4:b`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) lute(i % 2 ? L : R, t + i * beat * 0.25, h(ch + [0, 4, 7, 9, 11, 9, 7, 4][i % 8] - 7), 0.5, i % 4 ? 0.2 : 0.36, 0.6)
      for (let i = 0; i < 8; i++) strings(L, t + i * beat * 0.5, beat * 0.4, h(ch - 7), i % 2 ? 0.12 : 0.2, 0.02)
      choir(R, t, 4 * beat + 0.3, h(ch + 7), 0.06)
      choir(L, t, 4 * beat + 0.3, h(ch + 4), 0.06)
      bass(D, t, beat * 1.9, h(ch - 14), 0.32)
      bass(D, t + beat * 2, beat * 1.9, h(ch - 14), 0.28)
      for (const [q, g, f] of [[0, 1.1, 50], [1, 0.6, 72], [1.5, 0.6, 62], [2, 1, 50], [2.75, 0.5, 72], [3, 0.8, 62], [3.5, 0.6, 72]]) drum(D, t + q * beat, g, f)
      for (let i = 0; i < 8; i++) tamb(D, t + i * beat * 0.5, i % 2 ? 0.6 : 0.3)
    },
  }),
  /** tela de fim: lamento curto de alaúde e coro */
  fim: () => song({
    bpm: 60, bars: 12, root: 146.83, mode: 'eolio', chords: [0, 5, 3, 4, 0, 4],
    melody: seq(`-:8 4:3 2:1 3:2 1:2 0:4 7:3 6:1 5:2 4:2 1:2 2:1 1:1 0:8 -:8`),
    layers: ({ t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 4; i++) lute(i % 2 ? L : R, t + i * beat, h(ch + [0, 4, 7, 4][i] - 7), 2.4, i ? 0.28 : 0.42, 0.3)
      strings(L, t, 4 * beat + 0.8, h(ch - 7), 0.13, 1)
      choir(R, t, 4 * beat + 0.8, h(ch), 0.06)
      bass(D, t, 3.8 * beat, h(ch - 14), 0.26)
    },
  }),
  /** vitória: metais abertos, sinos e a praça em festa */
  gloria: () => song({
    bpm: 104, bars: 16, root: 146.83, mode: 'jonio', chords: [0, 4, 5, 3, 0, 3, 4, 0],
    melody: seq(`0:1:b 0:1:b 4:2:b 7:3:b 6:1:b 5:2:b 4:2:b 8:4:b 7:3:b 5:1:b 3:2:b 5:2:b 4:2:b 2:2:b 0:4:b
      7:2:b 8:1:b 9:1:b 8:3:b 6:1:b 5:2:b 7:2:b 3:4:b 4:2:b 7:2:b 5:2:b 3:2:b 6:2:b 8:2:b 7:4:b`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 8; i++) lute(i % 2 ? L : R, t + i * beat * 0.5, h(ch + [0, 4, 7, 9, 7, 4, 2, 4][i] - 7), 0.9, i % 2 ? 0.2 : 0.34, 0.5)
      strings(L, t, 4 * beat + 0.2, h(ch - 7), 0.16, 0.2)
      strings(R, t, 4 * beat + 0.2, h(ch - 3), 0.12, 0.2)
      for (const k of [0, 2, 4]) choir(k === 2 ? R : L, t, 4 * beat + 0.3, h(ch + k), 0.055)
      if (b % 2 === 0) { brass(L, t, beat * 1.6, h(ch - 7), 0.26); brass(R, t + beat * 2, beat * 1.6, h(ch - 7 + 4), 0.22) }
      bass(D, t, beat * 1.9, h(ch - 14), 0.3)
      bass(D, t + beat * 2, beat * 1.9, h(ch - 10), 0.26)
      for (const [q, g, f] of [[0, 1, 50], [1, 0.5, 74], [1.5, 0.5, 74], [2, 0.9, 50], [3, 0.6, 74], [3.5, 0.5, 74]]) drum(D, t + q * beat, g, f)
      for (let i = 0; i < 8; i++) tamb(D, t + i * beat * 0.5, i % 2 ? 0.5 : 0.28)
      if (b % 4 === 0) metal(R, t, 2.6, 587.3, 0.12, 4, [0.5, 1, 1.5, 2, 3])
    },
  }),
})
/**
 * Camadas de intensidade: mesmo andamento, mesmos acordes e mesma duração da música de base.
 * O jogo toca as duas em sincronia e abre a camada conforme o perigo.
 */
const LAYER = {
  batalha_forte: () => song({
    bpm: 112, bars: 32, root: 146.83, mode: 'eolio', chords: [0, 0, 5, 6, 0, 3, 5, 4], melody: [],
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) strings(i % 2 ? L : R, t + i * beat * 0.25, beat * 0.2, h(ch + [0, 2, 4, 2][i % 4]), i % 4 ? 0.13 : 0.24, 0.01)
      brass(L, t, beat * 0.8, h(ch - 7), 0.34)
      brass(R, t + beat * 1.5, beat * 2, h(ch - 7 + 4), 0.26)
      for (let i = 0; i < 16; i++) drum(D, t + i * beat * 0.25, i % 4 === 0 ? 0.9 : i % 4 === 2 ? 0.42 : 0.24, i % 4 === 0 ? 48 : 92)
      if (b % 4 === 0) metal(D, t, 2.4, 350, 0.18, 4)
      choir(L, t, 4 * beat + 0.2, h(ch), 0.08)
    },
  }),
  assalto_forte: () => song({
    bpm: 96, bars: 32, root: 130.81, mode: 'frigio', chords: [0, 0, 1, 0, 3, 1, 5, 1], melody: [],
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) strings(i % 2 ? L : R, t + i * beat * 0.25, beat * 0.2, h(ch + (i % 8 === 5 ? 1 : i % 4 === 3 ? 4 : 0)), i % 4 ? 0.13 : 0.24, 0.01)
      brass(L, t, beat * 1.4, h(ch - 14), 0.36)
      brass(R, t + beat * 2, beat * 1.6, h(ch - 7 + 1), 0.26)
      for (let i = 0; i < 16; i++) drum(D, t + i * beat * 0.25, i % 8 === 0 ? 1.1 : i % 4 === 2 ? 0.5 : 0.22, i % 8 === 0 ? 42 : 82)
      choir(R, t, 4 * beat + 0.2, h(ch + 4), 0.08)
      if (b % 4 === 0) metal(D, t, 2.6, 196, 0.2, 3.6, [0.5, 1, 1.19, 1.5, 2, 2.74])
    },
  }),
  chefe_forte: () => song({
    bpm: 132, bars: 32, root: 130.81, mode: 'frigio', chords: [0, 0, 1, 0, 5, 1, 3, 1], melody: [],
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) strings(i % 2 ? L : R, t + i * beat * 0.25, beat * 0.19, h(ch + (i % 8 === 6 ? 1 : i % 4 === 2 ? 4 : 0)), i % 4 ? 0.14 : 0.26, 0.01)
      for (const q of [0, 1.5, 3]) { brass(R, t + q * beat, beat * 0.7, h(ch - 7), 0.34); brass(L, t + q * beat, beat * 0.7, h(ch - 3), 0.26) }
      for (const k of [0, 4, 7]) choir(k === 4 ? R : L, t, 4 * beat + 0.2, h(ch + k), 0.07)
      for (let i = 0; i < 16; i++) drum(D, t + i * beat * 0.25, i % 8 === 0 ? 1.2 : i % 4 === 0 ? 0.8 : 0.3, i % 4 === 0 ? 44 : 86)
      if (b % 2 === 0) metal(D, t, 2, 240, 0.2, 4)
    },
  }),
  lenda_forte: () => song({
    bpm: 120, bars: 32, root: 123.47, mode: 'frigio', chords: [0, 1, 0, 5, 3, 1, 5, 1], melody: [],
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 12; i++) strings(i % 2 ? L : R, t + (i * beat) / 3, beat * 0.28, h(ch + 7 + (i % 3)), i % 3 ? 0.1 : 0.2, 0.01)
      for (const q of [0, 1, 2, 3]) brass(q % 2 ? L : R, t + q * beat, beat * 0.8, h(ch - 7 + q), 0.3)
      for (const k of [0, 2, 4, 7]) choir(k % 4 ? R : L, t, 4 * beat + 0.2, h(ch + k + 7), 0.05)
      for (let i = 0; i < 16; i++) drum(D, t + i * beat * 0.25, i % 4 === 0 ? 1.1 : 0.34, i % 4 === 0 ? 42 : 78)
      metal(D, t, 2, b % 2 ? 210 : 278, 0.2, 4)
    },
  }),
}
/**
 * Um tema por chefe. `base` toca desde a chegada; `forte` é a camada que se abre nas fases seguintes,
 * por isso os dois partem da mesma partitura (andamento, acordes e duração).
 */
const THEMES = {
  /** Brakk: tambores de acampamento, chicote e trompa grave */
  brakk: {
    score: { bpm: 104, bars: 16, root: 110, mode: 'eolio', chords: [0, 0, 6, 0, 0, 5, 6, 0] },
    melody: `-:16 0:2:b 0:1:b 2:1:b 3:4:b 2:2:b 0:2:b -1:4:b 0:2:b 0:1:b 2:1:b 4:3:b 3:1:b 2:2:b 1:2:b 0:4:b -:16`,
    base: ({ b, t, beat, ch, h, L, R, D }) => {
      for (const [q, g, f] of [[0, 1.3, 44], [0.67, 0.6, 70], [1, 0.9, 52], [1.67, 0.7, 70], [2, 1.2, 44], [2.5, 0.6, 62], [3, 0.9, 52], [3.33, 0.6, 76], [3.67, 0.8, 70]]) drum(D, t + q * beat, g, f)
      for (const q of [0, 2]) { brass(L, t + q * beat, beat * 1.2, h(ch - 7), 0.34); bass(D, t + q * beat, beat * 1.9, h(ch - 7), 0.34) }
      hiss(R, t + beat * 3, 0.06, 1200, 7600, 0.3, 0.5, 2, 0.03); hiss(R, t + beat * 3.06, 0.05, 6400, 2200, 0.4, 0.9, 4, 0.0004)
      if (b >= 4) strings(R, t, 4 * beat, h(ch), 0.1, 0.1)
    },
    forte: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 12; i++) drum(D, t + (i * beat) / 3, i % 3 ? 0.35 : 1, i % 3 ? 88 : 46)
      for (let i = 0; i < 4; i++) brass(i % 2 ? L : R, t + i * beat, beat * 0.5, h(ch - 7 + (i === 3 ? 1 : 0)), 0.42)
      choir(L, t, 4 * beat, h(ch), 0.11); choir(R, t, 4 * beat, h(ch + 4), 0.08)
    },
  },
  /** Sir Corvo: duelo de cordas rápidas, cravo e um violino que não descansa */
  corvo: {
    score: { bpm: 144, bars: 24, root: 146.83, mode: 'harmonico', chords: [0, 0, 3, 4, 0, 5, 3, 4] },
    melody: `-:16 7:2 8:1 7:1 6:2 4:2 5:1 4:1 3:2 4:4 7:2 9:1 8:1 7:2 6:2 5:2 3:2 4:4 -:8 0:3:b 2:1:b 4:4:b 5:3:b 4:1:b 6:4:b 7:6:b 6:2:b`,
    base: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) lute(i % 2 ? L : R, t + i * beat * 0.25, h(ch + [0, 2, 4, 7, 4, 2, 0, 2][i % 8]), 0.35, i % 4 ? 0.2 : 0.36, 0.85)
      for (let i = 0; i < 8; i++) strings(L, t + i * beat * 0.5, beat * 0.36, h(ch - 7), i % 2 ? 0.14 : 0.24, 0.015)
      bass(D, t, beat * 1.8, h(ch - 14), 0.34); bass(D, t + beat * 2, beat * 1.8, h(ch - 10), 0.26)
      drum(D, t, 0.9, 54); drum(D, t + beat * 2, 0.7, 58); if (b % 2) metal(D, t + beat * 3, 0.9, 1480, 0.07, 6)
    },
    forte: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) strings(i % 2 ? L : R, t + i * beat * 0.25, beat * 0.2, h(ch + 7 + [0, 1, 2, 1, 4, 2, 1, 0][i % 8]), i % 4 ? 0.15 : 0.26, 0.01)
      for (let i = 0; i < 8; i++) drum(D, t + i * beat * 0.5, i % 4 === 0 ? 1.1 : 0.5, i % 4 === 0 ? 48 : 84)
      brass(R, t, beat * 1.6, h(ch - 7), 0.34); choir(L, t, 4 * beat, h(ch + 2), 0.09)
      if (b % 4 === 0) metal(D, t, 1.6, 1180, 0.16, 5)
    },
  },
  /** Ossário: ossos batendo em compasso torto, coro desafinado e sino rachado */
  ossario: {
    score: { bpm: 92, bars: 16, root: 138.59, mode: 'locrio', chords: [0, 1, 0, 4, 0, 1, 5, 4] },
    melody: `-:16 4:3 3:1 1:4 0:2 1:2 4:4 7:3 5:1 4:2 3:2 1:3 4:1 0:4 -:16`,
    base: ({ b, t, beat, ch, h, L, R, D }) => {
      for (const [i, q] of [0, 0.5, 0.75, 1.5, 2, 2.25, 2.75, 3.5].entries()) bone(i % 2 ? L : R, t + q * beat, h(ch + [7, 9, 11, 7, 14, 11, 9, 8][(i + b) % 8]), i % 3 ? 0.2 : 0.34)
      choir(L, t, 4 * beat + 0.3, h(ch), 0.1); choir(R, t, 4 * beat + 0.3, h(ch) * 1.012, 0.08)
      bass(D, t, 3.6 * beat, h(ch - 14), 0.4)
      drum(D, t, 0.9, 42); drum(D, t + beat * 2.5, 0.6, 48)
      if (b % 4 === 0) metal(D, t, 3.2, 233, 0.16, 3.4, [0.5, 1, 1.23, 1.61, 2.09, 2.9])
    },
    forte: ({ t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) bone(i % 2 ? L : R, t + i * beat * 0.25, h(ch + 14 - (i % 8)), i % 4 ? 0.16 : 0.3)
      for (const q of [0, 1, 2, 3]) drum(D, t + q * beat, q % 2 ? 0.8 : 1.2, q % 2 ? 60 : 42)
      for (const k of [0, 2, 4]) choir(k === 2 ? R : L, t, 4 * beat, h(ch + k + 7), 0.09)
      strings(R, t, 4 * beat, h(ch + 1), 0.16, 0.2); organ(L, t, beat * 3.8, h(ch - 7), 0.09)
    },
  },
  /** Galdor: passos de pedra, bigorna e metais que mal se movem */
  galdor: {
    score: { bpm: 72, bars: 12, root: 98, mode: 'frigio', chords: [0, 0, 1, 0, 5, 1] },
    melody: `-:8 0:4:b 1:4:b 0:6:b 3:2:b 4:4:b 3:2:b 1:2:b 0:8:b -:8`,
    base: ({ b, t, beat, ch, h, L, R, D }) => {
      for (const q of [0, 2]) { drum(D, t + q * beat, 1.5, 36); drum(D, t + (q + 0.12) * beat, 0.8, 50); bass(D, t + q * beat, beat * 1.9, h(ch - 7), 0.45) }
      metal(R, t + beat, 1, 620, 0.2, 6); metal(L, t + beat * 3, 1, 540, 0.24, 6)
      for (let i = 0; i < 8; i++) strings(i % 2 ? L : R, t + i * beat * 0.5, beat * 0.45, h(ch), i % 4 ? 0.15 : 0.28, 0.02)
      brass(L, t, beat * 3, h(ch - 7), 0.36); choir(R, t, 4 * beat, h(ch + 7), 0.07)
      if (b % 3 === 2) for (let i = 0; i < 6; i++) drum(D, t + beat * (2.5 + i * 0.25), 0.3 + i * 0.12, 72 - i * 4)
    },
    forte: ({ t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) drum(D, t + i * beat * 0.25, i % 4 === 0 ? 1.3 : i % 2 ? 0.25 : 0.55, i % 4 === 0 ? 40 : 70)
      for (let i = 0; i < 4; i++) { metal(i % 2 ? L : R, t + i * beat, 0.9, i % 2 ? 540 : 700, 0.24, 6); brass(i % 2 ? R : L, t + i * beat, beat * 0.8, h(ch + (i === 2 ? 1 : 0)), 0.4) }
      for (const k of [7, 9, 11]) choir(k === 9 ? R : L, t, 4 * beat, h(ch + k), 0.08)
    },
  },
  /** Darius: marcha de caixa e fanfarra de quem nunca perdeu */
  darius: {
    score: { bpm: 116, bars: 20, root: 130.81, mode: 'harmonico', chords: [0, 0, 5, 4, 0, 3, 5, 4, 0, 4] },
    melody: `-:16 0:1:b 0:.5:b 0:.5:b 4:2:b 2:1:b 4:1:b 5:2:b 4:3:b 2:1:b 1:2:b -1:2:b 0:4:b 4:1:b 4:.5:b 4:.5:b 7:2:b 6:2:b 7:2:b 5:3:b 4:1:b 2:2:b 1:2:b 0:4:b`,
    base: ({ b, t, beat, ch, h, L, R, D }) => {
      for (const [q, g] of [[0, 0.9], [0.5, 0.4], [0.75, 0.4], [1, 0.7], [1.5, 0.45], [2, 0.9], [2.5, 0.4], [2.75, 0.4], [3, 0.7], [3.25, 0.4], [3.5, 0.5], [3.75, 0.5]]) { hiss(R, t + q * beat, 0.09, 3200, 1700, 0.5, g * 0.7, 4, 0.0005); drum(D, t + q * beat, g * 0.28, 150) }
      drum(D, t, 1.2, 48); drum(D, t + beat * 2, 1, 48)
      for (let i = 0; i < 4; i++) { brass(L, t + i * beat, beat * 0.45, h(ch - 7), 0.3); bass(D, t + i * beat, beat * 0.8, h(ch - 14 + (i % 2 ? 4 : 0)), 0.32) }
      strings(R, t, 4 * beat, h(ch + 2), 0.13, 0.15)
      if (b % 4 === 3) for (let i = 0; i < 8; i++) hiss(R, t + beat * (3 + i / 8), 0.06, 3400, 1900, 0.5, 0.25 + i * 0.07, 4, 0.0005)
    },
    forte: ({ t, beat, ch, h, L, R, D }) => {
      for (const [q, k] of [[0, 0], [0.75, 0], [1, 2], [2, 4], [2.75, 4], [3, 2]]) { brass(L, t + q * beat, beat * 0.6, h(ch + k), 0.36); brass(R, t + q * beat, beat * 0.6, h(ch + k - 7), 0.34) }
      for (let i = 0; i < 16; i++) strings(i % 2 ? L : R, t + i * beat * 0.25, beat * 0.2, h(ch + [0, 4, 2, 4][i % 4]), i % 4 ? 0.14 : 0.25, 0.01)
      for (let i = 0; i < 8; i++) drum(D, t + i * beat * 0.5, i % 2 ? 0.45 : 1.1, i % 2 ? 76 : 46)
      choir(L, t, 4 * beat, h(ch), 0.1); choir(R, t, 4 * beat, h(ch + 4), 0.08)
    },
  },
  /** Valthor: missa de mortos no órgão, com o coro respondendo */
  valthor: {
    score: { bpm: 88, bars: 16, root: 130.81, mode: 'harmonico', chords: [0, 5, 3, 4, 0, 1, 4, 4] },
    melody: `-:16 7:3 6:1 7:2 9:2 8:4 7:2 6:2 4:3 5:1 6:2 4:2 7:4 6:2 4:2 -:16`,
    base: ({ b, t, beat, ch, h, L, R, D }) => {
      organ(L, t, beat * 3.9, h(ch - 7), 0.15); organ(R, t, beat * 3.9, h(ch - 3), 0.09)
      for (let i = 0; i < 8; i++) organ(i % 2 ? L : R, t + i * beat * 0.5, beat * 0.46, h(ch + [0, 2, 4, 7, 6, 4, 2, 1][i]), 0.085)
      choir(L, t, 4 * beat + 0.4, h(ch + 7), 0.07); choir(R, t, 4 * beat + 0.4, h(ch + 9), 0.05)
      bass(D, t, 3.8 * beat, h(ch - 14), 0.38); drum(D, t, 1, 40)
      if (b % 2) drum(D, t + beat * 2.5, 0.7, 46)
      if (b % 4 === 0) metal(D, t, 3.4, 196, 0.2, 3.2, [0.5, 1, 1.19, 1.5, 2, 2.74])
    },
    forte: ({ t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 16; i++) organ(i % 2 ? L : R, t + i * beat * 0.25, beat * 0.24, h(ch + 7 + [0, 2, 4, 2, 7, 4, 2, 4][i % 8]), i % 4 ? 0.06 : 0.1)
      for (const k of [0, 2, 4, 7]) choir(k % 4 ? R : L, t, 4 * beat + 0.2, h(ch + k), 0.1)
      for (const [q, g, f] of [[0, 1.4, 40], [1, 0.7, 54], [1.5, 0.6, 64], [2, 1.2, 40], [3, 0.8, 54], [3.5, 0.7, 64], [3.75, 0.6, 70]]) drum(D, t + q * beat, g, f)
      for (let i = 0; i < 8; i++) strings(i % 2 ? L : R, t + i * beat * 0.5, beat * 0.42, h(ch - 7), i % 2 ? 0.2 : 0.32, 0.02)
    },
  },
  /** Aetherion: o fim de tudo. Sinos, órgão e coro sobre um pulso que não para */
  aetherion: {
    score: { bpm: 126, bars: 24, root: 116.54, mode: 'mouro', chords: [0, 0, 1, 1, 5, 3, 1, 0] },
    melody: `-:16 7:4:b 8:4:b 9:6:b 8:2:b 7:4:b 5:4:b 4:4:b 1:4:b 0:8:b 11:4 9:4 8:6 7:2 8:4 5:4 4:8`,
    base: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 12; i++) strings(i % 2 ? L : R, t + (i * beat) / 3, beat * 0.28, h(ch - 7 + [0, 4, 7][i % 3]), i % 3 ? 0.16 : 0.3, 0.012)
      organ(L, t, beat * 3.9, h(ch - 7), 0.12)
      for (const k of [0, 2, 4]) choir(k === 2 ? R : L, t, 4 * beat + 0.3, h(ch + 7 + k), 0.065)
      bass(D, t, beat * 1.9, h(ch - 14), 0.44); bass(D, t + beat * 2, beat * 1.9, h(ch - 14), 0.36)
      for (const [q, g, f] of [[0, 1.4, 38], [1.33, 0.7, 52], [2, 1.1, 38], [2.67, 0.7, 52], [3.33, 0.8, 60]]) drum(D, t + q * beat, g, f)
      if (b % 2 === 0) metal(R, t, 3, 466, 0.13, 3.6, [0.5, 1, 1.19, 1.5, 2, 2.74])
    },
    forte: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 12; i++) { lute(i % 2 ? R : L, t + (i * beat) / 3, h(ch + 14 - (i % 6)), 0.5, 0.24, 0.8); drum(D, t + (i * beat) / 3, i % 3 ? 0.4 : 1.3, i % 3 ? 74 : 40) }
      for (const q of [0, 2]) { brass(L, t + q * beat, beat * 1.7, h(ch - 7), 0.46); brass(R, t + q * beat, beat * 1.7, h(ch - 3), 0.34) }
      for (const k of [0, 4, 7]) choir(k === 4 ? R : L, t, 4 * beat + 0.2, h(ch + k + 7), 0.09)
      organ(R, t, beat * 3.9, h(ch), 0.1); metal(D, t, 2, b % 2 ? 233 : 311, 0.2, 4)
    },
  },
}
for (const [id, { score, melody, base, forte }] of Object.entries(THEMES)) {
  MUSIC[`tema_${id}`] = () => song({ ...score, melody: seq(melody), layers: base })
  LAYER[`tema_${id}_forte`] = () => song({ ...score, melody: [], layers: forte })
}
/** fecha o laço cruzando o fim com o começo */
function loopable(ch, s) {
  const n = Math.floor(s * SR)
  const f = ch[0].length - n
  return ch.map((x) => {
    const o = x.slice(0, n)
    for (let i = 0; i < f; i++) { const k = i / f; o[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k) }
    return o
  })
}
function wind(o, g, seedPh) {
  let a = 0
  let b = 0
  const s = o.length / SR
  add(o, 0, s, (t) => {
    a += 0.012 * (noise() - a)
    b += 0.09 * (noise() - b)
    return (a * (2.4 + 1.3 * Math.sin(t * 0.52 + seedPh)) + b * 0.13 * (0.6 + 0.4 * Math.sin(t * 1.1 + seedPh))) * g
  })
}
const AMB = {
  /** dia: vento nas folhas e pássaros espalhados no estéreo */
  ambiente: () => {
    const s = 26
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => wind(o, 1, i * 1.7))
    for (let i = 0; i < 26; i++) {
      const t = 0.6 + rnd() * (s - 2.4)
      const f = 2100 + rnd() * 2700
      const k = 2 + Math.floor(rnd() * 6)
      const g = 0.03 + rnd() * 0.06
      const pan = rnd()
      const step = 0.08 + rnd() * 0.08
      const kind = rnd()
      for (let j = 0; j < k; j++) {
        const f0 = f * (1 + rnd() * 0.2)
        const f1 = f0 * (kind < 0.5 ? 0.8 : 1.25)
        ch.forEach((o, c) => tone(o, t + j * step + c * 0.0004, step * 0.8, f0, f1, g * (c ? pan : 1 - pan), 3))
      }
    }
    ch.forEach((o, i) => reverb(o, 0.38, 1.2, i * 23))
    return loopable(ch, s).map(x => norm(x, 0.6))
  },
  /** noite: grilos em ritmos diferentes, vento grave e uivos ao longe */
  ambiente_noite: () => {
    const s = 26
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => wind(o, 0.85, 2 + i * 1.4))
    for (const [f, gap, g, pan] of [[4300, 0.62, 0.035, 0.2], [4720, 0.81, 0.03, 0.85], [3900, 1.27, 0.026, 0.5], [5150, 0.47, 0.014, 0.65]]) {
      for (let t = rnd(); t < s + 1; t += gap * (0.92 + rnd() * 0.16)) for (let j = 0; j < 3; j++) ch.forEach((o, c) => tone(o, t + j * 0.042, 0.032, f, f * 0.99, g * (c ? pan : 1 - pan), 1.5))
    }
    wolf(ch[0], 6, 0.035); wolf(ch[1], 7.1, 0.022); wolf(ch[1], 19, 0.03)
    ch.forEach((o, i) => reverb(o, 0.5, 1.35, i * 23))
    return loopable(ch, s).map(x => norm(x, 0.55))
  },
  /** Fronteira Gélida: rajadas longas e agudas */
  ambiente_gelo: () => {
    const s = 20
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => {
      wind(o, 1.3, 0.6 + i * 1.9)
      for (let t = 0.2; t < s; t += 3.4 + rnd() * 2) hiss(o, t, 3 + rnd() * 1.6, 520 + rnd() * 380, 820 + rnd() * 500, 0.16, 0.16, 0.6, 1.4)
      for (let k = 0; k < 7; k++) tone(o, rnd() * s, 0.5, 2600 + rnd() * 1800, 2500, 0.02, 5)
      reverb(o, 0.42, 1.3, i * 23)
    })
    return loopable(ch, s).map(x => norm(x, 0.55))
  },
  /** Terras Cinzentas: brasa, borbulha e trovão ao longe */
  ambiente_cinzas: () => {
    const s = 20
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => {
      wind(o, 0.8, 1.1 + i * 1.3)
      hiss(o, 0, s + 1.4, 90, 70, 0.6, 0.5, 0, 0.3)
      for (let k = 0; k < 90; k++) hiss(o, rnd() * s, 0.012 + rnd() * 0.02, 3200 + rnd() * 2400, 1500, 0.4, 0.14, 4, 0.0005)
      for (let k = 0; k < 24; k++) { const t = rnd() * s; tone(o, t, 0.16, 90 + rnd() * 60, 190 + rnd() * 90, 0.12, 3) }
      reverb(o, 0.34, 1.2, i * 23)
    })
    for (const t of [5, 14.5]) ch.forEach((o, i) => { hiss(o, t + i * 0.2, 3.4, 160, 50, 0.8, 0.5, 2.4, 0.3) })
    return loopable(ch, s).map(x => norm(x, 0.55))
  },
  /** Deserto: vento seco, areia correndo e sinos de caravana ao longe */
  ambiente_deserto: () => {
    const s = 22
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => {
      wind(o, 0.95, 0.4 + i * 2.1)
      for (let t = 0.3; t < s - 1; t += 2.6 + rnd() * 2.4) hiss(o, t, 2 + rnd() * 1.5, 2600 + rnd() * 1500, 3800, 0.3, 0.05, 0.9, 0.9)
    })
    for (const t of [4.2, 4.9, 5.8, 15.1, 15.9]) ch.forEach((o, c) => { for (const [m, g] of [[1, 0.03], [2.76, 0.012]]) tone(o, t + c * 0.011, 1.1, 1180 * m * (1 + rnd() * 0.01), 1175 * m, g * (c ? 0.35 : 1), 4) })
    ch.forEach((o, i) => reverb(o, 0.36, 1.35, i * 23))
    return loopable(ch, s).map(x => norm(x, 0.5))
  },
  /** Pântano: sapos em coro, bolhas, insetos e madeira rangendo */
  ambiente_pantano: () => {
    const s = 24
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => wind(o, 0.5, 1 + i * 1.6))
    for (const [f, gap, g, pan] of [[118, 1.9, 0.11, 0.2], [146, 2.7, 0.09, 0.8], [96, 3.6, 0.12, 0.5]]) {
      for (let t = rnd() * 2; t < s + 0.5; t += gap * (0.8 + rnd() * 0.5)) for (let j = 0; j < 7; j++) ch.forEach((o, c) => tone(o, t + j * 0.034, 0.03, f * (1 + j * 0.03), f * 1.15, g * (c ? pan : 1 - pan), 2))
    }
    for (let k = 0; k < 42; k++) { const t = rnd() * s; const f = 180 + rnd() * 260; const p = rnd(); ch.forEach((o, c) => tone(o, t, 0.09, f, f * 2.3, 0.07 * (c ? p : 1 - p), 3)) }
    for (const [f, g, pan] of [[5600, 0.008, 0.3], [6100, 0.006, 0.8]]) for (let t = 0; t < s + 1; t += 0.11) ch.forEach((o, c) => tone(o, t, 0.07, f, f * 1.01, g * (c ? pan : 1 - pan) * (0.5 + 0.5 * Math.sin(t * 0.8)), 1))
    ch.forEach((o, i) => reverb(o, 0.42, 1.3, i * 23))
    return loopable(ch, s).map(x => norm(x, 0.55))
  },
  /** Lua Negra: coruja, lobos e um brilho de vidro */
  ambiente_lua: () => {
    const s = 26
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => wind(o, 0.75, 2.6 + i * 1.2))
    for (const [t, pan] of [[3, 0.25], [12.5, 0.8], [21, 0.4]]) for (const [d, l] of [[0, 0.26], [0.42, 0.14], [0.6, 0.5]]) ch.forEach((o, c) => tone(o, t + d, l, 372, 350, 0.07 * (c ? pan : 1 - pan), 1.4))
    wolf(ch[0], 8, 0.04); wolf(ch[1], 9.2, 0.03); wolf(ch[1], 17.4, 0.035)
    for (let k = 0; k < 16; k++) { const t = rnd() * s; const f = [880, 1046, 1318, 1568][k % 4] * 2; const p = rnd(); ch.forEach((o, c) => tone(o, t, 1.6, f, f, 0.011 * (c ? p : 1 - p), 4)) }
    ch.forEach((o, i) => reverb(o, 0.55, 1.4, i * 23))
    return loopable(ch, s).map(x => norm(x, 0.55))
  },
  /** Reino Celestial: ar aberto, sinos de vento e um acorde que respira */
  ambiente_celestial: () => {
    const s = 24
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => wind(o, 0.7, 0.2 + i * 2.3))
    for (const [f, ph] of [[196, 0], [293.66, 1.4], [392, 2.6], [493.88, 4]]) ch.forEach((o, c) => add(o, 0, s + 1.4, t => Math.sin(t * f * 6.2832 + c) * 0.016 * (0.5 + 0.5 * Math.sin(t * 0.5236 + ph))))
    for (let k = 0; k < 34; k++) { const t = rnd() * s; const f = [1174, 1318, 1568, 1760, 2349][Math.floor(rnd() * 5)]; const p = rnd(); ch.forEach((o, c) => tone(o, t, 1.3, f, f, 0.022 * (c ? p : 1 - p), 4)) }
    ch.forEach((o, i) => reverb(o, 0.5, 1.4, i * 23))
    return loopable(ch, s).map(x => norm(x, 0.5))
  },
  /** Abismo: fundo grave que pulsa, sussurros e pedra que estala */
  ambiente_abismo: () => {
    const s = 24
    const ch = [buf(s + 1.5), buf(s + 1.5)]
    ch.forEach((o, i) => {
      wind(o, 0.55, 3 + i * 1.5)
      add(o, 0, s + 1.4, t => (Math.sin(t * 41 * 6.2832) + 0.6 * Math.sin(t * 61.5 * 6.2832 + i) + 0.3 * Math.sin(t * 43.5 * 6.2832)) * 0.1 * (0.55 + 0.45 * Math.sin(t * 0.7854 + i * 0.7)))
      for (let t = 0.8 + i; t < s - 2; t += 2.2 + rnd() * 2.6) for (let j = 0; j < 5; j++) hiss(o, t + j * 0.15, 0.13, 1500 + rnd() * 1600, 1200 + rnd() * 900, 1.2, 0.07, 1.5, 0.03)
      for (let k = 0; k < 9; k++) hiss(o, rnd() * s, 0.05, 900, 300, 1, 0.16, 4, 0.001)
    })
    ch.forEach((o, i) => reverb(o, 0.6, 1.45, i * 23))
    return loopable(ch, s).map(x => norm(x, 0.55))
  },
  /** rajadas da nevasca, da tempestade de areia e do vento celeste, por cima do ambiente */
  vendaval: () => {
    const s = 12
    const ch = [buf(s + 1.2), buf(s + 1.2)]
    ch.forEach((o, i) => {
      wind(o, 2, i * 1.3)
      for (let t = 0; t < s; t += 1.5 + rnd()) hiss(o, t, 2.2, 620 + rnd() * 500, 1100 + rnd() * 600, 0.3, 0.2, 0.7, 0.8)
    })
    return loopable(ch, s).map(x => norm(x, 0.6))
  },
  /** chuva para tempestades */
  chuva: () => {
    const s = 12
    const ch = [buf(s + 1.2), buf(s + 1.2)]
    ch.forEach((o, i) => {
      wind(o, 0.5, i)
      let a = 0
      let b = 0
      add(o, 0, s + 1.2, () => { const n = noise(); a += 0.5 * (n - a); b += 0.05 * (a - b); return (a - b) * 0.22 })
      for (let j = 0; j < 420; j++) hiss(o, rnd() * (s + 1), 0.012, 2400 + rnd() * 3800, 1500, 0.4, 0.1 + rnd() * 0.12, 5, 0.0005)
    })
    return loopable(ch, s).map(x => norm(x, 0.6))
  },
}

/* ---------------------------------------------------------------- gravação */
function wav(ch) {
  const n = ch[0].length
  const c = ch.length
  const b = Buffer.alloc(44 + n * c * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22)
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40)
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(ch[k][i] * 32767))), 44 + (i * c + k) * 2)
  return b
}
/* ------------------------------------------------------------ gravações reais (CC0, ver docs/SONS.md) */
const RAW = new Map()
const raw = (f) => {
  if (!RAW.has(f)) {
    const b = execFileSync('ffmpeg', ['-v', 'error', '-i', new URL(`./sons/${f}.mp3`, import.meta.url).pathname, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 26 })
    const x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
    let m = 1e-6
    for (const v of x) m = Math.max(m, Math.abs(v))
    RAW.set(f, x.map(v => v / m))
  }
  return RAW.get(f)
}
/** Camada de uma gravação: de onde ler, quando entra, quanto dura, força, rotação (menor é mais grave) e cortes de grave e agudo em Hz. */
function rec(o, f, { from = 0, at = 0, len = 0.5, g = 1, rate = 1, hp = 30, lp = 16000, out = 0.3 } = {}) {
  const x = raw(f)
  const i0 = from * SR
  const a = 1 - Math.exp(-TAU * lp / SR)
  const b = 1 - Math.exp(-TAU * hp / SR)
  let l = 0
  let h = 0
  add(o, at, Math.min(len, (x.length - i0) / SR / rate), (t, k) => {
    const q = i0 + t * SR * rate
    const j = Math.floor(q)
    const v = (x[j] ?? 0) + ((x[j + 1] ?? 0) - (x[j] ?? 0)) * (q - j)
    l += a * (v - l)
    h += b * (l - h)
    return (l - h) * g * Math.min(1, t * 1500) * Math.min(1, (1 - k) / out)
  })
}
/** As três solturas de arco gravadas, com um pouco do tranco grave da madeira e o ar da flecha partindo. */
function shot(o, n, { at = 0, g = 1, rate = 1, body = 0.35, air = 0.3 } = {}) {
  const [f, from, len] = [['arco_longo', 0.1, 0.2], ['arco_seco', 0.03, 0.18], ['arco_alvo', 0.24, 0.13]][n % 3]
  rec(o, f, { from, at, len: len / rate, g, rate })
  if (body) rec(o, 'arco_solta', { from: 0.07, at, len: 0.16 / rate, g: g * body, rate, lp: 2600, out: 0.6 })
  if (air) rec(o, `vento_${[1, 9, 6][n % 3]}`, { at: at + 0.03, len: 0.22, g: g * air, rate: rate * 0.8, hp: 500, lp: 6500, out: 0.6 })
}
/** cada som: duração e uma receita por gravação sorteável */
const REAL = {
  arco: [0.36, 3, (o, n) => shot(o, n)],
  arco_forte: [0.62, 1, (o) => { shot(o, 0, { g: 1, rate: 0.8, body: 0.8, air: 0 }); shot(o, 1, { g: 0.5, rate: 0.75, body: 0, air: 0 }); rec(o, 'vento_7', { at: 0.03, len: 0.4, g: 0.6, rate: 0.5, hp: 200, out: 0.7 }); thump(o, 0.002, 60, 0.35, 0.12) }],
  arco_leque: [0.5, 2, (o, n) => { for (let i = 0; i < 6; i++) shot(o, i + n, { at: i * 0.017 + rnd() * 0.01, g: 0.6, rate: 0.9 + rnd() * 0.25, body: 0.25, air: 0.5 }) }],
  flecha: [0.3, 3, (o, n) => shot(o, n, { rate: 1.16 + n * 0.05, body: 0.2, air: 0.35 })],
  flecha_hit: [0.3, 3, (o, n) => { rec(o, ...[['flecha_madeira', { from: 0.1, len: 0.2 }], ['arco_alvo', { from: 0.43, len: 0.2 }], ['besta_alvo', { from: 0.71, len: 0.2 }]][n]); rec(o, 'wood_03', { len: 0.14, g: 0.3, rate: 0.7, lp: 1800, out: 0.6 }) }],
  besta: [0.38, 3, (o, n) => { rec(o, ['besta_curta', 'besta_seca', 'besta_mola'][n], { len: 0.34, out: 0.5 }); rec(o, 'vento_4', { at: 0.04, len: 0.2, g: 0.25, rate: 0.7, out: 0.6 }) }],
  catapulta: [1, 1, (o) => { rec(o, 'besta_pesada', { len: 0.5, g: 0.6, rate: 0.6, lp: 4000, out: 0.6 }); rec(o, 'wood_03', { at: 0.1, len: 0.5, g: 1, rate: 0.45, out: 0.5 }); rec(o, 'wood_05', { at: 0.11, len: 0.4, g: 0.5, rate: 0.6 }); rec(o, 'golpe_grave', { at: 0.14, len: 0.8, g: 0.9, rate: 0.8, out: 0.5 }); thump(o, 0.1, 46, 0.7, 0.22) }],
  espada: [0.4, 3, (o, n) => { rec(o, `vento_${[3, 4, 8][n]}`, { len: 0.24, g: 0.8, rate: 0.72 }); rec(o, `blade_0${n + 1}`, { at: 0.02, len: 0.32, g: 0.5, rate: 0.95, out: 0.6 }) }],
  impacto: [0.42, 3, (o, n) => { rec(o, `aco_${[6, 4, 3][n]}`, { from: [0, 0.18, 0.2][n], len: 0.34, g: 0.5, rate: 0.9, lp: 9000, out: 0.7 }); rec(o, `wood_0${[3, 5, 1][n]}`, { len: 0.16, g: 0.6, rate: 0.5, lp: 1500, out: 0.6 }); thump(o, 0, 74 + n * 7, 0.6, 0.13) }],
  maca: [0.48, 3, (o, n) => { rec(o, 'golpe_forte', { from: 0.05, len: 0.4, g: 0.9, rate: 0.72 + n * 0.05, lp: 5000, out: 0.5 }); rec(o, `vento_${[8, 7, 4][n]}`, { at: 0.05, len: 0.3, g: 0.45, rate: 0.5, out: 0.6 }) }],
  maca_hit: [0.52, 3, (o, n) => { rec(o, `metal_0${n + 1}`, { from: [0.17, 0.16, 0.14][n], len: 0.42, g: 0.5, rate: 0.72, lp: 6000, out: 0.7 }); rec(o, 'wood_03', { len: 0.24, g: 0.8, rate: 0.42, lp: 1600, out: 0.5 }); thump(o, 0, 54 + n * 5, 0.8, 0.18) }],
  escudo: [0.7, 3, (o, n) => { rec(o, `choque_${[2, 4, 8][n]}`, { from: [0.03, 0.04, 0.13][n], len: 0.66, g: 0.8, rate: 0.8, lp: 9000, out: 0.8 }); thump(o, 0, 92, 0.6, 0.16) }],
  cajado: [0.6, 3, (o, n) => { rec(o, `spell_0${1 + n % 2}`, { from: n % 2 ? 0 : 0.05, len: 0.52, g: 0.8, rate: [0.9, 0.85, 1.05][n], out: 0.5 }); rec(o, 'feitico', { from: 0.03, len: 0.3, g: 0.35, rate: 1.1 + n * 0.1, lp: 3500, out: 0.8 }); rec(o, 'vento_7', { len: 0.3, g: 0.3, rate: 0.6, out: 0.6 }) }],
  magia: [1.1, 1, (o) => { rec(o, 'feitico', { len: 1.05, g: 0.9, rate: 1.12, out: 0.4 }); rec(o, 'spell_01', { len: 0.6, g: 0.3, rate: 0.8 }) }],
  fogo: [1.1, 3, (o, n) => { rec(o, ['fogo_sopro', 'fogo_magia', 'spell_fire_06'][n], { len: 1, g: 0.9, rate: [1, 0.85, 0.92][n], out: 0.5 }); thump(o, 0, 50, 0.4, 0.2) }],
  /* golpes da tropa: mesmos materiais dos do herói, mais curtos, graves e secos, para a massa não cobrir quem joga */
  tropa_golpe: [0.24, 3, (o, n) => { rec(o, `vento_${[6, 9, 1][n]}`, { len: 0.18, g: 0.5, rate: 0.62, lp: 3600 }); rec(o, `wood_0${[2, 1, 3][n]}`, { at: 0.03, len: 0.13, g: 0.6, rate: 0.62, lp: 1700, out: 0.6 }) }],
  tropa_baque: [0.26, 3, (o, n) => { rec(o, `aco_${[1, 2, 5][n]}`, { from: [0.02, 0.1, 0.06][n], len: 0.16, g: 0.28, rate: 0.74, lp: 4200, out: 0.8 }); rec(o, `wood_0${[5, 3, 2][n]}`, { len: 0.14, g: 0.7, rate: 0.5, lp: 1300, out: 0.6 }); thump(o, 0, 96 + n * 9, 0.35, 0.08) }],
  /** o herói leva um golpe: couro, carne e a placa que cede */
  ferido: [0.44, 3, (o, n) => { rec(o, 'golpe_grave', { from: 0.02, len: 0.36, g: 0.9, rate: 0.95 + n * 0.08, lp: 2600, out: 0.6 }); rec(o, `metal_0${n + 1}`, { from: 0.15, len: 0.16, g: 0.24, rate: 0.6, lp: 2800, out: 0.8 }); thump(o, 0, 64 + n * 6, 0.9, 0.16) }],
  /** recruta: fivelas, botas e a lança que bate no chão */
  recruta: [0.8, 1, (o) => { rec(o, 'metal_02', { from: 0.14, len: 0.24, g: 0.4, rate: 0.8, lp: 6000 }); rec(o, 'wood_05', { at: 0.12, len: 0.2, g: 0.5, rate: 0.6, lp: 1800 }); rec(o, 'wood_03', { at: 0.34, len: 0.34, g: 1, rate: 0.55, lp: 2600, out: 0.5 }); rec(o, 'aco_5', { at: 0.35, len: 0.3, g: 0.3, rate: 0.85, lp: 7000, out: 0.8 }); thump(o, 0.34, 70, 0.7, 0.14); reverb(o, 0.18, 0.7) }],
  /** reparo: dois golpes de marreta na pedra */
  reparo: [0.9, 2, (o, n) => { for (const [t, g, k] of [[0, 0.85, 1], [0.3, 1, 2]]) { rec(o, `stones_0${1 + (k + n) % 3}`, { at: t, len: 0.36, g: 0.7 * g, rate: 0.85, out: 0.6 }); rec(o, 'metal_01', { from: 0.16, at: t, len: 0.14, g: 0.3 * g, rate: 1.2, lp: 7000 }); thump(o, t, 104, 0.6 * g, 0.1) } reverb(o, 0.14, 0.6) }],
  /** melhoria de uma construção: pedra, cavilha de ferro e a viga que encaixa */
  evoluir: [1.2, 1, (o) => { rec(o, 'stones_02', { len: 0.45, g: 0.7, rate: 0.75 }); rec(o, 'metal_03', { from: 0.12, at: 0.28, len: 0.4, g: 0.45, rate: 0.72, lp: 6500, out: 0.7 }); rec(o, 'wood_03', { at: 0.56, len: 0.4, g: 1, rate: 0.45, out: 0.5 }); thump(o, 0.56, 54, 1, 0.24); brass(o, 0.56, 0.6, 73.4, 0.24); reverb(o, 0.24, 0.9) }],
  /** trinco de ferro que fecha: confirmação */
  confirmar: [0.5, 1, (o) => { rec(o, 'metal_02', { from: 0.14, len: 0.1, g: 0.5, rate: 1.05, lp: 7000 }); rec(o, 'metal_01', { from: 0.16, at: 0.09, len: 0.3, g: 0.6, rate: 0.66, lp: 5200, out: 0.7 }); rec(o, 'wood_03', { at: 0.09, len: 0.2, g: 0.8, rate: 0.6, lp: 1800 }); thump(o, 0.09, 76, 0.8, 0.14) }],
  /** madeira e couro que recuam: voltar e fechar */
  voltar: [0.26, 1, (o) => { rec(o, 'vento_6', { len: 0.2, g: 0.5, rate: 0.5, lp: 1800, out: 0.8 }); rec(o, 'wood_02', { at: 0.05, len: 0.16, g: 0.7, rate: 0.55, lp: 1500, out: 0.6 }) }],
  hit_madeira: [0.34, 3, (o, n) => { rec(o, `wood_0${[1, 2, 5][n]}`, { len: 0.32, rate: 0.85, out: 0.5 }); thump(o, 0, 105, 0.35, 0.1) }],
  hit_pedra: [0.5, 3, (o, n) => { rec(o, `stones_0${n + 1}`, { from: [0, 0.28, 0][n], len: 0.45, g: 0.8, rate: 0.9, out: 0.6 }); thump(o, 0, 84, 0.6, 0.12) }],
}

const out = new URL('../public/audio/', import.meta.url).pathname
mkdirSync(join(out, 'sfx'), { recursive: true })
mkdirSync(join(out, 'musica'), { recursive: true })
const tmp = mkdtempSync(join(tmpdir(), 'eb-audio-'))
const filter = process.argv[2]
const jobs = []
const wanted = name => !filter || name.includes(filter)
/** maior pico do MP3 já decodificado, em dBFS: a compressão pode passar de 0 mesmo com a onda original abaixo */
const peakOf = async (f) => {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'astats=metadata=0:measure_perchannel=none', '-f', 'null', '-'])
  return Number(stderr.match(/Peak level dB: (-?[\d.]+)/)?.[1] ?? 0)
}
const CEIL = -1
async function encode(ch, name, rate) {
  const f = join(tmp, name.replaceAll('/', '_') + '.wav')
  const mp3 = join(out, name + '.mp3')
  for (let i = 0; i < 4; i++) {
    writeFileSync(f, wav(ch))
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-codec:a', 'libmp3lame', '-b:a', rate, mp3])
    const over = (await peakOf(mp3)) - CEIL
    if (over <= 0) return
    const k = Math.pow(10, -(over + 0.15) / 20)
    for (const x of ch) for (let n = 0; n < x.length; n++) x[n] *= k
  }
}
const save = (ch, name, rate) => { if (wanted(name)) jobs.push(encode(ch(), name, rate)) }
/** força percebida: a janela de 80 ms mais forte */
const loud = (x) => {
  const n = Math.min(x.length, Math.round(0.08 * SR))
  let s = 0
  let m = 0
  for (let i = 0; i < x.length; i++) { s += x[i] * x[i]; if (i >= n) s -= x[i - n] * x[i - n]; if (i >= n - 1) m = Math.max(m, s / n) }
  return Math.sqrt(m) || 1e-6
}
/** as gravações sorteadas de um mesmo som saem com a mesma força: a mais forte desce, a mais fraca sobe sem passar do teto */
const even = (takes) => {
  if (takes.length < 2) return takes
  const l = takes.map(loud)
  const mid = Math.exp(l.reduce((a, v) => a + Math.log(v), 0) / l.length)
  return takes.map((x, i) => x.map(v => Math.tanh((v * mid) / l[i] / 0.95) * 0.95))
}
/** golpes repetidos têm três gravações diferentes, sorteadas pelo jogo */
const VARY = ['morte', 'passo', 'martelo']
const takesOf = (id, n, make, rate) => {
  const names = Array.from({ length: n }, (_, i) => `sfx/${i ? `${id}_${i + 1}` : id}`)
  if (!names.some(wanted)) return
  even(names.map((name, i) => make(i, name.slice(4)))).forEach((x, i) => jobs.push(encode([x], names[i], rate)))
}
for (const [id, [s, f]] of Object.entries(FX)) {
  takesOf(id, VARY.includes(id) ? 3 : 1, (_, name) => {
    seed = 1 + [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 99991
    const o = buf(s)
    f(o)
    const e = Math.min(o.length, 900)
    for (let i = 0; i < e; i++) o[o.length - 1 - i] *= i / e
    return norm(o, 0.88, 1.5)
  }, '72k')
}
for (const [id, [s, takes, f]] of Object.entries(REAL)) takesOf(id, takes, (v) => { seed = 8 + v; const o = buf(s); f(o, v); return norm(o, 0.88) }, '80k')
for (const [id, f] of Object.entries(MUSIC)) save(() => { seed = 77; return f() }, `musica/${id}`, '96k')
// a camada entra em um canal só: metade da memória, e a base já abre o estéreo
for (const [id, f] of Object.entries(LAYER)) save(() => { seed = 77; const [l, r] = f(); return [l.map((v, i) => (v + r[i]) * 0.5)] }, `musica/${id}`, '64k')
for (const [id, f] of Object.entries(AMB)) save(() => { seed = 99; return f() }, id, '64k')
await Promise.all(jobs)
rmSync(tmp, { recursive: true, force: true })
console.log(`${jobs.length} arquivos de áudio gerados`)
