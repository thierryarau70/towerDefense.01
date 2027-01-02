import { GRID, HALF } from '~/game/core/WorldMap'
import { biomeOf, lookOf } from '~/game/systems/EraSystem'
import type { World } from '~/game/core/World'
import { PALETTES, type PaletteId } from '~/game/data/controls'
import { poiKnown, poiTodo, region } from '~/game/systems/PoiSystem'
import type { Poi, PoiKind } from '~/game/core/WorldMap'
import { ICONS } from './icons'

export const REGION_TONE = { neutra: '#e8dcc0', aliada: '#7fe08a', inimiga: '#ff6a3a', contestada: '#ffd23a', corrompida: '#c98aff' } as const
const TONE = REGION_TONE

/** Símbolo de cada lugar no mapa. */
export const PLACE_ICON: Partial<Record<PoiKind, string>> = {
  mina: 'gold-mine', lenha: 'wood-pile', pedreira: 'stone-pile', vila: 'village', fortaleza: 'guarded-tower', acampamento: 'campfire', caverna: 'cave-entrance', ninho: 'wolf-head', portal: 'portal',
  cemiterio: 'graveyard', observatorio: 'observatory', santuario: 'sun-radiations', templo: 'greek-temple', forja: 'anvil', oasis: 'palm-tree', tumba: 'egyptian-temple', altar: 'sacrificial-dagger', fogueira: 'campfire', bau: 'locked-chest',
}
/** dourado: há o que fazer. vermelho: há guardas. verde: já é seu. apagado: nada por enquanto. */
export const PLACE_TONE = { fazer: '#ffd23a', lutar: '#ff6a4a', seu: '#7fe08a', nada: '#8d8266' } as const
export type PlaceTone = keyof typeof PLACE_TONE
export const placeTone = (w: World, p: Poi): PlaceTone => (!poiKnown(w, p) ? 'nada' : poiTodo(w, p) ?? (region(w, p) === 'aliada' ? 'seu' : 'nada'))

const medals = new Map<string, HTMLCanvasElement>()
/** Medalha redonda com o símbolo, desenhada uma vez por tamanho e cor. */
function medal(icon: string, tone: PlaceTone, r: number) {
  const key = `${icon}:${tone}:${r}`
  let c = medals.get(key)
  if (c) return c
  c = document.createElement('canvas')
  c.width = c.height = r * 2 + 4
  const x = c.getContext('2d')!
  x.translate(r + 2, r + 2)
  x.beginPath()
  x.arc(0, 0, r, 0, 6.3)
  x.fillStyle = tone === 'nada' ? '#2b2a2c' : PLACE_TONE[tone]
  x.fill()
  x.lineWidth = Math.max(2, r * 0.18)
  x.strokeStyle = '#160d06'
  x.stroke()
  x.fillStyle = tone === 'nada' ? '#b9ad8e' : '#1d1007'
  if (icon) {
    const k = (r * 1.45) / 512
    x.scale(k, k)
    x.translate(-256, -256)
    for (const m of (ICONS[icon] ?? '').matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(m[1]!))
  } else {
    x.font = `700 ${Math.round(r * 1.5)}px sans-serif`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText('?', 0, r * 0.1)
  }
  medals.set(key, c)
  return c
}

