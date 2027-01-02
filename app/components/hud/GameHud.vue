<script setup lang="ts">
import { BALANCE } from '~/game/data/balance'
const g = useGameStore()
const a = useAccountStore()
const h = computed(() => g.hud)
const { px, pos, place } = usePads()
const quiet = computed(() => !!g.boss || g.cine)
/** celular com a tela limpa: o que é pouco usado vai para o menu recolhido */
const clean = computed(() => g.ui.touch && a.settings.cleanHud)
const map = computed(() => a.settings.minimap || !g.ui.touch)
</script>
<template>
  <div v-if="h" class="pointer-events-none absolute inset-0 transition-opacity duration-300" :class="quiet && 'opacity-0'">
    <!-- com um chefe vivo as bordas escurecem na cor dele -->
    <Transition name="some"><div v-if="h.boss" class="absolute inset-0" :class="(h.boss.phase >= 3 || (h.boss.bars > 1 && h.boss.bar === 1)) && 'animate-[pulsa_2.2s_infinite]'" :style="{ background: `radial-gradient(ellipse at 50% 52%, transparent 52%, color-mix(in srgb, ${h.boss.color} 26%, #05030a) 128%)` }" /></Transition>
    <!-- alerta de vida baixa -->
    <div v-if="h.hero.danger" class="absolute inset-0 animate-[pulsa_1s_infinite] shadow-[inset_0_0_9rem_1rem_#a3101099]" />

    <template v-if="g.ui.touch">
      <Joystick />
    </template>

    <EdgeAlerts v-if="!quiet && !h.build" :h="h" />
    <HeroPlate :h="h" :slim="clean" class="absolute left-[max(.8rem,var(--sl))] top-[max(.7rem,var(--st))]" />
    <WaveMini v-if="clean" :h="h" class="absolute left-1/2 top-[max(.5rem,var(--st))] z-10 -translate-x-1/2 portrait:left-[max(.8rem,var(--sl))] portrait:top-[calc(max(.7rem,var(--st))+6.4rem)] portrait:translate-x-0 portrait:!items-start" />
    <WavePlate v-else :h="h" class="absolute left-1/2 top-[max(.5rem,var(--st))] -translate-x-1/2 portrait:left-[37%] portrait:top-[calc(max(.7rem,var(--st))+7.6rem)]" />
    <BossBar v-if="h.boss" :b="h.boss" :class="clean ? 'top-[calc(max(.5rem,var(--st))+3.6rem)] portrait:top-[calc(max(.7rem,var(--st))+14rem)]' : 'top-[calc(max(.5rem,var(--st))+8.2rem)] portrait:top-[calc(max(.7rem,var(--st))+15.4rem)]'" class="absolute left-1/2 -translate-x-1/2" />

    <div class="absolute right-[max(.8rem,var(--sr))] top-[max(.6rem,var(--st))] flex flex-col items-end gap-2">
      <ResourceBar :h="h" :slim="clean" />
      <div class="flex items-start gap-2">
        <div class="pointer-events-auto flex flex-col gap-2 max-[700px]:flex-row">
          <button v-dica="{ title: 'Pausar', text: 'Congela a batalha e abre o menu.', rows: [['Tecla', tecla('pausa')]] }" class="selo quadrado" :style="{ '--d': clean ? '2.9rem' : '2.7rem' }" aria-label="Pausar" data-teste="pausa" @click="g.openPanel('pausa')"><GIcon name="pause-button" size="58%" /></button>
          <MoreMenu v-if="clean" :h="h" />
          <template v-else><button v-dica="{ title: 'Velocidade', text: 'Alterna entre 1x, 1,5x, 2x e 3x.', rows: [['Tecla', tecla('velocidade')]] }" class="selo quadrado" style="--d: 2.7rem" :class="h.speed > 1 && 'ligado'" aria-label="Velocidade do jogo" @click="g.toggleSpeed()"><span class="num text-[1rem]">{{ dec(h.speed) }}x</span></button>
          <button class="selo quadrado" style="--d: 2.7rem" :class="a.settings.autoAttack && 'ligado'" aria-label="Ataque automático" :aria-pressed="a.settings.autoAttack" v-dica="{ title: 'Ataque automático', text: 'O herói ataca sozinho o inimigo mais próximo.', rows: [['Tecla', tecla('auto')]] }" @click="g.toggleAuto()"><span class="titulo text-[.78rem]">Auto</span></button></template>
        </div>
        <!-- o − e o + ficam nos cantos vazios do minimapa redondo, longe dos botões de habilidade -->
        <div class="relative flex flex-col items-end">
          <MiniMap v-if="map" :slim="clean" />
          <div class="flex" :class="map ? 'absolute inset-x-[-.3rem] bottom-[-.5rem] justify-between' : 'pointer-events-auto gap-3'" data-teste="zoom" role="group" aria-label="Zoom da câmera">
            <button class="selo quadrado pointer-events-auto" style="--d: 2.3rem" aria-label="Afastar a câmera" data-teste="zoom-menos" v-dica="{ title: 'Afastar', text: 'Mostra mais do vale. Também com a roda do mouse ou juntando dois dedos.' }" @click="g.engine?.addZoom(1.2)"><span class="num text-[1.4rem] leading-none">−</span></button>
            <button class="selo quadrado pointer-events-auto" style="--d: 2.3rem" aria-label="Aproximar a câmera" data-teste="zoom-mais" v-dica="{ title: 'Aproximar', text: 'Chega perto do herói. Também com a roda do mouse ou abrindo dois dedos.' }" @click="g.engine?.addZoom(0.83)"><span class="num text-[1.4rem] leading-none">+</span></button>
          </div>
        </div>
      </div>
    </div>

    <Notices class="absolute left-[max(.8rem,var(--sl))] top-[calc(max(.7rem,var(--st))+8rem)] portrait:top-[calc(max(.7rem,var(--st))+19rem)]" />

    <SandboxPanel v-if="h.mode.id === 'sandbox' && !g.panel" class="absolute left-[max(.8rem,var(--sl))] top-[calc(max(.7rem,var(--st))+12.5rem)] z-20 portrait:top-[calc(max(.7rem,var(--st))+23rem)]" />

    <Transition name="some"><div v-if="g.word" :key="g.word.id" class="palavra titulo" @animationend="g.word = null">{{ g.word.text }}</div></Transition>

    <EventCard v-if="h.ask && !h.build" :h="h" />

    <button v-if="h.away && !g.panel" class="btn btn-azul btn-peq pointer-events-auto absolute left-1/2 top-[30%] -translate-x-1/2" data-teste="voltar-heroi" @click="g.engine?.lookAt(null)"><GIcon name="person" size="1.2rem" />Voltar ao herói</button>

    <!-- herói caído -->
    <div v-if="!h.hero.alive" class="faixa-souls absolute inset-x-0 top-[34%] py-6 text-center">
      <div class="titulo souls mb-2 text-[clamp(1.8rem,7vw,4.6rem)] uppercase leading-none" style="--k: #c0261e">Você tombou</div>
      <div class="num text-[1.15rem] [text-shadow:0_0_.4rem_#000]">De volta à fortaleza em {{ Math.ceil(h.hero.respawn) }} s. O exército continua lutando.</div>
    </div>

    <BuildControls v-if="h.build" :h="h" />
    <template v-else>
      <!-- interação -->
      <div v-if="h.near && !g.panel" class="absolute left-1/2 flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2" :class="g.ui.touch ? 'bottom-[calc(5.4rem+var(--sb))] portrait:bottom-[calc(17rem+var(--sb))]' : 'bottom-[7.4rem]'">
        <button v-if="h.near.alt" class="btn btn-peq pointer-events-auto" data-teste="interagir-2" @click="g.engine?.interact(true)">{{ h.near.alt.label }}<span class="tecla">Shift {{ tecla('interagir') }}</span></button>
        <button class="btn btn-ouro pointer-events-auto" data-teste="interagir" @click="g.engine?.interact()"><GIcon name="hand" />{{ h.near.label }}<CostTag v-if="h.near.cost" :cost="h.near.cost" :have="h.res" dark /><span class="tecla">{{ tecla('interagir') }}</span></button>
      </div>

      <!-- barra de combate no computador -->
      <div v-if="!g.ui.touch" class="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-end gap-3">
        <button class="selo pointer-events-auto" style="--d: 3.4rem; --k: var(--color-musgo)" :class="!h.hero.canDodge && 'opacity-60'" aria-label="Esquivar" data-teste="esquivar" v-dica="{ title: 'Esquivar', text: 'Rolamento rápido que atravessa inimigos e evita dano. Gasta energia.', art: `esquiva-${g.engine!.world!.hero.cls}`, tags: [['ghost', 'Atravessa'], ['shield', 'Sem dano']], key: tecla('esquiva'), stats: [{ icon: 'running-ninja', v: `${BALANCE.hero.dodgeCost} de energia`, bad: !h.hero.canDodge }] }" @click="g.engine?.dodge()"><GIcon name="dodging" size="62%" /><span class="tecla">{{ tecla('esquiva') }}</span></button>
        <button v-if="h.hero.block" class="selo pointer-events-auto" style="--d: 3.4rem; --k: var(--color-mana)" :class="h.hero.blocking && 'ligado'" aria-label="Bloquear com o escudo" v-dica="{ title: 'Bloquear', text: `Segure para erguer o escudo: só passa ${BALANCE.hero.guard.through * 100}% do dano que vem da frente. Erguer no instante do golpe apara tudo e libera um contra-ataque.`, rows: [['Tecla', tecla('bloqueio')]] }" @pointerdown.prevent="g.engine!.touchBlock = true" @pointerup="g.engine!.touchBlock = false" @pointerleave="g.engine!.touchBlock = false"><GIcon name="shield" size="60%" /><span class="tecla">{{ tecla('bloqueio') }}</span></button>
        <SkillButton v-for="s in h.skills" :key="s.slot" :s="s" :size="s.slot === 'r' ? '4.7rem' : '4.1rem'" />
      </div>
      <ActionPad v-else :h="h" />

      <CommandBar v-if="h.mode.army" :h="h" class="absolute" :class="g.ui.touch ? !pos('tropas') && [a.settings.leftHanded ? 'right-[calc(var(--jy)+2.2rem+var(--sr))] portrait:right-[max(.8rem,var(--sr))]' : 'left-[calc(var(--jy)+2.2rem+var(--sl))] portrait:left-[max(.8rem,var(--sl))]', 'bottom-[calc(.9rem+var(--sb))] portrait:bottom-[calc(var(--jy)+.4rem+var(--sb))]'] : 'bottom-3 left-[max(.8rem,var(--sl))]'" :style="g.ui.touch ? { '--jy': `calc(${px(116)} + 32px)`, opacity: a.settings.padAlpha, ...place('tropas', '3.9rem', '2rem') } : {}" />
      <div class="pointer-events-auto absolute flex gap-2.5" :class="g.ui.touch ? ['flex-col landscape:flex-row', !pos('construir') && ['top-[calc(max(.6rem,var(--st))+13.6rem)] max-[700px]:top-[calc(max(.6rem,var(--st))+11rem)] landscape:top-auto landscape:bottom-[calc(.9rem+var(--sb))] right-[max(.8rem,var(--sr))]', a.settings.leftHanded ? 'landscape:right-auto landscape:left-[calc(var(--ac)+var(--sl))]' : 'landscape:right-[calc(var(--ac)+var(--sr))]']] : 'bottom-3 right-[max(.8rem,var(--sr))]'" :style="g.ui.touch ? { '--ac': `calc(${px(232)} + 18px)`, opacity: a.settings.padAlpha, ...place('construir', clean ? '2rem' : '4rem', '2rem') } : {}">
        <button v-if="h.mode.build" class="selo quadrado" style="--d: 3.5rem; --k: #7d5a34" aria-label="Construir" v-dica="{ title: 'Construir', text: 'Torres, barreiras, quartéis e economia. O tempo corre mais devagar enquanto você posiciona.', rows: [['Tecla', tecla('construir')]] }" data-teste="construir" @click="g.openPanel('construir')"><GIcon name="hammer-nails" size="64%" /><span class="tecla">{{ tecla('construir') }}</span></button>
        <button v-if="!clean" v-dica="{ title: 'Inventário', text: 'Equipe o herói e use a forja.', rows: [['Tecla', tecla('inventario')]] }" class="selo quadrado" style="--d: 3.5rem; --k: #4a3a6a" aria-label="Inventário" data-teste="inventario" @click="g.openPanel('inventario')"><GIcon name="knapsack" size="64%" /><span class="tecla">{{ tecla('inventario') }}</span><span v-if="h.bag" class="num absolute -right-1.5 -top-2 rounded-md bg-carvao px-1.5 text-[.8rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">{{ h.bag }}</span></button>
      </div>
    </template>
    <RadialOrders v-if="g.radial && !quiet && !g.panel" :x="g.radial.x" :y="g.radial.y" :id="g.radial.id" />
  </div>
</template>
