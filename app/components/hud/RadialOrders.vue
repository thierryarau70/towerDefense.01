<script setup lang="ts">
import { COMMANDS } from '~/game/systems/FormationSystem'
/** Menu circular com as sete ordens: abre no polegar ou no centro, e a direção escolhe. */
const p = defineProps<{ x: number; y: number; id: number }>()
const g = useGameStore()
const R = computed(() => Math.min(150, innerHeight * 0.3, innerWidth * 0.34))
const c = computed(() => ({ x: Math.min(innerWidth - R.value - 40, Math.max(R.value + 40, p.x)), y: Math.min(innerHeight - R.value - 40, Math.max(R.value + 40, p.y)) }))
const on = ref(-1)
const at = (i: number) => ((i / COMMANDS.length) * 2 - 0.5) * Math.PI
function move(x: number, y: number) {
  // a direção conta a partir de onde o dedo começou, não do centro desenhado
  const dx = x - p.x
  const dy = y - p.y
  if (Math.hypot(dx, dy) < 26) { on.value = -1; return }
  const k = (Math.atan2(dy, dx) / Math.PI / 2 + 1.25) % 1
  on.value = Math.round(k * COMMANDS.length) % COMMANDS.length
}
// o outro polegar pode estar no analógico: só vale o dedo que abriu o menu
const mine = (e: PointerEvent) => p.id === -1 || e.pointerId === p.id
const pm = (e: PointerEvent) => { if (mine(e)) move(e.clientX, e.clientY) }
const pu = (e: PointerEvent) => { if (mine(e)) end() }
const t0 = performance.now()
function end() {
  const q = COMMANDS[on.value]
  if (q) { g.engine?.command(q.id); g.click() }
  else if (p.id !== -1 && performance.now() - t0 < 300) g.radialTap++
  g.radial = null
}
onMounted(() => { window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu) })
onBeforeUnmount(() => { window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu) })
watch(() => g.radialEnd, end)
</script>
<template>
  <div class="pointer-events-none absolute inset-0 z-30 bg-[#05080744]" role="menu" aria-label="Ordens do exército" data-teste="radial">
    <div class="absolute" :style="{ left: `${c.x}px`, top: `${c.y}px` }">
      <span class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-[color-mix(in_srgb,var(--color-ouro)_33%,transparent)] bg-[radial-gradient(circle,#0e0918cc_30%,#0e091866)]" :style="{ width: `${R * 2.5}px`, height: `${R * 2.5}px` }" />
      <div v-for="(q, i) in COMMANDS" :key="q.id" class="absolute -translate-x-1/2 -translate-y-1/2" :style="{ left: `${Math.cos(at(i)) * R}px`, top: `${Math.sin(at(i)) * R}px` }" role="menuitem">
        <span class="selo quadrado transition-transform duration-75" :class="on === i && 'ligado scale-125'" :style="{ '--d': '3.5rem', '--k': on === i ? '#a8741f' : g.hud?.command === q.id ? 'var(--color-mana)' : 'var(--color-ferro-claro)' }" :data-teste="`radial-${q.id}`"><GIcon :name="q.icon" size="64%" /></span>
      </div>
      <div class="absolute w-[9rem] -translate-x-1/2 -translate-y-1/2 text-center"><b class="titulo dourado block text-[1.1rem] leading-tight">{{ COMMANDS[on]?.name ?? 'Ordens' }}</b><span class="text-[.85rem] leading-tight">{{ COMMANDS[on] ? 'Solte para mandar' : 'Arraste para escolher' }}</span></div>
    </div>
  </div>
</template>