/** Desenho do vale visto de cima, usado pelo minimapa e pelo mapa grande. `view` (metros) mostra só o que está em volta do herói e prende na borda o que ficou de fora. */
export function mapDrawer(S: number, view = 0) {
let base: HTMLCanvasElement | null = null
/** pontes, travessias e mata queimada mudam o desenho de fundo */
let seen = ''
/** pixels por metro e canto do recorte */
const K = view ? S / (view * 2) : S / (HALF * 2)
/** tamanho do fundo: o recorte do minimapa precisa de mais pontos que a tela dele */
const B = Math.round(K * HALF * 2)
let ox = -HALF
let oz = -HALF
const X = (v: number) => (v - ox) * K
const Z = (v: number) => (v - oz) * K
/** os pontos do minimapa de perto são maiores e têm contorno */
const U = view ? S / 200 : 1

/** fundo desenhado uma única vez por partida */
function paint(w: World) {
  const p = lookOf(w).palette
  const c = document.createElement('canvas')
  c.width = c.height = B
  const x = c.getContext('2d')!
  x.fillStyle = p.grassB
  x.fillRect(0, 0, B, B)
  const k = B / GRID
  // no minimapa as estradas ficam claras, para ler de relance por onde a horda vem
  const road = view ? '#c9a36c' : p.dirt
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const n = j * GRID + i
      const t = w.map.terrain[n] || (w.map.shallow && w.map.bed[n] ? 1 : 0)
      x.fillStyle = t === 1 ? p.water : t === 2 ? p.rock : w.map.treeCell[n] ? p.leafA : w.map.road[n] ? road : ''
      if (t || w.map.road[n]) x.fillRect(i * k, j * k, k + 0.5, k + 0.5)
      else if (w.map.treeCell[n]) {
        x.beginPath()
        x.arc((i + 0.5) * k, (j + 0.5) * k, k * 0.62, 0, 6.3)
        x.fill()
      }
    }
  }
  if (view) {
    // chão mais escuro e sereno: quem se mexe é que precisa saltar aos olhos
    x.fillStyle = '#0c0f16'
    x.globalAlpha = 0.2
    x.fillRect(0, 0, B, B)
    x.globalAlpha = 1
    // reduz e amplia com suavização: some o serrilhado das células
    const small = document.createElement('canvas')
    small.width = small.height = GRID
    small.getContext('2d')!.drawImage(c, 0, 0, GRID, GRID)
    x.imageSmoothingQuality = 'high'
    x.drawImage(small, 0, 0, B, B)
  }
  return c
}
/** castelo: torre com ameias, no lugar do quadrado que escondia o herói */
function keepIcon(x: CanvasRenderingContext2D, a: number, b: number) {
  x.save()
  x.translate(a, b)
  x.scale(U, U)
  x.beginPath()
  const pts = [[-7, 7], [-7, -8], [-4, -8], [-4, -5], [-1.5, -5], [-1.5, -8], [1.5, -8], [1.5, -5], [4, -5], [4, -8], [7, -8], [7, 7]]
  for (const [i, j] of pts) x.lineTo(i!, j!)
  x.closePath()
  x.fillStyle = '#ffe08a'
  x.strokeStyle = '#2a1606'
  x.lineWidth = 2.4
  x.stroke()
  x.fill()
  x.fillStyle = '#2a1606'
  x.fillRect(-2, 1, 4, 6)
  x.restore()
}
/** lugares de `view` para fora que ainda pedem uma visita: os mais próximos aparecem na borda, na direção deles */
function guide(w: World, x: CanvasRenderingContext2D) {
  const h = w.hero
  const used: number[] = []
  const list = w.map.pois.filter(p => p.kind !== 'bau' && p.kind !== 'veio' && p.kind !== 'fogueira' && poiKnown(w, p) && poiTodo(w, p))
    .map(p => ({ p, d: Math.hypot(p.x - h.x, p.z - h.z) })).filter(q => q.d >= view * 0.9).sort((a, b) => a.d - b.d)
  for (const { p } of list) {
    const a = Math.atan2(p.z - h.z, p.x - h.x)
    if (used.some(u => Math.abs(Math.atan2(Math.sin(u - a), Math.cos(u - a))) < 0.4)) continue
    const r = Math.round(10.5 * U)
    const c = medal(PLACE_ICON[p.kind]!, placeTone(w, p), r)
    x.drawImage(c, S / 2 + Math.cos(a) * (S / 2 - r - 3 * U) - c.width / 2, S / 2 + Math.sin(a) * (S / 2 - r - 3 * U) - c.height / 2)
    if (used.push(a) === 4) break
  }
}
/** o que importa e está fora do recorte vira seta na borda: castelo, chefe, entrada da horda e o grosso dos inimigos */
function rim(w: World, x: CanvasRenderingContext2D) {
  const h = w.hero
  const arrow = (a: number, b: number, c: string, q: number) => {
    const dx = a - h.x
    const dz = b - h.z
    if (Math.hypot(dx, dz) < view * 0.94) return
    x.save()
    x.translate(S / 2, S / 2)
    x.rotate(Math.atan2(dz, dx))
    x.translate(S / 2 - 5 * U, 0)
    x.fillStyle = c
    x.strokeStyle = '#0a0c12'
    x.lineWidth = 2 * U
    x.beginPath()
    x.moveTo(3 * U, 0)
    x.lineTo(-q * 1.5 * U, -q * U)
    x.lineTo(-q * 1.5 * U, q * U)
    x.closePath()
    x.stroke()
    x.fill()
    x.restore()
  }
  // inimigos distantes somados por direção: no máximo oito setas, maiores onde há mais gente
  const far = new Array(8).fill(null).map(() => ({ n: 0, x: 0, z: 0 }))
  for (const s of w.enemies) {
    if (s.hid || (s.camp && !s.target) || s.boss || Math.hypot(s.x - h.x, s.z - h.z) < view) continue
    const f = far[Math.floor(((Math.atan2(s.z - h.z, s.x - h.x) + Math.PI) / (Math.PI * 2)) * 8) % 8]!
    f.n++
    f.x += s.x
    f.z += s.z
  }
  for (const f of far) if (f.n) arrow(f.x / f.n, f.z / f.n, '#ff5a4a', Math.min(9, 4 + f.n * 0.25))
  if (w.wave.phase === 'prep') for (const i of w.wave.plan.sides) arrow(w.map.spawns[i]!.x, w.map.spawns[i]!.z, '#ff3a2c', 7 + Math.sin(performance.now() / 180) * 1.5)
  for (const s of w.enemies) if (s.boss && !s.hid) arrow(s.x, s.z, '#ff2a2a', 11)
  arrow(w.castle.x, w.castle.z, '#ffe08a', 9)
}
function draw(w: World, x: CanvasRenderingContext2D, pal = PALETTES.normal as (typeof PALETTES)[PaletteId]) {
  const key = `${biomeOf(w)}:${w.land.down}:${w.land.cross.map(c => +c.on).join('')}:${w.land.ash.length}`
  if (key !== seen) { base = null; seen = key }
  base ??= paint(w)
  if (view) {
    ox = w.hero.x - view
    oz = w.hero.z - view
    x.fillStyle = '#0b0d12'
    x.fillRect(0, 0, S, S)
    x.drawImage(base, Math.round((-HALF - ox) * K), Math.round((-HALF - oz) * K))
  } else x.drawImage(base, 0, 0)
  // no mapa grande os pontos crescem junto
  const z = S / 200
  const big = view ? U * 1.15 : S > 300 ? z * 0.62 : 1
  const dot = (a: number, b: number, q: number, c: string) => {
    const r = q * big
    x.fillStyle = c
    x.beginPath()
    x.arc(X(a), Z(b), r, 0, 6.3)
    x.fill()
  }
  /** quem luta: ponto com contorno escuro no minimapa */
  const unit = (a: number, b: number, q: number, c: string) => {
    if (view) {
      if (Math.hypot(a - w.hero.x, b - w.hero.z) > view) return
      dot(a, b, q * 1.25 + 1.1, '#0a0c12')
      q *= 1.25
    }
    dot(a, b, q, c)
  }
  for (const b of w.buildings) {
    if (view && b === w.castle) continue
    x.fillStyle = b === w.castle ? '#ffe08a' : b.type === 'muralha' || b.type === 'portao' ? '#d8d2bd' : '#8fc0ff'
    if (view) x.fillRect(X(b.x - b.hw), Z(b.z - b.hd), Math.max(3 * U, b.hw * 2 * K), Math.max(3 * U, b.hd * 2 * K))
    else x.fillRect(X(b.x - b.hw), Z(b.z - b.hd), Math.max(2, b.hw), Math.max(2, b.hd))
  }
  // lugares do vale: medalha com o símbolo, acesa e com um anel pulsando quando há o que fazer ali; o que não foi reconhecido fica com uma interrogação
  const beat = (Math.sin(performance.now() / 260) + 1) / 2
  for (const p of w.map.pois) {
    if (p.kind === 'veio') continue
    const t = placeTone(w, p)
    const small = p.kind === 'bau' || p.kind === 'fogueira'
    if (small && t === 'nada') continue
    const known = poiKnown(w, p)
    const lit = t === 'fazer' || t === 'lutar'
    const r = Math.round((small ? 7 : lit ? (view ? 12 : 10) : known ? 8 : 6) * (view ? U : z * 0.62))
    if (view && Math.hypot(p.x - w.hero.x, p.z - w.hero.z) > view * 0.9) continue
    const q = known ? region(w, p) : 'neutra'
    if (q === 'contestada') {
      x.globalAlpha = 0.35 + beat * 0.3
      dot(p.x, p.z, (r * 1.7) / big, TONE[q])
      x.globalAlpha = 1
    } else if (lit && !small) {
      x.globalAlpha = 0.75 - beat * 0.55
      x.strokeStyle = PLACE_TONE[t]
      x.lineWidth = 2.5 * (view ? U : z * 0.62)
      x.beginPath()
      x.arc(X(p.x), Z(p.z), r * (1.15 + beat * 0.45), 0, 6.3)
      x.stroke()
      x.globalAlpha = 1
    }
    const c = medal(known ? PLACE_ICON[p.kind] ?? '' : '', t, r)
    x.drawImage(c, X(p.x) - c.width / 2, Z(p.z) - c.height / 2)
  }
  for (const q of w.land.spots) {
    x.globalAlpha = 0.5
    dot(q.x, q.z, (q.r * K) / big, q.kind === 'fogo' ? '#ff7a2e' : '#a64dff')
    x.globalAlpha = 1
  }
  for (const r of w.era.rifts) dot(r.x, r.z, 5, '#ff2f5e')
  if (w.event?.on && (w.event.id === 'vila' || w.event.id === 'reliquia')) {
    dot(w.event.x, w.event.z, 7 + Math.sin(performance.now() / 180) * 1.5, '#2a1408')
    dot(w.event.x, w.event.z, 5, w.event.id === 'vila' ? '#ff9a5a' : '#ffd76a')
  }
  for (const s of w.soldiers) unit(s.x, s.z, 1.7, pal.ally)
  for (const s of w.builders) unit(s.x, s.z, 1.7, '#ffb45a')
  if (w.event?.id === 'mercador') {
    dot(w.event.x, w.event.z, 6, '#2a1408')
    dot(w.event.x, w.event.z, 4.4, '#ffd23a')
  }
  for (const s of w.enemies) if (!s.hid && (!s.camp || s.target)) unit(s.x, s.z, s.boss ? 6 : s.mark && s.mark !== 'furtivo' ? 4 : s.look === 'goblin' ? 5 : 2, s.boss ? '#ff2a2a' : s.look === 'goblin' ? '#ffd23a' : s.stray ? '#c98aff' : pal.foe)
  // de onde vem a próxima horda
  if (w.wave.phase === 'prep' || w.wave.cursor < w.wave.plan.spawns.length) {
    const r = 5 + Math.sin(performance.now() / 180) * 2
    for (const i of w.wave.plan.sides) {
      const s = w.map.spawns[i]!
      x.strokeStyle = '#ff3a2c'
      x.lineWidth = 2.5 * U
      x.beginPath()
      x.arc(X(s.x), Z(s.z), r * U, 0, 6.3)
      x.stroke()
    }
  }
  const h = w.hero
  if (view) {
    guide(w, x)
    rim(w, x)
    keepIcon(x, X(w.castle.x), Z(w.castle.z))
  }
  if (h.alive) {
    x.save()
    x.translate(X(h.x), Z(h.z))
    x.rotate(Math.PI - h.rot)
    x.scale(U * (view ? 1.6 : 1), U * (view ? 1.6 : 1))
    x.fillStyle = '#fff'
    x.strokeStyle = '#1a2c5c'
    x.lineWidth = 2
    x.beginPath()
    x.moveTo(0, -7)
    x.lineTo(5, 5)
    x.lineTo(0, 2)
    x.lineTo(-5, 5)
    x.closePath()
    x.fill()
    x.stroke()
    x.restore()
  }
}
return draw
}
