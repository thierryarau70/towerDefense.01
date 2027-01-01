<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
defineProps<{ h: Hud }>()
/** Botões menos usados, recolhidos para a tela do celular ficar livre. */
const g = useGameStore()
const a = useAccountStore()
const open = ref(false)
const root = ref<HTMLElement>()
// qualquer tela por cima, ou um toque fora, recolhe o menu
watch(() => !!(g.cards || g.path || g.panel || g.boss || g.cine || g.result), (v) => { if (v) open.value = false })
const out = (e: PointerEvent) => { if (open.value && !root.value?.contains(e.target as Node)) open.value = false }
onMounted(() => window.addEventListener('pointerdown', out, true))
onBeforeUnmount(() => window.removeEventListener('pointerdown', out, true))
const go = (f: () => void) => { open.value = false; f() }
</script>
<template>
  <div ref="root" class="relative">
    <button class="selo quadrado pointer-events-auto" style="--d: 2.9rem" :class="open && 'ligado'" aria-label="Mais opções" :aria-expanded="open" data-teste="mais" @click="open = !open"><span class="flex flex-col gap-[.24rem]"><i v-for="i in 3" :key="i" class="block h-[.2rem] w-[1.3rem] rounded bg-osso" /></span><span v-if="h.bag" class="num absolute -right-1.5 -top-2 rounded-md bg-carvao px-1.5 text-[.8rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">{{ h.bag }}</span></button>
    <div v-if="open" class="placa-ferro pointer-events-auto absolute right-0 top-[3.4rem] z-30 grid w-max grid-cols-1 gap-1 p-1.5">
      <button class="opcao" data-teste="inventario" @click="go(() => g.openPanel('inventario'))"><GIcon name="knapsack" size="1.5rem" />Inventário<b v-if="h.bag" class="num ml-auto text-ouro">{{ h.bag }}</b></button>
      <button class="opcao" @click="go(() => g.openPanel('conquistas'))"><GIcon name="laurels" size="1.5rem" />Conquistas</button>
      <button class="opcao" data-teste="mapa" @click="go(() => g.openPanel('mapa'))"><GIcon name="treasure-map" size="1.5rem" />Mapa do vale</button>
      <button class="opcao" @click="go(() => g.engine?.toggleCastle())"><GIcon name="castle" size="1.5rem" />Olhar o castelo</button>
      <button class="opcao" @click="g.toggleSpeed()"><GIcon name="hourglass" size="1.5rem" />Velocidade<b class="num ml-auto text-ouro">{{ dec(h.speed) }}x</b></button>
      <button class="opcao" :aria-pressed="a.settings.autoAttack" @click="g.toggleAuto()"><GIcon name="crossed-swords" size="1.5rem" />Ataque automático<b class="num ml-auto text-ouro">{{ a.settings.autoAttack ? 'Sim' : 'Não' }}</b></button>
      <button class="opcao" :aria-pressed="a.settings.minimap" @click="a.settings.minimap = !a.settings.minimap; g.applySettings()"><GIcon name="treasure-map" size="1.5rem" />Minimapa<b class="num ml-auto text-ouro">{{ a.settings.minimap ? 'Sim' : 'Não' }}</b></button>
    </div>
  </div>
</template>
<style scoped>
.opcao { display: flex; align-items: center; gap: .6rem; min-width: 14.5rem; min-height: 2.9rem; padding: .2rem .8rem; border: 0; border-radius: .4rem; background: #0007; font-weight: 800; text-align: left; }
.opcao:active { background: #0b0704; }
</style>
