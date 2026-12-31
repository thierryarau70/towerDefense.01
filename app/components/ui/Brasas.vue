<script setup lang="ts">
// posições fixas: o mesmo desenho sempre, sem sorteio a cada abertura
const list = Array.from({ length: 16 }, (_, i) => ({ left: `${(i * 37 + 9) % 100}%`, animationDelay: `${-((i * 1.7) % 6)}s`, animationDuration: `${4.5 + ((i * 1.3) % 3.5)}s`, scale: String(0.5 + ((i * 7) % 10) / 10) }))
</script>
<template><div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true"><i v-for="(s, i) in list" :key="i" class="brasa" :style="s" /></div></template>
