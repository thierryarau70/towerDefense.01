<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { BUILDINGS } from '~/game/data/buildings'
import { buildCost } from '~/game/systems/ConstructionSystem'
const p = defineProps<{ h: Hud }>()
const g = useGameStore()
const d = computed(() => BUILDINGS[p.h.build!.type])
const cost = computed(() => { void p.h; return buildCost(g.engine!.world!, p.h.build!.type, p.h.build!.level) })
</script>
<template>
  <div class="pointer-events-auto absolute bottom-[max(1rem,var(--sb))] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2.5">
    <div class="rounded-lg bg-[#0b0704d0] px-3 py-1 text-center text-[1rem] font-bold" :class="h.build!.err ? 'text-[#ff9a88]' : 'text-[#b8e58c]'">{{ h.build!.err ?? (g.ui.touch ? 'Arraste para posicionar' : 'Clique para construir, botão direito cancela') }}</div>
    <div class="placa flex items-center gap-4 px-4 py-2.5">
      <img :src="`/img/retratos/${h.build!.type}.webp`" alt="" class="size-12 object-contain">
      <div class="max-[700px]:hidden"><div class="titulo text-[1.05rem]">{{ d.name }}<span v-if="h.build!.level > 1" class="text-ouro"> nível {{ h.build!.level }}</span></div><CostTag :cost="cost" :have="h.res" /></div>
      <button class="btn btn-verde" :disabled="!!h.build!.err" data-teste="confirmar" @click="g.engine?.confirmBuild()"><GIcon name="check-mark" />Construir</button>
      <button class="btn btn-ferro" aria-label="Girar" @click="g.engine?.rotateBuild()"><GIcon name="clockwise-rotation" /><span class="tecla">R</span></button>
      <button class="btn btn-rubro" aria-label="Cancelar" @click="g.engine?.cancelBuild()"><GIcon name="cross-mark" /></button>
    </div>
  </div>
</template>
