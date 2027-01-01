<script setup lang="ts">
import { isSupreme, RARITIES, UPGRADE_MAP } from '~/game/data/upgrades'
const g = useGameStore()
const a = useAccountStore()
const w = () => g.engine!.world!
const cards = computed(() => { void g.rev; return Object.entries(w().cards).map(([id, n]) => ({ c: UPGRADE_MAP[id]!, n })).filter(x => x.c) })
const cloud = useCloudStore()
const sure = ref(false)
</script>
<template>
  <Janela title="Pausa" @close="g.closePanel()">
    <div class="grid gap-5 pt-1 landscape:grid-cols-[16rem_1fr]">
      <div class="flex flex-col gap-4 px-1.5">
        <button class="btn btn-verde" data-teste="retomar" @click="g.closePanel()"><GIcon name="play-button" />Retomar</button>
        <button class="btn" @click="g.openPanel('inventario')"><GIcon name="knapsack" />Inventário</button>
        <button class="btn" data-teste="pausa-cartas" @click="g.openPanel('cartas')"><GIcon name="card-random" />Cartas</button>
        <button class="btn" data-teste="pausa-conquistas" @click="g.openPanel('conquistas')"><GIcon name="laurels" />Conquistas</button>
        <button class="btn" data-teste="ajustes" @click="g.openPanel('ajustes')"><GIcon name="cog" />Configurações</button>
        <button class="btn" @click="g.openPanel('ajuda')"><GIcon name="open-book" />Como jogar</button>
        <button class="btn btn-azul" data-teste="sair" @click="g.quit()"><GIcon name="exit-door" />Salvar e sair</button>
        <button class="btn btn-rubro btn-peq" @click="sure ? g.abandon() : (sure = true)">{{ sure ? 'Confirmar: encerrar agora' : 'Encerrar partida' }}</button>
      </div>
      <div>
        <div class="papel p-3"><h3 class="text-[1.05rem]">Esta partida</h3><div class="num mt-1 grid grid-cols-2 gap-x-6"><span>Wave {{ g.hud?.wave.n }}</span><span>{{ fmt(w().stats.kills) }} eliminações</span><span>{{ clock(w().stats.time) }} de jogo</span><span>{{ w().stats.bosses }} chefes derrotados</span></div>
          <p class="m-0 mt-1 text-[.9rem]">{{ a.storage === 'ok' ? cloud.meta?.token ? 'O progresso é salvo sozinho neste aparelho e na sua conta.' : 'O progresso é salvo sozinho neste aparelho.' : a.storage === 'cota' ? 'O aparelho está sem espaço: a partida não pôde ser salva. Exporte o progresso nas configurações.' : 'O navegador bloqueou o armazenamento. Saia do modo privado para salvar.' }}</p></div>
        <JourneyPanel />
        <h3 class="mb-1.5 mt-3 text-[1.05rem] text-ouro">Melhorias escolhidas</h3>
        <p v-if="!cards.length" class="m-0 text-areia">Suba de nível para escolher a primeira.</p>
        <ul class="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-1.5 p-0"><li v-for="x in cards" :key="x.c.id" class="cova flex items-center gap-2 px-2 py-1" :title="x.c.desc"><GIcon :name="x.c.icon" size="1.6rem" :style="{ color: RARITIES[x.c.rarity].color }" /><span class="leading-tight">{{ x.c.name }}<b v-if="isSupreme(x.c, x.n)" class="block text-[.82rem] text-ouro-claro">Aprimorada</b></span><b class="num ml-auto text-ouro">{{ x.n }}</b></li></ul>
      </div>
    </div>
  </Janela>
</template>
