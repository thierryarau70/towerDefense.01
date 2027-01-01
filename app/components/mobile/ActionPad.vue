<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
const p = defineProps<{ h: Hud }>()
const g = useGameStore()
const held = ref(false)
function atk(v: boolean) {
  held.value = v
  if (g.engine) g.engine.touchAttack = v
}
function guard(v: boolean) { if (g.engine) g.engine.touchBlock = v }
onBeforeUnmount(() => { atk(false); guard(false) })
const left = computed(() => g.engine?.settings.leftHanded)
/** arco de botões em volta do ataque; ângulos em graus a partir da esquerda */
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return { [left.value ? 'left' : 'right']: `calc(1.5rem + ${Math.cos(a) * r}px)`, bottom: `calc(1.4rem + ${Math.sin(a) * r}px)` }
}
const order = computed(() => ['q', 'e', 'c', 'r'].map(s => p.h.skills.find(k => k.slot === s)!))
</script>
<template>
  <div class="absolute bottom-[var(--sb)] size-[232px]" :class="left ? 'left-[var(--sl)]' : 'right-[var(--sr)]'">
    <button class="selo pointer-events-auto absolute" :class="held && 'preso'" style="--d: 84px; --k: #a83a24" :style="{ [left ? 'left' : 'right']: '1.2rem', bottom: '1.1rem' }" aria-label="Atacar" data-teste="atacar" @pointerdown.prevent="atk(true)" @pointerup="atk(false)" @pointercancel="atk(false)" @pointerleave="atk(false)"><GIcon :name="h.hero.cls === 'arqueiro' ? 'high-shot' : h.hero.cls === 'mago' ? 'wizard-staff' : 'broadsword'" size="66%" /></button>
    <SkillButton v-for="(s, i) in order" :key="s.slot" :s="s" size="56px" class="!absolute" :style="at([-3, 30, 60, 93][i]!, 104)" />
    <button class="selo pointer-events-auto absolute" style="--d: 50px; --k: #2f5a3a" :class="!h.hero.canDodge && 'opacity-55'" :style="at(45, 166)" aria-label="Esquivar" data-teste="esquivar" @pointerdown.prevent="g.engine?.dodge()"><GIcon name="dodging" size="62%" /></button>
    <button v-if="h.hero.block" class="selo pointer-events-auto absolute" :class="h.hero.blocking && 'preso'" style="--d: 50px; --k: #27488a" :style="at(12, 166)" aria-label="Bloquear com o escudo" data-teste="bloquear" @pointerdown.prevent="guard(true)" @pointerup="guard(false)" @pointercancel="guard(false)" @pointerleave="guard(false)"><GIcon name="shield" size="60%" /></button>
  </div>
</template>
