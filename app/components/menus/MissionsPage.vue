<script setup lang="ts">
import { MISSION_CAP, MISSION_REWARD, missionDef, missionNow, type Mission } from '~/game/data/missions'
import { dailyOf, dayLabel, dayOf, TWISTS } from '~/game/data/modes'
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
const g = useGameStore()
const a = useAccountStore()
a.checkMissions()
const list = computed(() => [false, true].map(w => ({ w, name: w ? 'Da semana' : 'Do dia', cap: w ? MISSION_CAP.week : MISSION_CAP.day, pay: w ? MISSION_REWARD.week : MISSION_REWARD.day, rows: a.account.missions.list.filter(q => !!q.w === w && missionDef(q.id)).map(q => ({ q, d: missionDef(q.id)!, now: missionNow(q, a.account.stats) })).sort((x, y) => y.now / y.q.need - x.now / x.q.need) })))
const today = dailyOf(dayOf(Date.now()), Object.keys(MAPS))
const played = computed(() => a.account.hall.days.includes(today.day))
function take(q: Mission) { if (a.claim(q)) g.engine?.audio.play('carta') }
function daily() { a.account.lastRun = { mode: 'diario' }; g.page = 'classe'; g.click() }
</script>
<template>
  <Janela title="Missões" wide @close="g.page = null">
    <p class="m-0 mb-3 text-center text-areia">Chegam novas a cada dia e a cada semana. Nenhuma vence: as que você não fizer continuam aqui.</p>
    <div class="grid gap-4 landscape:grid-cols-2">
      <section v-for="s in list" :key="s.name"><h3 class="mb-1.5 flex items-center justify-between text-[1.15rem] text-ouro">{{ s.name }}<span class="num text-[.95rem]">{{ s.rows.length }} de {{ s.cap }}</span></h3>
        <p v-if="!s.rows.length" class="papel m-0 p-4 text-center">Tudo feito. {{ s.w ? 'Na segunda-feira' : 'Amanhã' }} chegam mais.</p>
        <ul class="m-0 grid list-none gap-2 p-0"><li v-for="r in s.rows" :key="r.q.id" class="papel flex items-center gap-3 p-2"><GIcon :name="r.d.icon" size="2.1rem" class="shrink-0 text-madeira" /><div class="min-w-0 flex-1 leading-tight"><b>{{ r.d.text(r.q.need) }}</b><Barra class="mt-1.5 h-4 text-[.78rem]" :v="r.now" :max="r.q.need" color="var(--color-ouro-velho)" :label="`${fmt(r.now)} de ${fmt(r.q.need)}`" /></div><button class="btn btn-peq" :class="r.now >= r.q.need && 'btn-verde'" :disabled="r.now < r.q.need" :data-teste="`missao-${r.q.id}`" :aria-label="`Receber ${s.pay} pontos de legado`" @click="take(r.q)"><GIcon name="laurels" size="1.1rem" />{{ s.pay }}</button></li></ul>
      </section>
    </div>
    <section class="cova mt-4 flex flex-wrap items-center gap-3 p-3"><GIcon name="sun-radiations" size="2.4rem" class="text-ouro" /><div class="min-w-[14rem] flex-1 leading-tight"><b class="titulo">Desafio de {{ dayLabel(today.day) }}</b><div>{{ HEROES[today.cls].name }} em {{ MAPS[today.map]!.name }}: {{ today.twists.map(t => TWISTS.find(q => q.id === t)!.name).join(' e ') }}.</div><div v-if="played" class="text-[.93rem] text-bom">Você já jogou hoje. Pode tentar de novo.</div></div><button class="btn btn-ouro btn-peq" data-teste="ir-desafio" @click="daily()">Ver o desafio</button></section>
  </Janela>
</template>
