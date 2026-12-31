<script setup lang="ts">
import { ACHIEVEMENTS } from '~/game/data/achievements'
const g = useGameStore()
const a = useAccountStore()
const s = computed(() => a.account.stats)
const rows = computed(() => [['Partidas', fmt(s.value.runs)], ['Melhor wave', fmt(s.value.bestWave)], ['Inimigos eliminados', fmt(s.value.kills)], ['Chefes derrotados', fmt(s.value.bosses)], ['Ouro ganho', fmt(s.value.gold)], ['Estruturas erguidas', fmt(s.value.built)], ['Soldados recrutados', fmt(s.value.recruited)], ['Maior nível de herói', fmt(s.value.heroMax)], ['Maior nível de base', fmt(s.value.castleMax)], ['Habilidades usadas', fmt(s.value.skills)], ['Itens encontrados', fmt(s.value.items)], ['Quedas do herói', fmt(s.value.deaths)], ['Tempo de batalha', clock(s.value.playTime)]])
</script>
<template>
  <Janela title="Conquistas" wide @close="g.page = null">
    <div class="grid gap-4 landscape:grid-cols-[1fr_19rem]">
      <ul class="m-0 grid list-none content-start gap-2 p-0 lg:grid-cols-2">
        <li v-for="c in ACHIEVEMENTS" :key="c.id" class="papel flex items-center gap-3 p-2" :class="!a.account.achievements.includes(c.id) && 'opacity-75 saturate-[.35]'"><span class="grid size-[3.2rem] shrink-0 place-items-center rounded-full text-[#fff1cd]" :style="{ background: a.account.achievements.includes(c.id) ? 'radial-gradient(circle at 40% 30%, #ecc868, #7c5420 85%)' : 'radial-gradient(circle at 40% 30%, #8a8374, #3a342b 85%)', boxShadow: '0 0 0 .12rem #6d4a18' }"><GIcon :name="c.icon" size="64%" /></span>
          <div class="min-w-0 flex-1 leading-tight"><b class="titulo text-[.98rem]">{{ c.name }}</b><div class="text-[.95rem]">{{ c.desc }}</div><Barra v-if="!a.account.achievements.includes(c.id)" class="mt-1.5 h-3.5 text-[.72rem]" :v="Math.min(s[c.stat], c.goal)" :max="c.goal" color="#a9752a" :label="c.stat === 'playTime' ? `${clock(s.playTime)} de ${clock(c.goal)}` : `${fmt(Math.min(s[c.stat], c.goal))} de ${fmt(c.goal)}`" /></div>
          <b class="num flex items-center gap-0.5"><GIcon name="laurels" size="1.1em" />{{ c.reward }}</b></li>
      </ul>
      <div class="cova self-start p-3"><h3 class="mb-1 text-ouro">Estatísticas</h3><div v-for="r in rows" :key="r[0]" class="flex justify-between border-b border-[#ffffff14] py-0.5"><span class="text-areia">{{ r[0] }}</span><span class="num">{{ r[1] }}</span></div></div>
    </div>
  </Janela>
</template>
