<script setup lang="ts">
import { SETS, type EquipSlot, type Item } from '~/game/data/equipment'
import { RUNES, SOCKETS } from '~/game/data/runes'
import type { StatKey } from '~/game/data/types'
import { RARITIES, UPGRADES } from '~/game/data/upgrades'
import { gearDelta, plusMul } from '~/game/systems/ForgeSystem'
const p = defineProps<{ it: Item; vs?: Item | null; slotId?: EquipSlot | null; equipped?: Partial<Record<EquipSlot, Item>>; count?: number }>()
const rows = computed(() => (Object.keys(p.it.mods) as StatKey[]).map(k => ({ k, v: p.it.mods[k]! * plusMul(p.it) })))
/** o que muda no herói ao trocar, com runas e conjuntos ganhos ou perdidos */
const diff = computed(() => (p.slotId && p.equipped ? gearDelta(p.equipped, p.slotId, p.it) : null))
const eff = computed(() => p.it.effect && UPGRADES.find(u => u.effect === p.it.effect))
</script>
<template>
  <div class="papel p-3 text-[.98rem] leading-snug">
    <h3 class="text-[1.12rem] leading-tight">{{ it.name }}<span v-if="it.plus"> +{{ it.plus }}</span></h3>
    <div class="font-extrabold" :style="{ color: `color-mix(in srgb, ${RARITIES[it.rarity].color}, #2a1505 48%)` }">{{ RARITIES[it.rarity].name }}, nível {{ it.ilvl }}</div>
    <ul class="my-1.5 list-none p-0 font-bold"><li v-for="r in rows" :key="r.k">{{ statLine(r.k, r.v) }}</li></ul>
    <p v-if="eff" class="my-1 flex gap-1.5"><GIcon :name="eff.icon" size="1.3rem" /><span><b>{{ eff.name }}:</b> {{ eff.desc }}</span></p>
    <div v-if="it.set" class="mt-1.5 border-t border-[color-mix(in_srgb,var(--color-ouro-fundo)_40%,transparent)] pt-1 text-[.9rem]"><b>Conjunto {{ SETS[it.set].name }}<template v-if="count !== undefined"> ({{ count }})</template></b>
      <div :class="(count ?? 0) < 2 && 'opacity-60'">2 peças: {{ SETS[it.set].text2 }}</div><div :class="(count ?? 0) < 4 && 'opacity-60'">4 peças: {{ SETS[it.set].text4 }}</div></div>
    <div v-if="SOCKETS[it.rarity]" class="mt-1.5 border-t border-[color-mix(in_srgb,var(--color-ouro-fundo)_40%,transparent)] pt-1 text-[.9rem]"><b>Runas ({{ it.runes?.length ?? 0 }} de {{ SOCKETS[it.rarity] }})</b><div v-for="(r, i) in it.runes ?? []" :key="i" class="flex items-center gap-1"><GIcon :name="RUNES[r].icon" size="1.1rem" />{{ RUNES[r].text }}</div></div>
    <div v-if="diff" class="mt-1.5 border-t border-[color-mix(in_srgb,var(--color-ouro-fundo)_40%,transparent)] pt-1 text-[.92rem]"><b>{{ vs ? `No lugar de ${vs.name}:` : 'Ao vestir:' }}</b>
      <div v-for="d in diff.stats" :key="d.k" class="num" :class="d.v > 0 ? 'text-bom-papel' : 'text-ruim-papel'">{{ statLine(d.k, d.v) }}</div><div v-if="!diff.stats.length">sem diferença</div>
      <div v-for="x in diff.sets" :key="x.id" class="font-bold" :class="x.to > x.from ? 'text-bom-papel' : 'text-ruim-papel'">{{ SETS[x.id].name }}: de {{ x.from }} para {{ x.to }} {{ x.to === 1 ? 'peça' : 'peças' }}</div></div>
    <div v-if="it.from" class="mt-1.5 border-t border-[color-mix(in_srgb,var(--color-ouro-fundo)_40%,transparent)] pt-1 text-[.88rem] italic">{{ it.from }}</div>
  </div>
</template>
