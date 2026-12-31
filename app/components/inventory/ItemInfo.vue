<script setup lang="ts">
import { SETS, type Item } from '~/game/data/equipment'
import type { StatKey } from '~/game/data/types'
import { RARITIES, UPGRADES } from '~/game/data/upgrades'
const p = defineProps<{ it: Item; vs?: Item | null; count?: number }>()
const mul = (i: Item) => 1 + i.plus * 0.12
const rows = computed(() => (Object.keys(p.it.mods) as StatKey[]).map(k => ({ k, v: p.it.mods[k]! * mul(p.it) })))
/** diferença em relação ao item equipado no mesmo espaço */
const diff = computed(() => {
  if (!p.vs) return []
  const keys = new Set([...Object.keys(p.it.mods), ...Object.keys(p.vs.mods)] as StatKey[])
  return [...keys].map(k => ({ k, v: (p.it.mods[k] ?? 0) * mul(p.it) - (p.vs!.mods[k] ?? 0) * mul(p.vs!) })).filter(d => Math.abs(d.v) >= 0.05)
})
const eff = computed(() => p.it.effect && UPGRADES.find(u => u.effect === p.it.effect))
</script>
<template>
  <div class="papel p-3 text-[.98rem] leading-snug">
    <h3 class="text-[1.12rem] leading-tight">{{ it.name }}<span v-if="it.plus"> +{{ it.plus }}</span></h3>
    <div class="font-extrabold" :style="{ color: `color-mix(in srgb, ${RARITIES[it.rarity].color}, #2a1505 48%)` }">{{ RARITIES[it.rarity].name }}, nível {{ it.ilvl }}</div>
    <ul class="my-1.5 list-none p-0 font-bold"><li v-for="r in rows" :key="r.k">{{ statLine(r.k, r.v) }}</li></ul>
    <p v-if="eff" class="my-1 flex gap-1.5"><GIcon :name="eff.icon" size="1.3rem" /><span><b>{{ eff.name }}:</b> {{ eff.desc }}</span></p>
    <div v-if="it.set" class="mt-1.5 border-t border-[#6b431a66] pt-1 text-[.9rem]"><b>Conjunto {{ SETS[it.set].name }}<template v-if="count !== undefined"> ({{ count }})</template></b>
      <div :class="(count ?? 0) < 2 && 'opacity-60'">2 peças: {{ SETS[it.set].text2 }}</div><div :class="(count ?? 0) < 4 && 'opacity-60'">4 peças: {{ SETS[it.set].text4 }}</div></div>
    <div v-if="vs" class="mt-1.5 border-t border-[#6b431a66] pt-1 text-[.92rem]"><b>Trocando por {{ vs.name }}:</b>
      <div v-for="d in diff" :key="d.k" class="num" :class="d.v > 0 ? 'text-[#33661a]' : 'text-[#9c1f1f]'">{{ statLine(d.k, d.v) }}</div><div v-if="!diff.length">sem diferença</div></div>
  </div>
</template>
