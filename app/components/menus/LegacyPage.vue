<script setup lang="ts">
import { HEROES } from '~/game/data/heroes'
import { BRANCHES, LEGACY_MAP } from '~/game/data/legacy'
import { FIRST, layout, type TreeNode } from '~/utils/arvore'
const g = useGameStore()
const a = useAccountStore()
const T = layout()
const S = T.size
const color = Object.fromEntries(BRANCHES.map(b => [b.id, b]))
const has = (id: string) => a.account.legacy[id] ?? 0
const total = T.nodes.reduce((t, q) => t + q.n.max, 0)
const mine = computed(() => T.nodes.reduce((t, q) => t + Math.min(q.n.max, has(q.n.id)), 0))
const done = (b: string) => { const l = T.nodes.filter(q => q.n.branch === b); return `${l.filter(q => has(q.n.id)).length}/${l.length}` }

/* janela sobre o desenho: centro e ampliação */
const box = ref<HTMLElement | null>(null)
const dim = reactive({ w: 0, h: 0 })
const v = reactive({ x: 0, y: 0, k: 0.6 })
const glide = ref(false)
const fit = () => Math.min(dim.w, dim.h) / (S * 2)
const low = () => Math.min(0.45, fit())
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
function go(x: number, y: number, k: number, soft = true) {
  glide.value = soft
  v.k = clamp(k, low(), 1.6)
  v.x = clamp(x, -S, S)
  v.y = clamp(y, -S, S)
}
const all = () => go(0, 0, fit())
const branch = (i: number) => { const t = T.titles[i]!; const k = clamp(Math.min(dim.w / 640, dim.h / 760), 0.5, 0.9)
  // em tela baixa o galho inteiro não cabe: o começo dele fica sempre à vista
  const r = Math.min(t.mid, FIRST - 60 + (Math.min(dim.w, dim.h) / 2 / k))
  go(t.dx * r, t.dy * r, k)
}
let ro: ResizeObserver | null = null
onMounted(() => {
  ro = new ResizeObserver(([e]) => {
    const first = !dim.w
    dim.w = e!.contentRect.width
    dim.h = e!.contentRect.height
    if (first) go(0, 0, clamp(Math.min(dim.w, dim.h) / 900, 0.45, 0.85), false)
  })
  ro.observe(box.value!)
})
onBeforeUnmount(() => ro?.disconnect())
/** amplia mantendo o ponto sob o dedo ou o cursor */
function zoom(f: number, px = dim.w / 2, py = dim.h / 2, soft = true) {
  const k = clamp(v.k * f, low(), 1.6)
  const dx = px - dim.w / 2
  const dy = py - dim.h / 2
  go(v.x + dx / v.k - dx / k, v.y + dy / v.k - dy / k, k, soft)
}
const on = new Map<number, { x: number; y: number }>()
let moved = 0
const at = (e: { clientX: number; clientY: number }) => { const r = box.value!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
/** nó em que o toque começou: se a tela engasgar e ele sair de baixo do dedo, o toque ainda vale para ele */
let held: string | null = null
function down(e: PointerEvent) {
  if (!on.size) moved = 0
  held = (e.target as HTMLElement).closest<HTMLElement>('[data-no]')?.dataset.no ?? null
  on.set(e.pointerId, at(e))
}
function move(e: PointerEvent) {
  const o = on.get(e.pointerId)
  if (!o) return
  const n = at(e)
  const other = [...on.entries()].find(([id]) => id !== e.pointerId)?.[1]
  moved += Math.hypot(n.x - o.x, n.y - o.y)
  // só vira arrasto depois de alguns pixels, para o toque num nó continuar sendo toque
  if (moved > 6 && !box.value!.hasPointerCapture(e.pointerId)) box.value!.setPointerCapture(e.pointerId)
  const k = on.size > 1 ? 0.5 : 1
  go(v.x - ((n.x - o.x) * k) / v.k, v.y - ((n.y - o.y) * k) / v.k, v.k, false)
  if (other) zoom(Math.hypot(n.x - other.x, n.y - other.y) / Math.max(1, Math.hypot(o.x - other.x, o.y - other.y)), (n.x + other.x) / 2, (n.y + other.y) / 2, false)
  on.set(e.pointerId, n)
}
const up = (e: PointerEvent) => {
  if (on.delete(e.pointerId) && e.type === 'pointerup' && held && moved <= 6) sel.value = held
  held = null
}
function wheel(e: WheelEvent) { const q = at(e); zoom(e.deltaY < 0 ? 1.15 : 0.87, q.x, q.y, false) }

const sel = ref<string | null>(null)
const cur = computed(() => sel.value ? T.at[sel.value]! : null)
function pick(q: TreeNode) { if (moved <= 6) sel.value = q.n.id }
/** pelo teclado, o nó com foco vem para o meio */
function focus(q: TreeNode, e: FocusEvent) {
  const b = box.value!
  b.scrollTop = b.scrollLeft = 0
  if ((e.target as HTMLElement).matches(':focus-visible')) go(q.x, q.y, Math.max(v.k, 0.6))
}
const noScroll = () => { box.value!.scrollTop = box.value!.scrollLeft = 0 }
const STATE = { max: 'Completa', bloqueado: '', caro: 'Faltam pontos de legado', ok: '' } as const
function buy(id: string) {
  if (a.buyLegacy(id)) {
    g.engine?.audio.unlock()
    g.engine?.audio.play('nivel')
  } else g.engine?.audio.play('erro')
}
const sector = (i: number) => { const t = T.titles[i]!; const r = S - 30; const p = (q: number) => `${Math.cos(q) * r} ${Math.sin(q) * r}`; return `M0 0L${p(t.a0)}A${r} ${r} 0 0 1 ${p(t.a1)}Z` }
</script>
<template>
  <Janela title="Árvore de habilidades" huge @close="g.page = null">
    <template #top>
      <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 pb-2"><span class="num flex items-center gap-2 text-[1.2rem] text-ouro" data-teste="pontos"><GIcon name="laurels" />{{ fmt(a.account.points) }} pontos de legado</span><span class="num text-areia">{{ mine }} de {{ total }} níveis</span></div>
      <div class="rolagem flex shrink-0 gap-2 overflow-x-auto px-1 pb-2"><button class="btn btn-peq shrink-0" @click="all">Ver tudo</button><button v-for="(b, i) in BRANCHES" :key="b.id" class="btn btn-peq shrink-0" :data-teste="`galho-${b.id}`" @click="branch(i)"><GIcon :name="b.icon" size="1.1rem" :style="{ color: `color-mix(in srgb, ${b.color}, #fff 45%)` }" />{{ b.name }}<small class="num opacity-75">{{ done(b.id) }}</small></button></div>
    </template>
    <div class="flex h-full min-h-0 flex-col gap-2 landscape:flex-row">
      <div ref="box" class="cova relative min-h-0 flex-1 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing" data-teste="arvore" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @wheel.prevent="wheel" @scroll="noScroll">
        <div class="absolute left-1/2 top-1/2 size-0" :class="glide && 'transition-transform duration-300'" :style="{ transform: `scale(${v.k}) translate(${-v.x}px, ${-v.y}px)`, transformOrigin: '0 0' }">
          <svg :viewBox="`${-S} ${-S} ${S * 2} ${S * 2}`" :width="S * 2" :height="S * 2" class="pointer-events-none absolute max-w-none" :style="{ left: `${-S}px`, top: `${-S}px` }" aria-hidden="true">
            <path v-for="(t, i) in T.titles" :key="t.b.id" :d="sector(i)" :fill="t.b.color" fill-opacity=".1" stroke="#c79a45" stroke-opacity=".25" stroke-width="2" />
            <line v-for="t in T.titles" :key="t.b.id" x1="0" y1="0" :x2="t.x" :y2="t.y" :stroke="t.b.color" stroke-width="5" stroke-opacity=".7" />
            <line v-for="l in T.links.filter(q => q.near)" :key="l.b.n.id" :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y" :stroke="has(l.b.n.id) ? l.b.color : has(l.a.n.id) ? '#c79a45' : '#54463a'" :stroke-width="has(l.b.n.id) ? 9 : 5" stroke-linecap="round" />
            <text v-for="t in T.titles" :key="t.b.id" :x="t.dx * (S - 78)" :y="t.dy * (S - 78) + 14" text-anchor="middle" font-size="46" font-weight="700" :fill="t.b.color" class="titulo">{{ t.b.name }}</text>
          </svg>
          <div class="absolute grid size-[8.5rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[radial-gradient(circle_at_40%_30%,#5d4a78,#1a120a_80%)] text-ouro shadow-[0_0_0_.25rem_#c79a45,0_0_2rem_#000]"><GIcon name="laurels" size="60%" /></div>
          <div v-for="t in T.titles" :key="t.b.id" class="titulo pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[#150e22f0] px-2 text-[1.15rem] font-bold" :style="{ left: `${t.x}px`, top: `${t.y}px`, color: `color-mix(in srgb, ${t.b.color}, #fff 50%)`, boxShadow: `0 0 0 .1rem ${t.b.color}` }">{{ t.b.name }}</div>
          <button v-for="q in T.nodes" :key="q.n.id" class="absolute flex w-[7rem] flex-col items-center border-0 bg-transparent p-0 text-center" :style="{ left: `${q.x - 56}px`, top: `${q.y - 32}px` }" :aria-label="`${q.n.name}, nível ${has(q.n.id)} de ${q.n.max}`" :aria-pressed="sel === q.n.id" :data-teste="`legado-${q.n.id}`" :data-no="q.n.id" @click="pick(q)" @focus="focus(q, $event)">
            <span class="relative grid size-[4rem] place-items-center rounded-full text-osso" :class="a.legacyState(q.n.id) === 'bloqueado' && 'opacity-55 grayscale'" :style="{ background: `radial-gradient(circle at 40% 30%, ${q.color}, #1a120a ${has(q.n.id) ? 95 : 70}%)`, boxShadow: sel === q.n.id ? '0 0 0 .3rem #fff' : a.legacyState(q.n.id) === 'max' ? '0 0 0 .25rem #ffd870, 0 0 1rem #ffd870' : a.legacyState(q.n.id) === 'ok' ? `0 0 0 .2rem #fff, 0 0 1rem ${q.color}` : '0 0 0 .15rem var(--color-ouro-velho)' }"><GIcon :name="q.n.icon" size="62%" /><span class="num absolute -bottom-1.5 rounded bg-[#150e22] px-1.5 text-[.8rem] leading-tight text-ouro-claro">{{ has(q.n.id) }}/{{ q.n.max }}</span></span>
            <span v-show="v.k > 0.48" class="mt-2 max-w-[6rem] text-[.8rem] leading-[1.05] text-osso [text-shadow:0_0_.3rem_#000,0_0_.2rem_#000]">{{ q.n.name }}</span>
          </button>
        </div>
        <div class="absolute bottom-2 left-2 flex gap-2" @pointerdown.stop><button class="btn btn-peq !px-3" aria-label="Afastar" @click="zoom(0.75)">−</button><button class="btn btn-peq !px-3" aria-label="Aproximar" @click="zoom(1.33)">+</button></div>
      </div>
      <aside class="papel flex shrink-0 flex-col gap-2 overflow-y-auto p-3 leading-snug landscape:w-[18rem] portrait:min-h-[11rem]" aria-live="polite" data-teste="detalhe">
        <template v-if="cur">
          <div class="flex items-center gap-3"><span class="grid size-[3.4rem] shrink-0 place-items-center rounded-full text-osso" :style="{ background: `radial-gradient(circle at 40% 30%, ${cur.color}, #1a120a 85%)`, boxShadow: '0 0 0 .15rem var(--color-ouro-velho)' }"><GIcon :name="cur.n.icon" size="64%" /></span><div class="flex-1"><b class="titulo text-[1.15rem] leading-tight">{{ cur.n.name }}</b><br><span class="num">{{ color[cur.n.branch]!.name }}, nível {{ has(cur.n.id) }} de {{ cur.n.max }}</span></div></div>
          <p class="m-0 text-[1.02rem]">{{ cur.n.desc }}<template v-if="cur.n.max > 1"> por nível</template>.</p>
          <p v-if="color[cur.n.branch]!.cls" class="m-0 font-bold">Vale só para {{ HEROES[color[cur.n.branch]!.cls!].name }}.</p>
          <p v-if="a.legacyState(cur.n.id) === 'bloqueado'" class="m-0 font-bold">Requer {{ LEGACY_MAP[cur.n.needs!]!.name }}<template v-if="LEGACY_MAP[cur.n.needs!]!.branch !== cur.n.branch"> ({{ color[LEGACY_MAP[cur.n.needs!]!.branch]!.name }})</template>. <button class="border-0 bg-transparent p-0 font-bold underline" @click="sel = cur!.n.needs!; go(T.at[sel]!.x, T.at[sel]!.y, Math.max(v.k, 0.6))">Mostrar</button></p>
          <p v-else-if="STATE[a.legacyState(cur.n.id)]" class="m-0 font-bold">{{ STATE[a.legacyState(cur.n.id)] }}</p>
          <button v-if="a.legacyState(cur.n.id) !== 'max'" class="btn btn-ouro mt-auto shrink-0" :disabled="a.legacyState(cur.n.id) !== 'ok'" data-teste="aprender" @click="buy(cur.n.id)">{{ has(cur.n.id) ? 'Melhorar' : 'Aprender' }} por <GIcon name="laurels" size="1.1em" /><span class="num">{{ fmt(a.legacyCost(cur.n.id)) }}</span></button>
        </template>
        <p v-else class="m-auto max-w-[22rem] text-center">Arraste para andar pela árvore, aproxime com a roda do mouse ou dois dedos e toque numa habilidade para ver o que ela faz. Os pontos de legado vêm das suas partidas e valem para todas as próximas.</p>
      </aside>
    </div>
  </Janela>
</template>
