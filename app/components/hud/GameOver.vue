<script setup lang="ts">
const g = useGameStore()
const a = useAccountStore()
const r = computed(() => g.result!)
const shown = ref(0)
onMounted(() => {
  const t0 = performance.now()
  const f = (t: number) => {
    const k = Math.min(1, (t - t0) / 1100)
    shown.value = Math.round(r.value.points * (1 - (1 - k) ** 3))
    if (k < 1) requestAnimationFrame(f)
  }
  requestAnimationFrame(f)
})
const again = () => g.start(a.account.lastClass, a.account.lastMap)
function legacy() {
  g.toMenu()
  g.page = 'legado'
}
</script>
<template>
  <div class="vinheta pointer-events-auto absolute inset-0 grid place-items-center overflow-hidden p-4" role="dialog" aria-label="Fim da partida">
    <section class="placa flex max-h-full w-full max-w-[44rem] animate-[surge_.5s] flex-col p-4 pt-0">
      <header class="-mt-4 flex justify-center"><h2 class="fita text-[1.6rem]">O bastião caiu</h2></header>
      <div class="rolagem min-h-0 flex-1 p-1">
        <div class="mt-2 text-center"><div class="titulo dourado text-[3.4rem] leading-none">Wave {{ r.wave }}</div><div v-if="r.record" class="titulo mt-1 text-[1.1rem] text-[#b8e58c]">Novo recorde</div></div>
        <div class="papel num mt-3 grid grid-cols-2 gap-x-8 gap-y-1 p-3 text-[1.05rem]"><span>{{ fmt(r.kills) }} inimigos eliminados</span><span>{{ r.bosses }} chefes derrotados</span><span>Herói nível {{ r.level }}</span><span>{{ clock(r.time) }} de batalha</span></div>
        <div class="cova mt-3 flex items-center justify-center gap-3 p-3"><GIcon name="laurels" size="2.6rem" class="text-ouro" /><div><div class="num text-[2rem] leading-none text-ouro" data-teste="legado">+{{ shown }}</div><div class="text-areia">pontos de legado para a árvore de habilidades</div></div></div>
        <div v-for="c in r.achievements" :key="c.id" class="cova mt-2 flex items-center gap-3 p-2"><GIcon :name="c.icon" size="2rem" class="text-ouro" /><div class="flex-1 leading-tight"><b>{{ c.name }}</b><div class="text-[.92rem] text-areia">{{ c.desc }}</div></div><b class="num text-ouro">+{{ c.reward }}</b></div>
        <p v-if="r.items" class="mb-0 mt-2 text-center text-areia">Seu equipamento voltou para o inventário da conta.</p>
      </div>
      <footer class="flex flex-wrap justify-center gap-4 pb-1 pt-4"><button class="btn btn-verde" data-teste="denovo" @click="again()">Jogar de novo</button><button class="btn btn-ouro" @click="legacy()">Gastar legado</button><button class="btn" @click="g.toMenu()">Menu principal</button></footer>
    </section>
  </div>
</template>
