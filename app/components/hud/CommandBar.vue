<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
import { COMMANDS } from '~/game/systems/FormationSystem'
defineProps<{ h: Hud }>()
const g = useGameStore()
const open = ref(false)
const { pos } = usePads()
/** a fileira abre para o lado em que há espaço */
const side = computed(() => { const p = pos('tropas'); return [p && p[0] > 0.5 ? 'right-0' : 'left-0', p && p[1] < 0.4 ? 'top-[4.4rem]' : 'bottom-[4.4rem]'] })
watch(() => g.radialTap, () => { open.value = !open.value })
</script>
<template>
  <div class="pointer-events-auto flex items-end gap-1.5" data-teste="barra-ordens">
    <button class="selo quadrado" style="--d: 3.5rem; --k: var(--color-mana)" aria-label="Exército" data-teste="exercito" v-dica="{ title: 'Exército', text: 'Recrute tropas, contrate construtores e escolha a formação.', rows: [['Tecla', tecla('tropas')]] }" @click="g.openPanel('exercito')">
      <GIcon name="rally-the-troops" size="66%" /><span class="num absolute -right-1.5 -top-2 rounded-md bg-carvao px-1.5 text-[.8rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">{{ h.army.used }}/{{ h.army.max }}</span><span v-if="h.army.down" class="num absolute -left-1.5 -top-2 rounded-md bg-[#5a1512] px-1.5 text-[.8rem] text-[#ffd9c0] shadow-[0_0_0_.09rem_#d8322a]" :aria-label="`${h.army.down} feridos no chão`">{{ h.army.down }}</span><span class="tecla">{{ tecla('tropas') }}</span>
    </button>
    <div v-if="!g.ui.touch || open" class="placa-ferro flex gap-1.5 p-1.5" :class="g.ui.touch ? ['absolute z-20', ...side] : 'relative'">
      <div v-if="h.squads.some(q => q.size)" class="absolute bottom-full left-0 mb-1.5 flex gap-1.5" role="group" aria-label="Quem recebe as ordens">
        <button class="btn btn-peq !px-2.5" :class="!h.squad && 'btn-ouro ligado'" :aria-pressed="!h.squad" v-dica="{ title: 'Exército inteiro', text: 'A próxima ordem vale para todos.', rows: [['Tecla', tecla('esquadrao')]] }" @click="g.engine?.pickSquad(0)">Todos</button>
        <button v-for="q in h.squads.filter(q => q.size)" :key="q.n" class="btn btn-peq !px-2.5" :class="h.squad === q.n ? 'btn-ouro ligado' : q.own ? 'btn-azul' : ''" :aria-pressed="h.squad === q.n" v-dica="{ title: `Esquadrão ${q.n}`, text: `${q.size} soldados. ${q.own ? 'Está com ordem própria.' : 'Segue a ordem geral.'}`, rows: [['Tecla', tecla('esquadrao')]] }" @click="g.engine?.pickSquad(q.n)">E{{ q.n }}</button>
      </div>
      <button v-for="c in COMMANDS" :key="c.id" class="selo quadrado" :class="h.command === c.id && 'ligado'" :style="{ '--d': g.ui.touch ? '3.4rem' : '2.7rem', '--k': h.command === c.id ? '#a8741f' : 'var(--color-ferro-claro)' }" :aria-label="c.name" :aria-pressed="h.command === c.id" v-dica="{ title: c.name, text: c.desc, rows: [['Tecla', String(c.key)]] }" @click="g.engine?.command(c.id); open = false">
        <GIcon :name="c.icon" size="64%" /><span class="tecla !-bottom-2 !text-[.6rem]">{{ c.key }}</span>
      </button>
    </div>
    <button v-if="g.ui.touch" class="selo quadrado touch-none" style="--d: 3.5rem" :class="open && 'ligado'" aria-label="Ordens das tropas. Segure e arraste para o menu circular" data-teste="ordens" @pointerdown.prevent="g.openRadial($event.pointerId, $event.clientX, $event.clientY)" @click="$event.detail === 0 && (open = !open)"><GIcon :name="COMMANDS.find(c => c.id === h.command)!.icon" size="62%" /></button>
  </div>
</template>
