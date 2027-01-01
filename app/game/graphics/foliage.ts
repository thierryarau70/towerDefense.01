import * as THREE from 'three'

const S = 256
let atlas: THREE.DataTexture | null = null

/**
 * Desenhos de folhagem feitos por código: à esquerda um ramo de folhas largas, à direita um galho de
 * agulhas (base em v = 0, ponta em v = 1). Vermelho = tom, verde = máscara. Uma textura com mipmaps
 * custa menos que calcular a forma a cada pixel e não pisca de longe.
 */
export function foliageAtlas(): THREE.DataTexture {
  if (atlas) return atlas
  const cv = document.createElement('canvas')
  cv.width = S * 2
  cv.height = S
  const g = cv.getContext('2d', { willReadFrequently: true })!
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const grey = (k: number) => { const v = Math.round(Math.min(1, k) * 255); return `rgb(${v},${v},${v})` }

  // folhas largas: as de trás mais escuras, as da frente claras e com nervura
  for (let i = 0; i < 74; i++) {
    const k = i / 74
    const a = rnd() * 6.283
    const r = Math.sqrt(rnd()) * S * 0.33 * (1 - k * 0.12)
    const l = S * (0.1 + rnd() * 0.045)
    g.save()
    g.translate(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r)
    g.rotate(a + (rnd() - 0.5) * 1.5)
    g.fillStyle = grey(0.42 + k * 0.44 + rnd() * 0.12)
    g.beginPath()
    g.moveTo(-l, 0)
    g.quadraticCurveTo(-l * 0.1, -l * 0.72, l, 0)
    g.quadraticCurveTo(-l * 0.1, l * 0.72, -l, 0)
    g.fill()
    g.strokeStyle = grey(0.36 + k * 0.36)
    g.lineWidth = 1.6
    g.beginPath()
    g.moveTo(-l * 0.9, 0)
    g.lineTo(l * 0.8, 0)
    g.stroke()
    g.restore()
  }
  // galho de agulhas: haste com raminhos que encurtam até a ponta
  g.lineCap = 'round'
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, k: number) => {
    g.strokeStyle = grey(k)
    g.lineWidth = w
    g.beginPath()
    g.moveTo(S + x0, S - y0)
    g.lineTo(S + x1, S - y1)
    g.stroke()
  }
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 9; i++) {
    const t = (i + layer * 0.5) / 9.5
    const y = 8 + t * (S - 42)
    const L = S * (0.4 * Math.pow(1 - t, 0.75) + 0.07) * (0.85 + rnd() * 0.15)
    for (const s of [-1, 1]) {
      const q = 0.5 + layer * 0.3 + rnd() * 0.14
      const ex = S / 2 + s * L * (0.86 + rnd() * 0.14)
      const ey = Math.min(S - 6, y + L * 0.62)
      line(S / 2, y, ex, ey, 13, q - 0.14)
      for (let j = 1; j < 9; j++) {
        const u = j / 8
        const px = S / 2 + (ex - S / 2) * u
        const py = y + (ey - y) * u
        // agulhas dos dois lados do raminho
        line(px, py, px + s * 3, Math.min(S - 6, py + 13 - u * 4), 3.2, q + 0.1)
        line(px, py, Math.min(S - 6, Math.max(6, px + s * (10 - u * 4))), py + 1, 3.2, q)
      }
    }
  }
  line(S / 2, 0, S / 2, S - 26, 5, 0.34)

  const im = g.getImageData(0, 0, S * 2, S)
  const d = im.data
  const out = new Uint8Array(S * 2 * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S * 2; x++) {
    const a = ((S - 1 - y) * S * 2 + x) * 4
    const b = (y * S * 2 + x) * 4
    const m = d[a + 3]!
    // fora da folha o tom fica médio: sem isso a borda puxa para o preto ao reduzir
    out[b] = m > 0 ? d[a]! : 150
    out[b + 1] = m
    out[b + 3] = 255
  }
  atlas = new THREE.DataTexture(out, S * 2, S)
  atlas.generateMipmaps = true
  atlas.minFilter = THREE.LinearMipmapLinearFilter
  atlas.magFilter = THREE.LinearFilter
  atlas.anisotropy = 4
  atlas.needsUpdate = true
  return atlas
}
