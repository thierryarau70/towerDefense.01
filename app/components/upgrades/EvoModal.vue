<script setup lang="ts">
import { EVO_LEVELS, EVO_MAP, EVO_NAMES, evosOf } from '~/game/data/evolutions'
import { SPECS } from '~/game/data/specs'
const g = useGameStore()
const w = g.engine!.world!
const tier = w.evos.length
const from = SPECS[w.spec!]
const list = evosOf(w.spec!, tier + 1)
const on = ref(list[0]!.id)
const d = computed(() => list.find(x => x.id === on.value)!)
const now = tier ? EVO_MAP[w.evos[tier - 1]!]!.name : from.name
const later = EVO_NAMES.slice(tier + 1).map((name, i) => ({ name, level: EVO_LEVELS[tier + 1 + i], list: evosOf(w.spec!, tier + 2 + i) }))
const ahead = tier < 2 ? `A próxima abre no nível ${EVO_LEVELS[tier + 1]}.` : 'A última: depois dela o herói ascende a cada 50 níveis.'
// meio segundo de guarda: quem está atacando não escolhe sem querer
const ready = ref(false)
let t = 0
onMounted(() => { t = window.setTimeout(() => { ready.value = true }, 450) })
onBeforeUnmount(() => clearTimeout(t))
</script>
<template>
  <div class="vinheta pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden p-3 portrait:gap-2" role="dialog" :aria-label="EVO_NAMES[tier]" data-teste="evolucao">
    <div class="text-center"><h2 class="dourado text-[2.1rem] leading-none">{{ EVO_NAMES[tier] }}</h2><p class="m-0 text-[1.05rem] text-areia">{{ now }} evolui. {{ ahead }}</p></div>
    <div class="flex min-h-0 w-full max-w-[64rem] flex-1 justify-center gap-4 landscape:max-h-[34rem] portrait:flex-col">
      <div class="cova flex min-h-0 w-[20rem] shrink-0 flex-col p-2 portrait:h-[34vh] portrait:w-full" :style="{ background: `radial-gradient(circle at 50% 45%, ${d.look.cape ?? from.color}99, #0e0918b3 72%)` }">
        <HeroPreview :cls="w.hero.cls" :level="w.hero.level" :spec="w.spec" :evos="[...w.evos, on]" :equipped="w.equipped" :art="`/img/retratos/caminho-${w.spec}.webp`" class="!min-h-0" />
      </div>
      <div class="flex min-h-0 flex-1 flex-col gap-3">
        <div v-if="list.length > 1" class="flex shrink-0 gap-3" role="group" aria-label="Evoluções">
          <button v-for="x in list" :key="x.id" class="flex flex-1 items-center gap-2.5 rounded-xl border-0 p-2.5 text-left transition-transform active:scale-95" :aria-pressed="on === x.id" :data-teste="`evo-${x.id}`"
            :style="{ background: `radial-gradient(circle at 15% 50%, ${x.look.cape ?? from.color}cc, transparent 65%), var(--madeira)`, boxShadow: on === x.id ? `0 0 0 .2rem var(--color-ouro), 0 0 1.2rem ${x.look.cape ?? from.color}` : '0 0 0 .13rem var(--color-ouro-fundo)' }" @click="on = x.id; g.click()">
            <GIcon :name="x.icon" size="2.1rem" class="shrink-0 text-osso" /><b class="titulo text-[1.05rem] leading-tight text-ouro-claro">{{ x.name }}</b>
          </button>
        </div>
        <div class="papel rolagem min-h-0 flex-1 p-3.5"><EvoDetail :d="d" />
          <div v-if="later.length" class="mt-3 border-t border-[#3a24104d] pt-2.5"><p class="m-0 mb-1">As duas escolhas levam aos mesmos degraus seguintes:</p>
            <p v-for="l in later" :key="l.name" class="m-0 mb-1 flex flex-wrap items-center gap-x-3 gap-y-0.5"><b>{{ l.name }}, nível {{ l.level }}:</b><span v-for="e in l.list" :key="e.id" class="inline-flex items-center gap-1.5"><GIcon :name="e.icon" size="1.3rem" />{{ e.name }}</span></p>
          </div>
        </div>
      </div>
    </div>
    <div class="flex shrink-0 gap-4"><button class="btn" data-teste="evo-depois" :disabled="!ready" @click="g.pickSpec(null)">Decidir depois</button><button class="btn btn-verde" data-teste="evo-ok" :disabled="!ready" @click="g.pickSpec(on)">Virar {{ d.name }}</button></div>
  </div>
</template>
