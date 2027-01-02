<script setup lang="ts">
import { saver } from '~/stores/account'
import { bindOf, KEY_IDS, KEYS, keyName, PALETTES, rebind, RESERVED, type KeyId, type PaletteId } from '~/game/data/controls'
const emit = defineEmits<{ close: [] }>()
const g = useGameStore()
const a = useAccountStore()
const cloud = useCloudStore()
const s = a.settings
const L = [['classico', 'Clássico'], ['pixel', 'Pixel art']] as const
const Q = [['auto', 'Automática'], ['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']] as const
const T = [['autoAttack', 'Ataque automático'], ['autoSkills', 'Habilidades automáticas'], ['autoCard', 'Escolher carta sozinho após 10 s'], ['shake', 'Tremor de câmera'], ['numbers', 'Números de dano'], ['dayNight', 'Ciclo de dia e noite'], ['weather', 'Clima dinâmico'], ['battery', 'Economia de bateria'], ['heroMark', 'Anel sob o herói'], ['edgeAlerts', 'Setas do que está fora da tela'], ['slowOrders', 'Tempo lento no menu de ordens'], ...(g.ui.touch ? [['leftHanded', 'Controles para canhotos'], ['cleanHud', 'Tela limpa (menos botões)'], ['minimap', 'Mostrar minimapa'], ['landscape', 'Pedir a tela deitada']] as const : [])] as const
const F = [[30, '30'], [45, '45'], [60, '60'], [0, 'Livre']] as const
const B = [['barHero', 'Herói'], ['barAllies', 'Tropas'], ['barFoes', 'Inimigos'], ['barWorks', 'Torres e construções']] as const
const W = [['auto', 'Automático'], ['sempre', 'Sempre'], ['nunca', 'Nunca']] as const
const look = computed(() => [['Aliado', PALETTES[s.palette].ally, 78, false], ['Inimigo', PALETTES[s.palette].foe, 52, true], ['Elite', PALETTES[s.palette].elite, 64, true]] as const)
/** o que costuma ajudar quem enxerga pouco, de uma vez só */
function easy() {
  Object.assign(s, { barSize: 1.5, barMarks: true, numSize: 1.3, contrast: true, plainFont: true, hudScale: Math.max(s.hudScale, 1.1) })
  set()
}
const J = [['fixo', 'Fixo no canto'], ['movel', 'Nasce onde eu tocar']] as const
const file = ref<HTMLInputElement>()
const wipe = ref(false)
const msg = ref('')
const { ios } = useInstall()
const set = () => g.applySettings()
const P = Object.entries(PALETTES) as [PaletteId, (typeof PALETTES)[PaletteId]][]
/** ação esperando a próxima tecla */
const wait = ref<KeyId | null>(null)
const bad = ref(false)
function grab(e: KeyboardEvent) {
  if (!wait.value) return
  e.preventDefault()
  e.stopPropagation()
  if (e.code === 'Escape') { wait.value = null; return }
  if ((bad.value = RESERVED.test(e.code))) return
  s.keys = rebind(s.keys, wait.value, e.code)
  wait.value = null
  set()
}
onMounted(() => window.addEventListener('keydown', grab, true))
onBeforeUnmount(() => window.removeEventListener('keydown', grab, true))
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
      <section class="papel p-3"><h3 class="mb-2 text-[1.08rem]">Gráficos</h3><div class="flex flex-wrap items-center gap-3 px-1 pb-1.5"><b class="mr-1">Estilo da partida</b><button v-for="l in L" :key="l[0]" class="btn btn-peq" :class="s.look === l[0] && 'btn-ouro ligado'" :aria-pressed="s.look === l[0]" :data-teste="`estilo-${l[0]}`" @click="s.look = l[0]; set()">{{ l[1] }}</button></div><p class="m-0 mb-2.5 mt-1 text-[.95rem]">Muda só o desenho da batalha. O menu continua igual.</p><div class="flex flex-wrap items-center gap-3 px-1 pb-1.5"><b class="mr-1">Qualidade</b><button v-for="q in Q" :key="q[0]" class="btn btn-peq" :class="s.quality === q[0] && 'btn-ouro ligado'" :aria-pressed="s.quality === q[0]" @click="s.quality = q[0]; set()">{{ q[1] }}</button></div><p class="m-0 mt-1.5 text-[.95rem]">A opção automática ajusta a qualidade ao desempenho do aparelho.</p><div class="mt-2 flex flex-wrap items-center gap-3 px-1 pb-1.5"><b class="mr-1">Quadros por segundo</b><button v-for="f in F" :key="f[0]" class="btn btn-peq" :class="s.fps === f[0] && 'btn-ouro ligado'" :aria-pressed="s.fps === f[0]" :disabled="s.battery" @click="s.fps = f[0]; set()">{{ f[1] }}</button></div><p v-if="s.battery" class="m-0 text-[.95rem]">A economia de bateria fixa em 30, reduz a resolução e desliga o clima.</p></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Som</h3>
        <label v-for="v in ([['music', 'Música'], ['sfx', 'Efeitos'], ['ui', 'Interface'], ['ambient', 'Ambiente'], ['voice', 'Falas']] as const)" :key="v[0]" class="flex items-center gap-3 py-1.5"><span class="w-[5rem] font-bold">{{ v[1] }}</span><input v-model.number="s[v[0]]" type="range" min="0" max="1" step="0.05" class="h-8 flex-1 touch-pan-y accent-ouro-velho" @input="set()" @change="v[0] === 'ui' ? g.click() : v[0] === 'sfx' && g.engine?.audio.play('espada')"><b class="num w-12 text-right">{{ Math.round(s[v[0]] * 100) }}%</b></label>
        <label class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 font-bold"><span>Legendas das falas</span><input v-model="s.captions" type="checkbox" class="size-6 shrink-0 accent-musgo" data-teste="legendas" @change="set()"></label>
        <label class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 font-bold"><span>Menos sons intensos<small class="block font-normal">Menos golpes e estrondos ao mesmo tempo. Os avisos continuam.</small></span><input v-model="s.softSound" type="checkbox" class="size-6 shrink-0 accent-musgo" data-teste="som-suave" @change="set()"></label></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Jogo</h3><div class="grid gap-x-6 sm:grid-cols-2"><label v-for="t in T" :key="t[0]" class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--color-ouro-fundo)_20%,transparent)] font-bold"><span>{{ t[1] }}</span><input v-model="s[t[0]]" type="checkbox" class="size-6 shrink-0 accent-musgo" @change="set()"></label></div>
        <div v-if="g.ui.touch" class="mt-2 flex flex-wrap items-center gap-3 px-1 pb-1.5"><b class="mr-1">Joystick</b><button v-for="j in J" :key="j[0]" class="btn btn-peq" :class="s.joystick === j[0] && 'btn-ouro ligado'" :aria-pressed="s.joystick === j[0]" :data-teste="`joystick-${j[0]}`" @click="s.joystick = j[0]; set()">{{ j[1] }}</button><button class="btn btn-peq btn-azul" data-teste="editar-controles" @click="g.padEdit = true">Mudar posição e tamanho</button></div>
        <label v-if="g.ui.touch" class="mt-1 flex items-center gap-3 py-1.5"><span class="font-bold">Sensibilidade do analógico</span><input v-model.number="s.joySens" type="range" min="0.7" max="1.8" step="0.1" class="h-8 flex-1 touch-pan-y accent-ouro-velho" @change="set()"><b class="num w-12 text-right">{{ Math.round(s.joySens * 100) }}%</b></label>
        <label v-if="s.shake" class="mt-1 flex items-center gap-3 py-1.5"><span class="font-bold">Força do tremor</span><input v-model.number="s.shakeK" type="range" min="0.2" max="1" step="0.1" class="h-8 flex-1 touch-pan-y accent-ouro-velho" @change="set()"><b class="num w-12 text-right">{{ Math.round(s.shakeK * 100) }}%</b></label>
        <label class="mt-1 flex items-center gap-3 py-1.5"><span class="font-bold">Tamanho da interface e das letras</span><input v-model.number="s.hudScale" type="range" min="0.8" max="1.25" step="0.05" class="h-8 flex-1 touch-pan-y accent-ouro-velho" @change="set()"><b class="num w-12 text-right">{{ Math.round(s.hudScale * 100) }}%</b></label></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Conforto e leitura</h3>
        <div class="grid gap-x-6 sm:grid-cols-2"><label class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--color-ouro-fundo)_20%,transparent)] font-bold"><span>Reduzir efeitos e movimento</span><input v-model="s.calm" type="checkbox" class="size-6 shrink-0 accent-musgo" data-teste="calma" @change="set()"></label><label class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--color-ouro-fundo)_20%,transparent)] font-bold"><span>Letra simples nos títulos</span><input v-model="s.plainFont" type="checkbox" class="size-6 shrink-0 accent-musgo" data-teste="letra" @change="set()"></label><label class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--color-ouro-fundo)_20%,transparent)] font-bold"><span>Alto contraste</span><input v-model="s.contrast" type="checkbox" class="size-6 shrink-0 accent-musgo" data-teste="contraste" @change="set()"></label></div>
        <div class="mt-2 flex flex-wrap items-center gap-3 px-1 pb-1.5"><b class="mr-1">Cores para daltonismo</b><button v-for="p in P" :key="p[0]" class="btn btn-peq" :class="s.palette === p[0] && 'btn-ouro ligado'" :aria-pressed="s.palette === p[0]" :data-teste="`cores-${p[0]}`" @click="s.palette = p[0]; set()"><i class="size-3.5 rounded-full shadow-[0_0_0_.1rem_#0009]" :style="{ background: p[1].ally }" /><i class="size-3.5 rounded-full shadow-[0_0_0_.1rem_#0009]" :style="{ background: p[1].foe }" />{{ p[1].name }}</button></div>
        <p class="m-0 text-[.95rem]">As cores valem para as barras de vida, o minimapa e os avisos de ataque no chão.</p></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Barras de vida e números</h3>
        <div class="cova my-2 flex flex-wrap items-end justify-center gap-x-6 gap-y-2 p-3" aria-hidden="true"><div v-for="l in look" :key="l[0]" class="text-center text-[.9rem] font-bold text-osso">{{ l[0] }}<div class="amostra" :class="s.barMarks && 'marcada'" :style="{ width: `${5 * s.barSize}rem`, height: `${.72 * s.barSize}rem` }"><i :class="s.barMarks && l[3] && 'listrada'" :style="{ width: `${l[2]}%`, backgroundColor: l[1] }" /></div></div><b v-if="s.numbers" class="num leading-none text-white [text-shadow:0_0_.2rem_#000,0_.1rem_0_#000]" :style="{ fontSize: `${1.4 * s.numSize}rem` }">248</b></div>
        <label class="mt-1 flex items-center gap-3 py-1.5"><span class="font-bold">Tamanho das barras</span><input v-model.number="s.barSize" type="range" min="0.7" max="2" step="0.1" class="h-8 flex-1 touch-pan-y accent-ouro-velho" data-teste="barra-tamanho" @change="set()"><b class="num w-12 text-right">{{ Math.round(s.barSize * 100) }}%</b></label>
        <div v-for="b in B" :key="b[0]" class="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-1 py-1.5" role="group" :aria-label="b[1]"><b>{{ b[1] }}</b><span class="flex gap-2.5"><button v-for="w in W" :key="w[0]" class="btn btn-peq" :class="s[b[0]] === w[0] && 'btn-ouro ligado'" :aria-pressed="s[b[0]] === w[0]" :data-teste="`${b[0]}-${w[0]}`" @click="s[b[0]] = w[0]; set()">{{ w[1] }}</button></span></div>
        <p class="m-0 mt-2.5 text-[.95rem]">No automático, herói, elites e torres mostram a barra sempre; os outros, só quando feridos. Chefes têm a barra sobre a cabeça e também no alto da tela. O castelo, só no alto.</p>
        <div class="mt-1"><label class="flex min-h-[2.7rem] cursor-pointer items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--color-ouro-fundo)_20%,transparent)] font-bold"><span>Marcas nas barras, para não depender da cor</span><input v-model="s.barMarks" type="checkbox" class="size-6 shrink-0 accent-musgo" data-teste="barra-marcas" @change="set()"></label></div>
        <p class="m-0 mt-1 text-[.95rem]">Um corte a cada quarto de vida, e listras na barra dos inimigos.</p>
        <label v-if="s.numbers" class="mt-1 flex items-center gap-3 py-1.5"><span class="font-bold">Tamanho dos números de dano</span><input v-model.number="s.numSize" type="range" min="0.7" max="2" step="0.1" class="h-8 flex-1 touch-pan-y accent-ouro-velho" data-teste="numero-tamanho" @change="set()"><b class="num w-12 text-right">{{ Math.round(s.numSize * 100) }}%</b></label>
        <button class="btn btn-peq btn-azul mt-2" data-teste="leitura-facil" @click="easy()"><GIcon name="all-seeing-eye" size="1.2rem" />Aplicar leitura fácil</button><p class="m-0 mt-3 text-[.95rem]">Liga de uma vez barras e números maiores, marcas, alto contraste e letra simples. Dá para ajustar cada um depois.</p></section>
      <section v-if="!g.ui.touch" class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Teclas</h3><p class="m-0 mb-2 text-[.95rem]" role="status">{{ bad ? 'Essa tecla é usada pelo jogo ou pelo navegador. Escolha outra.' : wait ? `Aperte a nova tecla para ${KEYS[wait][0].toLowerCase()}. Esc cancela.` : 'Clique em uma ação e aperte a tecla nova. Setas andam e 1 a 7 dão ordens, sempre.' }}</p>
        <div class="grid gap-x-6 sm:grid-cols-2"><div v-for="k in KEY_IDS" :key="k" class="flex min-h-[2.7rem] items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--color-ouro-fundo)_20%,transparent)] font-bold"><span>{{ KEYS[k][0] }}</span><button class="btn btn-peq min-w-[4.6rem]" :class="wait === k && 'btn-ouro ligado'" :aria-label="`Trocar a tecla de ${KEYS[k][0]}`" :data-teste="`tecla-${k}`" @click="bad = false; wait = wait === k ? null : k">{{ wait === k ? '...' : keyName(bindOf(s.keys, k)) }}</button></div></div>
        <button class="btn btn-peq mt-3" @click="s.keys = {}; set()">Voltar às teclas originais</button></section>
      <section class="papel p-3"><h3 class="mb-1 text-[1.08rem]">Progresso</h3><p class="m-0 mb-3 text-[.98rem]">{{ cloud.meta?.token ? `Guardado neste aparelho e na conta de ${cloud.meta.nick}.` : 'Tudo fica guardado neste aparelho. Crie uma conta no menu inicial para jogar em outros, ou exporte um arquivo.' }}</p>
        <div class="flex flex-wrap gap-4 px-1 pb-1.5"><button class="btn btn-peq btn-azul" data-teste="exportar" @click="exp()"><GIcon name="cloud-upload" size="1.2rem" />Exportar</button><template v-if="g.screen === 'menu'"><button class="btn btn-peq btn-azul" @click="file?.click()"><GIcon name="cloud-download" size="1.2rem" />Importar</button><button class="btn btn-peq btn-rubro" @click="reset()">{{ wipe ? 'Confirmar: apagar tudo' : 'Apagar progresso' }}</button></template><input ref="file" type="file" accept="application/json,.json" class="hidden" data-teste="importar" @change="imp"></div>
        <p v-if="msg" class="m-0 mt-2 font-bold" role="status">{{ msg }}</p></section>
      <section class="px-1 text-[.92rem] text-areia">Ícones: game-icons.net (CC BY 3.0), por Lorc, Delapouite e outros autores. Fontes Jersey 20, Jacquard 24 e Alegreya Sans (OFL). Modelos e músicas feitos para este jogo. Armas e magias com gravações em domínio público (freesound.org e opengameart.org). Falas escritas para este jogo e ditas por vozes geradas por computador (HeyGen). <span class="whitespace-nowrap">Versão {{ $config.public.version }}.</span></section>
    </div>
  </Janela>
</template>
