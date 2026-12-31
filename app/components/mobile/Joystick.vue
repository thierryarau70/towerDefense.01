<script setup lang="ts">
const g = useGameStore()
const a = useAccountStore()
const R = 52
const fixed = computed(() => a.settings.joystick === 'fixo')
const on = ref(false)
const base = ref<HTMLElement>()
const org = reactive({ x: 0, y: 0 })
const k = reactive({ x: 0, y: 0 })
let id = -1
function move(e: PointerEvent) {
  if (e.pointerId !== id) return
  let x = e.clientX - org.x
  let y = e.clientY - org.y
  const l = Math.hypot(x, y)
  if (l > R) {
    if (!fixed.value) {
      // no modo móvel, a base acompanha o polegar quando ele passa do limite
      org.x += (x / l) * (l - R)
      org.y += (y / l) * (l - R)
    }
    x *= R / l
    y *= R / l
  }
  k.x = x
  k.y = y
  const m = Math.hypot(x, y) / R
  const f = m < 0.16 ? 0 : 1
  g.engine?.input.setJoystick((x / R) * f, (-y / R) * f)
}
function down(e: PointerEvent) {
  if (id !== -1) return
  id = e.pointerId
  if (fixed.value) {
    const r = base.value!.getBoundingClientRect()
    org.x = r.left + r.width / 2
    org.y = r.top + r.height / 2
  } else {
    org.x = e.clientX
    org.y = e.clientY
  }
  on.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(id)
  move(e)
}
function up(e: PointerEvent) {
  if (e.pointerId !== id) return
  id = -1
  on.value = false
  k.x = k.y = 0
  g.engine?.input.setJoystick(0, 0)
}
onBeforeUnmount(() => g.engine?.input.setJoystick(0, 0))
</script>
<template>
  <!-- fixo: só a região do próprio joystick responde; móvel: nasce onde o polegar tocar -->
  <div class="pointer-events-auto absolute bottom-0 touch-none" :class="fixed ? 'h-[calc(176px+var(--sb))] w-[190px]' : 'h-[62%] w-[42%]'" data-teste="joystick" @pointerdown.prevent="down" @pointermove="move" @pointerup="up" @pointercancel="up" @lostpointercapture="up">
    <div ref="base" class="pointer-events-none grid size-[116px] place-items-center rounded-full border-2 border-[#e9cf8a88] bg-[radial-gradient(circle,#0b0f0d44,#0b0f0daa)] shadow-[inset_0_0_1rem_#000a]" :class="on && !fixed ? 'fixed' : ['absolute bottom-[calc(1.4rem+var(--sb))]', !on && 'opacity-65']" :style="on && !fixed ? { left: `${org.x - 58}px`, top: `${org.y - 58}px` } : g.engine?.settings.leftHanded ? { right: 'calc(1.4rem + var(--sr))' } : { left: 'calc(1.4rem + var(--sl))' }">
      <div class="size-[52px] rounded-full shadow-[0_.2rem_.5rem_#000a,0_0_0_2px_#6d4a18]" style="background: radial-gradient(circle at 38% 30%, #ffedb8, #cf9f45 48%, #7c5420)" :style="{ transform: `translate(${k.x}px, ${k.y}px)` }" />
    </div>
  </div>
</template>
