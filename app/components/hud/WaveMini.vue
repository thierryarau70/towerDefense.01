<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
/** Placa da horda no celular: wave, inimigos e castelo numa peça só. O resto abre com um toque. */
const p = defineProps<{ h: Hud }>()
const g = useGameStore()
const open = ref(false)
const prep = computed(() => p.h.wave.phase === 'prep')
const last = computed(() => prep.value && p.h.wave.timer <= 10)
const pct = computed(() => p.h.castle.hp / p.h.castle.max)
const color = computed(() => pct.value > 0.5 ? 'var(--color-musgo)' : pct.value > 0.25 ? '#d08b28' : 'var(--color-ameaca)')
/** o que tem prazo curto: só o símbolo e os segundos */
const TONE = { bom: '#9ad06c', ruim: '#ff8470', epico: '#f3c74c' }
const brief = computed(() => [p.h.ask?.kind === 'evento' ? null : p.h.event, p.h.land].filter(e => !!e))
const list = computed(() => {
  const { h } = p
  const w = h.wave
  const out: { icon: string; name: string; text: string; id?: string }[] = [{ icon: 'castle', name: `${h.castle.name}: ${fmt(h.castle.hp)} de ${fmt(h.castle.max)}`, text: '' }]
  if (w.goal) out.push({ icon: 'target-arrows', name: w.goal, text: '', id: 'objetivo' })
  if (prep.value) out.push({ icon: 'hunting-horn', name: `Wave ${w.next}: ${w.boss ? `${w.boss} se aproxima` : w.title}`, text: w.tip })
  out.push({ icon: h.era.icon, name: h.era.name, text: h.era.text, id: 'era' })
  if (h.fury) out.push({ icon: 'flame', name: [h.fury.n && `Fúria ${h.fury.n}`, h.fury.match && `horda ×${String(h.fury.match).replace('.', ',')}`].filter(Boolean).join(', '), text: h.fury.text, id: 'furia' })
  if (h.line) out.push({ icon: 'shield', name: `Formação cerrada, guarnição em ${h.line.garrison}%`, text: h.line.text, id: 'formacao' })
  const j = h.journey
  const left = (n: number) => `${n} ${n === 1 ? 'wave' : 'waves'}`
  if (j.goal) out.push({ icon: j.goal.icon, name: `Objetivo: ${j.goal.now} de ${j.goal.need}, ${left(j.goal.left)}`, text: `${j.goal.text}. Prêmio: ${j.goal.prize}`, id: 'objetivo-sorteado' })
  if (j.curse) out.push({ icon: j.curse.icon, name: `Desafio ${j.curse.name}: ${left(j.curse.left)}`, text: `${j.curse.text}. No fim: ${j.curse.prize}`, id: 'desafio' })
  for (const r of j.relics) out.push({ icon: r.icon, name: r.name, text: [r.good, r.bad].filter(Boolean).join('. ') })
  for (const b of j.boons) out.push({ icon: b.icon, name: `${b.name}: ${b.left ? left(b.left) : 'até o fim'}`, text: b.text })
  for (const e of brief.value) out.push({ icon: e.icon, name: `${e.name}: ${Math.ceil(e.t)} s`, text: e.desc })
  return out
})
</script>
<template>
  <div class="flex w-max flex-col items-center">
    <div class="flex items-center gap-1.5 portrait:flex-col portrait:items-start">
      <button class="placa-ferro pointer-events-auto relative flex min-h-[2.7rem] items-center gap-2 overflow-hidden border-0 px-2.5 pb-[.5rem] pt-[.2rem]" :class="[h.wave.phase === 'combate' && h.wave.left <= 5 && 'animate-[pulsa_1.4s_infinite]', open && 'brightness-125']" :aria-expanded="open" aria-label="Detalhes da horda" data-teste="placa" @click="open = !open">
        <WorldClock :h="h" mini />
        <b class="titulo dourado text-[1.1rem] leading-none">{{ h.wave.n ? `Wave ${h.wave.n}` : 'Preparação' }}</b>
        <span class="num flex items-center gap-1 text-[1rem] leading-none" :class="last && 'animate-[pulsa_1s_infinite] text-[#ffb454]'"><GIcon :name="prep ? 'hourglass' : 'crossed-swords'" size="1.05rem" :class="prep ? 'text-ouro' : 'text-ruim'" />{{ prep ? `${Math.ceil(h.wave.timer)}s` : h.wave.left }}</span>
        <span v-for="e in brief" :key="e.name" class="num flex items-center gap-0.5 text-[.85rem] leading-none" :style="{ color: TONE[e.tone] }" :aria-label="e.name" data-teste="evento"><GIcon :name="e.icon" size="1.15rem" />{{ Math.ceil(e.t) }}</span>
        <!-- castelo: a barra é a própria base da placa; o número só aparece quando ele está ferido -->
        <span v-if="pct < .995" :key="g.hurt" class="num flex items-center gap-0.5 text-[.9rem] leading-none" :class="!!g.hurt && 'animate-[pulsa_.3s]'" :style="{ color: pct > .5 ? '#9ad06c' : pct > .25 ? '#ffb454' : '#ff8470' }"><GIcon name="castle" size="1.05rem" />{{ Math.max(1, Math.round(pct * 100)) }}%</span>
        <span class="absolute inset-x-[.3rem] bottom-[.18rem] h-[.26rem] overflow-hidden rounded bg-[#0d0816]" role="progressbar" :aria-valuenow="Math.round(pct * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="`Vida do ${h.castle.name}`"><i class="block h-full rounded transition-[width] duration-200" :style="{ width: `${pct * 100}%`, background: color }" /></span>
      </button>
      <button v-if="prep" class="btn btn-rubro btn-peq pointer-events-auto !px-3" data-teste="chamar-wave" @click="g.callWave()">Chamar<span class="num inline-flex items-center text-[.8rem]"><GIcon name="coins" size="1rem" class="text-ouro" />+{{ fmt(h.wave.bonus) }}</span></button>
    </div>
    <!-- modo com contagem ou objetivos continua à vista -->
    <ModePill v-if="h.mode.line || h.mode.falls !== null || h.mode.goals.length" :h="h" slim class="mt-1" />
    <button v-if="open" class="pointer-events-auto relative z-30 mt-1.5 grid max-h-[60vh] w-[23rem] max-w-[88vw] gap-2 overflow-y-auto rounded-lg border-0 bg-[#150e22f2] p-3 text-left text-[.95rem] leading-tight shadow-[0_0_0_.1rem_#5d4a78,0_.4rem_1.2rem_#000a]" aria-label="Fechar detalhes" data-teste="placa-detalhes" @click="open = false">
      <span v-for="l in list" :key="l.name" class="flex items-start gap-2" :data-teste="l.id"><GIcon :name="l.icon" size="1.35rem" class="shrink-0 text-ouro" /><span><b class="block text-ouro-claro">{{ l.name }}</b>{{ l.text }}</span></span>
    </button>
  </div>
</template>
