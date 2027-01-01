<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
const p = defineProps<{ h: Hud }>()
const g = useGameStore()
const a = useAccountStore()
const { px, pos, place } = usePads()
const held = ref(false)
function atk(v: boolean) {
  held.value = v
  if (g.engine) g.engine.touchAttack = v
}
function guard(v: boolean) { if (g.engine) g.engine.touchBlock = v }
const sword = ref<HTMLElement>()
const shield = ref<HTMLElement>()
useTouchGuard(sword, (n) => { if (!n && held.value) atk(false) }, () => atk(false))
useTouchGuard(shield, (n) => { if (!n && g.engine?.touchBlock) guard(false) }, () => guard(false))
onBeforeUnmount(() => { atk(false); guard(false) })
const left = computed(() => a.settings.leftHanded)
/** arco de botões em volta do ataque; ângulos em graus a partir da esquerda */
const at = (deg: number, r: number) => {
  const q = (deg * Math.PI) / 180
  return { [left.value ? 'left' : 'right']: `calc(1.5rem + ${px(Math.cos(q) * r)})`, bottom: `calc(1.4rem + ${px(Math.sin(q) * r)})` }
}
const order = computed(() => ['q', 'e', 'c', 'r'].map(s => p.h.skills.find(k => k.slot === s)!))
</script>
<template>
  <div class="absolute" :class="!pos('acoes') && ['bottom-[var(--sb)]', left ? 'left-[var(--sl)]' : 'right-[var(--sr)]']" :style="{ width: px(232), height: px(232), opacity: a.settings.padAlpha, ...place('acoes', px(116), px(116)) }">
    <button ref="sword" class="selo pointer-events-auto absolute" :class="held && 'preso'" style="--k: #a83a24" :style="{ '--d': px(84), [left ? 'left' : 'right']: '1.2rem', bottom: '1.1rem' }" aria-label="Atacar" data-teste="atacar" @pointerdown.prevent="atk(true)" @pointerup="atk(false)" @pointercancel="atk(false)" @pointerleave="atk(false)"><GIcon :name="h.hero.cls === 'arqueiro' ? 'high-shot' : h.hero.cls === 'mago' ? 'wizard-staff' : 'broadsword'" size="66%" /></button>
    <SkillButton v-for="(s, i) in order" :key="s.slot" :s="s" :size="px(56)" class="!absolute" :style="at([-3, 30, 60, 93][i]!, 104)" />
    <button class="selo pointer-events-auto absolute" style="--k: var(--color-musgo)" :class="!h.hero.canDodge && 'opacity-55'" :style="{ '--d': px(50), ...at(45, 166) }" aria-label="Esquivar" data-teste="esquivar" @pointerdown.prevent="g.engine?.dodge()"><GIcon name="dodging" size="62%" /></button>
    <button v-if="h.hero.block" ref="shield" class="selo pointer-events-auto absolute" :class="h.hero.blocking && 'preso'" style="--k: var(--color-mana)" :style="{ '--d': px(50), ...at(12, 166) }" aria-label="Bloquear com o escudo" data-teste="bloquear" @pointerdown.prevent="guard(true)" @pointerup="guard(false)" @pointercancel="guard(false)" @pointerleave="guard(false)"><GIcon name="shield" size="60%" /></button>
  </div>
</template>
