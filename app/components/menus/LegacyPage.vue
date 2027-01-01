<script setup lang="ts">
import { LEGACY } from '~/game/data/legacy'
const g = useGameStore()
const a = useAccountStore()
const B = [{ id: 'heroi', name: 'Herói', color: '#c4553a' }, { id: 'exercito', name: 'Exército', color: '#4a7fd6' }, { id: 'reino', name: 'Reino', color: '#6b9f43' }] as const
const branch = (id: string) => LEGACY.filter(n => n.branch === id).sort((x, y) => x.row - y.row)
const nameOf = (id: string) => LEGACY.find(n => n.id === id)?.name
function buy(id: string) {
  if (a.buyLegacy(id)) {
    g.engine?.audio.unlock()
    g.engine?.audio.play('nivel')
  } else g.engine?.audio.play('erro')
}
</script>
<template>
  <Janela title="Árvore de habilidades" wide @close="g.page = null">
    <template #top><div class="num flex items-center justify-center gap-2 pb-2 text-[1.3rem] text-ouro" data-teste="pontos"><GIcon name="laurels" />{{ fmt(a.account.points) }} pontos de legado</div></template>
    <div class="grid gap-3 landscape:grid-cols-3">
      <section v-for="b in B" :key="b.id" class="cova p-2.5">
        <h3 class="mb-2 text-center text-[1.15rem]" :style="{ color: `color-mix(in srgb, ${b.color}, #fff 45%)` }">{{ b.name }}</h3>
        <div v-for="(n, i) in branch(b.id)" :key="n.id">
          <div v-if="i" class="mx-auto h-3 w-1.5" :style="{ background: a.account.legacy[n.id] ? b.color : '#0009' }" />
          <button class="papel flex w-full items-center gap-2.5 border-0 p-2 text-left leading-tight transition-transform active:scale-[.98]" :class="a.legacyState(n.id) === 'bloqueado' && 'opacity-60 grayscale'" :style="a.legacyState(n.id) === 'ok' ? { boxShadow: `0 0 0 .18rem ${b.color}, 0 0 .9rem ${b.color}` } : {}" :aria-disabled="a.legacyState(n.id) !== 'ok'" :data-teste="`legado-${n.id}`" @click="buy(n.id)">
            <span class="grid size-[3.1rem] shrink-0 place-items-center rounded-full text-osso" :style="{ background: `radial-gradient(circle at 40% 30%, ${b.color}, #1a120a 85%)`, boxShadow: '0 0 0 .12rem var(--color-ouro-velho)' }"><GIcon :name="n.icon" size="64%" /></span>
            <span class="flex-1"><b class="titulo text-[.98rem]">{{ n.name }}</b><br><span class="text-[.96rem]">{{ n.desc }}</span><br v-if="a.legacyState(n.id) === 'bloqueado'"><small v-if="a.legacyState(n.id) === 'bloqueado'" class="font-bold">Requer {{ nameOf(n.needs!) }}</small></span>
            <span class="num text-right text-[.95rem]">{{ a.account.legacy[n.id] ?? 0 }}/{{ n.max }}<br><b v-if="a.legacyState(n.id) !== 'max'" class="inline-flex items-center gap-0.5" :class="a.legacyState(n.id) === 'caro' && 'text-ruim-papel'"><GIcon name="laurels" size="1.05em" />{{ a.legacyCost(n.id) }}</b><b v-else>Máx.</b></span>
          </button>
        </div>
      </section>
    </div>
  </Janela>
</template>
