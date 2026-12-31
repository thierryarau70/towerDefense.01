<script setup lang="ts">
/** O navegador do iPhone não permite travar a orientação: o jogo pede para girar e espera pausado. */
const g = useGameStore()
const a = useAccountStore()
const portrait = ref(false)
const q = matchMedia('(orientation: portrait)')
const set = () => { portrait.value = q.matches }
const show = computed(() => portrait.value && g.ui.touch && a.settings.landscape && g.screen === 'jogo')
watch(show, (v) => { if (v) g.engine?.pause('girar'); else g.engine?.resume('girar') })
onMounted(() => { set(); q.addEventListener('change', set) })
onBeforeUnmount(() => { q.removeEventListener('change', set); g.engine?.resume('girar') })
function stay() {
  a.settings.landscape = false
  g.applySettings()
}
</script>
<template>
  <div v-if="show" class="vinheta absolute inset-0 z-50 grid place-items-center p-6" role="dialog" aria-label="Gire o celular">
    <div class="placa flex max-w-[24rem] flex-col items-center gap-4 p-7 text-center">
      <div class="h-[7.4rem] w-[4.2rem] animate-[gira_2.6s_ease-in-out_infinite] rounded-xl border-[.28rem] border-ouro bg-[#1a2028] shadow-[0_0_1.2rem_#ecc86855]"><div class="mx-auto mt-1 h-1 w-6 rounded bg-ouro" /></div>
      <h2 class="dourado text-[1.6rem]">Gire o celular</h2>
      <p class="m-0 text-[1.1rem]">A batalha foi feita para a tela deitada. A partida está pausada enquanto você gira.</p>
      <p class="m-0 text-[.95rem] text-areia">Se a tela não virar, desligue a trava de rotação do aparelho.</p>
      <button class="btn btn-peq" data-teste="ficar-em-pe" @click="stay()">Jogar em pé mesmo</button>
    </div>
  </div>
</template>
