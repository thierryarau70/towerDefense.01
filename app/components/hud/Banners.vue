<script setup lang="ts">
const g = useGameStore()
</script>
<template>
  <Transition name="some">
    <div v-if="g.banner && !g.boss" :key="g.banner.id" class="pointer-events-none absolute inset-x-0 top-[27%] flex flex-col items-center">
      <div class="flex w-full animate-[surge_.4s] flex-col items-center py-3" style="background: linear-gradient(90deg, transparent, #0c0704d9 26%, #0c0704d9 74%, transparent)">
        <div class="titulo dourado text-[3rem] leading-none">{{ g.banner.title }}</div>
        <div class="mt-1 text-[1.25rem] font-bold" :class="g.banner.tone === 'bom' ? 'text-[#b8e58c]' : 'text-[#ffd9c0]'">{{ g.banner.sub }}</div>
      </div>
    </div>
  </Transition>
  <Transition name="some">
    <div v-if="g.boss" class="pointer-events-none absolute inset-0 flex flex-col justify-between">
      <div class="h-[11vh] bg-black" />
      <div class="flex items-end justify-center pb-3" style="background: linear-gradient(transparent, #000d)">
        <div class="animate-[surge_.6s_.4s_both] text-center">
          <div class="titulo text-[4rem] leading-none" :style="{ color: g.boss.color, textShadow: '0 .2rem 0 #000, 0 0 2rem #000, 0 0 .3rem #000' }">{{ g.boss.name }}</div>
          <div class="titulo dourado text-[1.5rem]">{{ g.boss.title }}</div>
          <div class="mt-1 text-[.95rem] text-areia">{{ g.ui.touch ? 'Toque para pular' : 'Clique ou aperte uma tecla para pular' }}</div>
        </div>
      </div>
      <div class="absolute inset-x-0 bottom-0 -z-10 h-[24vh] bg-gradient-to-t from-black to-transparent" />
    </div>
  </Transition>
</template>
