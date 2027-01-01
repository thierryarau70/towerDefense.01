<script setup lang="ts">
import { GRID, HALF } from '~/game/core/WorldMap'
import { poiActive, poiKnown, region } from '~/game/systems/PoiSystem'

const TONE = { neutra: '#e8dcc0', aliada: '#7fe08a', inimiga: '#ff6a3a', contestada: '#ffd23a', corrompida: '#c98aff' } as const
const MARKED = new Set(['vila', 'fortaleza', 'portal', 'acampamento', 'ninho', 'caverna', 'cemiterio', 'mina', 'lenha', 'pedreira'])
defineProps<{ slim?: boolean }>()
const g = useGameStore()
const cv = ref<HTMLCanvasElement>()
const S = 200
let base: HTMLCanvasElement | null = null
let timer = 0
/** pontes, travessias e mata queimada mudam o desenho de fundo */
let seen = ''
const P = (v: number) => ((v + HALF) / (HALF * 2)) * S

/** fundo desenhado uma única vez por partida */
function paint() {
  const w = g.engine!.world!
  const p = w.map.def.palette
  const c = document.createElement('canvas')
  c.width = c.height = S
  const x = c.getContext('2d')!
  x.fillStyle = p.grassB
  x.fillRect(0, 0, S, S)
  const k = S / GRID
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const n = j * GRID + i
      const t = w.map.terrain[n] || (w.map.shallow && w.map.bed[n] ? 1 : 0)
      x.fillStyle = t === 1 ? p.water : t === 2 ? p.rock : w.map.treeCell[n] ? p.leafA : w.map.road[n] ? p.dirt : ''
      if (t || w.map.treeCell[n] || w.map.road[n]) x.fillRect(i * k, j * k, k, k)
    }
  }
  return c
}
function draw() {
  const w = g.engine?.world
  const x = cv.value?.getContext('2d')
  if (!w || !x) return
  const key = `${w.land.down}:${w.land.cross.map(c => +c.on).join('')}:${w.land.ash.length}`
  if (key !== seen) { base = null; seen = key }
  base ??= paint()
  x.drawImage(base, 0, 0)
  const dot = (a: number, b: number, r: number, c: string) => {
    x.fillStyle = c
    x.beginPath()
    x.arc(P(a), P(b), r, 0, 6.3)
    x.fill()
  }
  for (const b of w.buildings) {
    x.fillStyle = b === w.castle ? '#ffe08a' : b.type === 'muralha' || b.type === 'portao' ? '#d8d2bd' : '#8fc0ff'
    x.fillRect(P(b.x - b.hw), P(b.z - b.hd), Math.max(2, b.hw), Math.max(2, b.hd))
  }
  for (const p of w.map.pois) if (p.kind === 'bau' && poiActive(w, p)) dot(p.x, p.z, 2, '#ffd23a')
  // regiões: aliada, inimiga, contestada e corrompida; o que ainda não foi reconhecido aparece apagado
  for (const p of w.map.pois) {
    if (p.kind === 'veio' || p.kind === 'bau') continue
    const k = poiKnown(w, p)
    const r = k ? region(w, p) : 'neutra'
    if (k && r !== 'neutra' && MARKED.has(p.kind)) {
      x.globalAlpha = r === 'contestada' ? 0.35 + Math.sin(performance.now() / 160) * 0.2 : 0.28
      dot(p.x, p.z, p.kind === 'fortaleza' || p.kind === 'portal' ? 13 : 9, TONE[r])
      x.globalAlpha = 1
    }
    dot(p.x, p.z, k ? 3 : 1.8, k ? TONE[r] : '#8d8266')
  }
  for (const q of w.land.spots) {
    x.globalAlpha = 0.5
    dot(q.x, q.z, (q.r / (HALF * 2)) * S, q.kind === 'fogo' ? '#ff7a2e' : '#a64dff')
    x.globalAlpha = 1
  }
  for (const r of w.era.rifts) dot(r.x, r.z, 5, '#ff2f5e')
  if (w.event?.on && (w.event.id === 'vila' || w.event.id === 'reliquia')) {
    dot(w.event.x, w.event.z, 7 + Math.sin(performance.now() / 180) * 1.5, '#2a1408')
    dot(w.event.x, w.event.z, 5, w.event.id === 'vila' ? '#ff9a5a' : '#ffd76a')
  }
  for (const s of w.soldiers) dot(s.x, s.z, 1.7, '#6fb4ff')
  for (const s of w.builders) dot(s.x, s.z, 1.7, '#ffb45a')
  if (w.event?.id === 'mercador') {
    dot(w.event.x, w.event.z, 6, '#2a1408')
    dot(w.event.x, w.event.z, 4.4, '#ffd23a')
  }
  for (const s of w.enemies) if (!s.hid && (!s.camp || s.target)) dot(s.x, s.z, s.boss ? 6 : s.mark && s.mark !== 'furtivo' ? 4 : s.look === 'goblin' ? 5 : 2, s.boss ? '#ff2a2a' : s.look === 'goblin' ? '#ffd23a' : s.stray ? '#c98aff' : '#ff5346')
  // de onde vem a próxima horda
  if (w.wave.phase === 'prep' || w.wave.cursor < w.wave.plan.spawns.length) {
    const r = 5 + Math.sin(performance.now() / 180) * 2
    for (const i of w.wave.plan.sides) {
      const s = w.map.spawns[i]!
      x.strokeStyle = '#ff3a2c'
      x.lineWidth = 2.5
      x.beginPath()
      x.arc(P(s.x), P(s.z), r, 0, 6.3)
      x.stroke()
    }
  }
  const h = w.hero
  if (h.alive) {
    x.save()
    x.translate(P(h.x), P(h.z))
    x.rotate(Math.PI - h.rot)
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
onMounted(() => { timer = window.setInterval(draw, 160); draw() })
onBeforeUnmount(() => clearInterval(timer))
</script>
<template>
  <div class="moldura !rounded-full max-[700px]:size-[7rem]" :class="slim ? 'size-[6.6rem]' : 'size-[9.4rem]'"><canvas ref="cv" :width="S" :height="S" class="size-full" role="img" aria-label="Minimapa" /></div>
</template>
