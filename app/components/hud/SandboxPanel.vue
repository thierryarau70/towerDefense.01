<script setup lang="ts">
import { BOSSES, ENEMIES } from '~/game/data/enemies'
import { sandboxClear, sandboxFoe, sandboxLevel, sandboxWave } from '~/game/systems/SandboxSystem'
import type { BossId, EnemyId } from '~/game/data/types'
const g = useGameStore()
const w = () => g.engine!.world!
const open = ref(false)
const wave = ref(10)
const boss = ref<BossId>('mordrak')
const foe = ref<EnemyId>('orc')
const god = ref(true)
onMounted(() => { w().godMode = god.value })
const run = (f: () => void) => { f(); g.click(); g.refresh() }
</script>
<template>
  <div class="pointer-events-auto flex flex-col items-start gap-1.5">
    <button class="btn btn-azul btn-peq" data-teste="testes" :aria-expanded="open" @click="open = !open"><GIcon name="anvil" size="1.2rem" />Comandos de teste</button>
    <div v-if="open" class="placa-ferro rolagem grid max-h-[46vh] w-[17.5rem] gap-2 p-2.5 text-[.95rem]">
      <label class="flex min-h-[2.2rem] items-center gap-2 font-bold"><input v-model="god" type="checkbox" class="size-5 accent-[#ecc868]" @change="w().godMode = god">Herói e castelo intocáveis</label>
      <div class="flex items-center gap-2"><label class="flex flex-1 items-center gap-2">Wave<input v-model.number="wave" type="number" min="1" max="300" class="campo w-full"></label><button class="btn btn-peq" data-teste="teste-wave" @click="run(() => sandboxWave(w(), wave))">Preparar</button></div>
      <div class="flex items-center gap-2"><select v-model="boss" class="campo min-w-0 flex-1" aria-label="Chefe"><option v-for="b in BOSSES" :key="b.id" :value="b.id">{{ b.name }}</option></select><button class="btn btn-rubro btn-peq" data-teste="teste-chefe" @click="run(() => sandboxFoe(w(), boss, true))">Chamar</button></div>
      <div class="flex items-center gap-2"><select v-model="foe" class="campo min-w-0 flex-1" aria-label="Inimigo"><option v-for="b in ENEMIES" :key="b.id" :value="b.id">{{ b.name }}</option></select><button class="btn btn-peq" @click="run(() => sandboxFoe(w(), foe, false, 5))">Cinco</button></div>
      <div class="grid grid-cols-2 gap-2"><button class="btn btn-peq" @click="run(() => sandboxLevel(w()))">+5 níveis</button><button class="btn btn-peq" data-teste="teste-limpar" @click="run(() => sandboxClear(w()))">Limpar campo</button></div>
      <p class="m-0 text-[.86rem] leading-tight text-areia">Recursos infinitos. Nada daqui vai para a conta nem é salvo.</p>
    </div>
  </div>
</template>
