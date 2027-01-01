<script setup lang="ts">
import { evoText, type EvoDef } from '~/game/data/evolutions'
const p = defineProps<{ d: EvoDef }>()
const list = computed(() => evoText(p.d))
</script>
<template>
  <div>
    <h3 class="m-0 flex items-center gap-2 text-[1.4rem] leading-tight"><GIcon :name="d.icon" size="1.9rem" class="shrink-0" />{{ d.name }}</h3>
    <p class="m-0 mb-2 italic">{{ d.motto }}</p>
    <p v-for="l in list" :key="l.title" class="m-0 mb-1.5"><b>{{ l.title }}.</b> {{ l.text }}</p>
  </div>
</template>
