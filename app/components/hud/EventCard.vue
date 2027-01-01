<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { answer } from '~/game/systems/ChoiceSystem'
const p = defineProps<{ h: Hud }>()
const g = useGameStore()
const a = useAccountStore()
const e = computed(() => p.h.event!)
const list = computed(() => p.h.ask!.list)
/** no toque o cartão começa recolhido: a batalha continua por trás */
const open = ref(!g.ui.touch)
watch(() => p.h.ask!.id, () => { open.value = !g.ui.touch })
// momento crítico: sai da frente; o jogador ainda pode abrir
watch(() => p.h.ask!.bad, (v) => { if (v) open.value = false })
const pick = (id: string) => g.act(() => answer(g.engine!.world!, id))
const TONE = { bom: '#9ad06c', ruim: '#ff8470', epico: '#f3c74c' }
</script>
<template>
  <button v-if="!open" class="pointer-events-auto absolute flex items-center gap-2 overflow-hidden rounded-md bg-[#120b06f2] px-3 py-1.5 font-bold shadow-[0_0_0_.13rem_#c79a45,0_.2rem_.6rem_#000a]" :class="g.ui.touch ? 'left-1/2 top-[calc(max(.5rem,var(--st))+8.4rem)] -translate-x-1/2 portrait:left-[max(.8rem,var(--sl))] portrait:top-[calc(max(.7rem,var(--st))+15rem)] portrait:translate-x-0' : 'right-[max(.8rem,var(--sr))] top-[17rem]'" :style="{ color: TONE[e.tone] }" data-teste="decidir" @click="open = true">
    <span class="absolute inset-y-0 left-0 bg-current opacity-20" :style="{ width: `${(e.t / e.dur) * 100}%` }" />
    <GIcon :name="e.icon" size="1.5rem" class="relative" /><span class="relative">{{ e.name }}</span><span class="num relative rounded bg-ouro px-1.5 text-[.85rem] text-[#2a1a08]">Decidir {{ Math.ceil(e.t) }}s</span>
  </button>
  <section v-else class="papel pointer-events-auto absolute w-[min(21rem,92vw)] p-3" :class="g.ui.touch ? 'left-1/2 top-1/2 z-20 max-h-[86dvh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto landscape:w-[min(33rem,64vw)]' : a.settings.leftHanded ? 'left-[max(.8rem,var(--sl))] top-[17rem]' : 'right-[max(.8rem,var(--sr))] top-[17rem]'" role="group" :aria-label="e.name" data-teste="cartao-evento">
    <header class="flex items-start gap-2">
      <GIcon :name="e.icon" size="2rem" class="shrink-0 text-[#8a4a14]" />
      <div class="min-w-0 flex-1"><h3 class="m-0 text-[1.15rem] leading-tight">{{ e.name }}</h3><p class="m-0 text-[.95rem] leading-snug">{{ e.desc }}</p></div>
      <button class="selo quadrado shrink-0" style="--d: 2.2rem" aria-label="Recolher" @click="open = false"><GIcon name="cancel" size="58%" /></button>
    </header>
    <div class="mt-2 grid gap-1.5" :class="g.ui.touch && 'landscape:grid-cols-3'">
      <button v-for="(c, i) in list" :key="c.id" class="rounded-md bg-[#fff6dc99] px-2.5 py-1.5 text-left shadow-[0_0_0_.1rem_#8a6424] transition-transform enabled:hover:translate-x-0.5 enabled:hover:bg-[#fffaea] disabled:opacity-55" :disabled="!!c.off || c.poor" :data-teste="`escolha-${c.id}`" @click="pick(c.id)">
        <span class="flex flex-wrap items-center justify-between gap-x-2"><b class="text-[1.02rem]">{{ c.label }}</b><CostTag v-if="c.cost" :cost="c.cost" :have="h.res" dark /></span>
        <span class="num block text-[.9rem] leading-snug">{{ c.off ?? c.text }}</span>
        <span v-if="i === list.length - 1" class="num block text-[.82rem] font-bold text-[#8a4a14]">Vale se você não responder em {{ Math.ceil(e.t) }} s</span>
      </button>
    </div>
  </section>
</template>
