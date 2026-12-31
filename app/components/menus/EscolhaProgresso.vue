<script setup lang="ts">
import type { Progress } from '~/stores/cloud'
const c = useCloudStore()
const busy = ref(false)
onMounted(() => c.review())
const sides = computed(() => [['aqui', 'Neste aparelho', c.conflict!.here], ['nuvem', 'Na sua conta', c.conflict!.cloud]] as ['aqui' | 'nuvem', string, Progress][])
async function pick(s: 'aqui' | 'nuvem') { busy.value = true; await c.choose(s); busy.value = false }
</script>
<template>
  <div class="vinheta absolute inset-0 z-40 grid place-items-center overflow-auto p-4" role="dialog" aria-label="Escolha qual progresso manter">
    <div class="placa flex max-w-[46rem] flex-col gap-3 p-5">
      <div class="text-center"><h2 class="dourado text-[1.7rem] leading-tight">Qual progresso manter?</h2><p class="m-0 text-areia">Os dois lados têm progresso diferente. O que não for escolhido será substituído.</p></div>
      <div class="grid gap-4 landscape:grid-cols-2">
        <section v-for="[id, name, p] in sides" :key="id" class="papel flex flex-col gap-1 p-4">
          <h3 class="text-[1.2rem]">{{ name }}</h3>
          <span class="num">Recorde: wave {{ p.account.stats.bestWave }}</span><span class="num">{{ fmt(p.account.points) }} pontos de legado</span><span class="num">{{ p.account.achievements.length }} conquistas</span><span class="num">{{ p.run ? `Partida em andamento na wave ${p.run.wave.n}` : 'Nenhuma partida em andamento' }}</span>
          <span v-if="p.at" class="num text-[.95rem]">{{ new Date(p.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) }}</span>
          <button class="btn btn-verde btn-peq mx-1 mb-1 mt-2" :disabled="busy" :data-teste="`manter-${id}`" @click="pick(id)">Manter este</button>
        </section>
      </div>
    </div>
  </div>
</template>
