import * as THREE from 'three'
import type { MapDef } from '../data/maps'

/**
 * Desenho da cena montada agora. O jogador escolhe o da partida nas Configurações (`look`); o menu é sempre em pixel art.
 * Muda só por `setPixel`, antes de montar uma cena: materiais, modelos e luz são feitos para um dos dois. Em Node é falso.
 */
export let PIXEL = typeof location !== 'undefined'
export const setPixel = (on: boolean) => { PIXEL = on && typeof location !== 'undefined' }

/** Linhas que a cena tem por dentro, antes de ampliar. O tamanho do pixel é sempre um número inteiro de pontos da tela. */
export const LINES = 380
export const blockOf = (px: number) => Math.max(1, Math.round(px / LINES))
/** Em aparelho lento a cena pode ter menos linhas que o normal, até este mínimo: abaixo dele as figuras deixam de ser lidas. */
const LEAST = 240
/**
 * Tamanho do pixel da arte na tela de `px` linhas. `ease` (até 1) alivia o aparelho: o bloco cresce, mesmo quebrado, e a cena encolhe
 * sempre. Diminuir a tela no lugar faria o bloco inteiro cair de 2 para 1 e a cena ficar maior.
 */
export function blockFor(px: number, ease = 1): number {
  const full = px / blockOf(px)
  return px / Math.max(Math.min(full, LEAST), full * Math.min(1, ease))
}

/** Escalas de cor do jogo: cada linha vai da sombra fria à luz quente, mudando também de matiz. */
export const RAMPS = [
  ['#0a0712', '#140d22', '#1f1538', '#2f2050', '#452c6e', '#63408e', '#8a5cac', '#b78cc8'],
  ['#3a1638', '#5e2050', '#8c305e', '#c04e68', '#e8846e'],
  ['#0d1228', '#172446', '#24406c', '#3c6692', '#6a98b8', '#a8cfdc'],
  ['#1b1826', '#2b2839', '#413d50', '#5b576a', '#7b7686', '#a09a9f', '#c9c1b8'],
  ['#1e1218', '#33201f', '#4d3026', '#6c462f', '#8f643e', '#b38a56', '#d6b47c'],
  ['#0c1719', '#13261f', '#1d3826', '#2d4e2b', '#456632', '#67803a', '#93a04a'],
  ['#2f5a1c', '#62a82a', '#b4ec4c'],
  ['#5c1814', '#94301a', '#cf541f', '#f28a2c', '#ffbe4a', '#ffe690', '#fff6da'],
  ['#3e0f1e', '#6c1828', '#a02832', '#d44842'],
  ['#7c4a3e', '#b0745a', '#dca684'],
  ['#12404a', '#1e7076', '#44ac9e', '#98e8cc'],
  ['#5a22a8', '#8f4ae8', '#c89aff', '#f2ecff'],
  ['#28407e', '#4468b8', '#7ea4e8'],
]

/**
 * Procura na paleta a cor mais próxima. A conta é feita em OKLab, onde distância entre cores se parece com a diferença que o olho vê.
 * Sem nada de fora dentro dela: `scripts/build-pixel.mjs` leva esta mesma função para o navegador que converte os retratos.
 */
export function nearest(hex: string[]) {
  const f = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const lab = (r: number, g: number, b: number) => {
    const [R, G, B] = [f(r), f(g), f(b)] as [number, number, number]
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s] as [number, number, number]
  }
  const cols = hex.map((h) => {
    const v = parseInt(h.slice(1), 16)
    const c: [number, number, number] = [v >> 16, (v >> 8) & 255, v & 255]
    return { c, l: lab(c[0] / 255, c[1] / 255, c[2] / 255) }
  })
  return (r: number, g: number, b: number): [number, number, number] => {
    const q = lab(r, g, b)
    let best = cols[0]!
    let bd = 9
    for (const o of cols) {
      const e = (o.l[0] - q[0]) ** 2 * 1.3 + (o.l[1] - q[1]) ** 2 * 2 + (o.l[2] - q[2]) ** 2 * 2
      if (e < bd) { bd = e; best = o }
    }
    return best.c
  }
}

