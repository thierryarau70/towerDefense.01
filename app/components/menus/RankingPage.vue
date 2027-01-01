<script setup lang="ts">
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import { CHAPTERS, DIFFS, MODES, RULES_VERSION, type DiffId, type ModeId } from '~/game/data/modes'
import { better, diffOf, modeOf } from '~/game/core/records'
const g = useGameStore()
const a = useAccountStore()
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
const all = a.account.ranking
/** abre no modo da última partida */
const mode = ref<ModeId>(all.length ? modeOf(all.reduce((x, y) => (y.at > x.at ? y : x))) : 'sobrevivencia')
const diff = ref<DiffId | ''>('')
const ver = ref<number | 0>(0)
const map = ref('')
const old = all.some(r => (r.ver ?? 1) !== RULES_VERSION)
const rows = computed(() => all.filter(r => modeOf(r) === mode.value && (!diff.value || diffOf(r) === diff.value) && (!ver.value || (r.ver ?? 1) === ver.value) && (!map.value || r.map === map.value)).sort((x, y) => (mode.value === 'campanha' ? (y.chapter ?? 0) - (x.chapter ?? 0) : 0) || better(x, y)))
const used = computed(() => Object.values(MODES).filter(m => m.id === 'sobrevivencia' || all.some(r => modeOf(r) === m.id)))
</script>
<template>
  <Janela title="Ranking" @close="g.page = null">
    <template #top>
      <div class="mb-2 grid grid-cols-4 gap-2 px-1 portrait:grid-cols-2" role="group" aria-label="Filtros">
        <select v-model="mode" class="campo w-full" aria-label="Modo" data-teste="filtro-modo"><option v-for="m in used" :key="m.id" :value="m.id">{{ m.name }}</option></select>
        <select v-model="diff" class="campo w-full" aria-label="Dificuldade" data-teste="filtro-dif"><option value="">Toda dificuldade</option><option v-for="d in DIFFS" :key="d.id" :value="d.id">{{ d.name }}</option></select>
        <select v-model="map" class="campo w-full" aria-label="Mapa"><option value="">Todo mapa</option><option v-for="m in MAPS" :key="m.id" :value="m.id">{{ m.name }}</option></select>
        <select v-if="old" v-model.number="ver" class="campo w-full" aria-label="Versão das regras"><option :value="0">Toda versão</option><option :value="RULES_VERSION">Regras da 2.0</option><option :value="1">Regras da 1.0</option></select>
      </div>
    </template>
    <p class="m-0 mb-2 text-center text-areia">As suas melhores defesas neste aparelho.</p>
    <p v-if="!rows.length" class="papel m-0 p-6 text-center text-[1.1rem]">{{ all.length ? 'Nenhuma defesa com estes filtros.' : 'Nenhuma defesa registrada ainda. Jogue a primeira partida para entrar na lista.' }}</p>
    <ol class="m-0 list-none p-0"><li v-for="(r, i) in rows" :key="r.at" class="papel mb-2 flex items-center gap-3 p-2"><b class="titulo w-9 text-center text-[1.4rem]" :class="i === 0 && 'text-[#9a6a10]'">{{ i + 1 }}</b><div class="moldura size-12 shrink-0"><img :src="`/img/retratos/heroi-${r.cls}.webp`" alt="" class="size-full object-cover"></div><div class="min-w-0 flex-1 leading-tight"><b class="titulo text-[1.1rem]">{{ r.won && MODES[modeOf(r)].rank === 'time' ? `Vitória em ${clock(r.time)}` : `Wave ${r.wave}` }}</b><div class="text-[.95rem]">{{ r.chapter ? `${CHAPTERS[r.chapter - 1]?.name}, ` : '' }}{{ HEROES[r.cls]?.name }} nível {{ r.level }}, {{ MAPS[r.map]?.name }}</div><div class="flex items-center gap-1 text-[.9rem] font-bold"><GIcon :name="DIFFS[diffOf(r)].icon" size="1rem" />{{ DIFFS[diffOf(r)].name }}<span v-if="(r.ver ?? 1) < RULES_VERSION" class="font-normal">, regras da 1.0</span></div></div><div class="num text-right text-[.92rem] leading-tight">{{ fmt(r.kills) }} eliminações<br>{{ clock(r.time) }}, {{ day.format(r.at) }}</div></li></ol>
  </Janela>
</template>
