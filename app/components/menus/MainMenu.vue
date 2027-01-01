<script setup lang="ts">
import type { MenuPage } from '~/stores/game'
import { HEROES } from '~/game/data/heroes'
import { missionDef, missionNow } from '~/game/data/missions'
const g = useGameStore()
const a = useAccountStore()
const c = useCloudStore()
const { installed } = useInstall()
a.checkMissions()
const ready = computed(() => a.account.missions.list.filter(q => missionDef(q.id) && missionNow(q, a.account.stats) >= q.need).length)
const side = computed(() => [
  { id: 'herois', name: 'Heróis', icon: 'visored-helm' }, { id: 'exercito', name: 'Exército', icon: 'rally-the-troops' }, { id: 'inventario', name: 'Inventário', icon: 'knapsack' },
  { id: 'legado', name: 'Árvore de habilidades', icon: 'laurels' }, { id: 'salao', name: 'Salão dos Heróis', icon: 'trophy-cup' }, { id: 'missoes', name: 'Missões', icon: 'scroll-unfurled', n: ready.value }, { id: 'conquistas', name: 'Conquistas', icon: 'laurel-crown' }, { id: 'ranking', name: 'Ranking', icon: 'podium' },
  { id: 'ajustes', name: 'Configurações', icon: 'cog' }, ...(c.url ? [{ id: 'conta', name: c.meta?.token ? c.meta.nick : 'Entrar na conta', icon: 'cloud-upload' }] : []), ...(installed.value ? [] : [{ id: 'instalar', name: 'Instalar aplicativo', icon: 'cloud-download' }]),
] as { id: MenuPage; name: string; icon: string; n?: number }[])
const open = (p: MenuPage) => { g.page = p; g.click() }
</script>
<template>
  <div class="pointer-events-none absolute inset-0 pb-[max(1rem,var(--sb))] pl-[max(1.6rem,var(--sl))] pr-[max(1.6rem,var(--sr))] pt-[max(1.2rem,var(--st))]" style="background: linear-gradient(90deg, #0a0712e0, #0a071266 34%, transparent 58%)">
    <div class="flex h-full flex-col justify-between portrait:items-center">
      <header class="portrait:text-center">
        <h1 class="logo text-[5.6rem] leading-[.86] portrait:text-[4.5rem] baixo:text-[3.7rem]"><span class="dourado inline-block">Eternal</span><br class="baixo:hidden"> <span class="dourado inline-block">Bastion</span></h1>
        <p class="m-0 mt-2 text-[1.2rem] baixo:mt-0.5 baixo:text-[1rem] text-osso [text-shadow:0_.1rem_.3rem_#000]">Defenda seu reino contra ondas infinitas.</p>
      </header>
      <div class="pointer-events-auto flex w-[21rem] flex-col gap-4 px-1 baixo:w-[36rem] baixo:gap-3 portrait:mb-3 portrait:mt-auto portrait:w-full portrait:max-w-[26rem]">
        <button v-if="a.run" class="btn btn-verde !min-h-[4.2rem] text-[1.35rem] baixo:!min-h-[3.4rem] baixo:text-[1.1rem]" data-teste="continuar" @click="g.resume()"><img :src="`/img/retratos/heroi-${a.run.cls}.webp`" alt="" class="size-12 object-contain"><span class="text-left leading-tight">Continuar partida<small class="block font-[Alegreya_Sans] text-[.95rem] font-bold">{{ HEROES[a.run.cls].name }} nível {{ a.run.level }}, wave {{ a.run.wave }}</small></span></button>
        <button class="btn btn-ouro !min-h-[4.2rem] text-[1.8rem] baixo:!min-h-[3.4rem] baixo:text-[1.4rem]" data-teste="jogar" @click="open('classe')"><GIcon name="crossed-swords" />Jogar</button>
        <nav class="grid grid-cols-2 gap-x-4 gap-y-3.5 baixo:grid-cols-3 baixo:gap-x-3 baixo:gap-y-3" aria-label="Menu principal">
          <button v-for="b in side" :key="b.id!" class="btn btn-peq !min-h-[2.9rem] !justify-start !gap-1.5 !px-2 text-[.84rem] leading-[1.05]" :data-teste="`menu-${b.id}`" @click="open(b.id)"><GIcon :name="b.icon" size="1.6rem" class="text-ouro" /><span class="min-w-0 text-left [overflow-wrap:anywhere]" :class="[b.name.length > 12 && !b.name.includes(' ') && 'text-[.72rem]', b.id === 'conta' && c.meta?.token && '!truncate']" :title="b.id === 'conta' ? b.name : undefined">{{ b.name }}</span><b v-if="b.n" class="num absolute -right-1.5 -top-2 rounded-md bg-[#41692a] px-1.5 text-[.84rem] text-white shadow-[0_0_0_.09rem_#c79a45]" :aria-label="`${b.n} prontas`">{{ b.n }}</b></button>
        </nav>
      </div>
      <footer class="pointer-events-auto flex w-fit items-center gap-4 rounded-lg text-[.95rem] text-osso [text-shadow:0_.1rem_.2rem_#000] portrait:bg-[#0a0712b8] portrait:px-3"><span class="num flex items-center gap-1.5"><GIcon name="laurels" class="text-ouro" />{{ fmt(a.account.points) }} de legado</span><span v-if="a.account.stats.bestWave" class="num">Recorde: wave {{ a.account.stats.bestWave }}</span><button class="min-h-[2.6rem] border-0 bg-transparent underline" @click="open('ajuda')">Como jogar</button><button class="min-h-[2.6rem] border-0 bg-transparent underline" data-teste="menu-cartas" @click="open('cartas')">Cartas</button><button class="min-h-[2.6rem] border-0 bg-transparent underline" data-teste="menu-novidades" @click="open('novidades')">O que mudou</button></footer>
    </div>
    <MenuLook />
  </div>
</template>
