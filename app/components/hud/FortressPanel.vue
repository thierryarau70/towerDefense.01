<script setup lang="ts">
import { FORT_IDS, FORTS, type FortId } from '~/game/data/fortress'
import { chooseFort } from '~/game/systems/FortressSystem'
const g = useGameStore()
const on = ref<FortId>('imperial')
const f = computed(() => FORTS[on.value])
const sure = ref(false)
watch(on, () => { sure.value = false })
function raise() {
  if (!g.engine!.world!.canAfford(f.value.cost)) { g.act(() => 'Recursos insuficientes'); return }
  if (!sure.value) { sure.value = true; return }
  g.closePanel()
  g.act(() => chooseFort(g.engine!.world!, on.value))
}
</script>
<template>
  <section class="placa pointer-events-auto flex max-h-full w-[62rem] max-w-full flex-col p-3 pt-0" role="dialog" aria-label="Escolha a fortaleza" data-teste="fortalezas">
    <header class="relative z-10 -mt-3 mb-2 flex justify-center"><h2 class="fita !px-7 text-[1.2rem]">Escolha a fortaleza</h2>
      <button class="selo absolute -right-6 -top-1" style="--d: 2.9rem; --k: var(--color-vida)" aria-label="Fechar" @click="g.closePanel()"><GIcon name="cross-mark" size="1.2rem" /></button></header>
    <div class="rolagem-x flex shrink-0 gap-2.5 px-1 pb-2 pt-1" role="group" aria-label="Fortalezas">
      <button v-for="(id, i) in FORT_IDS" :key="id" class="relative flex min-w-[9.4rem] flex-1 flex-col items-center overflow-hidden rounded-xl border-0 p-1.5 transition-transform active:scale-95" :aria-pressed="on === id" :data-teste="`fortaleza-${id}`"
        :style="{ background: `radial-gradient(circle at 50% 38%, ${FORTS[id].color}b0, transparent 68%), var(--madeira)`, boxShadow: on === id ? `0 0 0 .2rem var(--color-ouro), 0 0 1.2rem ${FORTS[id].color}` : '0 0 0 .13rem var(--color-ouro-fundo)' }" @click="on = id; g.click()">
        <img :src="`/img/retratos/castelo-${11 + i}.webp`" alt="" class="h-[min(8rem,20vh)] object-contain" draggable="false"><b class="titulo mt-1 text-center text-[1rem] leading-tight text-ouro-claro">{{ FORTS[id].name }}</b>
      </button>
    </div>
    <div class="papel rolagem min-h-0 flex-1 p-3 text-[1rem] leading-snug">
      <div class="grid gap-x-6 gap-y-1.5 landscape:grid-cols-[1.2fr_1fr]">
        <div><p class="m-0 mb-1.5 italic">{{ f.desc }}</p><ul class="m-0 grid list-none gap-1 p-0"><li v-for="x in f.good" :key="x" class="flex items-center gap-2"><GIcon name="check-mark" size="1.1rem" class="shrink-0 text-bom-papel" />{{ x }}</li></ul></div>
        <div class="grid content-start gap-1.5"><p class="m-0 flex items-center gap-2 font-bold text-ruim-papel"><GIcon name="cross-mark" size="1.1rem" class="shrink-0" />{{ f.bad }}</p><p class="m-0"><b>A cada nível do castelo acima do 10:</b> {{ f.growText }}</p></div>
      </div>
    </div>
    <div class="mt-3 flex flex-wrap items-center justify-center gap-4"><span class="text-areia">Vale até o fim desta partida</span><button class="btn btn-verde" data-teste="erguer-fortaleza" @click="raise()">{{ sure ? 'Confirmar' : `Erguer ${f.name}` }}<CostTag :cost="f.cost" :have="g.hud!.res" /></button></div>
  </section>
</template>
