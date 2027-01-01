<script setup lang="ts">
import type { EquipSlot, Item } from '~/game/data/equipment'
import type { SpecId } from '~/game/data/specs'
import type { ClassId } from '~/game/data/types'
const p = defineProps<{ cls: ClassId; level: number; equipped: Partial<Record<EquipSlot, Item>>; spec?: SpecId | null; evos?: string[]; art: string }>()
const a = useAccountStore()
const box = ref<HTMLElement | null>(null)
const cv = ref<HTMLCanvasElement | null>(null)
const live = ref(false)
type P = ReturnType<typeof import('~/game/graphics/preview')['createPreview']>
let pv: P | null = null
let make: typeof import('~/game/graphics/UnitRenderer')['heroLook'] | null = null
let ro: ResizeObserver | null = null
let dead = false
const redraw = () => { if (pv && make) pv.look(make(p.cls, p.level, p.equipped, p.spec ?? null, a.settings.hideHelm, p.evos)) }
onMounted(async () => {
  try {
    const [m, u] = await Promise.all([import('~/game/graphics/preview'), import('~/game/graphics/UnitRenderer')])
    if (dead) return
    make = u.heroLook
    pv = m.createPreview(cv.value!)
    ro = new ResizeObserver(([e]) => pv?.size(e!.contentRect.width, e!.contentRect.height))
    ro.observe(box.value!)
    redraw()
    live.value = true
  } catch { /* sem WebGL sobrando, fica o retrato pintado */ }
})
onBeforeUnmount(() => { dead = true; ro?.disconnect(); pv?.dispose(); pv = null })
watch(() => [p.cls, p.level, p.spec, p.evos?.join(), a.settings.hideHelm, JSON.stringify(Object.values(p.equipped).map(i => [i?.uid, i?.rarity]))], redraw)
const zoom = (k: number) => { if (pv) pv.view.zoom = Math.max(0.9, Math.min(2.6, pv.view.zoom * k)) }
/* um dedo gira, dois aproximam */
const on = new Map<number, { x: number; y: number }>()
const gap = () => { const [q, r] = [...on.values()]; return q && r ? Math.hypot(q.x - r.x, q.y - r.y) : 0 }
function down(e: PointerEvent) { on.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.value!.setPointerCapture(e.pointerId) }
function move(e: PointerEvent) {
  const o = on.get(e.pointerId)
  if (!o || !pv) return
  const g0 = gap()
  if (on.size === 1) pv.view.rot += (e.clientX - o.x) * 0.012
  on.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (g0) zoom(gap() / g0)
}
const up = (e: PointerEvent) => on.delete(e.pointerId)
function helm() { a.settings.hideHelm = !a.settings.hideHelm; void a.saveSettings(); emit('helm') }
const emit = defineEmits<{ helm: [] }>()
</script>
<template>
  <div class="relative flex min-h-[19rem] min-w-0 flex-1 flex-col">
    <div ref="box" class="relative min-h-0 flex-1 overflow-hidden" data-teste="previa">
      <img v-if="!live" :src="art" alt="" class="absolute left-1/2 top-1/2 h-[17rem] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain">
      <canvas ref="cv" class="absolute inset-0 size-full cursor-grab touch-none active:cursor-grabbing" role="img" aria-label="Seu herói em 3D. Arraste para girar." @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @wheel.prevent="zoom($event.deltaY < 0 ? 1.12 : 0.89)" />
    </div>
    <div v-if="live" class="flex justify-center gap-2 pt-1">
      <button class="btn btn-peq !min-h-[2.4rem] !px-2.5" aria-label="Afastar" @click="zoom(0.8)">−</button><button class="btn btn-peq !min-h-[2.4rem] !px-2.5" aria-label="Aproximar" @click="zoom(1.25)">+</button>
      <button class="btn btn-peq !min-h-[2.4rem] !px-2" data-teste="elmo" :aria-pressed="a.settings.hideHelm" :aria-label="a.settings.hideHelm ? 'Mostrar capacete' : 'Ocultar capacete'" :title="a.settings.hideHelm ? 'Mostrar capacete' : 'Ocultar capacete'" @click="helm"><GIcon name="visored-helm" size="1.4rem" :class="a.settings.hideHelm && 'opacity-35'" /></button>
    </div>
  </div>
</template>
