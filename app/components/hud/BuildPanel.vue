<script setup lang="ts">
import { BUILDABLE, BUILDINGS } from '~/game/data/buildings'
import type { BuildingId } from '~/game/data/types'
import { buildCost, lockedReason, repairAll } from '~/game/systems/ConstructionSystem'
const g = useGameStore()
const CATS = [{ id: 'defesa', name: 'Torres' }, { id: 'barreira', name: 'Barreiras' }, { id: 'militar', name: 'Militar' }, { id: 'economia', name: 'Economia' }] as const
const cat = ref<(typeof CATS)[number]['id']>('defesa')
const list = computed(() => {
  void g.hud
  const w = g.engine!.world!
  return (BUILDABLE as BuildingId[]).filter(id => BUILDINGS[id].cat === cat.value).map(id => ({ d: BUILDINGS[id], cost: buildCost(w, id), lock: lockedReason(w, id) }))
})
</script>
<template>
  <section class="placa pointer-events-auto w-full max-w-[64rem] p-2.5 pt-2" role="dialog" aria-label="Construir">
    <div class="rolagem-x mb-2 flex items-center gap-1.5 pr-12">
      <button v-for="c in CATS" :key="c.id" class="btn btn-peq" :class="cat === c.id ? 'btn-ouro ligado' : ''" @click="cat = c.id; g.click()">{{ c.name }}</button>
      <button class="btn btn-peq btn-azul ml-auto" @click="g.act(() => repairAll(g.engine!.world!), 'Construções reparadas')"><GIcon name="auto-repair" size="1.1rem" />Reparar tudo</button>
    </div>
    <button class="selo absolute -right-3 -top-3" style="--d: 2.9rem; --k: #7d2022" aria-label="Fechar" @click="g.closePanel()"><GIcon name="cross-mark" size="1.2rem" /></button>
    <div class="rolagem-x flex gap-2.5 px-1 pb-1.5 pt-1">
      <button v-for="b in list" :key="b.d.id" class="papel flex w-[10.4rem] shrink-0 flex-col items-center border-0 p-2 text-center transition-transform active:scale-95" :class="b.lock && 'opacity-65 grayscale'" :data-teste="`obra-${b.d.id}`" @click="b.lock ? g.act(() => b.lock) : g.build(b.d.id)">
        <img :src="`/img/retratos/${b.d.id}.webp`" alt="" class="h-[5.4rem] object-contain drop-shadow-[0_.2rem_.2rem_#0006]" draggable="false">
        <span class="titulo mt-1 text-[.92rem] leading-tight">{{ b.d.name }}</span>
        <span class="mt-0.5 line-clamp-3 min-h-[3rem] text-[.84rem] leading-[1rem]">{{ b.d.desc }}</span>
        <span v-if="b.lock" class="mt-1 text-[.84rem] font-extrabold text-[#8e1f1f]">{{ b.lock }}</span>
        <CostTag v-else class="mt-1 justify-center" :cost="b.cost" :have="g.hud!.res" dark />
      </button>
    </div>
  </section>
</template>
