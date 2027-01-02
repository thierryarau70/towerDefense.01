<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import type { ResourceKey } from '~/game/data/types'
defineProps<{ h: Hud; slim?: boolean }>()
const keys = Object.keys(RES) as ResourceKey[]
</script>
<template>
  <div class="placa-ferro flex items-center gap-3 px-3 py-1 max-[700px]:gap-2 max-[700px]:px-2" data-teste="recursos">
    <div v-for="k in keys" :key="k" v-dica="{ title: RES[k].name, text: `${Math.floor(h.res[k])} guardados`, rows: [['Produção', `${dec(h.inc[k])} por segundo`]] }" class="pointer-events-auto flex items-center gap-1" :aria-label="`${RES[k].name}: ${Math.floor(h.res[k])}`">
      <GIcon :name="RES[k].icon" size="1.35rem" :style="{ color: RES[k].color }" />
      <span class="leading-none"><span class="num block min-w-[2.1rem] text-[1.02rem]">{{ fmt(h.res[k]) }}</span><span v-if="!slim && h.inc[k] > 0" class="num block text-[.66rem] text-[#a9d98a]">+{{ dec(h.inc[k]) }}/s</span></span>
    </div>
  </div>
</template>
