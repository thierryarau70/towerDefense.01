<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { answer } from '~/game/systems/ChoiceSystem'
import { answerJourney } from '~/game/systems/JourneySystem'
/** Toda decisão sem pausa da partida: eventos do mundo, encruzilhada, banca, relíquias e butim. */
const p = defineProps<{ h: Hud }>()
const g = useGameStore()
const a = useAccountStore()
const e = computed(() => p.h.ask!)
/** quatro ou mais opções: duas colunas, para caber sem rolar */
const wide = computed(() => e.value.list.length > 3)
/** no toque o cartão começa recolhido: a batalha continua por trás */
const open = ref(!g.ui.touch || e.value.open)
watch(() => e.value.id, () => { open.value = !g.ui.touch || e.value.open })
// momento crítico: sai da frente; o jogador ainda pode abrir
watch(() => e.value.bad, (v) => { if (v) open.value = false })
const pick = (id: string) => g.act(() => (e.value.kind === 'evento' ? answer : answerJourney)(g.engine!.world!, id))
const TONE = { bom: '#9ad06c', ruim: '#ff8470', epico: '#f3c74c' }
/** Alt e o número escolhem: os números sozinhos já são as ordens às tropas */
function key(ev: KeyboardEvent) {
  const i = ev.altKey ? Number(/^Digit([1-9])$/.exec(ev.code)?.[1] ?? 0) - 1 : -1
  const c = e.value.list[i]
  if (!c || g.panel || g.cards || g.path) return
  ev.preventDefault()
  if (!open.value) open.value = true
  else if (!c.off && !c.poor) pick(c.id)
}
onMounted(() => window.addEventListener('keydown', key))
onBeforeUnmount(() => window.removeEventListener('keydown', key))
</script>
<template>
  <button v-if="!open" class="pointer-events-auto absolute flex items-center gap-2 overflow-hidden rounded-md bg-[#150e22f2] px-3 py-1.5 font-bold shadow-[0_0_0_.13rem_#c79a45,0_.2rem_.6rem_#000a]" :class="g.ui.touch ? 'left-1/2 top-[calc(max(.5rem,var(--st))+8.4rem)] -translate-x-1/2 portrait:left-[max(.8rem,var(--sl))] portrait:top-[calc(max(.7rem,var(--st))+15rem)] portrait:translate-x-0' : 'right-[max(.8rem,var(--sr))] top-[17rem]'" :style="{ color: TONE[e.tone] }" data-teste="decidir" @click="open = true">
    <span class="absolute inset-y-0 left-0 bg-current opacity-20" :style="{ width: `${(e.t / e.dur) * 100}%` }" />
    <GIcon :name="e.icon" size="1.5rem" class="relative" /><span class="relative">{{ e.name }}</span><span class="num relative rounded bg-ouro px-1.5 text-[.85rem] text-[#2a1a08]">Decidir {{ Math.ceil(e.t) }}s</span>
  </button>
  <section v-else class="papel rolagem pointer-events-auto absolute max-h-[calc(100dvh-23rem)] min-h-[16rem] overflow-y-auto p-3" :class="[wide && !g.ui.touch ? 'w-[min(38rem,46vw)]' : 'w-[min(22rem,92vw)]', g.ui.touch ? 'left-1/2 top-1/2 z-20 !max-h-[86dvh] !min-h-0 -translate-x-1/2 -translate-y-1/2 landscape:w-[min(38rem,70vw)]' : a.settings.leftHanded ? 'left-[max(.8rem,var(--sl))] top-[17rem]' : 'right-[max(.8rem,var(--sr))] top-[17rem]']" role="group" :aria-label="e.name" data-teste="cartao-evento">
    <header class="flex items-start gap-2">
      <GIcon :name="e.icon" size="2rem" class="shrink-0 text-[#8a4a14]" />
      <div class="min-w-0 flex-1"><h3 class="m-0 text-[1.15rem] leading-tight">{{ e.name }}</h3><p class="m-0 text-[.95rem] leading-snug">{{ e.desc }}</p><p v-if="e.last.startsWith('Sem')" class="num m-0 text-[.82rem] font-bold text-[#8a4a14]">{{ e.last }}</p></div>
      <button class="selo quadrado shrink-0" style="--d: 2.2rem" aria-label="Recolher" @click="open = false"><GIcon name="cancel" size="58%" /></button>
    </header>
    <div class="mt-2 grid gap-1.5" :class="wide ? (g.ui.touch ? 'landscape:grid-cols-2' : 'grid-cols-2') : g.ui.touch && (e.list.length === 2 ? 'landscape:grid-cols-2' : 'landscape:grid-cols-3')">
      <button v-for="(c, i) in e.list" :key="c.id" class="rounded-md bg-[#fff6dc99] px-2.5 py-1.5 text-left shadow-[0_0_0_.1rem_#5d4a78] transition-transform enabled:hover:translate-x-0.5 enabled:hover:bg-[#fffaea] disabled:opacity-60" :disabled="!!c.off || c.poor" :data-teste="`escolha-${c.id}`" @click="pick(c.id)">
        <span class="flex items-center gap-x-2"><GIcon v-if="c.icon" :name="c.icon" size="1.5rem" class="shrink-0 text-[#8a4a14]" /><span class="min-w-0 flex-1 leading-tight"><span v-if="c.tag" class="block text-[.78rem] font-bold text-[#7a5526]">{{ c.tag }}</span><b class="text-[1.02rem]">{{ c.label }}</b></span><CostTag v-if="c.cost" :cost="c.cost" :have="h.res" dark /><span v-if="!g.ui.touch" class="tecla">Alt {{ i + 1 }}</span></span>
        <span class="num mt-0.5 block text-[.9rem] leading-snug">{{ c.text }}</span>
        <span v-if="c.bad" class="num block text-[.9rem] font-bold leading-snug text-ruim-papel">{{ c.bad }}</span>
        <span v-if="c.dur" class="num flex items-center gap-1 text-[.82rem] leading-snug"><GIcon name="hourglass" size="1em" class="shrink-0" />{{ c.dur }}</span>
        <span v-if="c.hint" class="num block text-[.82rem] font-bold leading-snug text-roxo-papel">Sinergia: {{ c.hint }}</span>
        <span v-if="c.off ?? (c.poor && 'Recursos insuficientes')" class="num block text-[.85rem] font-bold text-ruim-papel">{{ c.off ?? 'Recursos insuficientes' }}</span>
        <span v-if="i === e.list.length - 1 && e.last && !e.last.startsWith('Sem')" class="num block text-[.82rem] font-bold text-[#8a4a14]">{{ e.last }} ({{ Math.ceil(e.t) }} s)</span>
      </button>
    </div>
  </section>
</template>
