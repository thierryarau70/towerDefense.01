<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
const p = defineProps<{ h: Hud; slim?: boolean }>()
const g = useGameStore()
const j = computed(() => p.h.journey)
const prep = computed(() => p.h.wave.phase === 'prep')
/** últimos segundos da pausa: o número muda de cor e pulsa */
const last = computed(() => prep.value && p.h.wave.timer <= 10)
const pct = computed(() => p.h.castle.hp / p.h.castle.max)
</script>
<template>
  <div class="flex flex-col items-center">
   <div class="flex items-center gap-2"><WorldClock :h="h" />
    <div class="placa-ferro flex items-center gap-3 px-4 py-1 text-center max-[700px]:px-2.5" :class="h.wave.phase === 'combate' && h.wave.left <= 5 && 'animate-[pulsa_1.4s_infinite]'">
      <div>
        <div class="titulo dourado text-[1.35rem] leading-tight">{{ h.wave.n ? `Wave ${h.wave.n}` : 'Preparação' }}</div>
        <div class="num flex items-center justify-center gap-1.5 text-[.92rem] leading-tight">
          <template v-if="prep"><GIcon name="hourglass" size="1rem" :class="last ? 'text-ruim' : 'text-ouro'" /><span :class="last && 'animate-[pulsa_1s_infinite] font-bold text-[#ffb454]'" data-teste="pausa">Próxima em {{ Math.ceil(h.wave.timer) }} s</span></template>
          <template v-else><GIcon name="crossed-swords" size="1rem" class="text-ruim" />{{ h.wave.left }} {{ h.wave.left === 1 ? 'inimigo' : 'inimigos' }}</template>
        </div>
      </div>
      <button v-if="prep" class="btn btn-rubro btn-peq pointer-events-auto" data-teste="chamar-wave" @click="g.callWave()">Chamar<span class="num inline-flex items-center text-[.8rem]"><GIcon name="coins" size="1rem" class="text-ouro" />+{{ fmt(h.wave.bonus) }}</span><span class="tecla">{{ tecla('wave') }}</span></button>
    </div>
   </div>
    <div v-if="prep && (!slim || h.wave.boss)" class="mt-1 rounded bg-[#0e0918b0] px-2 text-[.82rem]"><b class="text-ouro">Wave {{ h.wave.next }}:</b> {{ h.wave.boss ? `${h.wave.boss} se aproxima` : h.wave.title }}<span v-if="!slim && h.wave.tip" class="text-areia">. {{ h.wave.tip }}</span></div>
    <div v-else-if="h.wave.goal" class="mt-1 rounded bg-[#0e0918b0] px-2 text-[.85rem] font-bold text-[#ffcf8a]" data-teste="objetivo">{{ h.wave.goal }}</div>
    <div class="mt-1.5 flex items-center gap-1.5" :key="g.hurt" :class="!!g.hurt && 'animate-[pulsa_.3s]'">
      <GIcon name="castle" size="1.5rem" class="text-ouro drop-shadow-[0_0_.2rem_#000]" />
      <Barra class="h-[1.05rem] text-[.76rem] max-[700px]:w-[10rem]" :class="slim ? 'w-[11rem]' : 'w-[15rem]'" :v="h.castle.hp" :max="h.castle.max" :color="pct > .5 ? 'var(--color-musgo)' : pct > .25 ? '#d08b28' : 'var(--color-ameaca)'" echo :label="`${h.castle.name} ${fmt(h.castle.hp)}`" />
    </div>
    <ModePill :h="h" :slim="slim" class="mt-1.5" />
    <div class="mt-1.5 flex flex-wrap justify-center gap-1.5">
      <div v-dica="{ title: h.era.name, text: h.era.text }" class="pointer-events-auto flex items-center gap-1.5 rounded-md bg-[#150e22e6] px-2 py-0.5 text-[.88rem] font-bold text-ouro shadow-[0_0_0_.1rem_#5d4a78]" data-teste="era" :aria-label="`${h.era.name}. ${h.era.text}`"><GIcon :name="h.era.icon" size="1.15rem" /><span v-if="!slim">{{ h.era.name }}</span></div>
      <div v-if="h.fury" v-dica="{ title: h.fury.n ? `Fúria da horda ${h.fury.n}` : 'Horda à sua altura', text: h.fury.text }" class="pointer-events-auto flex items-center gap-1 rounded-md bg-[#150e22e6] px-2 py-0.5 text-[.88rem] font-bold text-[#ff8a5a] shadow-[0_0_0_.1rem_#5d4a78]" data-teste="furia" :aria-label="h.fury.text"><GIcon name="flame" size="1.15rem" /><template v-if="h.fury.n"><span v-if="!slim">Fúria</span><span class="num">{{ h.fury.n }}</span></template><template v-if="h.fury.match"><GIcon name="crossed-swords" size="1.05rem" /><span class="num" data-teste="altura">×{{ String(h.fury.match).replace('.', ',') }}</span></template></div>
      <div v-if="h.line" v-dica="{ title: 'Formação cerrada', text: h.line.text }" class="pointer-events-auto flex items-center gap-1 rounded-md bg-[#150e22e6] px-2 py-0.5 text-[.88rem] font-bold shadow-[0_0_0_.1rem_#5d4a78]" :class="h.line.garrison < 50 ? 'text-[#ff8a5a]' : 'text-[#9ad06c]'" data-teste="formacao" :aria-label="h.line.text"><GIcon name="shield" size="1.15rem" /><span v-if="!slim">Guarnição</span><span class="num">{{ h.line.garrison }}%</span></div>
      <button v-if="j.relics.length" v-dica="{ title: `Relíquias: ${j.relics.length} de ${j.carry}`, text: 'Abre a pausa com o efeito e a origem de cada uma.' }" class="pointer-events-auto flex items-center gap-1 rounded-md border-0 bg-[#150e22e6] px-2 py-0.5 text-ouro shadow-[0_0_0_.1rem_#5d4a78]" data-teste="placa-reliquias" aria-label="Ver relíquias" @click="g.openPanel('pausa')"><GIcon v-for="r in j.relics" :key="r.id" :name="r.icon" size="1.2rem" :class="!r.on && 'opacity-45'" /></button>
      <div v-if="j.goal" v-dica="{ title: 'Objetivo', text: `${j.goal.text}. Prêmio: ${j.goal.prize}. Ignorar não custa nada.` }" class="pointer-events-auto flex items-center gap-1 rounded-md bg-[#150e22e6] px-2 py-0.5 text-[.88rem] font-bold text-[#9ad06c] shadow-[0_0_0_.1rem_#5d4a78]" data-teste="objetivo-sorteado" :aria-label="`Objetivo: ${j.goal.text}`"><GIcon :name="j.goal.icon" size="1.15rem" /><span class="num">{{ j.goal.now }} de {{ j.goal.need }}</span></div>
      <div v-if="j.curse" v-dica="{ title: `Desafio: ${j.curse.name}`, text: `${j.curse.text}. No fim: ${j.curse.prize}.` }" class="pointer-events-auto flex items-center gap-1 rounded-md bg-[#150e22e6] px-2 py-0.5 text-[.88rem] font-bold text-[#ff8470] shadow-[0_0_0_.1rem_#5d4a78]" data-teste="desafio" :aria-label="`Desafio: ${j.curse.name}. ${j.curse.text}`"><GIcon :name="j.curse.icon" size="1.15rem" /><span class="num">{{ j.curse.left }} {{ j.curse.left === 1 ? 'wave' : 'waves' }}</span></div>
      <div v-for="b in j.boons" :key="b.name" v-dica="{ title: b.name, text: b.text }" class="pointer-events-auto flex items-center gap-1 rounded-md bg-[#150e22e6] px-2 py-0.5 text-[.88rem] font-bold text-[#f0a0ff] shadow-[0_0_0_.1rem_#5d4a78]"><GIcon :name="b.icon" size="1.15rem" /><span class="num">{{ b.left ? `${b.left} ${b.left === 1 ? 'wave' : 'waves'}` : 'até o fim' }}</span></div>
      <EventPill v-if="h.event && h.ask?.kind !== 'evento'" :e="h.event" /><EventPill v-if="h.land" :e="h.land" /></div>
  </div>
</template>
