<script setup lang="ts">
import { EQUIP_SLOTS, type EquipSlot, type Item } from '~/game/data/equipment'
import type { ClassId } from '~/game/data/types'
import { RARITY_ORDER } from '~/game/data/upgrades'
const p = defineProps<{ equipped: Partial<Record<EquipSlot, Item>>; bag: Item[]; limit: number; cls: ClassId; tier: number }>()
defineSlots<{ actions(p: { it: Item; slot: EquipSlot | null; clear: () => void }): unknown; hint(): unknown }>()
const sel = ref<string | null>(null)
const cur = computed(() => {
  for (const s of EQUIP_SLOTS) if (p.equipped[s.id]?.uid === sel.value) return { it: p.equipped[s.id]!, slot: s.id as EquipSlot | null }
  const it = p.bag.find(b => b.uid === sel.value)
  return it ? { it, slot: null } : null
})
const vs = computed(() => {
  if (!cur.value || cur.value.slot) return null
  const slots = EQUIP_SLOTS.filter(s => s.kind === cur.value!.it.kind)
  return slots.some(s => !p.equipped[s.id]) ? null : p.equipped[slots[0]!.id]!
})
const sorted = computed(() => [...p.bag].sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || b.ilvl - a.ilvl))
const setCount = computed(() => Object.values(p.equipped).filter(i => i?.set && i.set === cur.value?.it.set).length)
const L = EQUIP_SLOTS.slice(0, 5)
const R = EQUIP_SLOTS.slice(5)
</script>
<template>
  <div class="grid gap-3 md:grid-cols-[19rem_1fr_17rem] landscape:grid-cols-[17rem_1fr_16rem]">
    <div class="cova flex gap-2 p-2.5">
      <div class="flex w-[3.7rem] flex-col gap-2.5"><ItemTile v-for="s in L" :key="s.id" :it="equipped[s.id]" :empty="s.icon" :label="s.name" :on="!!equipped[s.id] && sel === equipped[s.id]!.uid" @click="sel = equipped[s.id]?.uid ?? null" /></div>
      <div class="relative min-h-[19rem] flex-1 overflow-hidden"><img :src="`/img/retratos/heroi-${cls}-${tier}.webp`" alt="" class="absolute left-1/2 top-1/2 h-[18rem] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_.4rem_.5rem_#000]"></div>
      <div class="flex w-[3.7rem] flex-col gap-2.5"><ItemTile v-for="s in R" :key="s.id" :it="equipped[s.id]" :empty="s.icon" :label="s.name" :on="!!equipped[s.id] && sel === equipped[s.id]!.uid" @click="sel = equipped[s.id]?.uid ?? null" /></div>
    </div>
    <div class="cova p-2.5">
      <div class="num mb-2 text-[.95rem] text-areia">Mochila {{ bag.length }} / {{ limit }}</div>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-2.5"><ItemTile v-for="i in sorted" :key="i.uid" :it="i" :on="sel === i.uid" data-teste="item" @click="sel = i.uid" /></div>
      <p v-if="!bag.length" class="px-2 py-6 text-center text-areia"><slot name="hint">Chefes, elites, baús e acampamentos deixam equipamentos.</slot></p>
    </div>
    <div>
      <template v-if="cur"><ItemInfo :it="cur.it" :vs="vs" :count="setCount" /><div class="mt-3.5 flex flex-col gap-3.5 px-1.5 pb-2"><slot name="actions" :it="cur.it" :slot="cur.slot" :clear="() => { sel = null }" /></div></template>
      <div v-else class="papel p-4 text-center">Toque em um item para ver os atributos e compará-lo com o que está equipado.</div>
    </div>
  </div>
</template>
