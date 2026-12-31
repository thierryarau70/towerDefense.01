<script setup lang="ts">
const g = useGameStore()
const { update, checkUpdate, applyUpdate, tried, saveOffline } = useInstall()
const busy = ref(false)
const failed = ref(false)
async function go(clean = false) {
  if (busy.value) return
  busy.value = true
  await applyUpdate(clean).catch(() => { busy.value = false; failed.value = true })
}
// este componente só existe no menu: a batalha nunca é interrompida, e a partida já está salva aqui
watch(() => update.value && !g.page && !g.load, (v) => {
  if (!v) return
  // recarregar já não bastou uma vez: oferece o botão em vez de repetir
  if (tried()) failed.value = true
  else void go()
}, { immediate: true })
const seen = () => { if (!document.hidden) void checkUpdate() }
onMounted(() => {
  void checkUpdate()
  void saveOffline()
  document.addEventListener('visibilitychange', seen)
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', seen))
</script>
<template>
  <div v-if="busy" class="vinheta absolute inset-0 z-50 grid place-items-center" role="status" data-teste="atualizando"><Brasas /><div class="placa flex flex-col items-center p-6 text-center"><span class="relative mb-3 grid place-items-center"><Roda size="6.4rem" /><img src="/img/castelo-real.webp" alt="" class="absolute h-[3.9rem]"></span><b class="titulo text-[1.3rem] text-ouro">Atualizando o reino</b><p class="m-0 mt-1">Seu progresso e a partida salva serão mantidos.</p></div></div>
  <div v-else-if="update && failed" class="placa pointer-events-auto absolute bottom-[max(1rem,var(--sb))] right-[max(1rem,var(--sr))] z-40 flex max-w-[24rem] flex-col gap-3 p-4" role="status">
    <div><b class="titulo text-ouro">Nova versão disponível</b><p class="m-0 mt-1">Toque em atualizar para trocar. Seu progresso será mantido.</p></div>
    <button class="btn btn-verde btn-peq" @click="go(true)">Atualizar agora</button>
  </div>
</template>
