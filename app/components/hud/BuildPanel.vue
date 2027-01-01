<script setup lang="ts">
import { BUILDABLE, BUILDINGS } from '~/game/data/buildings'
import type { BuildingId } from '~/game/data/types'
import { buildCost, lockedReason, maxBuildLevel, repairAll } from '~/game/systems/ConstructionSystem'
const g = useGameStore()
const acc = useAccountStore()
const CATS = [{ id: 'fav', name: 'Favoritas' }, { id: 'defesa', name: 'Torres' }, { id: 'barreira', name: 'Barreiras' }, { id: 'militar', name: 'Militar' }, { id: 'economia', name: 'Economia' }, { id: 'obras', name: 'Obras' }] as const
const cat = computed({ get: () => g.buildTab, set: (v: string) => { g.buildTab = v } })
const favs = computed(() => acc.settings.favBuild)
const tabs = computed(() => CATS.filter(c => c.id !== 'fav' || favs.value.length))
function star(id: BuildingId) {
  const f = favs.value
  acc.settings.favBuild = f.includes(id) ? f.filter(x => x !== id) : [...f, id]
  if (cat.value === 'fav' && !acc.settings.favBuild.length) cat.value = 'defesa'
  void acc.saveSettings()
  g.click()
}
const queue = computed(() => { void g.hud; void g.rev; return g.engine!.world!.queue.length })
const top = computed(() => Math.min(15, g.hud?.castle.level ?? 1))
const want = computed(() => Math.min(top.value, g.buildLevel ?? top.value))
/** encostar no teto volta a acompanhar o castelo */
const step = (d: number) => {
  const n = Math.max(1, Math.min(top.value, want.value + d))
  g.buildLevel = n === top.value ? null : n
  g.click()
}
const list = computed(() => {
  void g.hud
  const w = g.engine!.world!
  return (BUILDABLE as BuildingId[]).filter(id => cat.value === 'fav' ? favs.value.includes(id) : BUILDINGS[id].cat === cat.value).map((id) => {
    const lv = Math.min(want.value, maxBuildLevel(w, id))
    return { d: BUILDINGS[id], lv, cost: buildCost(w, id, lv), lock: lockedReason(w, id) }
  })
})
</script>
<template>
  <section class="placa pointer-events-auto w-full max-w-[64rem] p-2.5 pt-2" role="dialog" aria-label="Construir">
    <div class="rolagem-x mb-2 flex items-center gap-1.5 pr-12">
      <button v-for="c in tabs" :key="c.id" class="btn btn-peq" :class="cat === c.id ? 'btn-ouro ligado' : ''" :data-teste="`aba-${c.id}`" @click="cat = c.id; g.click()">{{ c.name }}<span v-if="c.id === 'obras' && queue" class="num">{{ queue }}</span></button>
      <div v-if="top > 1 && cat !== 'obras'" v-dica="{ title: 'Nível da obra', text: 'Construa já no nível do castelo. O custo soma a obra e todas as evoluções; diminua o nível para gastar menos.' }" class="cova ml-auto flex shrink-0 items-center gap-1 px-1.5 py-0.5" data-teste="nivel-obra">
        <button class="btn btn-peq !min-w-[2.4rem] !px-0" aria-label="Diminuir o nível da obra" :disabled="want <= 1" @click="step(-1)">−</button>
        <span class="num min-w-[4.6rem] text-center text-[1rem] text-ouro">Nível {{ want }}</span>
        <button class="btn btn-peq !min-w-[2.4rem] !px-0" aria-label="Aumentar o nível da obra" :disabled="want >= top" @click="step(1)">+</button>
      </div>
      <button class="btn btn-peq btn-azul" :class="top > 1 && cat !== 'obras' ? '' : 'ml-auto'" @click="g.act(() => repairAll(g.engine!.world!), 'Construções reparadas')"><GIcon name="auto-repair" size="1.1rem" />Reparar tudo</button>
    </div>
    <button class="selo absolute -right-3 -top-3" style="--d: 2.9rem; --k: var(--color-vida)" aria-label="Fechar" @click="g.closePanel()"><GIcon name="cross-mark" size="1.2rem" /></button>
    <WorksTab v-if="cat === 'obras'" />
    <div v-else class="rolagem-x flex gap-2.5 px-1 pb-1.5 pt-1">
      <div v-for="b in list" :key="b.d.id" class="relative flex shrink-0"><button class="papel relative flex w-[10.4rem] shrink-0 flex-col items-center border-0 p-2 text-center transition-transform active:scale-95" :class="b.lock && 'opacity-65 grayscale'" :data-teste="`obra-${b.d.id}`" @click="b.lock ? g.act(() => b.lock) : g.build(b.d.id)">
        <span v-if="b.lv > 1 && !b.lock" class="num absolute right-1.5 top-1.5 rounded-md bg-carvao px-1.5 text-[.85rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">Nv {{ b.lv }}</span>
        <img :src="`/img/retratos/${b.d.id}.webp`" alt="" class="h-[5.4rem] object-contain drop-shadow-[0_.2rem_.2rem_#0006]" draggable="false">
        <span class="titulo mt-1 text-[.92rem] leading-tight">{{ b.d.name }}</span>
        <span class="mt-0.5 line-clamp-3 min-h-[3rem] text-[.84rem] leading-[1rem]">{{ b.d.desc }}</span>
        <span v-if="b.lock" class="mt-1 text-[.84rem] font-extrabold text-ruim-papel">{{ b.lock }}</span>
        <CostTag v-else class="mt-1 justify-center" :cost="b.cost" :have="g.hud!.res" dark />
      </button>
        <button class="absolute left-0.5 top-0.5 grid size-[2.3rem] place-items-center border-0 bg-transparent" :class="favs.includes(b.d.id) ? 'text-[#c98a1c]' : 'text-[color-mix(in_srgb,var(--color-ouro-fundo)_33%,transparent)]'" :aria-pressed="favs.includes(b.d.id)" :aria-label="`Favoritar ${b.d.name}`" :data-teste="`fav-${b.d.id}`" @click="star(b.d.id)"><GIcon name="round-star" size="1.25rem" /></button>
      </div>
    </div>
  </section>
</template>
