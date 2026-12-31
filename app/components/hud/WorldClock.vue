<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { DAY, NIGHT } from '~/game/data/daynight'
const p = defineProps<{ h: Hud }>()
/** segundos até a próxima virada */
const left = computed(() => {
  const t = p.h.clock
  const goal = p.h.night ? DAY.dawn : t < DAY.night ? DAY.night : 1 + DAY.night
  return Math.max(0, Math.round((goal - t) * DAY.length))
})
const tip = computed(() => p.h.night
  ? { title: 'Noite', text: `Inimigos mais fortes e mais rápidos, criaturas à solta e torres no escuro com menos alcance. Em troca, ${Math.round((NIGHT.loot - 1) * 100)}% a mais de ouro e experiência. Braseiros iluminam as torres.`, rows: [['Amanhece em', `${left.value} s`]] as [string, string][] }
  : { title: 'Dia', text: 'Hora de construir, recrutar e explorar. À noite as torres longe da luz perdem alcance.', rows: [['Anoitece em', `${left.value} s`]] as [string, string][] })
</script>
<template>
  <div v-dica="tip" class="pointer-events-auto relative size-[3.1rem] overflow-hidden rounded-full border-[.18rem] border-[#c79a45] shadow-[0_0_0_.12rem_#150c05,0_.2rem_.5rem_#000a]" data-teste="relogio" role="img" :aria-label="h.night ? `Noite, amanhece em ${left} segundos` : `Dia, anoitece em ${left} segundos`" :style="{ background: h.night ? 'linear-gradient(#0b1436, #26336b)' : 'linear-gradient(#4f9be0, #cfe6f2)' }">
    <!-- sol e lua giram em lados opostos do disco -->
    <div class="absolute inset-0" :style="{ transform: `rotate(${(h.clock - 0.34) * 360}deg)` }">
      <span class="absolute left-1/2 top-[8%] size-[1.05rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,#fff6c9,#ffc93a_70%)] shadow-[0_0_.5rem_#ffd76a]" />
      <span class="absolute bottom-[8%] left-1/2 size-[1rem] -translate-x-1/2 rounded-full bg-[#e8edff] shadow-[0_0_.5rem_#b9c8ff]"><i class="absolute -right-[.12rem] top-[.02rem] size-[.8rem] rounded-full bg-[#1b2654]" /></span>
    </div>
    <div class="absolute inset-x-0 bottom-0 h-[34%] bg-[#2c2114]" />
    <span class="num absolute inset-x-0 bottom-0 text-center text-[.68rem] leading-[1rem] text-[#ffe7ad]">{{ left }}s</span>
  </div>
</template>
