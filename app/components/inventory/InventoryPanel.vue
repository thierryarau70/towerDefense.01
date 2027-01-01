<script setup lang="ts">
import type { EquipSlot, Item } from '~/game/data/equipment'
import { dismantle, dustOf } from '~/game/systems/ForgeSystem'
import { BAG_LIMIT, equipItem, sellItem, sellMany, sellValue, unequipItem } from '~/game/systems/LootSystem'
const g = useGameStore()
const a = useAccountStore()
const w = () => g.engine!.world!
const tab = ref<'bolsa' | 'forja'>(g.forge ? 'forja' : 'bolsa')
onBeforeUnmount(() => { g.forge = false })
const st = computed(() => { void g.rev; const x = w(); return { eq: { ...x.equipped } as Partial<Record<EquipSlot, Item>>, bag: [...x.bag], lv: x.hero.level, cls: x.hero.cls, spec: x.spec, evos: [...x.evos] } })
const stats = computed(() => {
  void g.rev
  const h = w().hero
  const s = h.stats
  return [['Dano', Math.round(s.dmg)], ['Vida', h.maxHp], ['Armadura', Math.round(s.armor)], ['Ataques por segundo', dec(1 / s.interval)], ['Crítico', `${Math.round(s.crit * 100)}%`], ['Dano crítico', `${Math.round(s.critDmg * 100)}%`], ['Velocidade', dec(s.speed)], ['Regeneração', `${dec(s.regen)}/s`], ['Roubo de vida', `${Math.round(s.lifesteal * 100)}%`], ['Mana', Math.round(s.mana)], ['Recarga', `-${Math.round(s.cdr * 100)}%`], ['Poder de habilidade', `${Math.round(s.skill * 100)}%`]] as const
})
const dust = (u: string[]) => w().bag.reduce((t, i) => t + (u.includes(i.uid) ? dustOf(i) : 0), 0)
const auto = computed({ get: () => a.settings.autoSell, set: (v: number) => { a.settings.autoSell = v; w().autoSell = v; void a.saveSettings() } })
const mark = (it: Item, k: 'fav' | 'lock') => g.act(() => { it[k] = !it[k] })
const settings = () => g.engine!.applySettings({ ...a.settings })
</script>
<template>
  <Janela title="Inventário" wide @close="g.closePanel()">
    <template #top><div class="mb-2.5 flex justify-center gap-3" role="tablist"><button v-for="t in ([['bolsa', 'Equipamento', 'knapsack'], ['forja', 'Forja', 'anvil']] as const)" :key="t[0]" class="btn btn-peq" :class="tab === t[0] && 'btn-ouro'" role="tab" :aria-selected="tab === t[0]" :data-teste="`aba-${t[0]}`" @click="tab = t[0]; g.click()"><GIcon :name="t[2]" />{{ t[1] }}</button></div></template>
    <ForgeTab v-if="tab === 'forja'" />
    <template v-else>
      <Arsenal :equipped="st.eq" :bag="st.bag" :limit="BAG_LIMIT" :cls="st.cls" :level="st.lv" :spec="st.spec" :evos="st.evos" verb="Vender" unit="ouro" :value="sellValue" :dust="dust" @helm="settings" @sell="u => g.act(() => { sellMany(w(), u) })" @melt="u => g.act(() => { dismantle(w(), u) })" @mark="mark">
        <template #tools><label class="mb-2.5 flex flex-wrap items-center gap-2 text-[.92rem] text-areia">Vender ao coletar<select v-model.number="auto" class="campo min-w-0 flex-1" data-teste="venda-auto"><option :value="0">Nada</option><option :value="1">Comuns</option><option :value="2">Até incomuns</option><option :value="3">Até raros</option></select></label></template>
        <template #actions="{ it, slot, to, clear }">
          <button v-if="slot" class="btn" @click="g.act(() => unequipItem(w(), slot) ? null : 'Mochila cheia')">Desequipar</button>
          <button v-else class="btn btn-verde" data-teste="equipar" @click="g.act(() => { equipItem(w(), it.uid, to ?? undefined) })">Equipar</button>
          <template v-if="!slot">
            <button class="btn btn-rubro" :disabled="it.lock" @click="clear(); g.act(() => { sellItem(w(), it.uid) })"><template v-if="it.lock">Item travado</template><template v-else>Vender<CostTag :cost="{ gold: sellValue(it) }" /></template></button>
            <button v-if="!it.lock" class="btn" data-teste="desmontar" @click="clear(); g.act(() => { dismantle(w(), [it.uid]) })">Desmontar: {{ dustOf(it) }} de pó</button>
          </template>
        </template>
      </Arsenal>
      <div class="cova mt-3 grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-5 gap-y-0.5 p-3"><div v-for="s in stats" :key="s[0]" class="flex justify-between border-b border-[#ffffff14]"><span class="text-areia">{{ s[0] }}</span><span class="num">{{ typeof s[1] === 'number' ? fmt(s[1]) : s[1] }}</span></div></div>
      <EvoSummary v-if="st.spec" class="mt-3" :spec="st.spec" :evos="st.evos" :level="st.lv" />
    </template>
  </Janela>
</template>
