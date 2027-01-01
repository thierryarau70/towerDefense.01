<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
defineProps<{ h: Hud }>()
const g = useGameStore()
const a = useAccountStore()
/** no toque, a seta não rouba o lugar onde o analógico nasce nem o dos botões */
const low = computed(() => (g.ui.touch ? `calc(100% - ${200 * a.settings.padSize}px)` : 'calc(100% - 8rem)'))
const inert = (x: number) => g.ui.touch && a.settings.joystick === 'movel' && (a.settings.leftHanded ? x > 0.55 : x < 0.45)
</script>
<template>
  <!-- o que importa e está fora da tela: a seta aponta a direção, o toque leva a câmera -->
  <button v-for="q in h.alerts" :key="q.id" class="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full bg-[#150e22d9] py-1 pl-1.5 pr-2 text-[.82rem] font-extrabold shadow-[0_0_0_.1rem_currentColor] transition-[left,top] duration-100 ease-linear" :class="inert(q.px) ? 'pointer-events-none' : 'pointer-events-auto'" :style="{ left: `clamp(3.4rem, ${q.px * 100}%, calc(100% - 3.4rem))`, top: `clamp(8.5rem, ${q.py * 100}%, ${low})`, color: q.tone }" :aria-label="`${q.name}, a ${q.m} metros. Ver`" data-teste="alerta" @click="g.engine!.lookAt({ x: q.x, z: q.z }, 5)">
    <svg viewBox="0 0 10 10" class="size-[.9rem]" :style="{ transform: `rotate(${q.rot}rad)` }" aria-hidden="true"><path d="M5 0 9.4 9.4 5 7 .6 9.4z" fill="currentColor" /></svg>
    <GIcon :name="q.icon" size="1.3rem" /><span class="num text-osso">{{ q.m }} m</span>
  </button>
</template>
