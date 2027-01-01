<script setup lang="ts">
const g = useGameStore()
const a = useAccountStore()
const { px, pos, place } = usePads()
const R = computed(() => 52 * a.settings.padSize)
const fixed = computed(() => a.settings.joystick === 'fixo')
const on = ref(false)
const base = ref<HTMLElement>()
const org = reactive({ x: 0, y: 0 })
const k = reactive({ x: 0, y: 0 })
let id = -1
/** dedo novo que chegou enquanto o antigo ainda constava na tela */
let next: PointerEvent | null = null
const root = ref<HTMLElement>()
function move(e: PointerEvent) {
  if (e.pointerId !== id) return
  let x = e.clientX - org.x
  let y = e.clientY - org.y
  const l = Math.hypot(x, y)
  const r = R.value
  if (l > r) {
    if (!fixed.value) {
      // no modo móvel, a base acompanha o polegar quando ele passa do limite
      org.x += (x / l) * (l - r)
      org.y += (y / l) * (l - r)
    }
    x *= r / l
    y *= r / l
  }
  k.x = x
  k.y = y
  const m = Math.hypot(x, y) / r
  // sensibilidade: quanto do curso é preciso para correr a toda
  const f = m < 0.16 ? 0 : Math.min(a.settings.joySens, 1 / m)
  g.engine?.input.setJoystick((x / r) * f, (-y / r) * f)
}
function down(e: PointerEvent) {
  if (id !== -1) { next = e; return }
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
  // o dedo pode já ter saído quando o aviso chega: sem captura, o controle continua valendo
  try { root.value?.setPointerCapture(id) } catch { /* ponteiro encerrado */ }
  move(e)
}
function up(e: PointerEvent) {
  if (next?.pointerId === e.pointerId) next = null
  if (e.pointerId === id) free()
}
function free() {
  id = -1
  next = null
  on.value = false
  k.x = k.y = 0
  g.engine?.input.setJoystick(0, 0)
}
useTouchGuard(root, (n, e) => {
  if (id === -1) return
  if (n === 0) return free()
  // um dedo só, e não é o que comandava: o antigo se perdeu e o novo assume
  if (n === 1 && next && e.type === 'touchstart') { const q = next; free(); down(q) }
}, free)
const rest = computed(() => {
  const h = 58 * a.settings.padSize
  if (on.value && !fixed.value) return { left: `${org.x - h}px`, top: `${org.y - h}px` }
  if (pos('joystick')) return { left: '50%', top: '50%', translate: '-50% -50%' }
  return { bottom: 'calc(1.4rem + var(--sb))', [a.settings.leftHanded ? 'right' : 'left']: `calc(1.4rem + var(--s${a.settings.leftHanded ? 'r' : 'l'}))` }
})
onBeforeUnmount(() => g.engine?.input.setJoystick(0, 0))
</script>
<template>
  <!-- fixo: só a região do próprio joystick responde; móvel: nasce onde o polegar tocar -->
  <div ref="root" class="pointer-events-auto absolute touch-none" :class="[fixed ? '' : 'h-[62%] w-[42%]', pos('joystick') ? '' : a.settings.leftHanded ? 'bottom-0 right-0' : 'bottom-0 left-0']" :style="fixed ? pos('joystick') ? { width: px(150), height: px(150), ...place('joystick', px(75), px(75)) } : { width: `calc(${px(116)} + 74px)`, height: `calc(${px(116)} + 60px + var(--sb))` } : {}" data-teste="joystick" @pointerdown.prevent="down" @pointermove="move" @pointerup="up" @pointercancel="up" @lostpointercapture="up">
    <div ref="base" class="pointer-events-none grid place-items-center rounded-full border-2 border-[#e9cf8a88] bg-[radial-gradient(circle,#0b0f0d44,#0b0f0daa)] shadow-[inset_0_0_1rem_#000a]" :class="on && !fixed ? 'fixed' : 'absolute'" :style="{ width: px(116), height: px(116), opacity: a.settings.padAlpha * (on ? 1 : 0.65), ...rest }">
      <div class="size-[45%] rounded-full shadow-[0_.2rem_.5rem_#000a,0_0_0_2px_#6d4a18]" style="background: radial-gradient(circle at 38% 30%, #ffedb8, #cf9f45 48%, var(--color-ouro-velho))" :style="{ transform: `translate(${k.x}px, ${k.y}px)` }" />
    </div>
  </div>
</template>
