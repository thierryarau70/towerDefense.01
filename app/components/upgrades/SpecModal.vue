<script setup lang="ts">
import { SETS } from '~/game/data/equipment'
import { SPEC_ULT_LEVEL, specsOf, type SpecId } from '~/game/data/specs'
const g = useGameStore()
const list = computed(() => specsOf(g.engine!.world!.hero.cls))
const skill = (id: string) => g.hud!.skills.find(s => s.id === id)?.name ?? ''
const on = ref<SpecId>(list.value[0]!.id)
const s = computed(() => list.value.find(x => x.id === on.value)!)
// meio segundo de guarda: quem está atacando não escolhe sem querer
const ready = ref(false)
let t = 0
onMounted(() => { t = window.setTimeout(() => { ready.value = true }, 450) })
onBeforeUnmount(() => clearTimeout(t))
</script>
<template>
  <div class="vinheta pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden p-3 portrait:gap-2" role="dialog" aria-label="Escolha seu caminho" data-teste="caminhos">
    <div class="text-center"><h2 class="dourado text-[2.1rem] leading-none">Escolha seu caminho</h2><p class="m-0 text-[1.05rem] text-areia">Vale até o fim desta partida</p></div>
    <div class="flex min-h-0 max-w-full gap-4 portrait:flex-col">
      <div class="flex shrink-0 justify-center gap-3 landscape:flex-col" role="group" aria-label="Caminhos">
        <button v-for="x in list" :key="x.id" class="relative flex w-[15rem] items-center gap-2 overflow-hidden rounded-xl border-0 p-1.5 text-left transition-transform active:scale-95 portrait:w-[7.4rem] portrait:flex-col portrait:text-center" :aria-pressed="on === x.id" :data-teste="`caminho-${x.id}`"
          :style="{ background: `radial-gradient(circle at 20% 50%, ${x.color}aa, transparent 62%), var(--madeira)`, boxShadow: on === x.id ? `0 0 0 .2rem var(--color-ouro), 0 0 1.4rem ${x.color}` : '0 0 0 .13rem var(--color-ouro-fundo)' }" @click="on = x.id; g.click()">
          <img :src="`/img/retratos/caminho-${x.id}.webp`" alt="" class="h-[min(7.4rem,21vh)] w-[5.6rem] shrink-0 object-contain" draggable="false"><b class="titulo text-[1.1rem] leading-tight text-ouro-claro portrait:text-[.95rem]">{{ x.name }}</b>
        </button>
      </div>
      <div class="papel rolagem min-h-0 w-[31rem] max-w-full p-3.5 portrait:w-auto">
        <h3 class="m-0 flex items-center gap-2 text-[1.4rem] leading-tight"><GIcon :name="s.icon" size="1.9rem" />{{ s.name }}</h3>
        <p class="m-0 mb-2 italic">{{ s.motto }}</p>
        <p class="m-0 mb-1.5"><b>Passiva.</b> {{ s.passive }}</p>
        <p class="m-0 mb-1.5"><b>{{ skill(s.skill.id) }}.</b> {{ s.skill.text }}</p>
        <p class="m-0 mb-1.5"><b>{{ skill(s.ult.id) }}, no nível {{ SPEC_ULT_LEVEL }}.</b> {{ s.ult.text }}</p>
        <p class="m-0 mb-2"><b>{{ SETS[s.gear.set].name }}.</b> Cada peça vestida dá {{ s.gear.text }}.</p>
        <div class="grid gap-1 border-t border-[color-mix(in_srgb,var(--color-ouro-fundo)_33%,transparent)] pt-2"><b>Cartas só deste caminho</b><span v-for="c in s.cards" :key="c[0]" class="flex items-center gap-2 leading-tight"><GIcon :name="c[2]" size="1.5rem" class="shrink-0" /><span><b>{{ c[0] }}:</b> {{ c[1] }}</span></span></div>
      </div>
    </div>
    <div class="flex gap-4"><button class="btn" data-teste="caminho-depois" :disabled="!ready" @click="g.pickSpec(null)">Decidir depois</button><button class="btn btn-verde" data-teste="caminho-ok" :disabled="!ready" @click="g.pickSpec(s.id)">Seguir como {{ s.name }}</button></div>
  </div>
</template>
