<script setup lang="ts">
import { BUILDINGS } from '~/game/data/buildings'
import { QUEUE_MAX, REPAIR, type RepairPriority } from '~/game/data/fortress'
import { dequeue, queueCost } from '~/game/systems/FortressSystem'
const g = useGameStore()
const w = () => g.engine!.world!
const list = computed(() => {
  void g.hud
  void g.rev
  return w().queue.map((q, i) => {
    const b = q.k === 'nivel' ? w().buildings.find(x => x.cx === q.cx && x.cz === q.cz) : null
    const type = q.k === 'obra' ? q.type : b?.type ?? 'muralha'
    return { i, key: `${q.cx},${q.cz}`, type, name: b ? w().buildingName(b) : BUILDINGS[type].name, sub: q.k === 'obra' ? `Construir${q.level > 1 ? ` no nível ${q.level}` : ''}` : b?.buildT ? `Em obras, depois nível ${q.to}` : `Evoluir ao nível ${q.to}`, cost: queueCost(w(), q) }
  })
})
const set = computed(() => { void g.rev; void g.hud; return { first: w().repairFirst, ...w().auto } })
const first = (k: RepairPriority) => { w().repairFirst = k; g.click(); g.refresh() }
const flip = (k: 'rebuild' | 'walls') => { w().auto[k] = !w().auto[k]; g.click(); g.refresh() }
const AUTO = [['rebuild', 'Reconstruir o que cair', 'A obra destruída volta para a fila no mesmo lugar e nível.'], ['walls', 'Evoluir muros sozinho', 'Fora do combate, com o dobro do preço em caixa e a fila vazia.']] as const
</script>
<template>
  <div class="rolagem grid max-h-[46vh] gap-2.5 px-1 pb-1.5 pt-1 landscape:grid-cols-[1.25fr_1fr]" data-teste="obras">
    <section class="papel p-2.5">
      <h3 class="m-0 mb-1 text-[1.05rem]">Fila de obras <span class="num">{{ list.length }}/{{ QUEUE_MAX }}</span></h3>
      <p v-if="!list.length" class="m-0 text-[.95rem]">Nada na fila. Construa sem ter os recursos, ou toque em “Pôr na fila” em uma construção, e ela começa sozinha quando der. Entrar e sair da fila é grátis.</p>
      <div v-for="q in list" :key="q.key" class="flex items-center gap-2 border-t border-[color-mix(in_srgb,var(--color-ouro-fundo)_20%,transparent)] py-1 first-of-type:border-0">
        <b class="num w-5 text-center">{{ q.i + 1 }}</b><img :src="`/img/retratos/${q.type}.webp`" alt="" class="size-9 object-contain">
        <span class="min-w-0 flex-1 text-[.94rem] leading-tight"><b>{{ q.name }}</b><br>{{ q.sub }}</span>
        <CostTag :cost="q.cost" :have="g.hud!.res" dark />
        <button class="btn btn-peq btn-rubro !min-w-[2.4rem] !px-0" :aria-label="`Tirar ${q.name} da fila`" @click="g.act(() => dequeue(w(), q.i))"><GIcon name="cross-mark" size="1rem" /></button>
      </div>
    </section>
    <section class="flex flex-col gap-2.5">
      <div class="papel p-2.5"><h3 class="m-0 mb-1.5 text-[1.05rem]">Reparar primeiro</h3>
        <div class="flex flex-wrap gap-2"><button v-for="(n, k) in REPAIR" :key="k" class="btn btn-peq" :class="set.first === k ? 'btn-ouro ligado' : ''" :aria-pressed="set.first === k" @click="first(k)">{{ n }}</button></div>
      </div>
      <div class="papel p-2.5"><h3 class="m-0 text-[1.05rem]">Automático</h3>
        <label v-for="a in AUTO" :key="a[0]" class="mt-1 flex min-h-[2.6rem] cursor-pointer items-center gap-2.5 text-[.92rem] leading-tight"><input type="checkbox" class="size-6 shrink-0 accent-musgo" :checked="set[a[0]]" :data-teste="`auto-${a[0]}`" @change="flip(a[0])"><span><b>{{ a[1] }}</b><br>{{ a[2] }}</span></label>
      </div>
      <BuilderCard />
    </section>
  </div>
</template>
