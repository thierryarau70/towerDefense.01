<script setup lang="ts">
import { meltValue, STASH_LIMIT } from '~/stores/account'
const g = useGameStore()
const a = useAccountStore()
</script>
<template>
  <Janela title="Inventário" wide @close="g.page = null">
    <p class="m-0 mb-2.5 text-center text-areia">O que estiver equipado aqui acompanha o herói desde o começo da próxima partida.</p>
    <Arsenal :equipped="a.account.loadout" :bag="a.account.stash" :limit="STASH_LIMIT" :cls="a.account.lastClass" :level="Math.max(1, Math.min(30, a.account.stats.heroMax))" verb="Derreter" unit="legado" :value="meltValue" @sell="u => { a.meltMany(u); g.click() }" @mark="(it, k) => { a.mark(it.uid, k); g.click() }">
      <template #hint>Os equipamentos encontrados nas batalhas chegam aqui quando a partida termina.</template>
      <template #actions="{ it, slot, to, clear }">
        <button v-if="slot" class="btn" @click="a.unequip(slot); g.click()">Desequipar</button>
        <template v-else><button class="btn btn-verde" @click="a.equip(it.uid, to ?? undefined); g.click()">Equipar</button><button class="btn btn-rubro" :disabled="it.lock" @click="clear(); a.melt(it.uid); g.click()">{{ it.lock ? 'Item travado' : `Derreter por ${meltValue(it)} de legado` }}</button></template>
      </template>
    </Arsenal>
  </Janela>
</template>
