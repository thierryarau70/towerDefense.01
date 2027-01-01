<script setup lang="ts">
import { BALANCE } from '~/game/data/balance'
import { HEROES } from '~/game/data/heroes'
import { ASCENSION, EVO_LEVELS, EVO_NAMES, evosOf, modsText, type EvoDef } from '~/game/data/evolutions'
import { SPEC_LEVEL, SPECS, specsOf, type SpecId } from '~/game/data/specs'
import type { ClassId } from '~/game/data/types'
const g = useGameStore()
const a = useAccountStore()
const ids = Object.keys(HEROES) as ClassId[]
const cls = ref<ClassId>(a.account.lastClass)
/* o visual muda com o nível da partida; o equipamento é o do arsenal da conta */
const LOOKS = [{ name: 'Nível 1', level: 1, art: 0 }, { name: 'Nível 12', level: 12, art: 2 }, { name: 'Nível 30', level: 30, art: 4 }]
const look = ref(0)
/* caminho e evolução que o herói em 3D está vestindo */
const path = ref<SpecId | null>(null)
const evo = shallowRef<EvoDef | null>(null)
watch(cls, () => { path.value = evo.value = null })
// o visual soma os degraus: a mestre aparece por cima de uma avançada
const worn = computed(() => evo.value ? [...[1, 2].filter(n => n < evo.value!.tier).map(n => evosOf(evo.value!.spec, n)[0]!.id), evo.value.id] : [])
const h = computed(() => HEROES[cls.value])
const R = { ataque: 'Ataque', defesa: 'Defesa', mobilidade: 'Mobilidade', suporte: 'Suporte' } as const
</script>
<template>
  <Janela title="Heróis" wide @close="g.page = null">
    <template #top><div class="flex flex-wrap justify-center gap-3 pb-3"><button v-for="id in ids" :key="id" class="btn btn-peq" :class="cls === id && 'btn-ouro ligado'" @click="cls = id"><GIcon v-if="!a.classes.includes(id)" name="padlock" size="1rem" />{{ HEROES[id].name }}</button></div></template>
    <div class="grid gap-4 landscape:grid-cols-[20rem_1fr]">
      <div class="cova flex h-[clamp(19rem,62vh,32rem)] flex-col self-start overflow-hidden p-2 landscape:sticky landscape:top-0" :style="{ background: `radial-gradient(circle at 50% 40%, ${h.color}88, #0b0704b3 70%)` }" data-teste="heroi-3d">
        <HeroPreview :cls="cls" :level="LOOKS[look]!.level" :spec="path" :evos="worn" :equipped="a.account.loadout" :art="`/img/retratos/heroi-${cls}-${LOOKS[look]!.art}.webp`" class="!min-h-0" />
        <div class="flex shrink-0 justify-center gap-2 pt-2"><button v-for="(l, i) in LOOKS" :key="l.level" class="btn btn-peq !px-2.5" :class="look === i && 'btn-ouro ligado'" :aria-pressed="look === i" @click="look = i">{{ l.name }}</button></div>
      </div>
      <div>
        <h3 class="text-[1.5rem] text-ouro">{{ h.name }}, {{ h.title }}</h3><p class="my-1.5 text-[1.05rem]">{{ h.desc }}</p>
        <div class="grid grid-cols-2 gap-x-6 gap-y-1"><div v-for="(n, k) in R" :key="k" class="flex items-center gap-2"><span class="w-[6rem] text-areia">{{ n }}</span><span class="flex gap-1"><i v-for="i in 5" :key="i" class="h-3 w-5 rounded-sm" :class="i <= h.ratings[k] ? 'bg-ouro' : 'bg-[#0008]'" /></span></div></div>
        <p class="papel mb-2 mt-3 px-3 py-2"><b>Passiva.</b> {{ h.passive }}</p>
        <ul class="m-0 grid list-none gap-2 p-0 lg:grid-cols-2"><li v-for="s in h.skills" :key="s.id" class="cova overflow-hidden p-1.5"><img :src="`/img/artes/${s.id}.webp`" :alt="`Pintura da habilidade ${s.name}`" class="mb-1.5 block aspect-[2/1] w-full rounded-md object-cover shadow-[0_0_0_.12rem_#c79a45]"><span class="block px-1 pb-1 leading-tight"><b class="titulo text-[1rem] text-ouro-claro">{{ s.name }}</b> <span class="tecla">{{ s.slot.toUpperCase() }}</span><br>{{ s.desc }}<br><small class="num text-areia">Nível {{ BALANCE.hero.skillUnlock[s.slot] }}, {{ s.mana }} de mana, recarga {{ s.cd }} s</small></span></li></ul>
        <h4 class="mb-1.5 mt-3 text-[1.15rem] text-ouro">Três caminhos, a partir do nível {{ SPEC_LEVEL }}</h4>
        <div class="grid gap-2 lg:grid-cols-3" role="group" aria-label="Caminhos"><button v-for="s in specsOf(cls)" :key="s.id" class="papel flex flex-col items-center border-0 p-2 text-center text-[.95rem] leading-tight" :aria-pressed="path === s.id" :data-teste="`ver-${s.id}`" :style="path === s.id ? { boxShadow: `0 0 0 .2rem var(--color-ouro), 0 0 1rem ${s.color}` } : {}" @click="path = path === s.id ? null : s.id; evo = null"><img :src="`/img/retratos/caminho-${s.id}.webp`" alt="" class="h-[8rem] object-contain" loading="lazy"><b class="titulo text-[1.05rem]">{{ s.name }}</b><span>{{ s.passive }}</span></button></div>
        <p v-if="!path" class="mb-0 mt-2 text-areia">Toque num caminho para ver as cinco evoluções dele e o herói vestido.</p>
        <template v-else>
          <h4 class="mb-1.5 mt-3 text-[1.15rem] text-ouro">Evoluções do {{ SPECS[path].name }}</h4>
          <div class="grid gap-2 lg:grid-cols-3">
            <div v-for="(n, i) in EVO_NAMES" :key="n" class="cova p-2"><b class="block pb-1.5 text-center text-areia">{{ n }}, nível {{ EVO_LEVELS[i] }}</b>
              <button v-for="e in evosOf(path, i + 1)" :key="e.id" class="btn btn-peq mb-2 w-full !justify-start" :class="evo?.id === e.id && 'btn-ouro ligado'" :aria-pressed="evo?.id === e.id" :data-teste="`ver-${e.id}`" @click="evo = evo?.id === e.id ? null : e"><GIcon :name="e.icon" size="1.3rem" />{{ e.name }}</button>
            </div>
          </div>
          <div v-if="evo" class="papel mt-2 p-3"><EvoDetail :d="evo" /></div>
          <p class="mb-0 mt-2 text-areia">Do nível {{ ASCENSION.from }} em diante, a cada {{ ASCENSION.every }} níveis o herói lendário ascende: {{ modsText(ASCENSION.mods) }}, sem limite.</p>
        </template>
      </div>
    </div>
  </Janela>
</template>
