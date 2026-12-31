<script setup lang="ts">
const g = useGameStore()
const { update, applyUpdate, forceUpdate, checkUpdate } = useInstall()
const busy = ref(false)
const failed = ref(false)
let timer = 0
async function go() {
  if (busy.value) return
  busy.value = true
  failed.value = false
  // a página recarrega sozinha; se não recarregar, o menu volta e o aviso fica como botão
  timer = window.setTimeout(async () => {
    if (await forceUpdate()) return
    busy.value = false
    failed.value = true
  }, 5000)
  await applyUpdate()
}
// este componente só existe no menu: a batalha nunca é interrompida, e a partida já está salva aqui
watch(() => update.value && !g.page && !g.load, (v) => { if (v && !failed.value) void go() }, { immediate: true })
const seen = () => { if (!document.hidden) void checkUpdate() }
onMounted(() => {
  void navigator.serviceWorker?.ready.then(checkUpdate)
  document.addEventListener('visibilitychange', seen)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', seen)
})
</script>
<template>
  <div v-if="busy" class="vinheta absolute inset-0 z-50 grid place-items-center" role="status" data-teste="atualizando"><Brasas /><div class="placa flex flex-col items-center p-6 text-center"><span class="relative mb-3 grid place-items-center"><Roda size="6.4rem" /><img src="/img/castelo-real.webp" alt="" class="absolute h-[3.9rem]"></span><b class="titulo text-[1.3rem] text-ouro">Atualizando o reino</b><p class="m-0 mt-1">Seu progresso e a partida salva serão mantidos.</p></div></div>
  <div v-else-if="update && failed" class="placa pointer-events-auto absolute bottom-[max(1rem,var(--sb))] right-[max(1rem,var(--sr))] z-40 flex max-w-[24rem] flex-col gap-3 p-4" role="status">
    <div><b class="titulo text-ouro">Nova versão disponível</b><p class="m-0 mt-1">Feche as outras abas do jogo e toque em atualizar.</p></div>
    <button class="btn btn-verde btn-peq" @click="go()">Atualizar agora</button>
  </div>
</template>
