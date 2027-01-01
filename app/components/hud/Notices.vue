<script setup lang="ts">
const g = useGameStore()
const TONE: Record<string, string> = { info: '#cdb98c', bom: '#9ad06c', ruim: '#ff8470', epico: '#f3c74c' }
</script>
<template>
  <TransitionGroup name="sobe" tag="ul" class="m-0 flex list-none flex-col items-start gap-1.5 p-0" aria-live="polite">
    <li v-for="n in g.ui.touch ? g.notices.slice(-2) : g.notices" :key="n.id" class="flex max-w-[22rem] items-center gap-2 rounded-r-lg border-l-[.25rem] bg-gradient-to-r from-[#150e22ee] to-[#150e2299] py-1 pl-2 pr-4 text-[.98rem] font-bold leading-tight" :style="{ borderColor: TONE[n.tone], color: n.tone === 'info' ? 'var(--color-osso)' : TONE[n.tone] }">
      <GIcon v-if="n.icon" :name="n.icon" size="1.5rem" />{{ n.text }}
    </li>
  </TransitionGroup>
</template>
