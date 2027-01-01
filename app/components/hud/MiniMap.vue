<script setup lang="ts">
import { PALETTES } from '~/game/data/controls'
defineProps<{ slim?: boolean }>()
const g = useGameStore()
const a = useAccountStore()
const cv = ref<HTMLCanvasElement>()
/** pontos de tela: nítido também em celular de tela densa */
const S = 320
/** metros mostrados em volta do herói; o vale inteiro abre com um toque */
const paint = mapDrawer(S, 78)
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
  <button class="moldura pointer-events-auto !rounded-full" :class="slim ? 'size-[9.6rem]' : 'size-[11rem] max-[700px]:size-[9rem]'" aria-label="Abrir o mapa do vale" data-teste="minimapa" @click="g.openPanel('mapa')"><canvas ref="cv" :width="S" :height="S" class="size-full rounded-full" role="img" aria-label="Minimapa" /></button>
</template>
