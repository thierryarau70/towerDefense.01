<script setup lang="ts">
import type { Cost, ResourceKey } from '~/game/data/types'
const p = defineProps<{ cost: Cost; have?: Record<ResourceKey, number>; dark?: boolean }>()
const list = computed(() => (Object.keys(RES) as ResourceKey[]).filter(k => p.cost[k]))
</script>
<template>
  <span class="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 num text-[.92rem] leading-none">
    <span v-for="k in list" :key="k" class="inline-flex items-center gap-0.5" :class="have && have[k] < cost[k]! ? (dark ? 'text-[#a01c1c]' : 'text-[#ff8a78]') : ''" :aria-label="`${cost[k]} de ${RES[k].name}`">
      <GIcon :name="RES[k].icon" size="1.15em" :style="{ color: dark ? '#5d3d17' : RES[k].color }" />{{ fmt(cost[k]!) }}
    </span>
  </span>
</template>
