<script setup lang="ts">
import { dica } from '~/utils/dica'
const el = ref<HTMLElement>()
const dx = ref(0)
// mantém a caixa inteira dentro da tela
watch(() => [dica.show, dica.x, dica.y], async () => {
  dx.value = 0
  await nextTick()
  const r = el.value?.getBoundingClientRect()
  if (r) dx.value = Math.max(8 - r.left, 0) || Math.min(innerWidth - 8 - r.right, 0)
})
</script>
<template>
  <div v-if="dica.show" ref="el" role="tooltip" data-teste="dica" class="placa pointer-events-none fixed z-[60] w-max max-w-[19rem] px-3.5 py-2.5 leading-snug" :style="{ left: `${dica.x + dx}px`, top: `${dica.y}px`, transform: `translate(-50%, ${dica.below ? '0' : '-100%'})` }">
    <div class="titulo text-[1.05rem] text-ouro">{{ dica.show.title }}</div>
    <p v-if="dica.show.text" class="m-0 mt-0.5 text-[1rem]">{{ dica.show.text }}</p>
    <div v-if="dica.show.rows?.length" class="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 border-t border-[#ffffff22] pt-1.5">
      <span v-for="r in dica.show.rows" :key="r[0]" class="num text-[.92rem]"><span class="font-bold text-areia">{{ r[0] }}</span> {{ r[1] }}</span>
    </div>
    <div v-if="dica.show.warn" class="mt-1 text-[.92rem] font-bold text-[#ffb08a]">{{ dica.show.warn }}</div>
  </div>
</template>
