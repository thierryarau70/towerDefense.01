<script setup lang="ts">
import { CHAPTERS, DIFFS, MODES, TWISTS } from '~/game/data/modes'
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import { causeText } from '~/game/systems/ModeSystem'
import { poster, sharePoster } from '~/utils/cartaz'
const g = useGameStore()
const a = useAccountStore()
const r = computed(() => g.result!)
const s = computed(() => r.value.sum)
const ch = computed(() => (r.value.chapter ? CHAPTERS[r.value.chapter - 1] : null))
const next = computed(() => (s.value.won && ch.value ? CHAPTERS[ch.value.n] ?? null : null))
const title = computed(() => s.value.won ? (ch.value ? `Capítulo ${ch.value.n} vencido` : 'Vitória') : s.value.cause === 'desistiu' ? 'Partida encerrada' : s.value.cause === 'castelo' ? 'O bastião caiu' : 'O herói tombou')
const left = computed(() => (Object.keys(RES) as (keyof typeof RES)[]).map(k => ({ k, got: s.value.got[k], left: s.value.left[k] })))
const shown = ref(0)
onMounted(() => {
  const all = r.value.points + r.value.reward
  const t0 = performance.now()
  const f = (t: number) => {
    const k = Math.min(1, (t - t0) / 1100)
    shown.value = Math.round(all * (1 - (1 - k) ** 3))
    if (k < 1) requestAnimationFrame(f)
  }
  requestAnimationFrame(f)
})
const legacy = () => g.leave('legado')
const sharing = ref('')
async function share() {
  if (sharing.value === 'Preparando...') return
  sharing.value = 'Preparando...'
  try {
    const b = await poster(r.value, a.account)
    const k = b && await sharePoster(b, `eternal-bastion-wave-${r.value.wave}.png`)
    sharing.value = k === 'baixado' ? 'Imagem salva' : k ? '' : 'Não foi possível criar'
  } catch { sharing.value = 'Não foi possível criar' }
}
</script>
<template>
  <div class="vinheta pointer-events-auto absolute inset-0 grid place-items-center overflow-hidden pb-[max(.8rem,var(--sb))] pl-[max(1rem,var(--sl))] pr-[max(1rem,var(--sr))] pt-[max(1.4rem,var(--st))] [grid-template-rows:minmax(0,1fr)]" role="dialog" aria-label="Fim da partida">
    <section class="placa flex max-h-full w-full max-w-[66rem] animate-[surge_.5s] flex-col self-center p-4 pt-0">
      <header class="-mt-4 flex shrink-0 justify-center"><h2 class="fita text-[1.5rem] leading-tight" :style="s.won ? { background: 'linear-gradient(#4f8f5a,#2c5f43 55%,#1d4430)' } : {}" data-teste="fim-titulo">{{ title }}</h2></header>
      <div class="rolagem min-h-0 flex-1 p-1" data-teste="relatorio">
        <div class="mt-2 text-center">
          <div class="titulo dourado text-[3.1rem] leading-none baixo:text-[2.3rem]">Wave {{ r.wave }}</div>
          <p class="m-0 mt-1 text-[1.05rem]"><b>{{ HEROES[r.cls].name }} nível {{ r.level }}</b>, {{ MAPS[r.map]?.name }}. {{ MODES[r.mode].name }}<template v-if="MODES[r.mode].diffs?.length !== 1"> em {{ DIFFS[r.diff].name }}</template>.</p>
          <p class="m-0 font-bold" :class="s.won ? 'text-[#b8e58c]' : 'text-[#ffb39a]'">{{ causeText[s.cause] }}<span v-if="r.record && r.mode !== 'sandbox'" class="text-[#b8e58c]">. Novo recorde neste modo</span></p>
          <p v-if="r.twists?.length" class="m-0 text-areia">{{ r.twists.map(t => TWISTS.find(q => q.id === t)?.name).join(' e ') }}</p>
        </div>
        <p v-if="s.won && ch" class="papel m-0 mt-3 p-3 text-center text-[1.08rem] italic" data-teste="desfecho">{{ ch.outro }}</p>

        <div class="mt-3 grid gap-3 landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div class="grid content-start gap-3">
            <div v-if="r.mode !== 'sandbox'" class="cova flex items-center justify-center gap-3 p-3"><GIcon name="laurels" size="2.6rem" class="text-ouro" /><div><div class="num text-[2rem] leading-none text-ouro" data-teste="legado">+{{ shown }}</div><div class="leading-tight text-areia">pontos de legado{{ r.reward ? `, ${r.reward} pela vitória no capítulo` : ' para a árvore de habilidades' }}</div></div></div>
            <p v-else class="cova m-0 p-3 text-center text-areia">Campo de testes: nada foi para a conta.</p>
            <div v-for="c in r.crests" :key="c.id" class="cova flex items-center gap-3 p-2"><GIcon :name="c.icon" size="2.2rem" :style="{ color: c.color }" /><div class="leading-tight"><b>Brasão novo: {{ c.name }}</b><div class="text-[.92rem] text-areia">Escolha qual usar no Salão dos Heróis</div></div></div>
            <section v-if="s.tips.length" class="papel p-3" data-teste="conselhos"><h3 class="text-[1.05rem]">{{ s.won ? 'Para ir ainda melhor' : 'Para a próxima' }}</h3><ul class="m-0 mt-1 grid gap-1.5 pl-5 leading-tight"><li v-for="t in s.tips" :key="t">{{ t }}</li></ul></section>
            <section v-if="s.captain" class="papel flex items-center gap-3 p-3"><div class="moldura size-[4.2rem] shrink-0" :class="!s.captain.alive && 'grayscale'"><img :src="`/img/retratos/${s.captain.def}.webp`" alt="" class="size-full object-cover"></div><div class="num leading-tight"><span class="text-[.92rem]">Capitão da partida</span><b class="titulo block text-[1.1rem]">{{ s.captain.name }}</b>{{ s.captain.rank }}, {{ s.captain.waves }} waves, {{ s.captain.kills }} abates{{ s.captain.bosses ? `, ${s.captain.bosses} ${s.captain.bosses === 1 ? 'chefe' : 'chefes'}` : '' }}.<span v-if="!s.captain.alive"> Caiu em combate.</span></div></section>
            <section class="papel num grid grid-cols-2 gap-x-6 gap-y-1 p-3"><span>{{ fmt(r.kills) }} eliminações</span><span>{{ r.bosses }} {{ r.bosses === 1 ? 'chefe' : 'chefes' }}</span><span>{{ clock(r.time) }} de batalha</span><span>Castelo nível {{ s.castleLevel }}</span><span>{{ s.losses }} baixas</span><span>{{ s.rescued }} resgates</span><span>{{ s.deaths }} {{ s.deaths === 1 ? 'queda' : 'quedas' }} do herói</span><span>{{ r.items }} itens</span></section>
            <section v-if="r.achievements.length" class="cova p-2.5"><h3 class="mb-1 text-[1.05rem] text-ouro">Conquistas desta partida</h3><ul class="m-0 list-none p-0"><li v-for="c in r.achievements" :key="c.id" class="flex items-center gap-2.5 border-t border-[#ffffff14] py-1"><GIcon :name="c.icon" size="1.6rem" class="text-ouro" /><span class="flex-1 leading-tight"><b>{{ c.name }}</b><br><small class="text-[.88rem] text-areia">{{ c.desc }}</small></span><b class="num text-ouro">+{{ c.reward }}</b></li></ul></section>
          </div>
          <div class="grid content-start gap-3">
            <section v-if="s.log.length" class="cova p-3"><h3 class="text-[1.05rem] text-ouro">Wave a wave</h3><ReportChart :log="s.log" /></section>
            <section v-if="s.dmg" class="cova p-3"><h3 class="mb-1.5 text-[1.05rem] text-ouro">De onde veio o dano</h3><ShareBars :rows="s.dealt" /><p class="num m-0 mt-2 text-[.95rem] text-areia">{{ fmt(s.dmg) }} no total.<template v-if="s.castle[0]"> Quem mais feriu o castelo: {{ s.castle.map(f => `${f.name} (${Math.round(f.pct * 100)}%)`).join(', ') }}.</template></p></section>
            <section v-if="s.spent.length" class="cova p-3"><h3 class="mb-1.5 text-[1.05rem] text-ouro">Para onde foram os recursos</h3><ShareBars :rows="s.spent" color="#3987e5" /><table class="num mt-2 w-full text-right text-[.95rem]"><thead class="text-areia"><tr><th class="text-left">Recurso</th><th>Ganho</th><th>Sobrou</th></tr></thead><tbody><tr v-for="q in left" :key="q.k" class="border-t border-[#ffffff14]"><td class="text-left"><GIcon :name="RES[q.k].icon" size="1.05rem" class="mr-1.5 inline-block align-[-.15rem]" :style="{ color: RES[q.k].color }" />{{ RES[q.k].name }}</td><td>{{ fmt(q.got) }}</td><td>{{ fmt(q.left) }}</td></tr></tbody></table></section>
          </div>
        </div>
        <p v-if="r.items && r.mode !== 'sandbox'" class="mb-0 mt-2 text-center text-areia">O que você encontrou está no inventário da conta. Semente desta partida: {{ s.seed }}.</p>
      </div>
      <footer class="flex shrink-0 flex-wrap justify-center gap-x-4 gap-y-3 pb-1 pt-4"><button v-if="next" class="btn btn-verde" data-teste="proximo-capitulo" @click="g.start(r.cls, next.map, { mode: 'campanha', chapter: next.n, diff: r.diff })">Capítulo {{ next.n }}</button><button class="btn" :class="!next && 'btn-verde'" data-teste="denovo" @click="g.again()">Jogar de novo</button><button class="btn btn-azul" data-teste="compartilhar" @click="share()"><GIcon name="scroll-unfurled" size="1.3rem" />{{ sharing || 'Imagem da partida' }}</button><button v-if="r.mode !== 'sandbox'" class="btn btn-ouro" @click="legacy()">Gastar legado</button><button class="btn" @click="g.leave()">Menu principal</button></footer>
    </section>
  </div>
</template>
