<script setup lang="ts">
/**
 * Guia da primeira partida. Cada passo se cumpre fazendo a ação no próprio jogo;
 * a horda espera (World.hold) e dá para pular a qualquer momento. O último aviso acompanha a primeira horda.
 */
const g = useGameStore()
const w = () => g.engine!.world!
const base = { x: 0, z: 0, cds: 0, n: 0, zoom: 0, t: 0 }
interface Step { icon: string; title: string; text: () => string; at?: () => string; done?: () => boolean; fight?: boolean }
const touch = computed(() => g.ui.touch)
const cds = () => Object.values(w().hero.cds).reduce((a, b) => a + b, 0)
const steps: Step[] = [
  { icon: 'castle', title: 'Proteja o castelo', text: () => 'Hordas sem fim vêm atacar a sua fortaleza. A partida só acaba quando o castelo cai; se o herói tombar, ele volta.' },
  { icon: 'running-ninja', title: 'Ande pelo vale', text: () => touch.value ? 'Arraste o polegar neste canto da tela para andar.' : `Use as teclas ${tecla('frente')} ${tecla('esquerda')} ${tecla('tras')} ${tecla('direita')} para andar. A roda do mouse aproxima e afasta a câmera.`, at: () => 'joystick', done: () => Math.hypot(w().hero.x - base.x, w().hero.z - base.z) > 4 },
  { icon: 'treasure-map', title: 'Aproxime e afaste', text: () => touch.value ? 'Toque em − e + para ver mais ou menos do vale. Juntar e abrir dois dedos também funciona.' : 'Use os botões − e + marcados, ou a roda do mouse, para ver mais ou menos do vale.', at: () => 'zoom', done: () => Math.abs((g.engine?.zoomGoal ?? 0) - base.zoom) > 1 },
  { icon: 'crossed-swords', title: 'Ataque', text: () => touch.value ? 'O herói ataca sozinho quem chega perto. O botão grande também ataca.' : 'O herói ataca sozinho quem chega perto. Para escolher o alvo, segure o botão esquerdo do mouse sobre ele.', at: () => 'atacar', done: () => w().input.attack },
  { icon: 'magic-swirl', title: 'Use a habilidade', text: () => `${touch.value ? 'Toque no botão marcado' : 'Aperte Q ou clique no botão marcado'} para usar ${w().hero.def.skills[0]!.name}. As outras são liberadas ao subir de nível.`, at: () => 'habilidade-q', done: () => cds() > base.cds + 0.05 },
  { icon: 'dodging', title: 'Desvie', text: () => `${touch.value ? 'Toque no botão marcado' : `Aperte ${tecla('esquiva')}`} para rolar para longe de um golpe. Gasta um pouco de energia.`, at: () => 'esquivar', done: () => w().hero.dashT > 0 },
  {
    icon: 'hammer-nails', title: 'Erga uma torre',
    text: () => g.engine?.build ? touch.value ? 'Arraste até um lugar livre perto da estrada e toque em Construir.' : 'Escolha um lugar livre perto da estrada e clique para construir.' : g.panel === 'construir' ? 'Escolha a Torre de Arqueiros.' : `Abra as construções no botão marcado${touch.value ? '' : ` ou com a tecla ${tecla('construir')}`}.`,
    at: () => g.engine?.build ? 'confirmar' : g.panel === 'construir' ? 'obra-torre_arqueiros' : 'construir', done: () => w().buildings.length > base.n,
  },
  {
    icon: 'watchtower', title: 'Melhore e mude de lugar',
    text: () => g.panel === 'construcao' ? 'Evoluir deixa a torre mais forte. Mover de lugar leva a torre para outro ponto, de graça, sempre entre as waves. Feche quando quiser.' : `${touch.value ? 'Toque' : 'Clique'} na torre que você ergueu para ver o que dá para fazer com ela.`,
    at: () => g.panel === 'construcao' ? 'mover' : '',
  },
  { icon: 'rally-the-troops', title: 'Conheça o exército', text: () => 'Neste painel você recruta soldados, dá formação e contrata construtores que reparam a base sozinhos.', at: () => 'exercito', done: () => g.panel === 'exercito' },
  { icon: 'flying-flag', title: 'Dê ordens', text: () => touch.value ? 'Segure o botão de ordens e arraste: a tropa segue você, defende o castelo ou avança.' : 'Esta barra diz à tropa o que fazer: seguir você, defender o castelo, avançar. As teclas de número também servem.', at: () => touch.value ? 'ordens' : 'barra-ordens' },
  { icon: 'treasure-map', title: 'Explore o vale', text: () => `${touch.value ? 'Toque no minimapa' : `Clique no minimapa ou aperte ${tecla('mapa')}`}. Dourado é lugar com o que fazer, vermelho tem guardas: visitar rende recursos e aliados.`, at: () => 'minimapa', done: () => g.panel === 'mapa' },
  { icon: 'knapsack', title: 'Equipe o herói', text: () => `${touch.value ? 'Toque na mochila' : `Abra a mochila ou aperte ${tecla('inventario')}`} para vestir o que cair dos inimigos e usar a forja.`, at: () => 'inventario', done: () => g.panel === 'inventario' },
  { icon: 'gold-mine', title: 'Seus recursos', text: () => 'Ouro, madeira, pedra e cristal pagam obras e tropas. Minas, fazendas e lugares do vale trazem mais.', at: () => 'recursos' },
  { icon: 'hunting-horn', title: 'Chame a horda', text: () => `Tudo pronto! ${touch.value ? 'Toque em Chamar' : 'Clique em Chamar ou aperte N'} para começar. O minimapa mostra em vermelho de onde os inimigos vêm.`, at: () => 'chamar-wave', done: () => w().wave.phase === 'combate' },
  { icon: 'trophy', title: 'Agora é com você', fight: true, text: () => 'A cada nível você escolhe uma carta. Chefes aparecem de tempos em tempos e deixam equipamentos. Entre as waves, conserte, evolua e mude as torres. Este guia fica em Ajuda.' },
]
const i = ref(0)
const s = computed(() => steps[i.value]!)
const body = ref('')
const ring = ref<{ x: number; y: number; w: number; h: number } | null>(null)
/** some enquanto outra janela ou cena pede atenção */
const show = computed(() => !g.cards && !g.cine && !g.result && (!g.panel || g.panel === 'construir' || g.panel === 'construcao'))

