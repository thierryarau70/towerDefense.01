<script setup lang="ts">
const g = useGameStore()
const { update, applyUpdate } = useInstall()
const later = ref(false)
const busy = ref(false)
async function go() {
  busy.value = true
  await g.autosave()
  await applyUpdate()
}
</script>
<template>
  <!-- só no menu: uma batalha nunca é interrompida para atualizar -->
  <div v-if="update && !later && g.screen === 'menu'" class="placa pointer-events-auto absolute bottom-[max(1rem,var(--sb))] right-[max(1rem,var(--sr))] z-40 flex max-w-[24rem] flex-col gap-3 p-4" role="status" data-teste="atualizacao">
    <div><b class="titulo text-ouro">Nova versão disponível</b><p class="m-0 mt-1">Seu progresso e a partida salva serão mantidos.</p></div>
    <div class="flex gap-4 px-1 pb-1"><button class="btn btn-verde btn-peq flex-1" :disabled="busy" @click="go()">Atualizar agora</button><button class="btn btn-peq" @click="later = true">Depois</button></div>
  </div>
</template>
