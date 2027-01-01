<script setup lang="ts">
import { PADS, type PadId } from '~/game/data/controls'
/** Arrastar cada controle de toque para onde o polegar alcança. */
const g = useGameStore()
const a = useAccountStore()
const s = a.settings
const { px, key } = usePads()
const box = ref<HTMLElement>()
const ICON: Record<PadId, string> = { joystick: 'person', acoes: 'broadsword', tropas: 'rally-the-troops', construir: 'hammer-nails' }
const ids = computed(() => (Object.keys(PADS) as PadId[]).filter(k => k !== 'joystick' || s.joystick === 'fixo'))
const size = (k: PadId) => (k === 'acoes' ? [px(232), px(232)] : k === 'joystick' ? [px(150), px(150)] : ['7.8rem', '4rem'])
/** lugar de fábrica, só para mostrar de onde se parte */
const home = (k: PadId): [number, number] => {
  const p = g.ui.portrait
  const q: [number, number] = { joystick: [0.14, 0.8], acoes: p ? [0.72, 0.84] : [0.87, 0.7], tropas: p ? [0.16, 0.72] : [0.32, 0.92], construir: p ? [0.88, 0.34] : [0.66, 0.92] }[k] as [number, number]
  return s.leftHanded && !(p && k === 'construir') ? [1 - q[0], q[1]] : q
}
const at = (k: PadId) => s.padPos[key(k)] ?? home(k)
let held: { k: PadId; dx: number; dy: number; id: number } | null = null
function down(k: PadId, e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  held = { k, id: e.pointerId, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (!held || held.id !== e.pointerId) return
  const b = box.value!.getBoundingClientRect()
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const hw = r.width / 2 / b.width
  const hh = r.height / 2 / b.height
  const fit = (v: number, h: number) => Math.round(Math.min(1 - h, Math.max(h, v)) * 1000) / 1000
  s.padPos = { ...s.padPos, [key(held.k)]: [fit((e.clientX - held.dx - b.left) / b.width, hw), fit((e.clientY - held.dy - b.top) / b.height, hh)] }
}
const up = () => { held = null }
function reset() { s.padPos = {}; s.padSize = 1; s.padAlpha = 1 }
function done() { g.padEdit = false; g.applySettings() }
</script>
<template>
  <div ref="box" class="absolute inset-0 z-40 touch-none bg-[#0a0f0ce6]" role="dialog" aria-label="Posição dos controles" data-teste="editor-controles">
    <div v-for="k in ids" :key="k" class="absolute grid -translate-x-1/2 -translate-y-1/2 cursor-move touch-none place-items-center border-2 border-dashed border-ouro bg-[color-mix(in_srgb,var(--color-ouro)_13%,transparent)]" :class="k === 'joystick' ? 'rounded-full' : 'rounded-xl'" :style="{ left: `${at(k)[0] * 100}%`, top: `${at(k)[1] * 100}%`, width: size(k)[0], height: size(k)[1], opacity: 0.4 + s.padAlpha * 0.6 }" :data-teste="`mover-${k}`" @pointerdown.prevent="down(k, $event)" @pointermove="move" @pointerup="up" @pointercancel="up">
      <span class="pointer-events-none flex flex-col items-center text-center text-[.9rem] font-extrabold leading-tight"><GIcon :name="ICON[k]" size="1.7rem" />{{ PADS[k] }}</span>
    </div>
    <div class="placa absolute left-1/2 top-[max(1rem,var(--st))] flex w-[min(34rem,92vw)] -translate-x-1/2 flex-col gap-1 p-3">
      <b class="text-center">Arraste cada controle para o lugar que preferir{{ s.joystick === 'movel' ? '. O analógico móvel nasce onde você tocar.' : '' }}</b>
      <label class="flex items-center gap-3"><span class="w-[7rem] font-bold">Tamanho</span><input v-model.number="s.padSize" type="range" min="0.8" max="1.3" step="0.05" class="h-8 flex-1 accent-ouro"><b class="num w-12 text-right">{{ Math.round(s.padSize * 100) }}%</b></label>
      <label class="flex items-center gap-3"><span class="w-[7rem] font-bold">Opacidade</span><input v-model.number="s.padAlpha" type="range" min="0.35" max="1" step="0.05" class="h-8 flex-1 accent-ouro"><b class="num w-12 text-right">{{ Math.round(s.padAlpha * 100) }}%</b></label>
      <div class="mt-1 flex justify-center gap-4"><button class="btn btn-peq" @click="reset()">Voltar ao original</button><button class="btn btn-peq btn-verde" data-teste="salvar-controles" @click="done()">Salvar</button></div>
    </div>
  </div>
</template>
