<script setup lang="ts">
import { ASCENSION, EVO_LEVELS, EVO_MAP, EVO_NAMES, evoText, modsText } from '~/game/data/evolutions'
import { SPECS, type SpecId } from '~/game/data/specs'
const p = defineProps<{ spec: SpecId; evos: string[]; level: number }>()
const ups = computed(() => p.evos.length < 3 || p.level < ASCENSION.from ? 0 : 1 + Math.floor((p.level - ASCENSION.from) / ASCENSION.every))
const next = computed(() => p.evos.length < 3 ? `${EVO_NAMES[p.evos.length]} no nível ${EVO_LEVELS[p.evos.length]}.` : `Ascensão ${ups.value + 1} no nível ${ASCENSION.from + ASCENSION.every * ups.value}: ${modsText(ASCENSION.mods)}.`)
</script>
<template>
  <section class="cova p-3" data-teste="evolucoes">
    <h3 class="m-0 mb-1.5 text-[1.1rem] text-ouro">Evolução</h3>
    <div class="grid gap-2 landscape:grid-cols-2">
      <div class="papel p-2.5 leading-snug"><b class="titulo flex items-center gap-2"><GIcon :name="SPECS[spec].icon" size="1.4rem" />{{ SPECS[spec].name }}</b>{{ SPECS[spec].passive }}</div>
      <div v-for="id in evos" :key="id" class="papel p-2.5 leading-snug"><b class="titulo flex items-center gap-2"><GIcon :name="EVO_MAP[id]!.icon" size="1.4rem" />{{ EVO_MAP[id]!.name }}</b><span v-for="l in evoText(EVO_MAP[id]!)" :key="l.title" class="block"><b>{{ l.title }}.</b> {{ l.text }}</span></div>
    </div>
    <p class="m-0 mt-2 text-areia"><template v-if="ups">Ascensões: {{ ups }}. </template>{{ next }}</p>
  </section>
</template>
