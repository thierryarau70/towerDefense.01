<script setup lang="ts">
const g = useGameStore()
const a = useAccountStore()
const c = useCloudStore()
// a nuvem só mexe no progresso local com o menu aberto, e espaça os envios durante a batalha
watchEffect(() => {
  c.menu = g.screen === 'menu' && !g.load
  c.battle = g.screen === 'jogo' && !g.result && g.panel !== 'pausa'
})
const cv = ref<HTMLCanvasElement>()
const slow = ref(false)
onMounted(async () => {
  await a.load()
  void a.saveSettings()
  // deixa a tela de abertura aparecer antes do trabalho pesado de montar a cena
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)))
  g.init(cv.value!)
  if (!g.ui.error) g.checkNews()
  // a abertura fica até a cena do menu ter sido desenhada
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = document.getElementById('abertura')
    el?.classList.add('sai')
    setTimeout(() => el?.remove(), 500)
  }))
  void c.load()
  setTimeout(() => { slow.value = true }, 400)
})
onBeforeUnmount(() => g.engine?.dispose())
const close = () => { g.page = null }
const reload = () => location.reload()
const trying = ref(false)
async function retry() {
  trying.value = true
  if (!await g.engine?.retryContext()) location.reload()
  trying.value = false
}
</script>
<template>
  <main class="absolute inset-0 overflow-hidden">
    <canvas ref="cv" class="absolute inset-0 size-full touch-none" aria-label="Campo de batalha" />

    <Transition name="some">
      <Carregando v-if="g.load" v-bind="g.load" />
    </Transition>
    <div v-if="g.ui.error" class="absolute inset-0 grid place-items-center p-6"><div class="placa max-w-[34rem] p-6 text-center text-[1.15rem]">{{ g.ui.error }}</div></div>

    <template v-if="g.screen === 'menu'">
      <Transition name="some"><MainMenu v-if="!g.page" /></Transition>
      <Transition name="some"><div v-if="g.curtain" class="absolute inset-0 bg-noite" aria-hidden="true" /></Transition>
      <Transition name="sobe">
        <div v-if="g.page" :key="g.page" class="absolute inset-0 grid place-items-center overflow-hidden bg-[#070b0999] pb-[max(.8rem,var(--sb))] pl-[max(1.2rem,var(--sl))] pr-[max(1.2rem,var(--sr))] pt-[max(1.5rem,var(--st))] [grid-template-rows:minmax(0,1fr)]">
          <ClassSelect v-if="g.page === 'classe'" /><HeroesPage v-else-if="g.page === 'herois'" /><ArmyPage v-else-if="g.page === 'exercito'" /><StashPage v-else-if="g.page === 'inventario'" /><LegacyPage v-else-if="g.page === 'legado'" /><AchievementsPage v-else-if="g.page === 'conquistas'" /><CardsPage v-else-if="g.page === 'cartas'" /><RankingPage v-else-if="g.page === 'ranking'" /><HallPage v-else-if="g.page === 'salao'" /><MissionsPage v-else-if="g.page === 'missoes'" /><SettingsPage v-else-if="g.page === 'ajustes'" @close="close" /><InstallGuide v-else-if="g.page === 'instalar'" /><HelpPage v-else-if="g.page === 'ajuda'" @close="close" /><ContaPage v-else-if="g.page === 'conta'" /><NovidadesPage v-else-if="g.page === 'novidades'" />
        </div>
      </Transition>
      <UpdateNotice />
      <EscolhaProgresso v-if="c.conflict" />
    </template>

    <template v-if="g.screen === 'jogo'">
      <GameHud />
      <Banners />
      <FalaCaption />
      <Tutorial v-if="g.tutorial" />
      <Transition name="sobe">
        <div v-if="g.panel && !g.cards && !g.path" :key="g.panel" class="pointer-events-none absolute inset-0 z-30 grid overflow-hidden pb-[max(.8rem,var(--sb))] pl-[max(1.2rem,var(--sl))] pr-[max(1.2rem,var(--sr))] pt-[max(1.5rem,var(--st))] [grid-template-rows:minmax(0,1fr)]" :class="{ 'pointer-events-auto bg-[#070b0999]': ['pausa', 'inventario', 'ajustes', 'ajuda', 'conquistas', 'cartas', 'fortaleza', 'mapa'].includes(g.panel), 'place-items-center': !['construir', 'construcao'].includes(g.panel), 'items-end justify-items-center': g.panel === 'construir', 'items-center justify-items-end': g.panel === 'construcao' }">
          <PauseMenu v-if="g.panel === 'pausa'" /><BuildPanel v-else-if="g.panel === 'construir'" /><ArmyPanel v-else-if="g.panel === 'exercito'" /><InventoryPanel v-else-if="g.panel === 'inventario'" /><BuildingPanel v-else-if="g.panel === 'construcao'" /><SettingsPage v-else-if="g.panel === 'ajustes'" @close="g.closePanel()" /><AchievementsPage v-else-if="g.panel === 'conquistas'" /><CardsPage v-else-if="g.panel === 'cartas'" /><FortressPanel v-else-if="g.panel === 'fortaleza'" /><MapPanel v-else-if="g.panel === 'mapa'" /><HelpPage v-else-if="g.panel === 'ajuda'" @close="g.closePanel()" />
        </div>
      </Transition>
      <CardsModal v-if="g.cards" /><template v-else-if="g.path"><EvoModal v-if="g.engine?.world?.spec" :key="g.engine.world.evos.length" /><SpecModal v-else /></template>
      <GameOver v-if="g.result" />
      <AchievementToast />
      <RotateNotice />
    </template>

    <div v-if="g.lost" class="vinheta absolute inset-0 z-50 grid place-items-center"><div class="placa flex flex-col items-center gap-4 p-6 text-center"><b class="titulo text-[1.3rem]">O aparelho interrompeu os gráficos</b><p class="m-0">Sua partida foi salva. Se a imagem não voltar em alguns segundos, reabra o jogo.</p><div class="flex gap-3"><button class="btn btn-verde" :disabled="trying" data-teste="tentar" @click="retry()">{{ trying ? 'Tentando...' : 'Tentar de novo' }}</button><button class="btn" @click="reload()">Reabrir</button></div></div></div>
    <PadEditor v-if="g.padEdit" />
    <DicaCaixa />
    <Diagnostico v-if="g.debug" />
  </main>
</template>
