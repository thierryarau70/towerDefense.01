<script setup lang="ts">
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import { LEGACY } from '~/game/data/legacy'
import type { ClassId } from '~/game/data/types'
const g = useGameStore()
const a = useAccountStore()
const ids = Object.keys(HEROES) as ClassId[]
const cls = ref<ClassId>(a.classes.includes(a.account.lastClass) ? a.account.lastClass : 'guerreiro')
const map = ref(a.maps.includes(a.account.lastMap) ? a.account.lastMap : 'esmeralda')
const price = (k: 'unlockClass' | 'unlockMap', v: string) => LEGACY.find(n => n[k] === v)
const busy = ref(false)
const sure = ref(false)
async function go() {
  if (a.run && !sure.value) { sure.value = true; return }
  busy.value = true
  await g.start(cls.value, map.value)
}
</script>
<template>
  <Janela title="Escolha seu herói" wide @close="g.page = null">
    <div class="grid grid-cols-4 gap-3.5 px-1 pt-1.5 portrait:grid-cols-2">
      <button v-for="id in ids" :key="id" class="relative flex flex-col items-center overflow-hidden rounded-xl border-0 p-2 pb-3 text-center transition-transform active:scale-[.98]" :data-teste="`classe-${id}`" :disabled="!a.classes.includes(id)" :aria-pressed="cls === id"
        :style="{ background: `radial-gradient(circle at 50% 30%, ${HEROES[id].color}99, transparent 66%), var(--madeira)`, boxShadow: cls === id ? '0 0 0 .22rem #ecc868, 0 0 1.6rem #ecc86888' : '0 0 0 .14rem #6d4a18' }" @click="cls = id; g.click()">
        <img :src="`/img/retratos/heroi-${id}-2.webp`" alt="" class="h-[min(14.5rem,32vh)] object-contain drop-shadow-[0_.4rem_.4rem_#0009]" :class="!a.classes.includes(id) && 'brightness-[.35] grayscale'" draggable="false">
        <h3 class="text-[1.3rem] text-[#fff1cd]">{{ HEROES[id].name }}</h3>
        <span v-if="a.classes.includes(id)" class="text-[.95rem] leading-tight text-[#e8dcb8]">{{ HEROES[id].desc }}</span>
        <span v-else class="flex items-center gap-1 text-[.95rem] font-bold leading-tight text-ouro"><GIcon name="padlock" size="1.2rem" />Árvore de habilidades: {{ price('unlockClass', id)?.name }}, {{ price('unlockClass', id)?.cost(0) }} pontos</span>
      </button>
    </div>
    <h3 class="mb-2 mt-4 px-1 text-[1.15rem] text-ouro">Mapa</h3>
    <div class="grid grid-cols-4 gap-3 px-1 pb-2 portrait:grid-cols-2">
      <button v-for="m in MAPS" :key="m.id" class="papel border-0 p-3 text-left leading-tight" :class="!a.maps.includes(m.id) && 'opacity-60 grayscale'" :disabled="!a.maps.includes(m.id)" :style="{ boxShadow: map === m.id ? '0 0 0 .22rem #ecc868, 0 0 1.2rem #ecc86888' : '' }" :aria-pressed="map === m.id" @click="map = m.id; g.click()">
        <span class="mb-2 block h-3 rounded" :style="{ background: `linear-gradient(90deg, ${m.palette.grassA} 40%, ${m.palette.water} 44% 56%, ${m.palette.leafA} 60%)` }" /><b class="titulo text-[1.08rem]">{{ m.name }}</b><p class="m-0 mt-0.5 text-[.96rem]">{{ m.desc }}</p><p class="m-0 mt-1.5 flex items-start gap-1.5 text-[.92rem] font-bold text-[#6b3a12]"><GIcon :name="a.maps.includes(m.id) ? m.land.phase.icon : 'padlock'" size="1.25rem" class="shrink-0" />{{ a.maps.includes(m.id) ? m.land.rule : `${price('unlockMap', m.id)?.name}: ${price('unlockMap', m.id)?.cost(0)} pontos na árvore de habilidades` }}</p>
      </button>
    </div>
    <template #footer><p v-if="sure" class="m-0 w-full text-center font-bold text-[#ffb39a]">Você tem uma partida em andamento. Ela será encerrada e os pontos de legado dela serão seus.</p><button class="btn btn-verde !min-h-[3.6rem] !px-10 text-[1.4rem]" :disabled="busy" data-teste="comecar" @click="go()"><Roda v-if="busy" />{{ busy ? 'Preparando o reino...' : sure ? 'Encerrar e começar outra' : 'Defender o reino' }}</button></template>
  </Janela>
</template>