function enter() {
  const h = w().hero
  Object.assign(base, { x: h.x, z: h.z, cds: cds(), n: w().buildings.length, zoom: g.engine?.zoomGoal ?? 0, t: w().time })
  // no último aviso a partida já segue: a contagem da próxima horda não pode ficar presa
  if (s.value.fight) w().hold = false
  look()
}
function next() {
  g.click()
  if (i.value >= steps.length - 1) return g.endTutorial()
  i.value++
  enter()
}
function look() {
  body.value = s.value.text()
  const id = s.value.at?.()
  const r = id ? document.querySelector(`[data-teste="${id}"]`)?.getBoundingClientRect() : null
  ring.value = r && r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null
}
let t = 0
onMounted(() => {
  enter()
  t = window.setInterval(() => {
    if (!g.engine?.world || g.engine.world.over) return g.endTutorial()
    look()
    // quem chama a horda antes da hora vai direto ao último aviso
    if (w().wave.phase === 'combate' && !s.value.fight) { i.value = steps.length - 1; return enter() }
    if (s.value.fight && w().time - base.t > 45) return g.endTutorial()
    if (s.value.done?.()) next()
  }, 150)
})
onBeforeUnmount(() => clearInterval(t))
</script>
<template>
  <div v-if="show" class="pointer-events-none absolute inset-0 z-30" data-teste="tutorial">
    <div v-if="ring" class="absolute animate-[pulsa_.9s_infinite] rounded-[1rem] shadow-[0_0_0_.22rem_#ffe08a,0_0_1.6rem_.3rem_#ffd05a,inset_0_0_1rem_#ffd05a88]" :style="{ left: `${ring.x - 7}px`, top: `${ring.y - 7}px`, width: `${ring.w + 14}px`, height: `${ring.h + 14}px` }" />
    <div :key="i" class="papel pointer-events-auto absolute left-1/2 top-[calc(max(.5rem,var(--st))+7.4rem)] flex w-[27rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 items-start gap-3 p-3 portrait:top-[calc(max(.7rem,var(--st))+14.5rem)]" role="status">
      <GIcon :name="s.icon" size="2.8rem" class="mt-0.5 shrink-0" />
      <div class="min-w-0 flex-1 leading-tight">
        <div class="flex items-baseline justify-between gap-2"><b class="titulo text-[1.12rem]">{{ s.title }}</b><span class="num text-[.88rem]">{{ i + 1 }} de {{ steps.length }}</span></div>
        <p class="m-0 mt-0.5 text-[1.02rem]">{{ body }}</p>
        <div class="mt-2 flex items-center justify-between gap-3"><button class="btn btn-ferro btn-peq" data-teste="pular-tutorial" @click="g.endTutorial()">Pular tutorial</button><button class="btn btn-verde btn-peq" data-teste="proximo-tutorial" @click="next()">{{ i < steps.length - 1 ? 'Próximo' : 'Concluir' }}</button></div>
      </div>
    </div>
  </div>
</template>
