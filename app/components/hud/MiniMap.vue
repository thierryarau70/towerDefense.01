<script setup lang="ts">
import { PALETTES } from '~/game/data/controls'
defineProps<{ slim?: boolean }>()
const g = useGameStore()
const a = useAccountStore()
const cv = ref<HTMLCanvasElement>()
const S = 200
const paint = mapDrawer(S)
let timer = 0
function draw() {
  const w = g.engine?.world
  const x = cv.value?.getContext('2d')
  if (w && x) paint(w, x, PALETTES[a.settings.palette])
}
onMounted(() => { timer = window.setInterval(draw, 160); draw() })
onBeforeUnmount(() => clearInterval(timer))
</script>
<template>
  <button class="moldura pointer-events-auto !rounded-full max-[700px]:size-[7rem]" :class="slim ? 'size-[6.6rem]' : 'size-[9.4rem]'" aria-label="Abrir o mapa do vale" data-teste="minimapa" @click="g.openPanel('mapa')"><canvas ref="cv" :width="S" :height="S" class="size-full" role="img" aria-label="Minimapa" /></button>
</template>
