<script setup lang="ts">
import { HALF } from '~/game/core/WorldMap'
import { PALETTES } from '~/game/data/controls'
import { poiAction, poiKnown, poiTodo, region } from '~/game/systems/PoiSystem'
const g = useGameStore()
const a = useAccountStore()
const cv = ref<HTMLCanvasElement>()
const S = 720
const paint = mapDrawer(S)
const w = g.engine!.world!
const sel = ref(-1)
const LEG = [['aliada', 'Sua'], ['inimiga', 'Inimiga'], ['contestada', 'Sob ataque'], ['corrompida', 'Corrompida'], ['neutra', 'Livre']] as const
const TONES = [['fazer', 'Há o que fazer'], ['lutar', 'Guardas a derrotar'], ['seu', 'Já é seu'], ['nada', 'Nada por enquanto']] as const
const places = w.map.pois.map((p, i) => ({ p, i })).filter(q => q.p.kind !== 'veio' && q.p.kind !== 'bau')
const pick = computed(() => {
  const q = w.map.pois[sel.value]
  if (!q) return null
  const k = poiKnown(w, q)
  return { name: k ? q.name : 'Lugar não reconhecido', state: k ? LEG.find(l => l[0] === region(w, q))![1] : 'Chegue perto para saber o que é', m: away(q), act: k && poiTodo(w, q) === 'lutar' ? 'Derrote os guardas' : k ? poiAction(w, q) : null }
})
const away = (q: { x: number; z: number }) => Math.round(Math.hypot(q.x - w.hero.x, q.z - w.hero.z))
/** lugares que pedem uma visita agora, do mais perto ao mais longe */
const todo = w.map.pois.map((p, i) => ({ p, i, t: placeTone(w, p), d: away(p) })).filter(q => q.p.kind !== 'bau' && q.p.kind !== 'veio' && (q.t === 'fazer' || q.t === 'lutar')).sort((m, n) => m.d - n.d)
function go(i: number) {
  const q = w.map.pois[i]!
  Object.assign(spot, { x: q.x, z: q.z, on: true })
  sel.value = i
  draw()
}
function look(x: number, z: number, t = 8) {
  g.closePanel()
  g.engine!.lookAt({ x, z }, t)
}
const spot = reactive({ x: 0, z: 0, on: false })
function tap(e: MouseEvent) {
  const r = cv.value!.getBoundingClientRect()
  spot.x = ((e.clientX - r.left) / r.width) * HALF * 2 - HALF
  spot.z = ((e.clientY - r.top) / r.height) * HALF * 2 - HALF
  spot.on = true
  const d = places.map(q => ({ i: q.i, d: Math.hypot(q.p.x - spot.x, q.p.z - spot.z) })).sort((m, n) => m.d - n.d)[0]
  sel.value = d && d.d < 11 ? d.i : -1
  draw()
}
function draw() {
  const x = cv.value?.getContext('2d')
  if (!x) return
  paint(w, x, PALETTES[a.settings.palette])
  if (!spot.on) return
  const P = (v: number) => ((v + HALF) / (HALF * 2)) * S
  x.strokeStyle = '#fff3c8'
  x.lineWidth = 4
  x.beginPath()
  x.arc(P(spot.x), P(spot.z), 17, 0, 6.3)
  x.stroke()
}
onMounted(draw)
</script>
<template>
  <Janela title="Mapa do vale" wide @close="g.closePanel()">
    <div class="flex items-start gap-4 portrait:flex-col">
      <button class="moldura relative block shrink-0 cursor-crosshair !rounded-lg portrait:w-full" aria-label="Toque em um ponto do mapa" data-teste="mapa-grande" @click="tap"><canvas ref="cv" :width="S" :height="S" class="block aspect-square w-[min(68dvh,52vw,40rem)] portrait:w-full" /></button>
      <div class="flex min-w-0 flex-1 flex-col gap-3 landscape:min-w-[14rem] portrait:w-full">
        <div class="flex flex-wrap gap-3"><button class="btn btn-peq btn-azul" data-teste="ver-castelo" @click="look(w.castle.x, w.castle.z + 5, 20)"><GIcon name="castle" size="1.2rem" />Ver o castelo</button><button class="btn btn-peq btn-azul" @click="g.closePanel(); g.engine!.lookAt(null)"><GIcon name="person" size="1.2rem" />Voltar ao herói</button></div>
        <section class="papel p-3"><template v-if="pick"><h3 class="m-0 text-[1.1rem]">{{ pick.name }}</h3><p class="num m-0 text-[.98rem]">{{ pick.state }}. A {{ pick.m }} m de você.</p><p v-if="pick.act" class="m-0 text-[.98rem] font-bold">{{ pick.act }}</p></template><p v-else class="m-0">{{ spot.on ? 'Terreno aberto.' : 'Toque em um ponto para saber o que há ali.' }}</p>
          <button v-if="spot.on" class="btn btn-peq btn-verde mt-2.5" data-teste="ver-ponto" @click="look(spot.x, spot.z)">Ver de perto</button></section>
        <section v-if="todo.length"><h3 class="m-0 mb-1.5 text-[1.05rem]">Lugares para visitar</h3>
          <ul class="m-0 grid max-h-[15rem] list-none grid-cols-[minmax(0,1fr)] gap-1.5 overflow-y-auto p-0 landscape:max-h-[26dvh]"><li v-for="q in todo" :key="q.i"><button class="papel flex min-h-11 w-full items-center gap-2.5 px-2.5 py-1 text-left" :aria-pressed="sel === q.i" data-teste="lugar" @click="go(q.i)"><i class="grid size-8 shrink-0 place-items-center rounded-full text-[#1d1007]" :style="{ background: PLACE_TONE[q.t] }"><GIcon :name="PLACE_ICON[q.p.kind]!" size="1.3rem" /></i><span class="min-w-0 flex-1 leading-tight">{{ q.p.name }}</span><span class="num shrink-0">{{ q.d }} m</span></button></li></ul></section>
        <ul class="m-0 grid list-none gap-1 p-0 text-[.95rem]"><li v-for="l in TONES" :key="l[0]" class="flex items-center gap-2"><i class="size-3.5 rounded-full shadow-[0_0_0_.1rem_#0008]" :style="{ background: PLACE_TONE[l[0]] }" />{{ l[1] }}</li><li class="flex items-center gap-2"><i class="size-3.5 rounded-full border-2 border-[#ff3a2c]" />Entrada da próxima horda</li></ul>
      </div>
    </div>
  </Janela>
</template>
