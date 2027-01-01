<script setup lang="ts">
import { RANKS } from '~/game/data/army'
import { TROOPS } from '~/game/data/troops'
import { displayName } from '~/game/systems/VeteranSystem'
const g = useGameStore()
const d = computed(() => {
  void g.hud
  const w = g.engine!.world!
  return {
    down: w.downed.map(q => ({ k: q.s.i, n: displayName(w, q.s), d: q.s.d, r: RANKS[q.s.r]!.name, t: Math.ceil(q.t) })),
    ward: w.ward.map(q => ({ k: q.s.i, n: displayName(w, q.s), d: q.s.d, r: RANKS[q.s.r]!.name, t: Math.ceil(q.t) })),
    dead: w.memorial.slice(),
    lost: w.stats.losses, saved: w.stats.rescued,
  }
})
</script>
<template>
  <div class="grid gap-3">
    <section v-if="d.down.length" class="papel p-3"><h3 class="mb-1 text-[1.05rem]">Feridos no chão</h3><p class="m-0 mb-1 text-[.95rem]">Chegue perto para levantá-los antes que o tempo acabe.</p><ul class="m-0 list-none p-0"><li v-for="q in d.down" :key="q.k" class="num flex justify-between border-t border-[#6b431a33] py-1"><span><b>{{ q.n }}</b>, {{ q.r }}</span><span>{{ q.t }} s</span></li></ul></section>
    <section v-if="d.ward.length" class="papel p-3"><h3 class="mb-1 text-[1.05rem]">No hospital</h3><ul class="m-0 list-none p-0"><li v-for="q in d.ward" :key="q.k" class="num flex justify-between border-t border-[#6b431a33] py-1"><span><b>{{ q.n }}</b>, {{ q.r }}</span><span>volta em {{ q.t }} s</span></li></ul></section>
    <section class="papel p-3"><h3 class="mb-1 text-[1.05rem]">Memorial</h3><p class="num m-0 mb-1 text-[.95rem]">{{ d.lost }} quedas nesta partida, {{ d.saved }} resgates.</p>
      <p v-if="!d.dead.length" class="m-0">Nenhum veterano perdido. Soldados de patente Veterano em diante são lembrados aqui.</p>
      <ul class="m-0 list-none p-0"><li v-for="(m, i) in d.dead" :key="i" class="flex items-center gap-2.5 border-t border-[#6b431a33] py-1.5"><img :src="`/img/retratos/${m.d}.webp`" alt="" class="size-[2.6rem] rounded object-cover grayscale"><span class="num leading-tight"><b>{{ m.n }}</b>, {{ RANKS[m.r]!.name }} {{ TROOPS[m.d].name }}<br>{{ m.w }} waves, {{ m.k }} abates. Caiu na wave {{ m.wave }} ({{ m.by }}).</span></li></ul></section>
  </div>
</template>
