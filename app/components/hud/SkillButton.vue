<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
const p = defineProps<{ s: Hud['skills'][number]; size?: string; touch?: boolean }>()
const g = useGameStore()
const pct = computed(() => (p.s.state === 'nivel' ? 1 : p.s.cd > 0 ? p.s.cd / p.s.max : 0))
const tip = computed(() => ({
  title: p.s.name, text: p.s.desc,
  rows: [['Mana', String(p.s.mana)], ['Recarga', `${dec(p.s.max)} s`], ...(g.ui.touch ? [] : [['Tecla', p.s.slot.toUpperCase()]])] as [string, string][],
  warn: p.s.state === 'nivel' ? `Liberada no nível ${p.s.unlock} do herói` : p.s.state === 'mana' ? 'Mana insuficiente' : undefined,
}))
</script>
<template>
  <button v-dica="tip" class="selo pointer-events-auto" :data-teste="`habilidade-${s.slot}`" :style="{ '--d': size ?? '4rem', '--k': s.state === 'mana' ? '#1c2f5a' : '#5b2c1c' }" :aria-label="`${s.name}. ${s.desc}`" @pointerdown.prevent="g.engine?.cast(s.slot)">
    <GIcon :name="s.icon" size="62%" :class="s.state !== 'ok' && 'opacity-45'" />
    <span v-if="pct > 0" class="absolute inset-0 rounded-full" :style="{ background: `conic-gradient(#050403cc ${pct * 360}deg, transparent 0)` }" />
    <span v-if="s.state === 'nivel'" class="absolute inset-0 grid place-items-center text-[.78rem] font-extrabold text-ouro"><span class="flex flex-col items-center leading-none"><GIcon name="padlock" size="1.2rem" />Nv {{ s.unlock }}</span></span>
    <span v-else-if="s.cd > 0" class="num absolute inset-0 grid place-items-center text-[1.35rem] [text-shadow:0_0_.3rem_#000,0_.1rem_0_#000]">{{ s.cd >= 1 ? Math.ceil(s.cd) : s.cd.toFixed(1) }}</span>
    <span class="tecla">{{ s.slot.toUpperCase() }}</span>
  </button>
</template>
