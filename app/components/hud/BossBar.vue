<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
defineProps<{ b: NonNullable<Hud['boss']> }>()
</script>
<template>
  <div class="flex w-[min(38rem,58vw)] flex-col items-center">
    <div class="titulo flex items-center gap-2 text-[1.05rem] text-[#ffe6d8] [text-shadow:0_.1rem_.3rem_#000,0_0_.6rem_#000]"><GIcon name="crowned-skull" size="1.4rem" :style="{ color: b.color }" />{{ b.name }}, {{ b.title }}</div>
    <Barra class="mt-0.5 h-[1.2rem] w-full text-[.8rem]" :v="b.hp" :max="b.max" color="linear-gradient(90deg,#6e0f14,#d8322a)" echo :label="b.cast ? b.cast : `${fmt(b.hp)}`" />
    <div class="mt-1 flex gap-1"><span v-for="i in 3" :key="i" class="h-1 w-8 rounded" :class="i <= b.phase ? 'bg-[#ff5a3c]' : 'bg-[#0009]'" /></div>
  </div>
</template>
