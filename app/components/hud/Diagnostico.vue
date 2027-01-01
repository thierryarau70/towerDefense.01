<script setup lang="ts">
const g = useGameStore()
const d = ref(g.engine?.diag ? { ...g.engine.diag } : null)
const t = window.setInterval(() => { d.value = g.engine ? { ...g.engine.diag } : null }, 500)
onBeforeUnmount(() => clearInterval(t))
</script>
<template>
  <pre v-if="d" class="pointer-events-none absolute left-1 top-[46%] z-50 m-0 rounded bg-black/75 px-2 py-1 font-mono text-[11px] leading-tight text-lime-300" data-teste="diag">{{ d.fps }} FPS ({{ d.ms }} ms, mediana {{ d.p50 }}, p95 {{ d.p95 }})
simulação {{ d.sim.toFixed(1) }} ms
{{ d.calls }} chamadas
{{ (d.tris / 1000).toFixed(0) }} mil triângulos
{{ d.entities }} entidades
{{ d.queued }} na fila
{{ d.geometries }} geometrias
{{ d.mem }} MB, {{ d.losses }} perdas de contexto
{{ d.quality }} a {{ Math.round(d.scale * 100) }}%</pre>
</template>
