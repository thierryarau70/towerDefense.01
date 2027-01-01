<script setup lang="ts">
import { BALANCE } from '~/game/data/balance'
import { HEROES } from '~/game/data/heroes'
import { SPEC_LEVEL, specsOf } from '~/game/data/specs'
import type { ClassId } from '~/game/data/types'
const g = useGameStore()
const a = useAccountStore()
const ids = Object.keys(HEROES) as ClassId[]
const cls = ref<ClassId>(a.account.lastClass)
const h = computed(() => HEROES[cls.value])
const R = { ataque: 'Ataque', defesa: 'Defesa', mobilidade: 'Mobilidade', suporte: 'Suporte' } as const
</script>
<template>
  <Janela title="Heróis" wide @close="g.page = null">
    <template #top><div class="flex flex-wrap justify-center gap-3 pb-3"><button v-for="id in ids" :key="id" class="btn btn-peq" :class="cls === id && 'btn-ouro ligado'" @click="cls = id"><GIcon v-if="!a.classes.includes(id)" name="padlock" size="1rem" />{{ HEROES[id].name }}</button></div></template>
    <div class="grid gap-4 landscape:grid-cols-[20rem_1fr]">
      <div class="cova flex items-end justify-center overflow-hidden p-2" :style="{ background: `radial-gradient(circle at 50% 40%, ${h.color}88, #0b0704b3 70%)` }"><img :src="`/img/retratos/heroi-${cls}-0.webp`" alt="Aparência inicial" class="-mx-[1.6rem] h-[10rem] w-auto max-w-none"><img :src="`/img/retratos/heroi-${cls}-2.webp`" alt="Aparência no nível 12" class="-mx-[1.6rem] h-[12rem] w-auto max-w-none"><img :src="`/img/retratos/heroi-${cls}-4.webp`" alt="Aparência lendária" class="-mx-[1.6rem] h-[14rem] w-auto max-w-none"></div>
      <div>
        <h3 class="text-[1.5rem] text-ouro">{{ h.name }}, {{ h.title }}</h3><p class="my-1.5 text-[1.05rem]">{{ h.desc }}</p>
        <div class="grid grid-cols-2 gap-x-6 gap-y-1"><div v-for="(n, k) in R" :key="k" class="flex items-center gap-2"><span class="w-[6rem] text-areia">{{ n }}</span><span class="flex gap-1"><i v-for="i in 5" :key="i" class="h-3 w-5 rounded-sm" :class="i <= h.ratings[k] ? 'bg-ouro' : 'bg-[#0008]'" /></span></div></div>
        <p class="papel mb-2 mt-3 px-3 py-2"><b>Passiva.</b> {{ h.passive }}</p>
        <ul class="m-0 grid list-none gap-2 p-0 lg:grid-cols-2"><li v-for="s in h.skills" :key="s.id" class="cova overflow-hidden p-1.5"><img :src="`/img/artes/${s.id}.webp`" :alt="`Pintura da habilidade ${s.name}`" class="mb-1.5 block aspect-[2/1] w-full rounded-md object-cover shadow-[0_0_0_.12rem_#c79a45]"><span class="block px-1 pb-1 leading-tight"><b class="titulo text-[1rem] text-ouro-claro">{{ s.name }}</b> <span class="tecla">{{ s.slot.toUpperCase() }}</span><br>{{ s.desc }}<br><small class="num text-areia">Nível {{ BALANCE.hero.skillUnlock[s.slot] }}, {{ s.mana }} de mana, recarga {{ s.cd }} s</small></span></li></ul>
        <h4 class="mb-1.5 mt-3 text-[1.15rem] text-ouro">Três caminhos, a partir do nível {{ SPEC_LEVEL }}</h4>
        <ul class="m-0 grid list-none gap-2 p-0 lg:grid-cols-3"><li v-for="s in specsOf(cls)" :key="s.id" class="papel flex flex-col items-center p-2 text-center text-[.95rem] leading-tight"><img :src="`/img/retratos/caminho-${s.id}.webp`" alt="" class="h-[8rem] object-contain" loading="lazy"><b class="titulo text-[1.05rem]">{{ s.name }}</b><span>{{ s.passive }}</span></li></ul>
      </div>
    </div>
  </Janela>
</template>
