<script setup lang="ts">
/** Partes de um todo em barras de uma cor só: o nome diz quem é, o comprimento diz quanto. */
const p = defineProps<{ rows: { id: string; name: string; v: number; pct: number }[]; color?: string }>()
const max = computed(() => Math.max(0.001, ...p.rows.map(r => r.pct)))
</script>
<template>
  <ul class="m-0 grid list-none gap-1 p-0">
    <li v-for="r in rows" :key="r.id" class="grid grid-cols-[8.2rem_1fr] items-center gap-2 text-[.95rem] leading-tight" :title="`${r.name}: ${fmt(r.v)}`"><span>{{ r.name }}</span><span class="flex items-center gap-2"><i class="block h-[.85rem] rounded-r-[4px]" :style="{ width: `${r.pct / max * 74}%`, minWidth: r.v ? '2px' : 0, background: color ?? '#c98500' }" /><b class="num">{{ r.pct > 0 && r.pct < .01 ? '<1' : Math.round(r.pct * 100) }}%</b></span></li>
  </ul>
</template>
