<script setup lang="ts">
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import { LEGACY } from '~/game/data/legacy'
import { BOSSES } from '~/game/data/enemies'
import { CHAPTERS, dailyOf, dayLabel, dayOf, DIFFS, MODES, TWISTS, type DiffId, type ModeId, type RunOptions } from '~/game/data/modes'
import { bucketOf, modeOf } from '~/game/core/records'
import type { ClassId } from '~/game/data/types'
const g = useGameStore()
const a = useAccountStore()
const ids = Object.keys(HEROES) as ClassId[]
const last = a.account.lastRun
const tab = ref<'heroi' | 'modo' | 'mapa'>('heroi')
const cls = ref<ClassId>(a.classes.includes(a.account.lastClass) ? a.account.lastClass : 'guerreiro')
const map = ref(a.maps.includes(a.account.lastMap) ? a.account.lastMap : 'esmeralda')
const mode = ref<ModeId>(last.mode && MODES[last.mode] ? last.mode : 'sobrevivencia')
const diff = ref<DiffId>(last.diff && DIFFS[last.diff] ? last.diff : 'veterano')
const done = (n: number) => a.account.hall.chapters[n] ?? []
/** capítulos abrem em ordem, em qualquer dificuldade */
const openCh = (n: number) => n === 1 || done(n - 1).length > 0
const chapter = ref(last.chapter && openCh(last.chapter) ? last.chapter : CHAPTERS.find(c => openCh(c.n) && !done(c.n).length)?.n ?? 1)
const daily = dailyOf(dayOf(Date.now()), Object.keys(MAPS))
const price = (k: 'unlockClass' | 'unlockMap', v: string) => LEGACY.find(n => n[k] === v)
const busy = ref(false)
const sure = ref(false)
const M = computed(() => MODES[mode.value])
const diffs = computed(() => Object.values(DIFFS).filter(d => !M.value.diffs || M.value.diffs.includes(d.id)))
const D = computed(() => DIFFS[diffs.value.some(d => d.id === diff.value) ? diff.value : 'veterano'])
const ch = computed(() => CHAPTERS[chapter.value - 1]!)
/** o que vai mesmo para o campo */
const pick = computed(() => mode.value === 'diario' ? { cls: daily.cls, map: daily.map } : { cls: cls.value, map: mode.value === 'campanha' ? ch.value.map : map.value })
const shownMaps = computed(() => Object.values(MAPS).filter(m => !fixed.value || m.id === pick.value.map))
const fixed = computed(() => mode.value === 'diario' || mode.value === 'campanha')
const best = computed(() => {
  const list = a.account.ranking.filter(r => modeOf(r) === mode.value && (r.diff ?? 'veterano') === D.value.id && (mode.value !== 'campanha' || r.chapter === chapter.value) && (mode.value !== 'diario' || r.day === daily.day))
  const r = list.sort((x, y) => (y.ver ?? 1) - (x.ver ?? 1))[0]
  return r && list.find(q => bucketOf(q) === bucketOf(r))
})
const tabs = computed(() => [{ id: 'heroi' as const, name: 'Herói', v: HEROES[pick.value.cls].name }, { id: 'modo' as const, name: 'Modo', v: mode.value === 'campanha' ? `Capítulo ${ch.value.n}` : M.value.name }, { id: 'mapa' as const, name: 'Mapa', v: MAPS[pick.value.map]!.name }])
const twists = daily.twists.map(t => TWISTS.find(q => q.id === t)!)
async function go() {
  if (a.run && !sure.value && mode.value !== 'sandbox') { sure.value = true; return }
  busy.value = true
  const o: RunOptions = { ...(mode.value !== 'sobrevivencia' ? { mode: mode.value } : {}), ...(D.value.id !== 'veterano' ? { diff: D.value.id } : {}), ...(mode.value === 'campanha' ? { chapter: chapter.value } : {}) }
  await g.start(pick.value.cls, pick.value.map, o)
}
watch([mode, tab], () => { sure.value = false })
</script>
<template>
  <Janela title="Nova partida" wide @close="g.page = null">
    <template #top>
      <nav class="mb-1 flex shrink-0 gap-1.5 px-1" role="tablist" aria-label="Preparar a partida">
        <button v-for="t in tabs" :key="t.id" role="tab" class="aba min-w-0 flex-1 !rounded-lg !py-1.5 text-center leading-tight" :class="tab === t.id && 'ligado'" :aria-selected="tab === t.id" :data-teste="`aba-${t.id}`" @click="tab = t.id; g.click()">{{ t.name }}<small class="block truncate font-[Alegreya_Sans] text-[.92rem] font-bold opacity-85">{{ t.v }}</small></button>
      </nav>
    </template>

    <div v-if="tab === 'heroi'" class="grid grid-cols-4 gap-3.5 px-1 pb-2 pt-1.5 portrait:grid-cols-2">
      <p v-if="mode === 'diario'" class="cova col-span-full m-0 p-2 text-center">O desafio de hoje é com {{ HEROES[daily.cls].name }}. Para usar outro herói, escolha outro modo.</p>
      <button v-for="id in ids" :key="id" class="relative flex flex-col items-center overflow-hidden rounded-xl border-0 p-2 pb-3 text-center transition-transform active:scale-[.98]" :data-teste="`classe-${id}`" :disabled="!a.classes.includes(id) || mode === 'diario'" :aria-pressed="pick.cls === id"
        :style="{ background: `radial-gradient(circle at 50% 30%, ${HEROES[id].color}99, transparent 66%), var(--madeira)`, boxShadow: pick.cls === id ? '0 0 0 .22rem var(--color-ouro), 0 0 1.6rem color-mix(in srgb, var(--color-ouro) 53%, transparent)' : '0 0 0 .14rem var(--color-ouro-fundo)' }" @click="cls = id; g.click()">
        <img :src="`/img/retratos/heroi-${id}-2.webp`" alt="" class="h-[min(14.5rem,30vh)] object-contain drop-shadow-[0_.4rem_.4rem_#0009]" :class="!a.classes.includes(id) && 'brightness-[.35] grayscale'" draggable="false">
        <h3 class="text-[1.3rem] text-ouro-claro">{{ HEROES[id].name }}</h3>
        <span v-if="a.classes.includes(id)" class="text-[.95rem] leading-tight text-[#e8dcb8]">{{ HEROES[id].desc }}</span>
        <span v-else class="flex items-center gap-1 text-[.95rem] font-bold leading-tight text-ouro"><GIcon name="padlock" size="1.2rem" />Árvore de habilidades: {{ price('unlockClass', id)?.name }}, {{ price('unlockClass', id)?.cost(0) }} pontos</span>
      </button>
    </div>

    <div v-else-if="tab === 'modo'" class="grid gap-3 px-1 pb-2 pt-1.5 landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div class="grid content-start gap-2 portrait:grid-cols-2 baixo:grid-cols-2">
        <button v-for="m in MODES" :key="m.id" class="papel flex min-h-[3rem] items-center gap-2.5 border-0 px-2.5 py-1.5 text-left baixo:min-h-[3.3rem] baixo:gap-1.5 baixo:px-1.5" :style="{ boxShadow: mode === m.id ? '0 0 0 .2rem var(--color-ouro), 0 0 1.2rem color-mix(in srgb, var(--color-ouro) 53%, transparent)' : '' }" :aria-pressed="mode === m.id" :data-teste="`modo-${m.id}`" @click="mode = m.id; g.click()"><GIcon :name="m.icon" size="1.9rem" class="shrink-0 text-madeira" /><b class="titulo text-[1.02rem] leading-tight baixo:text-[.9rem]">{{ m.name }}</b></button>
      </div>
      <section class="cova grid content-start gap-3 p-3" aria-live="polite">
        <div><h3 class="flex items-center gap-2 text-[1.3rem] text-ouro"><GIcon :name="M.icon" size="1.7rem" />{{ M.name }}</h3><p class="m-0 mt-1 text-[1.02rem]">{{ M.desc }}</p><p class="m-0 mt-1 font-bold text-areia">{{ M.end }}</p></div>

        <ol v-if="mode === 'campanha'" class="m-0 grid list-none gap-1.5 p-0">
          <li v-for="c in CHAPTERS" :key="c.n"><button class="flex min-h-[2.8rem] w-full items-center gap-2.5 rounded-lg border-0 px-2 py-1 text-left" :class="[chapter === c.n ? 'bg-madeira-clara shadow-[0_0_0_.14rem_#ecc868]' : 'bg-[#0006]', !openCh(c.n) && 'opacity-55']" :disabled="!openCh(c.n)" :aria-pressed="chapter === c.n" :data-teste="`capitulo-${c.n}`" @click="chapter = c.n; g.click()"><b class="titulo w-6 text-center text-[1.15rem] text-ouro">{{ c.n }}</b><span class="min-w-0 flex-1 leading-tight"><b class="block truncate">{{ c.name }}</b><small class="text-[.88rem] text-areia">{{ openCh(c.n) ? `${MAPS[c.map]!.name}, ${c.waves} waves` : `Vença o capítulo ${c.n - 1}` }}</small></span><GIcon v-if="!openCh(c.n)" name="padlock" size="1.2rem" /><span v-else class="flex gap-0.5"><GIcon v-for="d in done(c.n)" :key="d" :name="DIFFS[d].icon" size="1.15rem" :style="{ color: DIFFS[d].color }" :aria-label="`Vencido em ${DIFFS[d].name}`" /></span></button></li>
        </ol>
        <div v-if="mode === 'campanha'" class="papel p-3"><p class="m-0 text-[1.02rem]">{{ ch.intro }}</p><ul class="m-0 mt-2 grid list-none gap-1 p-0 font-bold"><li v-for="q in ch.goals" :key="q.text" class="flex items-center gap-2"><GIcon name="target-arrows" size="1.1rem" />{{ q.text }}</li><li v-if="ch.falls" class="flex items-center gap-2"><GIcon name="broken-shield" size="1.1rem" />O herói pode cair até {{ ch.falls }} vezes</li></ul><p class="num m-0 mt-2 flex items-center gap-1 text-[.95rem]"><GIcon name="laurels" size="1.1rem" />Primeira vitória em cada dificuldade: a partir de {{ Math.round(ch.reward * .6) }} pontos</p></div>

        <div v-if="mode === 'diario'" class="papel p-3" data-teste="desafio"><b class="titulo">Desafio de {{ dayLabel(daily.day) }}</b><p class="m-0 mt-1">{{ HEROES[daily.cls].name }} em {{ MAPS[daily.map]!.name }}</p><ul class="m-0 mt-2 grid list-none gap-1.5 p-0"><li v-for="t in twists" :key="t.id" class="flex items-start gap-2 leading-tight"><GIcon :name="t.icon" size="1.4rem" class="shrink-0" /><span><b>{{ t.name }}.</b> {{ t.text }}</span></li></ul></div>

        <p v-if="mode === 'cacada'" class="m-0 text-[.96rem] text-areia">{{ Object.values(BOSSES).length }} chefes, na ordem em que o reino os conheceu.</p>

        <div v-if="diffs.length > 1"><h4 class="titulo m-0 mb-1.5 text-[1rem] text-ouro">Dificuldade</h4><div class="grid grid-cols-4 gap-1.5 max-[700px]:grid-cols-2"><button v-for="d in diffs" :key="d.id" class="flex min-h-[2.9rem] flex-col items-center justify-center gap-0.5 rounded-lg border-0 bg-[#0006] px-1 text-[.86rem] font-bold" :class="D.id === d.id && '!bg-madeira-clara shadow-[0_0_0_.14rem_#ecc868]'" :aria-pressed="D.id === d.id" :data-teste="`dif-${d.id}`" @click="diff = d.id; g.click()"><GIcon :name="d.icon" size="1.35rem" :style="{ color: d.color }" />{{ d.name }}</button></div><p class="m-0 mt-1.5 text-[.98rem]">{{ D.desc }}</p></div>
        <p v-if="best" class="num m-0 border-t border-[#ffffff22] pt-2 text-areia">Sua melhor: {{ best.won ? `vitória em ${clock(best.time)}` : `wave ${best.wave}` }}, com {{ HEROES[best.cls]?.name }}</p>
      </section>
    </div>

    <div v-else class="grid grid-cols-4 gap-3 px-1 pb-2 pt-1.5 portrait:grid-cols-2">
      <p v-if="fixed" class="cova col-span-full m-0 p-2 text-center">{{ mode === 'diario' ? 'O desafio de hoje' : `O capítulo ${ch.n}` }} acontece em {{ MAPS[pick.map]!.name }}.</p>
      <button v-for="m in shownMaps" :key="m.id" class="papel flex flex-col border-0 p-3 text-left leading-tight" :class="(fixed ? pick.map !== m.id : !a.maps.includes(m.id)) && 'opacity-60 grayscale'" :disabled="fixed || !a.maps.includes(m.id)" :style="{ boxShadow: pick.map === m.id ? '0 0 0 .22rem var(--color-ouro), 0 0 1.2rem color-mix(in srgb, var(--color-ouro) 53%, transparent)' : '' }" :aria-pressed="pick.map === m.id" :data-teste="`mapa-${m.id}`" @click="map = m.id; g.click()">
        <span class="mb-2 block h-3 w-full shrink-0 rounded" :style="{ background: `linear-gradient(90deg, ${m.palette.grassA} 40%, ${m.palette.water} 44% 56%, ${m.palette.leafA} 60%)` }" /><b class="titulo text-[1.08rem]">{{ m.name }}</b><p class="m-0 mt-0.5 text-[.96rem]">{{ m.desc }}</p><p class="m-0 mt-1.5 flex items-start gap-1.5 text-[.92rem] font-bold text-madeira"><GIcon :name="fixed || a.maps.includes(m.id) ? m.land.phase.icon : 'padlock'" size="1.25rem" class="shrink-0" />{{ fixed || a.maps.includes(m.id) ? m.land.rule : `${price('unlockMap', m.id)?.name}: ${price('unlockMap', m.id)?.cost(0)} pontos na árvore de habilidades` }}</p>
      </button>
    </div>

    <template #footer><p v-if="sure" class="m-0 w-full text-center font-bold text-ruim">Você tem uma partida em andamento. Ela será encerrada e os pontos de legado dela serão seus.</p>
      <p v-else class="m-0 flex flex-wrap items-center justify-center gap-x-1.5 text-center leading-tight text-areia" data-teste="resumo"><b class="text-osso">{{ HEROES[pick.cls].name }}</b>em {{ MAPS[pick.map]!.name }},<b class="text-osso">{{ mode === 'campanha' ? ch.name : M.name }}</b><span v-if="diffs.length > 1" class="flex items-center gap-1 font-bold" :style="{ color: D.color }"><GIcon :name="D.icon" size="1.1rem" />{{ D.name }}</span></p>
      <button class="btn btn-verde !min-h-[3.4rem] !px-9 text-[1.3rem]" :disabled="busy" data-teste="comecar" @click="go()"><Roda v-if="busy" />{{ busy ? 'Preparando o reino...' : sure ? 'Encerrar e começar outra' : mode === 'sandbox' ? 'Abrir o campo' : 'Defender o reino' }}</button></template>
  </Janela>
</template>