/** Tabela 32 × 32 × 32 com a cor da paleta mais próxima: no desenho, trocar a cor custa uma leitura. */
export function paletteTable() {
  const N = 32
  const pick = nearest(RAMPS.flat())
  const d = new Uint8Array(N * N * N * 4)
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) d.set([...pick(r / 31, g / 31, b / 31), 255], (g * N * N + b * N + r) * 4)
  const t = new THREE.DataTexture(d, N * N, N)
  t.needsUpdate = true
  return t
}

const K = new THREE.Color()
const H = { h: 0, s: 0, l: 0 }
/** Escurece e esfria uma cor de cenário sem perder de que família ela é. */
const shade = (c: string, l: number, s: number, cold: number) => {
  K.set(c).getHSL(H, THREE.SRGBColorSpace)
  return `#${K.setHSL(H.h, Math.min(1, H.s * s), H.l * l, THREE.SRGBColorSpace).lerp(new THREE.Color('#2b2152'), cold).getHexString()}`
}

/** A estrada é por onde a horda vem: nunca fica escura a ponto de sumir no chão do mapa. */
const trail = (c: string) => {
  const { l } = K.set(c).getHSL(H, THREE.SRGBColorSpace)
  return shade(c, Math.max(0.92, 0.42 / l), 0.85, 0.06)
}

/** A roupa sombria do mapa: mesmas chaves, para todo o resto do desenho continuar igual. */
export function somber(def: MapDef): MapDef {
  const p = def.palette
  return {
    ...def,
    palette: {
      ...p,
      grassA: shade(p.grassA, 0.94, 1.05, 0.05), grassB: shade(p.grassB, 0.72, 1, 0.18),
      dirt: trail(p.dirt), sand: shade(p.sand, 0.85, 0.95, 0.08),
      rock: shade(p.rock, 0.72, 1, 0.16), rockTop: shade(p.rockTop, 0.86, 1, 0.1),
      leafA: shade(p.leafA, 0.52, 0.95, 0.2), leafB: shade(p.leafB, 0.62, 0.95, 0.12), leafC: shade(p.leafC, 0.66, 0.85, 0.1),
      trunk: shade(p.trunk, 0.6, 0.8, 0.14), water: shade(p.water, 0.72, 1, 0.14),
    },
  }
}

/**
 * Castelo por nível (de 3 a 10): pedra escura, telhado de ardósia e bandeira gasta. A cada dois níveis muda a pedra ou o telhado,
 * e os três últimos ganham metal e brasa. Níveis 1 e 2 são de madeira e usam só o tom do material.
 */
export const KEEP = [
  { stone: '#9992a5', roof: '#4a2e3e', spire: '#4a2e3e', trim: '#8a6c3e', banner: '#7c2030', glow: '#ffb04a' },
  { stone: '#928ca5', roof: '#3a2c50', spire: '#3a2c50', trim: '#8a6c3e', banner: '#7c2030', glow: '#ffb04a' },
  { stone: '#8781a0', roof: '#2e2a54', spire: '#2e2a54', trim: '#9a7a44', banner: '#8c2434', glow: '#ffa23e' },
  { stone: '#817997', roof: '#5a1c34', spire: '#5a1c34', trim: '#9a7a44', banner: '#a02c38', glow: '#ff9636' },
  { stone: '#766e8f', roof: '#45206a', spire: '#45206a', trim: '#b08a48', banner: '#a02c38', glow: '#c88aff' },
  { stone: '#686081', roof: '#33205c', spire: '#b08a48', trim: '#b08a48', banner: '#a8303a', glow: '#c88aff' },
  { stone: '#5c5276', roof: '#26204a', spire: '#c0964c', trim: '#c0964c', banner: '#b0343c', glow: '#b06cff' },
  { stone: '#4e4568', roof: '#7a3a1c', spire: '#d6a850', trim: '#d6a850', banner: '#c03a3e', glow: '#ff8a2c' },
]

/** Luz do dia e da noite neste estilo. O relógio e as regras da noite não mudam: só as cores. */
export const SKY = {
  sun: '#f6cdb6', sunK: 2.9, hemi: '#8f7fd0', hemiK: 1.05, ground: '#33244c', fog: '#4a2f6a', high: '#2a1a5c',
  moon: '#8fa4ff', moonK: 1.25, nightHemi: '#4a4fb0', nightHemiK: 0.98, nightGround: '#1a1434', nightFog: '#1a1238', nightHigh: '#0c0a26',
  dusk: '#ff8a5c', duskFog: '#8c305e',
  /** tochas e janelas já acesas de dia */
  lamps: 0.5,
}
