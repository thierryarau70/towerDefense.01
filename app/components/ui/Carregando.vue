<script setup lang="ts">
/** Só anima opacity e transform: continua em movimento mesmo com o jogo ocupado montando a cena. */
defineProps<{ title: string; sub?: string; art: string; tip?: string; pct: number; ms: number }>()
</script>
<template>
  <div class="absolute inset-0 z-[70] overflow-hidden bg-[#0d1110]" role="status" aria-live="polite" data-teste="carregando">
    <img :src="art" alt="" class="aproxima absolute inset-0 size-full object-cover blur-[.13rem]" draggable="false">
    <div class="absolute inset-0" style="background: radial-gradient(circle at 50% 38%, transparent 30%, #0a0806aa 85%), linear-gradient(transparent 38%, #0a0806e8 82%)" />
    <Brasas />
    <div class="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 px-6 pb-[max(2.2rem,calc(var(--sb)+1rem))] text-center baixo:gap-1.5 baixo:pb-[max(1rem,var(--sb))]">
      <h2 class="dourado text-[clamp(2rem,7vw,3.6rem)] leading-none baixo:text-[2rem]">{{ title }}</h2>
      <p v-if="sub" class="m-0 text-[1.15rem] text-[#eadfbd]">{{ sub }}</p>
      <div class="barra-carga"><i :style="{ transform: `scaleX(${pct})`, transitionDuration: `${ms}ms` }" /><b /></div>
      <p v-if="tip" class="m-0 max-w-[40rem] text-[1.05rem] leading-snug text-[#f3e7c4] [text-shadow:0_.1rem_.3rem_#000]">{{ tip }}</p>
    </div>
  </div>
</template>
