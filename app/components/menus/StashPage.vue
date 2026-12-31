<script setup lang="ts">
import { meltValue, STASH_LIMIT } from '~/stores/account'
const g = useGameStore()
const a = useAccountStore()
</script>
<template>
  <Janela title="Inventário" wide @close="g.page = null">
    <p class="m-0 mb-2.5 text-center text-areia">O que estiver equipado aqui acompanha o herói desde o começo da próxima partida.</p>
    <Arsenal :equipped="a.account.loadout" :bag="a.account.stash" :limit="STASH_LIMIT" :cls="a.account.lastClass" :tier="2" verb="Derreter" unit="legado" :value="meltValue" @sell="u => { a.meltMany(u); g.click() }">
      <template #hint>Os equipamentos encontrados nas batalhas chegam aqui quando a partida termina.</template>
      <template #actions="{ it, slot, clear }">
        <button v-if="slot" class="btn" @click="a.unequip(slot); g.click()">Desequipar</button>
        <template v-else><button class="btn btn-verde" @click="a.equip(it.uid); g.click()">Equipar</button><button class="btn btn-rubro" @click="clear(); a.melt(it.uid); g.click()">Derreter por {{ meltValue(it) }} de legado</button></template>
      </template>
    </Arsenal>
  </Janela>
</template>
