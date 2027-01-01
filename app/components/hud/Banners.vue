<script setup lang="ts">
import { BOSS_MODS } from '~/game/data/bossMods'
const g = useGameStore()
</script>
<template>
  <Transition name="some">
    <div v-if="g.banner && !g.boss && !g.feat" :key="g.banner.id" class="pointer-events-none absolute inset-x-0 flex flex-col items-center" :class="g.hud?.boss ? 'top-[46%]' : 'top-[27%]'">
      <div class="flex w-full animate-[surge_.4s] flex-col items-center px-[max(1rem,var(--sl))] py-3 text-center" :class="g.ui.touch && '!py-1.5'" style="background: linear-gradient(90deg, transparent, #0c0704d9 26%, #0c0704d9 74%, transparent)">
        <div class="titulo dourado leading-none" :class="g.ui.touch ? 'text-[1.7rem]' : 'text-[3rem]'">{{ g.banner.title }}</div>
        <div class="mt-1 max-w-[46rem] font-bold leading-tight" :class="[g.ui.touch ? 'text-[.98rem]' : 'text-[1.25rem]', g.banner.tone === 'bom' ? 'text-bom' : 'text-[#ffd9c0]']">{{ g.banner.sub }}</div>
      </div>
    </div>
  </Transition>
  <Transition name="some">
    <div v-if="g.boss" class="pointer-events-none absolute inset-0 flex flex-col justify-between">
      <div class="h-[11vh] bg-black" />
      <div class="flex items-end justify-center pb-3" style="background: linear-gradient(transparent, #000d)">
        <div class="animate-[surge_.6s_.4s_both] text-center">
          <div class="titulo nome-chefe text-[clamp(2.6rem,9vw,6rem)] uppercase leading-none" :style="{ '--k': g.boss.color }">{{ g.boss.name }}</div>
          <div class="mx-auto my-2 h-[.1rem] w-[min(34rem,70vw)] animate-[abre_1.4s_.5s_both]" :style="{ background: `linear-gradient(90deg, transparent, ${g.boss.color}, #ffe9b8, ${g.boss.color}, transparent)` }" />
          <div class="titulo dourado text-[1.5rem]">{{ g.boss.title }}</div>
          <div v-if="g.boss.bars > 1 || g.boss.mods.length" class="mt-1.5 flex flex-wrap justify-center gap-2 text-[1rem] font-bold" data-teste="tracos">
            <span v-if="g.boss.bars > 1" class="flex items-center gap-1 rounded bg-[#0e0918d0] px-2 text-[#ffb9a8]"><GIcon name="broken-heart" size="1rem" />{{ g.boss.bars }} barras de vida</span>
            <span v-for="m in g.boss.mods" :key="m" class="flex items-center gap-1 rounded bg-[#0e0918d0] px-2" :style="{ color: BOSS_MODS[m].color }"><GIcon :name="BOSS_MODS[m].icon" size="1rem" />{{ BOSS_MODS[m].name }}</span>
          </div>
          <div class="mt-1 text-[.95rem] text-areia">{{ g.ui.touch ? 'Toque para pular' : 'Clique ou aperte uma tecla para pular' }}</div>
        </div>
      </div>
      <div class="absolute inset-x-0 bottom-0 -z-10 h-[24vh] bg-gradient-to-t from-black to-transparent" />
    </div>
  </Transition>
  <Transition name="some">
    <div v-if="g.feat" :key="g.feat.id" class="pointer-events-none absolute inset-x-0 top-[34%]" role="status" data-teste="abatido">
      <div class="faixa-souls py-6 text-center">
        <div class="titulo souls text-[clamp(1.5rem,5.6vw,4rem)] uppercase leading-none" style="--k: #f0c86a">{{ g.feat.title }}</div>
        <div class="titulo mt-2 animate-[chega_.8s_.9s_both] text-[1.2rem] text-[#f4e2b8]">{{ g.feat.sub }}</div>
        <div v-if="g.feat.loot" class="mx-auto mt-1 max-w-[86vw] animate-[chega_.8s_1.3s_both] text-[1rem] font-bold text-areia">{{ g.feat.loot }}</div>
      </div>
    </div>
  </Transition>
</template>
