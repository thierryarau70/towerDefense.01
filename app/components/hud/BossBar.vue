<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { BOSS_MODS } from '~/game/data/bossMods'
const p = defineProps<{ b: NonNullable<Hud['boss']> }>()
/** o que o jogador faz agora: fugir, bater ou esperar */
const state = computed(() => {
  switch (p.b.mode) {
    case 'preparo': if (p.b.weak) return { text: `${p.b.cast}: interrompa!`, icon: 'broken-shield', cls: 'bg-[#5c2580] text-[#f6e4ff]', bar: '#d79bff' }
      return { text: p.b.cast, icon: 'crossed-swords', cls: 'bg-ruim-papel text-[#ffe3d6]', bar: '#ff6a4a' }
    case 'execucao': return { text: p.b.cast || 'Investida', icon: 'crossed-swords', cls: 'bg-ruim-papel text-[#ffe3d6]', bar: '#ff6a4a' }
    case 'recuperacao': return { text: p.b.grounded ? 'No chão: ataque!' : 'Exposto: ataque!', icon: 'broadsword', cls: 'bg-[#22603a] text-[#e6ffe6]', bar: '#7be08c' }
    case 'quebrado': return { text: 'Postura quebrada: dano maior!', icon: 'broken-shield', cls: 'bg-[#8a6412] text-[#fff3cf]', bar: '#ffd76a' }
    case 'transicao': return { text: `Fase ${p.b.phase}`, icon: 'crowned-skull', cls: 'bg-[#4a1550] text-[#ffe0ff]', bar: '#e08cff' }
    default: return p.b.veil ? { text: 'Espectral: espere ele voltar', icon: 'ghost', cls: 'bg-[#1d4650] text-[#e0fbff]', bar: '#b9f3ff' } : p.b.ward ? { text: 'Guarda erguida: ataque por trás', icon: 'shield', cls: 'bg-[#1f3c66] text-[#e2efff]', bar: '#8fc1ff' } : p.b.tough ? { text: 'Resistindo: seu dano rende menos', icon: 'shield', cls: 'bg-[#4a3a2a] text-[#ffe9c9]', bar: 'transparent' } : null
  }
})
</script>
<template>
  <div class="flex w-[min(38rem,58vw)] flex-col items-center" data-chefe :data-modo="b.mode">
    <div class="titulo flex max-w-full items-center gap-2 text-[1.05rem] text-[#ffe6d8] [text-shadow:0_.1rem_.3rem_#000,0_0_.6rem_#000]"><img :src="`/img/retratos/${b.id}.webp`" alt="" class="-my-2 size-[2.9rem] shrink-0 rounded-full bg-[#1c120b] object-cover object-top shadow-[0_0_0_.13rem_currentColor]" :style="{ color: b.color }" draggable="false"><span class="truncate">{{ b.name }}, {{ b.title }}</span></div>
    <div v-if="b.mods.length" class="mb-1 flex gap-1.5"><span v-for="m in b.mods" :key="m" class="flex items-center gap-1 rounded bg-[#0b0704d0] px-1.5 text-[.82rem] font-bold" :style="{ color: BOSS_MODS[m].color }" :title="BOSS_MODS[m].desc"><GIcon :name="BOSS_MODS[m].icon" size=".95rem" />{{ BOSS_MODS[m].name }}</span></div>
    <Barra class="mt-0.5 h-[1.2rem] w-full text-[.8rem]" :v="b.hp" :max="b.max" color="linear-gradient(90deg,#6e0f14,var(--color-ameaca))" echo :label="fmt(b.hp)" :aria-label="`Vida de ${b.name}, fase ${b.phase}`">
      <!-- onde cada fase começa -->
      <b v-for="m in b.marks" :key="m" class="absolute inset-y-0 w-[.16rem] -translate-x-1/2" :class="b.hp / b.max > m ? 'bg-ouro-claro' : 'bg-[#0009]'" :style="{ left: `${m * 100}%` }" />
    </Barra>
    <Barra class="mt-[.32rem] h-[.42rem] w-[72%]" :v="b.poise" :max="1" color="linear-gradient(90deg,var(--color-ouro-velho),var(--color-ouro-claro))" :aria-label="`Postura de ${b.name}`" />
    <div v-if="b.parts.length" class="mt-1 flex gap-2" data-teste="partes">
      <span v-for="q in b.parts" :key="q.id" class="flex items-center gap-1 rounded bg-[#0b0704d0] px-1.5 text-[.8rem] font-bold" :class="q.k ? 'text-osso' : 'text-bom line-through'" :aria-label="q.k ? `${q.name}: ${Math.ceil(q.k * 100)}%` : `${q.name}: quebrada`"><GIcon :name="q.id === 'asas' ? 'feathered-wing' : 'spiked-tail'" size=".95rem" />{{ q.name }}<span v-if="q.k" class="num text-areia">{{ Math.ceil(q.k * 100) }}%</span></span>
    </div>
    <!-- altura fixa: a barra não pula quando o estado muda -->
    <div class="mt-1 h-[1.45rem]">
      <div v-if="state" class="relative flex h-full items-center gap-1.5 overflow-hidden rounded px-2.5 text-[.9rem] font-extrabold leading-none shadow-[0_0_0_.08rem_#150c05]" :class="state.cls" role="status">
        <GIcon :name="state.icon" size="1rem" />{{ state.text }}
        <i class="absolute inset-x-0 bottom-0 h-[.17rem] origin-left transition-transform duration-100 ease-linear" :style="{ background: state.bar, transform: `scaleX(${b.left})` }" />
      </div>
    </div>
    <div v-if="b.pair" class="mt-1 flex w-[60%] items-center gap-2 text-[.85rem] font-bold text-[#ffe6d8]"><span class="shrink-0">{{ b.pair.name }}</span><Barra class="h-[.5rem] flex-1" :v="b.pair.k" :max="1" color="linear-gradient(90deg,#6e0f14,var(--color-ameaca))" :aria-label="`Vida de ${b.pair.name}`" /></div>
  </div>
</template>
