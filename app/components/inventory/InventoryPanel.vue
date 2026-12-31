<script setup lang="ts">
import type { EquipSlot, Item } from '~/game/data/equipment'
import { BAG_LIMIT, equipItem, FORGE_MAX, forgeCost, forgeItem, sellItem, sellMany, sellValue, unequipItem } from '~/game/systems/LootSystem'
const g = useGameStore()
const w = () => g.engine!.world!
const st = computed(() => { void g.rev; const x = w(); return { eq: { ...x.equipped } as Partial<Record<EquipSlot, Item>>, bag: [...x.bag], forge: x.bestLevel('ferreiro'), lv: x.hero.level, cls: x.hero.cls } })
const tier = computed(() => (st.value.lv >= 30 ? 4 : st.value.lv >= 12 ? 2 : 0))
const stats = computed(() => {
  void g.rev
  const h = w().hero
  const s = h.stats
  return [['Dano', Math.round(s.dmg)], ['Vida', h.maxHp], ['Armadura', Math.round(s.armor)], ['Ataques por segundo', dec(1 / s.interval)], ['Crítico', `${Math.round(s.crit * 100)}%`], ['Dano crítico', `${Math.round(s.critDmg * 100)}%`], ['Velocidade', dec(s.speed)], ['Regeneração', `${dec(s.regen)}/s`], ['Roubo de vida', `${Math.round(s.lifesteal * 100)}%`], ['Mana', Math.round(s.mana)], ['Recarga', `-${Math.round(s.cdr * 100)}%`], ['Poder de habilidade', `${Math.round(s.skill * 100)}%`]] as const
})
</script>
<template>
  <Janela title="Inventário" wide @close="g.closePanel()">
    <Arsenal :equipped="st.eq" :bag="st.bag" :limit="BAG_LIMIT" :cls="st.cls" :tier="tier" verb="Vender" unit="ouro" :value="sellValue" @sell="u => g.act(() => { sellMany(w(), u) })">
      <template #actions="{ it, slot, clear }">
        <button v-if="slot" class="btn" @click="g.act(() => unequipItem(w(), slot) ? null : 'Mochila cheia')">Desequipar</button>
        <button v-else class="btn btn-verde" data-teste="equipar" @click="g.act(() => { equipItem(w(), it.uid) })">Equipar</button>
        <button class="btn btn-ouro flex-col !gap-0" :disabled="!st.forge || it.plus >= FORGE_MAX(st.forge)" @click="g.act(() => forgeItem(w(), it.uid), 'Item aprimorado')"><span>{{ !st.forge ? 'Forja: construa um Ferreiro' : it.plus >= FORGE_MAX(st.forge) ? 'Evolua o Ferreiro' : `Aprimorar para +${it.plus + 1}` }}</span><CostTag v-if="st.forge && it.plus < FORGE_MAX(st.forge)" :cost="forgeCost(it)" :have="g.hud!.res" /></button>
        <button v-if="!slot" class="btn btn-rubro" @click="clear(); g.act(() => { sellItem(w(), it.uid) })">Vender<CostTag :cost="{ gold: sellValue(it) }" /></button>
      </template>
    </Arsenal>
    <div class="cova mt-3 grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-5 gap-y-0.5 p-3"><div v-for="s in stats" :key="s[0]" class="flex justify-between border-b border-[#ffffff14]"><span class="text-areia">{{ s[0] }}</span><span class="num">{{ typeof s[1] === 'number' ? fmt(s[1]) : s[1] }}</span></div></div>
  </Janela>
</template>
