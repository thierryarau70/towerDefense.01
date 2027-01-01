<script setup lang="ts">
import type { WaveLog } from '~/game/systems/ReportSystem'
/** Dois gráficos na mesma linha do tempo, cada um com a sua escala: vida do castelo e dano por wave. */
const p = defineProps<{ log: WaveLog[] }>()
const W = 600
const H = 84
const X0 = 46
const rows = computed(() => p.log.map((l, i) => ({ n: l[0], castle: l[3], losses: l[4] - (p.log[i - 1]?.[4] ?? 0), army: l[5], kills: l[2] - (p.log[i - 1]?.[2] ?? 0), dmg: Math.max(0, l[6] - (p.log[i - 1]?.[6] ?? 0)) })))
const step = computed(() => (W - X0 - 8) / rows.value.length)
const x = (i: number) => X0 + (i + 0.5) * step.value
const top = computed(() => { const m = Math.max(1, ...rows.value.map(r => r.dmg)); const k = 10 ** Math.floor(Math.log10(m)); return [1, 2, 2.5, 5, 10].find(q => q * k >= m)! * k })
const line = computed(() => rows.value.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${(H - r.castle / 100 * (H - 8)).toFixed(1)}`).join(''))
const bw = computed(() => Math.max(1, Math.min(24, step.value - 2)))
const bar = (i: number, v: number) => { const h = v / top.value * (H - 8); const r = Math.min(4, h, bw.value / 2); const l = x(i) - bw.value / 2; return `M${l} ${H}V${H - h + r}q0 ${-r} ${r} ${-r}h${bw.value - r * 2}q${r} 0 ${r} ${r}V${H}z` }
const marks = computed(() => { const n = rows.value.length; const k = Math.max(1, Math.ceil(n / 8)); return rows.value.map((r, i) => ({ i, n: r.n })).filter(q => q.i % k === 0 && (q.i === 0 || n - 1 - q.i >= k * 0.6 || q.i === n - 1)) })
const at = ref(-1)
const cur = computed(() => rows.value[at.value])
function move(e: PointerEvent) {
  const b = (e.currentTarget as SVGElement).getBoundingClientRect()
  at.value = Math.max(0, Math.min(rows.value.length - 1, Math.floor(((e.clientX - b.left) / b.width * W - X0) / step.value)))
}
const key = (d: number) => { at.value = Math.max(0, Math.min(rows.value.length - 1, (at.value < 0 ? (d > 0 ? -1 : rows.value.length) : at.value) + d)) }
const table = ref(false)
</script>
<template>
  <figure class="m-0">
    <p class="num m-0 min-h-[1.5rem] text-[.95rem] leading-tight" aria-live="polite">
      <template v-if="cur"><b class="text-ouro">Wave {{ cur.n }}</b> castelo {{ cur.castle }}%, {{ fmt(cur.dmg) }} de dano, {{ cur.kills }} abates, {{ cur.army }} soldados{{ cur.losses ? `, ${cur.losses} baixas` : '' }}</template>
      <span v-else class="text-areia">Passe ou toque no gráfico para ver cada wave.</span>
    </p>
    <div tabindex="0" role="group" aria-label="Linha do tempo por wave. Use as setas para percorrer." class="rounded" @keydown.left.prevent="key(-1)" @keydown.right.prevent="key(1)" @blur="at = -1">
      <template v-for="k in 2" :key="k">
        <div class="mt-1 text-[.9rem] font-bold text-areia">{{ k === 1 ? 'Vida do castelo ao fim de cada wave' : 'Dano causado em cada wave' }}</div>
        <svg :viewBox="`0 0 ${W} ${H + (k === 2 ? 20 : 4)}`" class="block w-full touch-pan-y" aria-hidden="true" @pointermove="move" @pointerdown="move" @pointerleave="at = -1">
          <g stroke="#ffffff1f" stroke-width="1"><path :d="`M${X0} ${H}H${W - 8}M${X0} ${(H + 8) / 2}H${W - 8}M${X0} 8H${W - 8}`" /></g>
          <g class="num" fill="var(--color-areia)" font-size="13" text-anchor="end"><text :x="X0 - 6" y="13">{{ k === 1 ? '100%' : fmt(top) }}</text><text :x="X0 - 6" :y="H">0</text></g>
          <path v-if="at >= 0" :d="`M${x(at)} 4V${H}`" stroke="var(--color-osso)" stroke-width="1" />
          <template v-if="k === 1"><path :d="`${line}L${x(rows.length - 1)} ${H}L${x(0)} ${H}z`" fill="#3987e5" opacity=".14" /><path :d="line" fill="none" stroke="#3987e5" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" /><circle v-if="cur || rows.length === 1" :cx="x(Math.max(0, at))" :cy="H - (cur ?? rows[0]!).castle / 100 * (H - 8)" r="4.5" fill="#3987e5" stroke="var(--color-carvao)" stroke-width="2" /></template>
          <template v-else><path v-for="(r, i) in rows" :key="r.n" :d="bar(i, r.dmg)" fill="#d95926" :opacity="at < 0 || at === i ? 1 : .6" /><g class="num" fill="var(--color-areia)" font-size="13" text-anchor="middle"><text v-for="m in marks" :key="m.n" :x="x(m.i)" :y="H + 16">{{ m.n }}</text></g></template>
        </svg>
      </template>
    </div>
    <button class="min-h-[2.4rem] border-0 bg-transparent p-0 text-[.95rem] underline" :aria-expanded="table" @click="table = !table">{{ table ? 'Esconder a tabela' : 'Ver em tabela' }}</button>
    <div v-if="table" class="rolagem max-h-[14rem]"><table class="num w-full text-right text-[.92rem]"><thead class="text-areia"><tr><th class="text-left">Wave</th><th>Castelo</th><th>Dano</th><th>Abates</th><th>Exército</th><th>Baixas</th></tr></thead><tbody><tr v-for="r in rows" :key="r.n" class="border-t border-[#ffffff14]"><td class="text-left">{{ r.n }}</td><td>{{ r.castle }}%</td><td>{{ fmt(r.dmg) }}</td><td>{{ r.kills }}</td><td>{{ r.army }}</td><td>{{ r.losses }}</td></tr></tbody></table></div>
  </figure>
</template>
