<script setup lang="ts">
import { saver } from '~/stores/account'
const emit = defineEmits<{ close: [] }>()
const g = useGameStore()
const a = useAccountStore()
const cloud = useCloudStore()
const s = a.settings
const Q = [['auto', 'Automática'], ['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']] as const
const T = [['autoAttack', 'Ataque automático'], ['autoSkills', 'Habilidades automáticas'], ['shake', 'Tremor de câmera'], ['numbers', 'Números de dano'], ['dayNight', 'Ciclo de dia e noite'], ['weather', 'Clima dinâmico'], ['battery', 'Economia de bateria'], ['leftHanded', 'Controles para canhotos'], ...(g.ui.touch ? [['cleanHud', 'Tela limpa (menos botões)'], ['minimap', 'Mostrar minimapa'], ['landscape', 'Pedir a tela deitada']] as const : [])] as const
const F = [[30, '30'], [45, '45'], [60, '60'], [0, 'Livre']] as const
const J = [['fixo', 'Fixo no canto'], ['movel', 'Nasce onde eu tocar']] as const
const file = ref<HTMLInputElement>()
const wipe = ref(false)
const msg = ref('')
const { ios } = useInstall()
const set = () => g.applySettings()
async function exp() {
  if (g.screen === 'jogo') await g.autosave()
  const blob = saver.exportFile(toRaw(a.account), await saver.loadRun())
  const name = `eternal-bastion-${new Date().toISOString().slice(0, 10)}.json`
  const f = new File([blob], name, { type: 'application/json' })
  // no iPhone instalado, o download direto não existe: a folha de compartilhamento salva em Arquivos
  if (ios && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }) } catch { /* cancelado */ }
    return
  }
  const u = URL.createObjectURL(blob)
  const l = Object.assign(document.createElement('a'), { href: u, download: name })
  l.click()
  setTimeout(() => URL.revokeObjectURL(u), 5000)
  msg.value = 'Progresso exportado.'
}
async function imp(e: Event) {
  const i = e.target as HTMLInputElement
  const f = i.files?.[0]
  i.value = ''
  if (!f) return
  try {
    const d = saver.parseFile(await f.text())
    a.account = d.account
    await a.save()
    if (d.run) await a.saveRun(d.run)
    else { await saver.clearRun(); a.setRun(null) }
    msg.value = 'Progresso importado.'
  } catch (x) { msg.value = (x as Error).message }
}
async function reset() {
  if (!wipe.value) { wipe.value = true; return }
  await cloud.forget()
  await saver.wipe()
  await a.load()
  wipe.value = false
  msg.value = 'Todo o progresso deste aparelho foi apagado.'
}
</script>
<template>
  <Janela title="Configurações" @close="emit('close')">
    <div class="flex flex-col gap-4 pt-1">
      <section class="papel p-3"><h3 class="mb-2 text-[1.08rem]">Gráficos</h3><div class="flex flex-wrap gap-3 px-1 pb-1.5"><button v-for="q in Q" :key="q[0]" class="btn btn-peq" :class="s.quality === q[0] && 'btn-ouro ligado'" :aria-pressed="s.quality === q[0]" @click="s.quality = q[0]; set()">{{ q[1] }}</button></div><p class="m-0 mt-1.5 text-[.95rem]">A opção automática ajusta a qualidade ao desempenho do aparelho.</p><div class="mt-2 flex flex-wrap items-center gap-3 px-1 pb-1.5"><b class="mr-1">Quadros por segundo</b><button v-for="f in F" :key="f[0]" class="btn btn-peq" :class="s.fps === f[0] && 'btn-ouro ligado'" :aria-pressed="s.fps === f[0]" :disabled="s.battery" @click="s.fps = f[0]; set()">{{ f[1] }}</button></div><p v-if="s.battery" class="m-0 text-[.95rem]">A economia de bateria fixa em 30, reduz a resolução e desliga o clima.</p></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Som</h3>
        <label v-for="v in ([['music', 'Música'], ['sfx', 'Efeitos'], ['ambient', 'Ambiente']] as const)" :key="v[0]" class="flex items-center gap-3 py-1.5"><span class="w-[5rem] font-bold">{{ v[1] }}</span><input v-model.number="s[v[0]]" type="range" min="0" max="1" step="0.05" class="h-8 flex-1 touch-pan-y accent-[#8a5a1c]" @input="set()" @change="v[0] === 'sfx' && g.click()"><b class="num w-12 text-right">{{ Math.round(s[v[0]] * 100) }}%</b></label></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Jogo</h3><div class="grid gap-x-6 sm:grid-cols-2"><label v-for="t in T" :key="t[0]" class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 border-b border-[#6b431a33] font-bold"><span>{{ t[1] }}</span><input v-model="s[t[0]]" type="checkbox" class="size-6 shrink-0 accent-[#4c7a2c]" @change="set()"></label></div>
        <div v-if="g.ui.touch" class="mt-2 flex flex-wrap items-center gap-3 px-1 pb-1.5"><b class="mr-1">Joystick</b><button v-for="j in J" :key="j[0]" class="btn btn-peq" :class="s.joystick === j[0] && 'btn-ouro ligado'" :aria-pressed="s.joystick === j[0]" :data-teste="`joystick-${j[0]}`" @click="s.joystick = j[0]; set()">{{ j[1] }}</button></div>
        <label v-if="s.shake" class="mt-1 flex items-center gap-3 py-1.5"><span class="font-bold">Força do tremor</span><input v-model.number="s.shakeK" type="range" min="0.2" max="1" step="0.1" class="h-8 flex-1 touch-pan-y accent-[#8a5a1c]" @change="set()"><b class="num w-12 text-right">{{ Math.round(s.shakeK * 100) }}%</b></label>
        <label class="mt-1 flex items-center gap-3 py-1.5"><span class="font-bold">Tamanho da interface</span><input v-model.number="s.hudScale" type="range" min="0.8" max="1.25" step="0.05" class="h-8 flex-1 touch-pan-y accent-[#8a5a1c]" @change="set()"><b class="num w-12 text-right">{{ Math.round(s.hudScale * 100) }}%</b></label></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Progresso</h3><p class="m-0 mb-3 text-[.98rem]">{{ cloud.meta?.token ? `Guardado neste aparelho e na conta de ${cloud.meta.nick}.` : 'Tudo fica guardado neste aparelho. Crie uma conta no menu inicial para jogar em outros, ou exporte um arquivo.' }}</p>
        <div class="flex flex-wrap gap-4 px-1 pb-1.5"><button class="btn btn-peq btn-azul" data-teste="exportar" @click="exp()"><GIcon name="cloud-upload" size="1.2rem" />Exportar</button><template v-if="g.screen === 'menu'"><button class="btn btn-peq btn-azul" @click="file?.click()"><GIcon name="cloud-download" size="1.2rem" />Importar</button><button class="btn btn-peq btn-rubro" @click="reset()">{{ wipe ? 'Confirmar: apagar tudo' : 'Apagar progresso' }}</button></template><input ref="file" type="file" accept="application/json,.json" class="hidden" data-teste="importar" @change="imp"></div>
        <p v-if="msg" class="m-0 mt-2 font-bold" role="status">{{ msg }}</p></section>
      <section class="px-1 text-[.92rem] text-areia">Ícones: game-icons.net (CC BY 3.0), por Lorc, Delapouite e outros autores. Fontes Cinzel e Alegreya Sans (OFL). Modelos, músicas e efeitos feitos para este jogo. <span class="whitespace-nowrap">Versão {{ $config.public.version }}.</span></section>
    </div>
  </Janela>
</template>
