<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
const p = defineProps<{ h: Hud; slim?: boolean }>()
const g = useGameStore()
const prep = computed(() => p.h.wave.phase === 'prep')
const pct = computed(() => p.h.castle.hp / p.h.castle.max)
</script>
<template>
  <div class="flex flex-col items-center">
   <div class="flex items-center gap-2"><WorldClock :h="h" />
    <div class="placa-ferro flex items-center gap-3 px-4 py-1 text-center max-[700px]:px-2.5" :class="h.wave.phase === 'combate' && h.wave.left <= 5 && 'animate-[pulsa_1.4s_infinite]'">
      <div>
        <div class="titulo dourado text-[1.35rem] leading-tight">{{ h.wave.n ? `Wave ${h.wave.n}` : 'Preparação' }}</div>
        <div class="num flex items-center justify-center gap-1.5 text-[.92rem] leading-tight">
          <template v-if="prep"><GIcon name="hourglass" size="1rem" class="text-ouro" />Próxima em {{ Math.ceil(h.wave.timer) }} s</template>
          <template v-else><GIcon name="crossed-swords" size="1rem" class="text-[#ff8a78]" />{{ h.wave.left }} {{ h.wave.left === 1 ? 'inimigo' : 'inimigos' }}</template>
        </div>
      </div>
      <button v-if="prep" class="btn btn-rubro btn-peq pointer-events-auto" data-teste="chamar-wave" @click="g.callWave()">Chamar<span class="num inline-flex items-center text-[.8rem]"><GIcon name="coins" size="1rem" class="text-ouro" />+{{ h.wave.bonus }}</span><span class="tecla">N</span></button>
    </div>
   </div>
    <div v-if="prep && (!slim || h.wave.boss)" class="mt-1 rounded bg-[#0b0704b0] px-2 text-[.82rem]"><b class="text-ouro">Wave {{ h.wave.next }}:</b> {{ h.wave.boss ? `${h.wave.boss} se aproxima` : h.wave.title }}</div>
    <div class="mt-1.5 flex items-center gap-1.5" :key="g.hurt" :class="!!g.hurt && 'animate-[pulsa_.3s]'">
      <GIcon name="castle" size="1.5rem" class="text-ouro drop-shadow-[0_0_.2rem_#000]" />
      <Barra class="h-[1.05rem] text-[.76rem] max-[700px]:w-[10rem]" :class="slim ? 'w-[11rem]' : 'w-[15rem]'" :v="h.castle.hp" :max="h.castle.max" :color="pct > .5 ? '#4f8f3c' : pct > .25 ? '#d08b28' : '#c4342e'" echo :label="`${h.castle.name} ${fmt(h.castle.hp)}`" />
    </div>
    <div class="mt-1.5 flex flex-wrap justify-center gap-1.5"><EventPill v-if="h.event" :e="h.event" /><EventPill v-if="h.land" :e="h.land" /></div>
  </div>
</template>
