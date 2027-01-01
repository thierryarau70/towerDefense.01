<script setup lang="ts">
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import { CHAPTERS, DIFFS, MODES, RULES_VERSION, type DiffId, type ModeId } from '~/game/data/modes'
import type { BoardRow } from '~/stores/rank'
import { better, diffOf, modeOf } from '~/game/core/records'
const g = useGameStore()
const a = useAccountStore()
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
const all = a.account.ranking
/** abre no modo da última partida */
const mode = ref<ModeId>(all.length ? modeOf(all.reduce((x, y) => (y.at > x.at ? y : x))) : 'sobrevivencia')
const diff = ref<DiffId | ''>('')
const ver = ref<number | 0>(0)
const map = ref('')
const old = all.some(r => (r.ver ?? 1) !== RULES_VERSION)
const rows = computed(() => all.filter(r => modeOf(r) === mode.value && (!diff.value || diffOf(r) === diff.value) && (!ver.value || (r.ver ?? 1) === ver.value) && (!map.value || r.map === map.value)).sort((x, y) => (mode.value === 'campanha' ? (y.chapter ?? 0) - (x.chapter ?? 0) : 0) || better(x, y)))
/* placar online: só existe com o servidor atualizado */
const k = useRankStore()
const c = useCloudStore()
const where = ref<'aqui' | 'online' | 'offline'>('aqui')
const period = ref('semana')
const hero = ref('')
const seed = ref('')
const net = shallowRef<BoardRow[]>([])
const msg = ref('')
const busy = ref(false)
let ask = 0
async function read() {
  if (where.value === 'aqui') return
  const id = ++ask
  busy.value = true
  const n = parseInt(seed.value)
  const r = await k.board({ modo: mode.value, dif: diff.value || 'veterano', periodo: period.value, heroi: hero.value, mapa: map.value, ...(n >= 0 ? { semente: n } : {}), offline: where.value === 'offline' })
  if (id !== ask) return
  busy.value = false
  net.value = r.rows
  msg.value = r.erro ?? (r.rows.length ? '' : 'Ninguém pontuou com estes filtros ainda.')
}
watch([where, period, hero, mode, diff, map], read)
async function show(e: Event) {
  const el = e.target as HTMLInputElement
  const err = await k.toggle(el.checked)
  el.checked = k.on
  msg.value = err ?? ''
  void k.flush().then(read)
}
const used = computed(() => Object.values(MODES).filter(m => where.value !== 'aqui' ? m.id !== 'sandbox' : m.id === 'sobrevivencia' || all.some(r => modeOf(r) === m.id)))
</script>
<template>
  <Janela title="Ranking" @close="g.page = null">
    <template #top>
      <nav v-if="k.ready" class="mb-2 flex shrink-0 gap-1.5 px-1" role="tablist" aria-label="Qual placar"><button v-for="t in ([['aqui', 'Neste aparelho'], ['online', 'Online'], ['offline', 'Sem confirmação']] as const)" :key="t[0]" role="tab" class="aba flex-1 !rounded-lg" :class="where === t[0] && 'ligado'" :aria-selected="where === t[0]" :data-teste="`placar-${t[0]}`" @click="where = t[0]">{{ t[1] }}</button></nav>
      <div class="mb-2 grid grid-cols-4 gap-2 px-1 portrait:grid-cols-2" role="group" aria-label="Filtros">
        <select v-model="mode" class="campo w-full" aria-label="Modo" data-teste="filtro-modo"><option v-for="m in used" :key="m.id" :value="m.id">{{ m.name }}</option></select>
        <select v-model="diff" class="campo w-full" aria-label="Dificuldade" data-teste="filtro-dif"><option value="">{{ where === 'aqui' ? 'Toda dificuldade' : 'Dificuldade' }}</option><option v-for="d in DIFFS" :key="d.id" :value="d.id">{{ d.name }}</option></select>
        <select v-model="map" class="campo w-full" aria-label="Mapa"><option value="">Todo mapa</option><option v-for="m in MAPS" :key="m.id" :value="m.id">{{ m.name }}</option></select>
        <template v-if="where !== 'aqui'"><select v-model="period" class="campo w-full" aria-label="Período"><option value="dia">Últimas 24 h</option><option value="semana">7 dias</option><option value="mes">30 dias</option><option value="">Desde sempre</option></select><select v-model="hero" class="campo w-full" aria-label="Herói"><option value="">Todo herói</option><option v-for="h in HEROES" :key="h.id" :value="h.id">{{ h.name }}</option></select><input v-model="seed" class="campo w-full" inputmode="numeric" placeholder="Semente" aria-label="Semente" @change="read()"></template>
        <select v-else-if="old" v-model.number="ver" class="campo w-full" aria-label="Versão das regras"><option :value="0">Toda versão</option><option :value="RULES_VERSION">Regras atuais</option><option :value="2">Regras da 2.0</option><option :value="1">Regras da 1.0</option></select>
      </div>
    </template>
    <template v-if="where === 'aqui'">
    <p class="m-0 mb-2 text-center text-areia">As suas melhores defesas neste aparelho.</p>
    <p v-if="!rows.length" class="papel m-0 p-6 text-center text-[1.1rem]">{{ all.length ? 'Nenhuma defesa com estes filtros.' : 'Nenhuma defesa registrada ainda. Jogue a primeira partida para entrar na lista.' }}</p>
    <ol class="m-0 list-none p-0"><li v-for="(r, i) in rows" :key="r.at" class="papel mb-2 flex items-center gap-3 p-2"><b class="titulo w-9 text-center text-[1.4rem]" :class="i === 0 && 'text-[#9a6a10]'">{{ i + 1 }}</b><div class="moldura size-12 shrink-0"><img :src="`/img/retratos/heroi-${r.cls}.webp`" alt="" class="size-full object-cover"></div><div class="min-w-0 flex-1 leading-tight"><b class="titulo text-[1.1rem]">{{ r.won && MODES[modeOf(r)].rank === 'time' ? `Vitória em ${clock(r.time)}` : `Wave ${r.wave}` }}</b><div class="text-[.95rem]">{{ r.chapter ? `${CHAPTERS[r.chapter - 1]?.name}, ` : '' }}{{ HEROES[r.cls]?.name }} nível {{ r.level }}, {{ MAPS[r.map]?.name }}</div><div class="flex items-center gap-1 text-[.9rem] font-bold"><GIcon :name="DIFFS[diffOf(r)].icon" size="1rem" />{{ DIFFS[diffOf(r)].name }}<span v-if="(r.ver ?? 1) < RULES_VERSION" class="font-normal">, regras da {{ r.ver ?? 1 }}.0</span></div></div><div class="num text-right text-[.92rem] leading-tight">{{ fmt(r.kills) }} eliminações<br>{{ clock(r.time) }}, {{ day.format(r.at) }}</div></li></ol>
    </template>
    <template v-else>
      <label v-if="c.meta?.token" class="cova mb-2 flex min-h-[2.8rem] items-center gap-2.5 px-3 py-1.5"><input type="checkbox" class="size-5 shrink-0 accent-ouro" :checked="k.on" data-teste="aparecer" @change="show"><span class="leading-tight">Mostrar minhas partidas com o apelido <b>{{ c.meta.nick }}</b>. Desligar apaga o que já foi enviado.</span></label>
      <p v-else class="cova m-0 mb-2 p-2 text-center">Para entrar no placar, <button class="border-0 bg-transparent underline" @click="g.page = 'conta'">use uma conta</button>.</p>
      <p v-if="where === 'offline'" class="m-0 mb-2 text-center text-areia">Partidas começadas sem internet: o servidor não viu o começo delas.</p>
      <p v-if="msg" class="papel m-0 p-5 text-center" role="status">{{ msg }}</p>
      <ol class="m-0 list-none p-0" :class="busy && 'opacity-60'" data-teste="placar-lista"><li v-for="(r, i) in net" :key="r.nick" class="papel mb-2 flex items-center gap-3 p-2"><b class="titulo w-9 text-center text-[1.4rem]">{{ i + 1 }}</b><div class="moldura size-12 shrink-0"><img :src="`/img/retratos/heroi-${r.hero}.webp`" alt="" class="size-full object-cover"></div><div class="min-w-0 flex-1 leading-tight"><b class="titulo block truncate text-[1.05rem]">{{ r.nick }}</b><div class="text-[.95rem]">{{ HEROES[r.hero]?.name }} nível {{ r.level }}, {{ MAPS[r.map]?.name }}</div></div><div class="num text-right leading-tight"><b>{{ r.won ? `Vitória em ${clock(r.secs)}` : `Wave ${r.wave}` }}</b><div class="text-[.9rem]">{{ fmt(r.kills) }} abates, semente {{ r.seed }}</div></div></li></ol>
    </template>
  </Janela>
</template>
