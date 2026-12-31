/**
 * Gera TODOS os sons do jogo por síntese (nenhuma amostra de terceiros).
 * Uso: node scripts/build-audio.mjs [filtro]   — requer ffmpeg com libmp3lame.
 */
import { execFile } from 'node:child_process'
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
function reverb(x, wet = 0.25, size = 1) {
  const out = new Float32Array(x.length)
  for (const [d, fb] of [[1557, 0.8], [1617, 0.79], [1491, 0.81], [1422, 0.8], [1277, 0.82]]) {
    const n = Math.round(d * size)
    const b = new Float32Array(n)
    let i = 0
    let lp = 0
    for (let k = 0; k < x.length; k++) {
      const v = b[i]
      lp = v * 0.65 + lp * 0.35
      b[i] = x[k] + lp * fb
      out[k] += v * 0.2
      i = (i + 1) % n
    }
  }
  for (const d of [225, 556]) {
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
function norm(x, peak = 0.9, drive = 1) {
  let m = 0
  for (const v of x) m = Math.max(m, Math.abs(v))
  const k = m ? drive / m : 1
  for (let i = 0; i < x.length; i++) x[i] = (Math.tanh(x[i] * k) / Math.tanh(drive)) * peak
  return x
}

/* ---------------------------------------------------------------- efeitos */
const FX = {
  espada: [0.32, (o) => { hiss(o, 0, 0.2, 900, 5200, 0.5, 0.7, 3, 0.05); hiss(o, 0.06, 0.18, 5200, 1500, 0.4, 0.4, 5); metal(o, 0.07, 0.22, 2400, 0.08, 8) }],
  impacto: [0.35, (o) => { tone(o, 0, 0.14, 210, 60, 0.9, 6); hiss(o, 0, 0.09, 2600, 700, 0.8, 0.9, 6); metal(o, 0.005, 0.3, 1750, 0.22, 9) }],
  escudo: [0.5, (o) => { tone(o, 0, 0.16, 300, 110, 0.8, 6); metal(o, 0, 0.48, 760, 0.45, 8, [1, 1.38, 2.05, 2.71, 3.93]); hiss(o, 0, 0.05, 3200, 1200, 0.7, 0.7, 5) }],
  flecha: [0.32, (o) => { pluck(o, 0, 170, 0.14, 0.9, 0.7); hiss(o, 0.02, 0.26, 4200, 1600, 0.35, 0.5, 4, 0.02) }],
  flecha_hit: [0.22, (o) => { tone(o, 0, 0.09, 340, 120, 0.9, 6); hiss(o, 0, 0.06, 1800, 700, 0.8, 0.8, 6); pluck(o, 0.01, 95, 0.16, 0.5, 0.9) }],
  canhao: [1.1, (o) => { tone(o, 0, 0.7, 130, 32, 1.2, 5); hiss(o, 0, 0.6, 1500, 90, 0.7, 1.1, 5); hiss(o, 0.02, 1, 500, 80, 0.9, 0.5, 4); reverb(o, 0.25) }],
  explosao: [1.5, (o) => { tone(o, 0, 0.9, 100, 26, 1.2, 4.5); hiss(o, 0, 1.2, 2200, 70, 0.8, 1.3, 5); for (let i = 0; i < 14; i++) hiss(o, 0.1 + rnd() * 0.8, 0.06, 900 + rnd() * 2600, 400, 0.6, 0.25 * (1 - i / 16), 6); reverb(o, 0.3) }],
  fogo: [0.8, (o) => { hiss(o, 0, 0.7, 380, 1500, 0.6, 0.9, 3, 0.06); hiss(o, 0.05, 0.6, 2400, 700, 0.5, 0.4, 4, 0.08); for (let i = 0; i < 10; i++) hiss(o, 0.15 + rnd() * 0.5, 0.02, 3500, 2200, 0.4, 0.4, 5) }],
  gelo: [0.9, (o) => { [2093, 2637, 3136, 3951, 4699].forEach((f, i) => tone(o, i * 0.035, 0.6, f * 1.01, f, 0.22, 7)); hiss(o, 0, 0.35, 7000, 2500, 0.3, 0.5, 5); reverb(o, 0.35, 0.8) }],
  raio: [0.7, (o) => { let s = 0; add(o, 0, 0.45, (t, k) => { if (rnd() < 0.02) s = noise(); return (s * 0.7 + noise() * 0.4) * Math.exp(-6 * k) * (Math.sin(t * 700) > -0.3 ? 1 : 0.2) }); tone(o, 0, 0.3, 1500, 90, 0.5, 5, 'saw'); tone(o, 0.03, 0.5, 90, 40, 0.6, 5) }],
  magia: [0.7, (o) => { tone(o, 0, 0.5, 420, 1250, 0.4, 3); tone(o, 0.04, 0.5, 633, 1880, 0.25, 3.4); hiss(o, 0, 0.45, 1400, 6000, 0.25, 0.3, 3, 0.05); reverb(o, 0.35, 0.8) }],
  cura: [1.2, (o) => { [523, 659, 784, 1047].forEach((f, i) => { tone(o, i * 0.08, 0.9, f, f, 0.35, 5); tone(o, i * 0.08, 0.7, f * 2, f * 2, 0.1, 6) }); reverb(o, 0.4) }],
  construir: [0.7, (o) => { for (const [t, g] of [[0, 1], [0.2, 0.8], [0.4, 0.95]]) { tone(o, t, 0.11, 420, 160, g, 7); hiss(o, t, 0.06, 1700, 600, 0.7, g, 6); pluck(o, t, 130, 0.14, 0.6 * g, 0.9) } reverb(o, 0.15, 0.6) }],
  pronto: [0.9, (o) => { pluck(o, 0, 392, 0.7, 0.8); pluck(o, 0.1, 523, 0.7, 0.8); pluck(o, 0.2, 784, 0.7, 0.9); tone(o, 0, 0.12, 300, 120, 0.6, 6); reverb(o, 0.3) }],
  destruir: [1.7, (o) => { for (let i = 0; i < 26; i++) { const t = Math.pow(rnd(), 1.6) * 1.1; const g = 1 - t * 0.7; tone(o, t, 0.15, 90 + rnd() * 260, 45, 0.5 * g, 6); hiss(o, t, 0.12, 500 + rnd() * 1700, 220, 0.8, 0.6 * g, 6) } hiss(o, 0, 1.5, 700, 90, 0.9, 0.6, 3); reverb(o, 0.25) }],
  moeda: [0.4, (o) => { metal(o, 0, 0.34, 3300, 0.5, 8, [1, 1.62, 2.41]); metal(o, 0.055, 0.32, 4150, 0.5, 8, [1, 1.58, 2.3]) }],
  nivel: [2, (o) => { [293.7, 440, 587.3, 740, 880, 1174.7].forEach((f, i) => { pluck(o, i * 0.075, f, 1.3, 0.6); tone(o, i * 0.075, 1.4, f, f, 0.2, 4) }); brass(o, 0.45, 1.3, 293.7, 0.35); brass(o, 0.45, 1.3, 440, 0.3); brass(o, 0.45, 1.3, 587.3, 0.25); reverb(o, 0.4) }],
  carta: [0.6, (o) => { hiss(o, 0, 0.16, 1800, 5200, 0.4, 0.6, 3, 0.04); pluck(o, 0.09, 659, 0.45, 0.6); pluck(o, 0.15, 988, 0.45, 0.6); reverb(o, 0.25, 0.7) }],
  chefe: [3.6, (o) => { for (const [f, g] of [[55, 0.6], [73.4, 0.5], [110, 0.4], [116.5, 0.3]]) brass(o, 0.1, 2.8, f, g, 0.5); for (const t of [0, 0.5, 0.75, 1.5]) drum(o, t, 1.2, 46); hiss(o, 0, 2.6, 220, 70, 0.9, 0.35, 1.5, 0.4); reverb(o, 0.45, 1.2) }],
  wave: [2.6, (o) => { brass(o, 0, 0.42, 146.8, 0.6); brass(o, 0.45, 1.7, 220, 0.65); brass(o, 0.45, 1.7, 146.8, 0.4); drum(o, 0, 1, 60); drum(o, 0.45, 1.1, 55); reverb(o, 0.42, 1.15) }],
  vitoria: [2.6, (o) => { [[0, 293.7], [0.16, 370], [0.32, 440], [0.52, 587.3]].forEach(([t, f], i) => { brass(o, t, i === 3 ? 1.6 : 0.24, f, 0.5); pluck(o, t, f * 2, 0.8, 0.3) }); brass(o, 0.52, 1.6, 440, 0.32); brass(o, 0.52, 1.6, 370, 0.3); drum(o, 0.52, 0.9, 70); reverb(o, 0.4) }],
  derrota: [4, (o) => { [[0, 220], [0.6, 207.6], [1.2, 174.6], [1.9, 146.8]].forEach(([t, f], i) => { brass(o, t, i === 3 ? 1.9 : 0.66, f, 0.5, 0.12); brass(o, t, i === 3 ? 1.9 : 0.66, f / 2, 0.4, 0.12) }); drum(o, 0, 1, 50); drum(o, 1.9, 1.2, 42); reverb(o, 0.45, 1.25) }],
  morte: [0.45, (o) => { tone(o, 0, 0.2, 190, 80, 0.6, 5, 'tri'); hiss(o, 0, 0.12, 900, 300, 0.7, 0.6, 5); tone(o, 0.14, 0.16, 110, 50, 0.9, 6); hiss(o, 0.14, 0.14, 1400, 300, 0.8, 0.5, 6) }],
  heroi_morte: [2.6, (o) => { brass(o, 0, 0.7, 233, 0.5, 0.06); brass(o, 0.5, 1.7, 185, 0.5, 0.1); brass(o, 0.5, 1.7, 92.5, 0.4, 0.1); drum(o, 0, 1.2, 48); metal(o, 0.1, 0.9, 900, 0.2, 6); reverb(o, 0.45) }],
  esquiva: [0.32, (o) => { hiss(o, 0, 0.28, 500, 2600, 0.45, 0.9, 3, 0.07); hiss(o, 0.12, 0.16, 2600, 500, 0.6, 0.4, 5) }],
  cavalo: [0.62, (o) => { for (const [t, g] of [[0, 1], [0.13, 0.7], [0.3, 0.95], [0.43, 0.65]]) { tone(o, t, 0.07, 260, 90, g, 6); hiss(o, t, 0.05, 1200, 400, 0.8, g * 0.8, 6) } }],
  passo: [0.14, (o) => { hiss(o, 0, 0.1, 900, 300, 0.9, 0.9, 5); tone(o, 0, 0.07, 130, 60, 0.6, 6) }],
  clique: [0.14, (o) => { pluck(o, 0, 520, 0.12, 0.6, 0.9); tone(o, 0, 0.05, 900, 400, 0.6, 7); hiss(o, 0, 0.02, 3000, 1500, 0.6, 0.5, 5) }],
  erro: [0.3, (o) => { tone(o, 0, 0.12, 150, 130, 0.8, 3, 'tri'); tone(o, 0.13, 0.16, 118, 100, 0.8, 4, 'tri') }],
  item: [0.9, (o) => { metal(o, 0, 0.5, 1450, 0.35, 7, [1, 1.5, 2.1, 3.2]); pluck(o, 0.05, 784, 0.6, 0.6); pluck(o, 0.13, 1175, 0.6, 0.6); reverb(o, 0.3, 0.8) }],
  trombeta: [1.2, (o) => { brass(o, 0, 0.2, 293.7, 0.6); brass(o, 0.21, 0.2, 293.7, 0.6); brass(o, 0.42, 0.55, 440, 0.7); reverb(o, 0.35) }],
  terremoto: [1.9, (o) => { for (const t of [0, 0.16, 0.34]) { tone(o, t, 0.9, 82, 24, 1, 4); hiss(o, t, 0.7, 700, 60, 0.9, 0.9, 5) } for (let i = 0; i < 12; i++) hiss(o, 0.2 + rnd(), 0.06, 800 + rnd() * 1500, 300, 0.7, 0.3, 6); reverb(o, 0.25) }],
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
function drum(o, at, g, f = 62) {
  tone(o, at, 0.5, f * 2.3, f, 0.9 * g, 5)
  hiss(o, at, 0.07, 900, 250, 0.9, 0.6 * g, 6)
}
function tamb(o, at, g) {
  hiss(o, at, 0.09, 7800, 6200, 0.35, 0.35 * g, 5)
}

/* ---------------------------------------------------------------- música */
const MODE = { dorico: [0, 2, 3, 5, 7, 9, 10], eolio: [0, 2, 3, 5, 7, 8, 10], frigio: [0, 1, 3, 5, 7, 8, 10] }
const hz = (root, mode, deg) => {
  const o = Math.floor(deg / 7)
  return root * Math.pow(2, o + MODE[mode][((deg % 7) + 7) % 7] / 12)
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
  reverb(R, 0.42, 1.19)
  // a cauda da reverberação volta para o começo: a repetição não tem emenda audível
  const n = Math.floor(len * SR)
  const out = [new Float32Array(n), new Float32Array(n)]
  for (let i = 0; i < L.length; i++) {
    out[0][i % n] += L[i] + R[i] * 0.42 + D[i] * 0.9
    out[1][i % n] += R[i] + L[i] * 0.42 + D[i] * 0.9
  }
  return out.map(x => norm(x, 0.8, 1.3))
}
const seq = s => s.trim().split(/\s+/).map((x) => { const [d, u, i] = x.split(':'); return [d === '-' ? null : Number(d), Number(u), i] })
const MUSIC = {
  menu: () => song({
    bpm: 76, bars: 24, root: 146.83, mode: 'dorico', chords: [0, 0, 3, 0, 5, 3, 4, 4],
    melody: seq(`-:16 4:2 5:1 4:1 2:2 0:2 3:2 4:1 3:1 1:4 4:2 5:1 7:1 6:2 4:2 5:1 4:1 2:1 1:1 0:4
      7:3 6:1 5:2 4:2 5:2 3:2 4:4 2:2 3:1 4:1 5:2 4:2 1:1 2:1 1:2 0:4 -:8 4:2 7:2 6:1 5:1 4:2 2:2 4:2 1:4 0:8`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      const arp = [0, 4, 7, 9, 7, 4, 2, 4]
      for (let i = 0; i < 8; i++) pluck(i % 2 ? L : R, t + i * beat * 0.5, h(ch + arp[i] - 7), 1.7, 0.42 * (i === 0 ? 1.2 : 1), 0.42)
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
        pluck(R, t + i * beat * 0.5, h(ch + p[i] - 7), 0.5, 0.42, 0.6)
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
  chefe: () => song({
    bpm: 132, bars: 32, root: 130.81, mode: 'frigio', chords: [0, 0, 1, 0, 5, 1, 3, 1],
    melody: seq(`-:16 0:3:b 1:1:b 0:4:b 4:3:b 5:1:b 4:4:b 7:3:b 5:1:b 4:2:b 3:2:b 1:4:b 0:4:b
      -:32 0:1:b 0:1:b 1:2:b 3:4:b 5:2:b 4:2:b 1:4:b 7:4:b 8:4:b 5:4:b 4:4:b`),
    layers: ({ b, t, beat, ch, h, L, R, D }) => {
      for (let i = 0; i < 8; i++) strings(i % 2 ? L : R, t + i * beat * 0.5, beat * 0.36, h(ch - 14 + (i === 3 || i === 6 ? 7 : 0)), 0.32, 0.015)
      brass(L, t, beat * 1.4, h(ch - 7), 0.3)
      choir(R, t, 4 * beat + 0.2, h(ch), 0.08)
      choir(L, t, 4 * beat + 0.2, h(ch + 4), 0.055)
      for (const [q, g, f] of [[0, 1.2, 46], [0.75, 0.6, 60], [1.5, 0.9, 50], [2, 1.1, 46], [2.75, 0.6, 60], [3, 0.7, 66], [3.5, 0.8, 56]]) drum(D, t + q * beat, g, f)
      for (let i = 0; i < 4; i++) tamb(D, t + i * beat + beat / 2, 0.55)
      if (b % 4 === 3) metal(D, t + beat * 3, 1.6, 320, 0.12, 5)
    },
  }),
}
function ambient() {
  const s = 24
  const o = buf(s)
  let a = 0
  let b = 0
  add(o, 0, s, (t) => {
    a += 0.012 * (noise() - a)
    b += 0.1 * (noise() - b)
    return a * (2.4 + 1.2 * Math.sin((t / s) * TAU * 3)) + b * 0.1 * (0.6 + 0.4 * Math.sin((t / s) * TAU * 5 + 1))
  })
  for (let i = 0; i < 15; i++) {
    const t = 0.6 + rnd() * (s - 2.4)
    const f = 2300 + rnd() * 2300
    const k = 2 + Math.floor(rnd() * 5)
    const g = 0.03 + rnd() * 0.05
    for (let j = 0; j < k; j++) tone(o, t + j * (0.09 + rnd() * 0.05), 0.08, f * (1 + rnd() * 0.25), f * (0.85 + rnd() * 0.3), g, 3)
  }
  reverb(o, 0.35, 1.2)
  const f = Math.floor(0.5 * SR)
  for (let i = 0; i < f; i++) { o[i] *= i / f; o[o.length - 1 - i] *= i / f }
  return [norm(o, 0.6)]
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
const out = new URL('../public/audio/', import.meta.url).pathname
mkdirSync(join(out, 'sfx'), { recursive: true })
mkdirSync(join(out, 'musica'), { recursive: true })
const tmp = mkdtempSync(join(tmpdir(), 'eb-audio-'))
const filter = process.argv[2]
const jobs = []
const save = (ch, name, rate) => {
  if (filter && !name.includes(filter)) return
  const f = join(tmp, name.replaceAll('/', '_') + '.wav')
  writeFileSync(f, wav(ch()))
  jobs.push(run('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-codec:a', 'libmp3lame', '-b:a', rate, join(out, name + '.mp3')]))
}
for (const [id, [s, f]] of Object.entries(FX)) {
  save(() => {
    seed = 1 + [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 99991
    const o = buf(s)
    f(o)
    const e = Math.min(o.length, 600)
    for (let i = 0; i < e; i++) o[o.length - 1 - i] *= i / e
    return [norm(o, 0.88, 1.2)]
  }, `sfx/${id}`, '72k')
}
seed = 77
for (const [id, f] of Object.entries(MUSIC)) save(f, `musica/${id}`, '96k')
seed = 99
save(ambient, 'ambiente', '64k')
await Promise.all(jobs)
rmSync(tmp, { recursive: true, force: true })
console.log(`${jobs.length} arquivos de áudio gerados`)
