<script setup lang="ts">
import { GRID, HALF } from '~/game/core/WorldMap'
import { poiActive } from '~/game/systems/PoiSystem'
defineProps<{ slim?: boolean }>()
const g = useGameStore()
const cv = ref<HTMLCanvasElement>()
const S = 200
let base: HTMLCanvasElement | null = null
let timer = 0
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
      const t = w.map.terrain[n]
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
  for (const p of w.map.pois) if (p.kind !== 'veio') dot(p.x, p.z, p.kind === 'bau' ? 2 : 3, p.kind === 'acampamento' ? (poiActive(w, p) ? '#ff7a3a' : '#7a6a58') : p.kind === 'bau' ? (poiActive(w, p) ? '#ffd23a' : '#0000') : poiActive(w, p) ? '#9ff0a0' : '#e8dcc0')
  for (const s of w.soldiers) dot(s.x, s.z, 1.7, '#6fb4ff')
  for (const s of w.builders) dot(s.x, s.z, 1.7, '#ffb45a')
  if (w.event?.id === 'mercador') {
    dot(w.event.x, w.event.z, 6, '#2a1408')
    dot(w.event.x, w.event.z, 4.4, '#ffd23a')
  }
  for (const s of w.enemies) if (!s.camp || s.target) dot(s.x, s.z, s.boss ? 6 : s.look ? 5 : 2, s.boss ? '#ff2a2a' : s.look ? '#ffd23a' : s.stray ? '#c98aff' : '#ff5346')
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
