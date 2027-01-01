<script setup lang="ts">
const g = useGameStore()
</script>
<template>
  <Transition name="conquista">
    <button v-if="g.unlocked && !g.cine" :key="g.unlocked.id" class="placa pointer-events-auto absolute left-1/2 top-[max(5.6rem,18%)] z-40 flex w-max max-w-[92vw] -translate-x-1/2 cursor-pointer items-center gap-3.5 px-5 py-3 text-left" data-teste="conquista" role="status" @click="g.nextUnlocked()">
      <span class="relative grid size-[3.6rem] shrink-0 place-items-center overflow-hidden rounded-full text-ouro-claro shadow-[0_0_0_.14rem_#6d4a18,0_0_1.4rem_#ecc868aa]" style="background: radial-gradient(circle at 40% 30%, var(--color-ouro), var(--color-ouro-velho) 85%)"><GIcon :name="g.unlocked.icon" size="64%" /><i class="absolute inset-y-0 -left-full w-1/2 animate-[brilho_1.3s_.35s_ease-out_both] bg-gradient-to-r from-transparent via-[#fff9] to-transparent" /></span>
      <span class="leading-tight"><span class="block text-[.86rem] font-bold text-areia">Conquista desbloqueada</span><b class="titulo dourado text-[1.35rem]">{{ g.unlocked.name }}</b><span class="block text-[1rem]">{{ g.unlocked.desc }}</span></span>
      <b class="num flex items-center gap-1 text-[1.2rem] text-ouro"><GIcon name="laurels" size="1.5rem" />+{{ g.unlocked.reward }}</b>
    </button>
  </Transition>
</template>
