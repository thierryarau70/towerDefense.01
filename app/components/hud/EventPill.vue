<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
defineProps<{ e: NonNullable<Hud['event'] | Hud['land']> }>()
const TONE = { bom: '#9ad06c', ruim: '#ff8470', epico: '#f3c74c' }
</script>
<template>
  <div v-dica="{ title: e.name, text: e.desc }" class="pointer-events-auto relative flex items-center gap-1.5 overflow-hidden rounded-md bg-[#120b06e6] px-2.5 py-0.5 text-[.9rem] font-bold shadow-[0_0_0_.1rem_#8a6424,0_.2rem_.5rem_#0009]" data-teste="evento" :style="{ color: TONE[e.tone] }">
    <span class="absolute inset-y-0 left-0 bg-current opacity-20" :style="{ width: `${(e.t / e.dur) * 100}%` }" />
    <GIcon :name="e.icon" size="1.25rem" class="relative" /><span class="relative">{{ e.name }}</span><span class="num relative text-osso">{{ Math.ceil(e.t) }}s</span>
  </div>
</template>
