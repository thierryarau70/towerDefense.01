<script setup lang="ts">
import { HALF } from '~/game/core/WorldMap'
import { PALETTES } from '~/game/data/controls'
import { poiKnown, region } from '~/game/systems/PoiSystem'
const g = useGameStore()
const a = useAccountStore()
const cv = ref<HTMLCanvasElement>()
const S = 720
const paint = mapDrawer(S)
const w = g.engine!.world!
const sel = ref(-1)
const LEG = [['aliada', 'Sua'], ['inimiga', 'Inimiga'], ['contestada', 'Sob ataque'], ['corrompida', 'Corrompida'], ['neutra', 'Livre']] as const
const places = w.map.pois.map((p, i) => ({ p, i })).filter(q => q.p.kind !== 'veio' && q.p.kind !== 'bau')
const pick = computed(() => {
  const q = w.map.pois[sel.value]
  if (!q) return null
  const k = poiKnown(w, q)
  return { name: k ? q.name : 'Lugar não reconhecido', state: k ? LEG.find(l => l[0] === region(w, q))![1] : 'Chegue perto para saber o que é', m: Math.round(Math.hypot(q.x - w.hero.x, q.z - w.hero.z)) }
})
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
  <Janela title="Mapa do vale" @close="g.closePanel()">
    <div class="flex items-start gap-4 portrait:flex-col">
      <button class="moldura relative block shrink-0 cursor-crosshair !rounded-lg portrait:w-full" aria-label="Toque em um ponto do mapa" data-teste="mapa-grande" @click="tap"><canvas ref="cv" :width="S" :height="S" class="block aspect-square w-[min(68dvh,52vw)] portrait:w-full" /></button>
      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <div class="flex flex-wrap gap-3"><button class="btn btn-peq btn-azul" data-teste="ver-castelo" @click="look(w.castle.x, w.castle.z + 5, 20)"><GIcon name="castle" size="1.2rem" />Ver o castelo</button><button class="btn btn-peq btn-azul" @click="g.closePanel(); g.engine!.lookAt(null)"><GIcon name="person" size="1.2rem" />Voltar ao herói</button></div>
        <section class="papel p-3"><template v-if="pick"><h3 class="m-0 text-[1.1rem]">{{ pick.name }}</h3><p class="num m-0 text-[.98rem]">{{ pick.state }}. A {{ pick.m }} m de você.</p></template><p v-else class="m-0">{{ spot.on ? 'Terreno aberto.' : 'Toque em um ponto para saber o que há ali.' }}</p>
          <button v-if="spot.on" class="btn btn-peq btn-verde mt-2.5" data-teste="ver-ponto" @click="look(spot.x, spot.z)">Ver de perto</button></section>
        <ul class="m-0 grid list-none gap-1 p-0 text-[.95rem]"><li v-for="l in LEG" :key="l[0]" class="flex items-center gap-2"><i class="size-3.5 rounded-full shadow-[0_0_0_.1rem_#0008]" :style="{ background: REGION_TONE[l[0]] }" />{{ l[1] }}</li><li class="flex items-center gap-2"><i class="size-3.5 rounded-full border-2 border-[#ff3a2c]" />Entrada da próxima horda</li></ul>
      </div>
    </div>
  </Janela>
</template>
