<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { BUILDINGS } from '~/game/data/buildings'
import { buildCost } from '~/game/systems/ConstructionSystem'
const p = defineProps<{ h: Hud }>()
const g = useGameStore()
const d = computed(() => BUILDINGS[p.h.build!.type])
const cost = computed(() => { void p.h; return buildCost(g.engine!.world!, p.h.build!.type, p.h.build!.level) })
const LINE = ['muralha', 'barricada', 'espinhos']
const afford = computed(() => g.engine!.world!.canAfford(cost.value))
const turns = computed(() => d.value.w !== d.value.d || !(d.value.attack || d.value.walkable || p.h.build!.type === 'muralha' || p.h.build!.type === 'braseiro'))
const hint = computed(() => { const b = p.h.build!; return b.line ? (b.from ? 'Escolha a outra ponta da linha' : 'Marque o começo da linha') : !afford.value ? 'Faltam recursos: a obra entra na fila' : g.ui.touch ? 'Arraste para posicionar' : 'Clique para construir, botão direito cancela' })
</script>
<template>
  <div class="pointer-events-auto absolute bottom-[max(1rem,var(--sb))] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2.5">
    <div class="rounded-lg bg-[#0b0704d0] px-3 py-1 text-center text-[1rem] font-bold" :class="h.build!.err ? 'text-[#ff9a88]' : 'text-[#b8e58c]'">{{ h.build!.line && h.build!.from ? hint : h.build!.err ?? hint }}</div>
    <div class="placa flex items-center gap-4 px-4 py-2.5">
      <img :src="`/img/retratos/${h.build!.type}.webp`" alt="" class="size-12 object-contain">
      <div class="max-[700px]:hidden"><div class="titulo text-[1.05rem]">{{ d.name }}<span v-if="h.build!.level > 1" class="text-ouro"> nível {{ h.build!.level }}</span></div><CostTag :cost="cost" :have="h.res" /></div>
      <button class="btn btn-verde whitespace-nowrap" :disabled="!!h.build!.err && !(h.build!.line && h.build!.from)" data-teste="confirmar" @click="g.engine?.confirmBuild()"><GIcon name="check-mark" />{{ afford || h.build!.line ? 'Construir' : 'Pôr na fila' }}</button>
      <button v-if="LINE.includes(h.build!.type)" class="btn" :class="h.build!.line && 'btn-ouro ligado'" :aria-pressed="h.build!.line" data-teste="em-linha" @click="g.engine?.toggleLine()">Em linha</button>
      <button v-if="turns" class="btn btn-ferro" aria-label="Girar" @click="g.engine?.rotateBuild()"><GIcon name="clockwise-rotation" /><span class="tecla">{{ tecla('r') }}</span></button>
      <button class="btn btn-rubro" aria-label="Cancelar" @click="g.engine?.cancelBuild()"><GIcon name="cross-mark" /></button>
    </div>
  </div>
</template>
