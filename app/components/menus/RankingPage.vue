<script setup lang="ts">
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
const g = useGameStore()
const a = useAccountStore()
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
</script>
<template>
  <Janela title="Ranking" @close="g.page = null">
    <p class="m-0 mb-2 text-center text-areia">As suas melhores defesas neste aparelho.</p>
    <p v-if="!a.account.ranking.length" class="papel m-0 p-6 text-center text-[1.1rem]">Nenhuma defesa registrada ainda. Jogue a primeira partida para entrar na lista.</p>
    <ol class="m-0 list-none p-0"><li v-for="(r, i) in a.account.ranking" :key="r.at" class="papel mb-2 flex items-center gap-3 p-2"><b class="titulo w-9 text-center text-[1.4rem]" :class="i === 0 && 'text-[#9a6a10]'">{{ i + 1 }}</b><div class="moldura size-12 shrink-0"><img :src="`/img/retratos/heroi-${r.cls}.webp`" alt="" class="size-full object-cover"></div><div class="flex-1 leading-tight"><b class="titulo text-[1.1rem]">Wave {{ r.wave }}</b><div class="text-[.95rem]">{{ HEROES[r.cls]?.name }} nível {{ r.level }}, {{ MAPS[r.map]?.name }}</div></div><div class="num text-right text-[.92rem] leading-tight">{{ fmt(r.kills) }} eliminações<br>{{ clock(r.time) }}, {{ day.format(r.at) }}</div></li></ol>
  </Janela>
</template>
