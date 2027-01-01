<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { BOSS_MODS } from '~/game/data/bossMods'
const p = defineProps<{ b: NonNullable<Hud['boss']> }>()
/** cor de cada barra, da última à primeira */
const TONES = ['linear-gradient(90deg,#6e0f14,var(--color-ameaca))', 'linear-gradient(90deg,#8a3d08,#f08a24)', 'linear-gradient(90deg,#4d1a78,#b065f0)', 'linear-gradient(90deg,#123f7a,#4f9ff0)', 'linear-gradient(90deg,#0f5a48,#3ecf9c)', 'linear-gradient(90deg,#6b6f78,#e6ebf2)']
const tone = (n: number) => TONES[(n - 1) % TONES.length]!
const life = computed(() => p.b.max / p.b.bars)
const now = computed(() => Math.max(0, Math.min(life.value, p.b.hp - (p.b.bar - 1) * life.value)))
/** fases que começam dentro da barra atual */
const marks = computed(() => p.b.marks.map(m => m * p.b.bars - (p.b.bar - 1)).filter(m => m > 0.03 && m < 0.97))
const x = (v: number) => `${v.toFixed(1).replace('.', ',')}×`
const lateText = computed(() => p.b.late ? `Chefe de fim de jogo: vida ${x(p.b.late.hp)}, dano ${x(p.b.late.dmg)} e resistência ${x(p.b.late.grit)} acima do comum desta wave` : '')
/** dano dos últimos instantes, somado até parar de bater */
const hit = ref(0)
let quiet = 0
watch(() => [p.b.id, p.b.hp] as const, ([id, hp], [was, old]) => {
  if (id !== was) { hit.value = 0; return }
  if (hp >= old) return
  hit.value += old - hp
  clearTimeout(quiet)
  quiet = window.setTimeout(() => { hit.value = 0 }, 1700)
})
onBeforeUnmount(() => clearTimeout(quiet))
/** o que o jogador faz agora: fugir, bater ou esperar */
const state = computed(() => {
  switch (p.b.mode) {
    case 'preparo': if (p.b.weak) return { text: `${p.b.cast}: interrompa!`, icon: 'broken-shield', cls: 'bg-[#5c2580] text-[#f6e4ff]', bar: '#d79bff' }
      return { text: p.b.cast, icon: 'crossed-swords', cls: 'bg-ruim-papel text-[#ffe3d6]', bar: '#ff6a4a' }
    case 'execucao': return { text: p.b.cast || 'Investida', icon: 'crossed-swords', cls: 'bg-ruim-papel text-[#ffe3d6]', bar: '#ff6a4a' }
    case 'recuperacao': return { text: p.b.grounded ? 'No chão: ataque!' : 'Exposto: ataque!', icon: 'broadsword', cls: 'bg-[#22603a] text-[#e6ffe6]', bar: '#7be08c' }
    case 'quebrado': return { text: 'Postura quebrada: dano maior!', icon: 'broken-shield', cls: 'bg-[#8a6412] text-[#fff3cf]', bar: '#ffd76a' }
    case 'transicao': return { text: p.b.bars > 1 ? (p.b.bar > 1 ? `Fase ${p.b.phase}, restam ${p.b.bar} barras` : `Fase ${p.b.phase}, última barra`) : `Fase ${p.b.phase}`, icon: 'crowned-skull', cls: 'bg-[#4a1550] text-[#ffe0ff]', bar: '#e08cff' }
    default: return p.b.veil ? { text: 'Espectral: espere ele voltar', icon: 'ghost', cls: 'bg-[#1d4650] text-[#e0fbff]', bar: '#b9f3ff' } : p.b.ward ? { text: 'Guarda erguida: ataque por trás', icon: 'shield', cls: 'bg-[#1f3c66] text-[#e2efff]', bar: '#8fc1ff' } : p.b.tough ? { text: 'Resistindo: seu dano rende menos', icon: 'shield', cls: 'bg-[#4a3a2a] text-[#ffe9c9]', bar: 'transparent' } : null
  }
})
</script>
<template>
  <div class="flex w-[min(46rem,62vw)] flex-col items-center portrait:w-[88vw]" data-chefe :data-modo="b.mode">
    <div class="titulo flex w-full items-end gap-2 text-[1.2rem] leading-tight text-[#f6ead2] [text-shadow:0_.1rem_.3rem_#000,0_0_.7rem_#000]"><img :src="`/img/retratos/${b.id}.webp`" alt="" class="-my-1 size-[2.7rem] shrink-0 rounded-full bg-[#1c120b] object-cover object-top shadow-[0_0_0_.13rem_currentColor]" :style="{ color: b.color }" draggable="false"><span class="min-w-0 flex-1 truncate">{{ b.name }}, {{ b.title }}</span><span class="num shrink-0 transition-opacity duration-300" :class="hit ? 'opacity-100' : 'opacity-0'" aria-hidden="true">{{ hit ? fmt(hit) : '' }}</span></div>
    <div v-if="b.late || b.mods.length" class="mb-1 flex flex-wrap justify-center gap-1.5"><span v-if="b.late" class="flex items-center gap-1 rounded bg-[linear-gradient(90deg,#5a1016,#2c0a2e)] px-2 text-[.82rem] font-extrabold text-ouro-claro shadow-[0_0_0_.08rem_#c9a45c]" data-teste="pos100" :title="lateText"><GIcon name="crowned-skull" size=".95rem" />Pós-100, {{ b.late.name }}<span class="text-[#f6ead2]">fase {{ b.phase }} de {{ b.late.phases }}</span></span><span v-for="m in b.mods" :key="m" class="flex items-center gap-1 rounded bg-[#0b0704d0] px-1.5 text-[.82rem] font-bold" :style="{ color: BOSS_MODS[m].color }" :title="BOSS_MODS[m].desc"><GIcon :name="BOSS_MODS[m].icon" size=".95rem" />{{ BOSS_MODS[m].name }}</span></div>
    <div class="mt-1 flex w-full items-center gap-2.5">
      <!-- a barra de baixo aparece por trás da atual -->
      <div class="relative min-w-0 flex-1">
        <Barra :key="b.bar" class="barra-chefe h-[1rem] w-full text-[.75rem]" :v="now" :max="life" :color="tone(b.bar)" echo :label="fmt(b.hp)" :style="b.bar > 1 ? { backgroundImage: `linear-gradient(#0008,#0008), ${tone(b.bar - 1)}` } : undefined" :aria-label="`Vida de ${b.name}, fase ${b.phase}${b.bars > 1 ? `, barra ${b.bars - b.bar + 1} de ${b.bars}` : ''}`">
          <!-- onde cada fase começa -->
          <b v-for="m in marks" :key="m" class="absolute inset-y-0 w-[.16rem] -translate-x-1/2" :class="now / life > m ? 'bg-ouro-claro' : 'bg-[#0009]'" :style="{ left: `${m * 100}%` }" />
        </Barra>
      </div>
      <span v-if="b.bars > 1" class="flex shrink-0 items-center gap-1" data-teste="barras" :title="`${b.bar} de ${b.bars} barras de vida`"><i v-for="n in b.bars" :key="n" class="block h-[1.05rem] w-[.55rem] rounded-[.15rem] shadow-[0_0_0_.08rem_#150c05]" :style="{ background: n <= b.bar ? tone(n) : '#1a1310' }" /><b class="num ml-0.5 text-[1rem] text-[#ffe6d8] [text-shadow:0_.1rem_.3rem_#000]">×{{ b.bar }}</b></span>
    </div>
    <Barra class="mt-[.4rem] h-[.36rem] w-[72%]" :v="b.poise" :max="1" color="linear-gradient(90deg,var(--color-ouro-velho),var(--color-ouro-claro))" :aria-label="`Postura de ${b.name}`" />
    <div v-if="b.parts.length" class="mt-1 flex gap-2" data-teste="partes">
      <span v-for="q in b.parts" :key="q.id" class="flex items-center gap-1 rounded bg-[#0b0704d0] px-1.5 text-[.8rem] font-bold" :class="q.k ? 'text-osso' : 'text-bom line-through'" :aria-label="q.k ? `${q.name}: ${Math.ceil(q.k * 100)}%` : `${q.name}: quebrada`"><GIcon :name="q.id === 'asas' ? 'feathered-wing' : 'spiked-tail'" size=".95rem" />{{ q.name }}<span v-if="q.k" class="num text-areia">{{ Math.ceil(q.k * 100) }}%</span></span>
    </div>
    <!-- altura fixa: a barra não pula quando o estado muda -->
    <div class="mt-1 h-[1.45rem]">
      <div v-if="state" class="relative flex h-full items-center gap-1.5 overflow-hidden rounded px-2.5 text-[.9rem] font-extrabold leading-none shadow-[0_0_0_.08rem_#150c05]" :class="state.cls" role="status">
        <GIcon :name="state.icon" size="1rem" />{{ state.text }}
        <i class="absolute inset-x-0 bottom-0 h-[.17rem] origin-left transition-transform duration-100 ease-linear" :style="{ background: state.bar, transform: `scaleX(${b.left})` }" />
      </div>
    </div>
    <div v-if="b.pair" class="mt-1 flex w-[60%] items-center gap-2 text-[.85rem] font-bold text-[#ffe6d8]"><span class="shrink-0">{{ b.pair.name }}</span><Barra class="h-[.5rem] flex-1" :v="b.pair.k" :max="1" color="linear-gradient(90deg,#6e0f14,var(--color-ameaca))" :aria-label="`Vida de ${b.pair.name}`" /></div>
  </div>
</template>
