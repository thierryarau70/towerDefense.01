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
  <div v-if="dica.show?.art" ref="el" role="tooltip" data-teste="dica" class="placa pointer-events-none fixed z-[60] w-[17.5rem] p-1.5" :style="{ left: `${dica.x + dx}px`, top: `${dica.y}px`, transform: `translate(-50%, ${dica.below ? '0' : '-100%'})` }">
    <div class="surge relative aspect-video overflow-hidden rounded-md shadow-[inset_0_0_0_.1rem_#000]">
      <img :key="dica.show.art" :src="`/img/artes/${dica.show.art}.webp`" alt="" class="aproxima size-full object-cover" :class="dica.show.lock && 'brightness-[.45] saturate-[.35]'">
      <div class="absolute inset-0 rounded-md shadow-[inset_0_0_0_.13rem_#d7a94c,inset_0_0_2rem_#000c]" />
      <span v-if="dica.show.lock" class="absolute inset-0 grid place-items-center"><span class="titulo flex flex-col items-center gap-1 text-[1.15rem] text-ouro [text-shadow:0_.1rem_.4rem_#000]"><GIcon name="padlock" size="2.6rem" />{{ dica.show.lock }}</span></span>
      <span v-if="dica.show.key" class="tecla !static !absolute !right-2 !top-2 !bottom-auto !left-auto !transform-none">{{ dica.show.key }}</span>
    </div>
    <div class="relative z-10 -mt-4 flex justify-center"><div class="fita !px-6 !py-1 text-[1.02rem] leading-tight">{{ dica.show.title }}</div></div>
    <div v-if="dica.show.tags?.length" class="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1"><span v-for="t in dica.show.tags" :key="t[1]" class="flex items-center gap-1.5 text-[1rem] font-bold text-[#fff1cd]"><GIcon :name="t[0]" size="1.55rem" class="text-ouro" />{{ t[1] }}</span></div>
    <div v-if="dica.show.stats?.length" class="mt-1.5 flex justify-center gap-2 pb-0.5"><span v-for="s in dica.show.stats" :key="s.icon" class="cova num flex items-center gap-1.5 px-2.5 py-0.5 text-[1rem]" :class="s.bad && 'text-[#ffb08a]'"><GIcon :name="s.icon" size="1.15rem" :style="{ color: s.icon === 'water-drop' ? '#7fb4ff' : '#e9c878' }" />{{ s.v }}</span></div>
    <p v-if="dica.show.combo" class="m-0 mt-1.5 rounded-md bg-[#0006] px-2 py-1 text-center text-[.9rem] leading-tight text-[#ffe9a6]">{{ dica.show.combo }}</p>
    <p v-if="dica.show.path" class="m-0 mt-1 rounded-md bg-[#2c1a4a99] px-2 py-1 text-center text-[.9rem] leading-tight text-[#e6d4ff]">{{ dica.show.path }}</p>
    <span class="sr-only">{{ dica.show.text }}</span>
  </div>
  <div v-else-if="dica.show" ref="el" role="tooltip" data-teste="dica" class="placa pointer-events-none fixed z-[60] w-max max-w-[19rem] px-3.5 py-2.5 leading-snug" :style="{ left: `${dica.x + dx}px`, top: `${dica.y}px`, transform: `translate(-50%, ${dica.below ? '0' : '-100%'})` }">
    <div class="titulo text-[1.05rem] text-ouro">{{ dica.show.title }}</div>
    <p v-if="dica.show.text" class="m-0 mt-0.5 text-[1rem]">{{ dica.show.text }}</p>
    <div v-if="dica.show.rows?.length" class="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 border-t border-[#ffffff22] pt-1.5">
      <span v-for="r in dica.show.rows" :key="r[0]" class="num text-[.92rem]"><span class="font-bold text-areia">{{ r[0] }}</span> {{ r[1] }}</span>
    </div>
    <div v-if="dica.show.warn" class="mt-1 text-[.92rem] font-bold text-[#ffb08a]">{{ dica.show.warn }}</div>
  </div>
</template>
