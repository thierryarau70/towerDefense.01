<script setup lang="ts">
import type { RelicId } from '~/game/data/journey'
import { dropRelic, journeyHud, skipGoal } from '~/game/systems/JourneySystem'
/** O que as escolhas desta partida deixaram: relíquias, sinergias, desafio, objetivo e efeitos em curso. */
const g = useGameStore()
const w = () => g.engine!.world!
const j = computed(() => { void g.rev; void g.hud; return journeyHud(w()) })
const sure = ref('')
const drop = (id: string) => { if (sure.value !== id) return void (sure.value = id); sure.value = ''; g.act(() => dropRelic(w(), id as RelicId)) }
const left = (n: number) => `${n} ${n === 1 ? 'wave' : 'waves'}`
const empty = computed(() => !j.value.relics.length && !j.value.curse && !j.value.goal && !j.value.boons.length && !j.value.bet && !j.value.elite)
</script>
<template>
  <section v-if="j.on || !empty" data-teste="jornada">
    <h3 class="mb-1.5 mt-3 text-[1.05rem] text-ouro">Jornada <span class="num text-[.95rem]">({{ j.relics.length }} de {{ j.carry }} relíquias)</span></h3>
    <p v-if="empty" class="m-0 text-areia">Relíquias vêm de chefes, combates de elite, desafios e do mercador. Uma encruzilhada aparece a cada 3 waves.</p>
    <ul class="m-0 grid list-none gap-1.5 p-0">
      <li v-for="r in j.relics" :key="r.id" class="cova flex items-start gap-2 px-2 py-1.5" data-teste="reliquia">
        <GIcon :name="r.icon" size="1.9rem" class="shrink-0 text-ouro" :class="!r.on && 'opacity-50'" />
        <div class="min-w-0 flex-1 leading-snug">
          <b class="text-ouro-claro">{{ r.name }}</b><span class="ml-2 text-[.85rem] text-areia">{{ r.from }}{{ r.on ? '' : ', sem efeito agora' }}</span>
          <span class="num block text-[.95rem]">{{ r.good }}<template v-if="r.now">. Agora: {{ r.now }}</template></span>
          <span v-if="r.bad" class="num block text-[.95rem] text-ruim">{{ r.bad }}</span>
          <span v-for="b in r.bonds" :key="b.name" class="num block text-[.9rem]" :class="b.on ? 'font-bold text-[#d9b3ff]' : 'text-areia'" data-teste="sinergia">{{ b.on ? 'Sinergia ativa' : 'Sinergia' }} {{ b.name }}, com {{ b.text }}</span>
        </div>
        <button class="btn btn-peq shrink-0" :class="sure === r.id && 'btn-rubro'" @click="drop(r.id)">{{ sure === r.id ? 'Confirmar' : 'Largar' }}</button>
      </li>
      <li v-if="j.curse" class="cova flex items-start gap-2 px-2 py-1.5"><GIcon :name="j.curse.icon" size="1.9rem" class="shrink-0 text-ruim" /><div class="leading-snug"><b class="text-ruim">Desafio: {{ j.curse.name }}</b><span class="num ml-2 text-[.85rem] text-areia">{{ left(j.curse.left) }}</span><span class="num block text-[.95rem]">{{ j.curse.text }}. No fim: {{ j.curse.prize }}.</span></div></li>
      <li v-if="j.elite" class="cova flex items-start gap-2 px-2 py-1.5"><GIcon name="skull-crossed-bones" size="1.9rem" class="shrink-0 text-ruim" /><div class="leading-snug"><b class="text-ruim">Combate de elite</b><span class="block text-[.95rem]">Vença a wave para escolher uma relíquia.</span></div></li>
      <li v-if="j.bet" class="cova flex items-start gap-2 px-2 py-1.5"><GIcon name="crystal-ball" size="1.9rem" class="shrink-0 text-ouro" /><div class="leading-snug"><b class="text-ouro-claro">Aposta com a vidente</b><span class="num block text-[.95rem]">{{ fmt(j.bet.gold) }} de ouro apostados. Castelo sem perder vida na próxima wave: você recebe {{ fmt(j.bet.win) }}.</span></div></li>
      <li v-if="j.goal" class="cova flex items-start gap-2 px-2 py-1.5"><GIcon :name="j.goal.icon" size="1.9rem" class="shrink-0 text-[#9ad06c]" /><div class="min-w-0 flex-1 leading-snug"><b class="text-[#9ad06c]">{{ j.goal.text }}</b><span class="num ml-2 text-[.85rem] text-areia">{{ j.goal.now }} de {{ j.goal.need }}, {{ left(j.goal.left) }}</span><span class="num block text-[.95rem]">Prêmio: {{ j.goal.prize }}</span></div><button class="btn btn-peq shrink-0" data-teste="dispensar-objetivo" @click="g.act(() => skipGoal(w()))">Dispensar</button></li>
      <li v-for="b in j.boons" :key="b.name" class="cova flex items-start gap-2 px-2 py-1.5"><GIcon :name="b.icon" size="1.9rem" class="shrink-0 text-[#f0a0ff]" /><div class="leading-snug"><b>{{ b.name }}</b><span class="num ml-2 text-[.85rem] text-areia">{{ b.left ? left(b.left) : 'até o fim' }}</span><span class="num block text-[.95rem]">{{ b.text }}</span></div></li>
    </ul>
  </section>
</template>
