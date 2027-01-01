<script setup lang="ts">
const g = useGameStore()
</script>
<template>
  <Transition name="some">
    <p v-if="g.caption" :key="g.caption.id" class="pointer-events-none absolute inset-x-0 z-30 m-0 mx-auto w-fit max-w-[min(38rem,64vw)] rounded-lg bg-[#0c0a08cc] px-3.5 py-1.5 text-center text-[1.05rem] font-bold leading-snug text-osso portrait:bottom-[36%] portrait:max-w-[86vw]" :class="g.cine ? 'bottom-[30%]' : 'bottom-[21%] baixo:bottom-auto baixo:top-[46%]'" aria-hidden="true" data-teste="legenda"><span class="text-ouro-claro">{{ g.caption.who }}:</span> {{ g.caption.text }}</p>
  </Transition>
</template>
