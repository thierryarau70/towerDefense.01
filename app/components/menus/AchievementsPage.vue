<script setup lang="ts">
import { ACHIEVEMENTS } from '~/game/data/achievements'
const g = useGameStore()
const a = useAccountStore()
const s = computed(() => { void g.rev; return a.liveStats(g.screen === 'jogo' ? g.engine?.world ?? null : null) })
const done = computed(() => ACHIEVEMENTS.filter(c => a.account.achievements.includes(c.id)).length)
/** faltando primeiro as mais próximas de concluir */
const list = computed(() => [...ACHIEVEMENTS].map(c => ({ c, ok: a.account.achievements.includes(c.id), k: s.value[c.stat] / c.goal })).sort((x, y) => Number(x.ok) - Number(y.ok) || y.k - x.k).map(x => x.c))
const close = () => { if (g.screen === 'jogo') g.closePanel(); else g.page = null }
const rows = computed(() => [['Partidas', fmt(s.value.runs)], ['Melhor wave', fmt(s.value.bestWave)], ['Inimigos eliminados', fmt(s.value.kills)], ['Chefes derrotados', fmt(s.value.bosses)], ['Ouro ganho', fmt(s.value.gold)], ['Estruturas erguidas', fmt(s.value.built)], ['Soldados recrutados', fmt(s.value.recruited)], ['Maior nível de herói', fmt(s.value.heroMax)], ['Maior nível de base', fmt(s.value.castleMax)], ['Habilidades usadas', fmt(s.value.skills)], ['Itens encontrados', fmt(s.value.items)], ['Noites sobrevividas', fmt(s.value.nights)], ['Eventos de mundo', fmt(s.value.events)], ['Quedas do herói', fmt(s.value.deaths)], ['Tempo de batalha', clock(s.value.playTime)]])
</script>
<template>
  <Janela title="Conquistas" wide @close="close()">
    <template #top><div class="mb-2 flex items-center gap-3 px-2"><Barra class="h-5 flex-1 text-[.86rem]" :v="done" :max="ACHIEVEMENTS.length" color="var(--color-ouro-velho)" :label="`${done} de ${ACHIEVEMENTS.length} conquistas`" /></div></template>
    <div class="grid gap-4 landscape:grid-cols-[1fr_19rem]">
      <ul class="m-0 grid list-none content-start gap-2 p-0 lg:grid-cols-2">
        <li v-for="c in list" :key="c.id" class="papel flex items-center gap-3 p-2" :class="!a.account.achievements.includes(c.id) && 'opacity-75 saturate-[.35]'"><span class="grid size-[3.2rem] shrink-0 place-items-center rounded-full text-ouro-claro" :style="{ background: a.account.achievements.includes(c.id) ? 'radial-gradient(circle at 40% 30%, var(--color-ouro), var(--color-ouro-velho) 85%)' : 'radial-gradient(circle at 40% 30%, #8a8374, #3a342b 85%)', boxShadow: '0 0 0 .12rem var(--color-ouro-fundo)' }"><GIcon :name="c.icon" size="64%" /></span>
          <div class="min-w-0 flex-1 leading-tight"><b class="titulo text-[.98rem]">{{ c.name }}</b><div class="text-[.95rem]">{{ c.desc }}</div><Barra v-if="!a.account.achievements.includes(c.id)" class="mt-1.5 h-3.5 text-[.72rem]" :v="Math.min(s[c.stat], c.goal)" :max="c.goal" color="var(--color-ouro-velho)" :label="c.stat === 'playTime' ? `${clock(s.playTime)} de ${clock(c.goal)}` : `${fmt(Math.min(s[c.stat], c.goal))} de ${fmt(c.goal)}`" /></div>
          <b class="num flex items-center gap-0.5"><GIcon name="laurels" size="1.1em" />{{ c.reward }}</b></li>
      </ul>
      <div class="cova self-start p-3"><h3 class="mb-1 text-ouro">Estatísticas</h3><div v-for="r in rows" :key="r[0]" class="flex justify-between border-b border-[#ffffff14] py-0.5"><span class="text-areia">{{ r[0] }}</span><span class="num">{{ r[1] }}</span></div></div>
    </div>
  </Janela>
</template>
