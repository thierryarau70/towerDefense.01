<script setup lang="ts">
import { BALANCE } from '~/game/data/balance'
const g = useGameStore()
const a = useAccountStore()
const h = computed(() => g.hud)
const quiet = computed(() => !!g.boss || g.cine)
/** celular com a tela limpa: o que é pouco usado vai para o menu recolhido */
const clean = computed(() => g.ui.touch && a.settings.cleanHud)
</script>
<template>
  <div v-if="h" class="pointer-events-none absolute inset-0 transition-opacity duration-300" :class="quiet && 'opacity-0'">
    <!-- alerta de vida baixa -->
    <div v-if="h.hero.danger" class="absolute inset-0 animate-[pulsa_1s_infinite] shadow-[inset_0_0_9rem_1rem_#a3101099]" />

    <template v-if="g.ui.touch">
      <Joystick :class="a.settings.leftHanded ? 'right-0' : 'left-0'" />
    </template>

    <HeroPlate :h="h" :slim="clean" class="absolute left-[max(.8rem,var(--sl))] top-[max(.7rem,var(--st))]" />
    <WavePlate :h="h" :slim="clean" class="absolute left-1/2 top-[max(.5rem,var(--st))] -translate-x-1/2 portrait:left-[37%] portrait:top-[calc(max(.7rem,var(--st))+7.6rem)]" />
    <BossBar v-if="h.boss" :b="h.boss" class="absolute left-1/2 top-[calc(max(.5rem,var(--st))+7.2rem)] -translate-x-1/2 portrait:top-[calc(max(.7rem,var(--st))+13.6rem)]" />

    <div class="absolute right-[max(.8rem,var(--sr))] top-[max(.6rem,var(--st))] flex flex-col items-end gap-2">
      <ResourceBar :h="h" :slim="clean" />
      <div class="flex items-start gap-2">
        <div class="pointer-events-auto flex flex-col gap-2 max-[700px]:flex-row">
          <button v-dica="{ title: 'Pausar', text: 'Congela a batalha e abre o menu.', rows: [['Tecla', 'P']] }" class="selo quadrado" :style="{ '--d': clean ? '2.9rem' : '2.7rem' }" aria-label="Pausar" data-teste="pausa" @click="g.openPanel('pausa')"><GIcon name="pause-button" size="58%" /></button>
          <MoreMenu v-if="clean" :h="h" />
          <template v-else><button v-dica="{ title: 'Velocidade', text: 'Alterna entre 1x, 1,5x e 2x.', rows: [['Tecla', 'G']] }" class="selo quadrado" style="--d: 2.7rem" :class="h.speed > 1 && 'ligado'" aria-label="Velocidade do jogo" @click="g.toggleSpeed()"><span class="num text-[1rem]">{{ dec(h.speed) }}x</span></button>
          <button class="selo quadrado" style="--d: 2.7rem" :class="a.settings.autoAttack && 'ligado'" aria-label="Ataque automático" :aria-pressed="a.settings.autoAttack" v-dica="{ title: 'Ataque automático', text: 'O herói ataca sozinho o inimigo mais próximo.', rows: [['Tecla', 'V']] }" @click="g.toggleAuto()"><span class="titulo text-[.78rem]">Auto</span></button></template>
        </div>
        <MiniMap v-if="a.settings.minimap || !g.ui.touch" :slim="clean" />
      </div>
    </div>

    <Notices class="absolute left-[max(.8rem,var(--sl))] top-[calc(max(.7rem,var(--st))+8rem)] portrait:top-[calc(max(.7rem,var(--st))+15rem)]" />

    <Transition name="some"><div v-if="g.word" :key="g.word.id" class="palavra titulo" @animationend="g.word = null">{{ g.word.text }}</div></Transition>

    <EventCard v-if="h.ask && h.event" :h="h" />

    <!-- herói caído -->
    <div v-if="!h.hero.alive" class="absolute inset-x-0 top-[40%] text-center">
      <div class="titulo text-[2rem] text-[#ffb0a0] [text-shadow:0_.15rem_.4rem_#000]">Você tombou</div>
      <div class="num text-[1.15rem] [text-shadow:0_0_.4rem_#000]">De volta à fortaleza em {{ Math.ceil(h.hero.respawn) }} s. O exército continua lutando.</div>
    </div>

    <BuildControls v-if="h.build" :h="h" />
    <template v-else>
      <!-- interação -->
      <div v-if="h.near && !g.panel" class="absolute left-1/2 flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2" :class="g.ui.touch ? 'bottom-[calc(5.4rem+var(--sb))] portrait:bottom-[calc(17rem+var(--sb))]' : 'bottom-[7.4rem]'">
        <button v-if="h.near.alt" class="btn btn-peq pointer-events-auto" data-teste="interagir-2" @click="g.engine?.interact(true)">{{ h.near.alt.label }}<span class="tecla">Shift F</span></button>
        <button class="btn btn-ouro pointer-events-auto" data-teste="interagir" @click="g.engine?.interact()"><GIcon name="hand" />{{ h.near.label }}<CostTag v-if="h.near.cost" :cost="h.near.cost" :have="h.res" dark /><span class="tecla">F</span></button>
      </div>

      <!-- barra de combate no computador -->
      <div v-if="!g.ui.touch" class="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-end gap-3">
        <button class="selo pointer-events-auto" style="--d: 3.4rem; --k: #2f5a3a" :class="!h.hero.canDodge && 'opacity-60'" aria-label="Esquivar" v-dica="{ title: 'Esquivar', text: 'Rolamento rápido que atravessa inimigos e evita dano. Gasta energia.', art: `esquiva-${g.engine!.world!.hero.cls}`, tags: [['ghost', 'Atravessa'], ['shield', 'Sem dano']], key: 'Espaço', stats: [{ icon: 'running-ninja', v: `${BALANCE.hero.dodgeCost} de energia`, bad: !h.hero.canDodge }] }" @click="g.engine?.dodge()"><GIcon name="dodging" size="62%" /><span class="tecla">Espaço</span></button>
        <button v-if="h.hero.block" class="selo pointer-events-auto" style="--d: 3.4rem; --k: #27488a" :class="h.hero.blocking && 'ligado'" aria-label="Bloquear com o escudo" v-dica="{ title: 'Bloquear', text: `Segure para erguer o escudo: só passa ${BALANCE.hero.guard.through * 100}% do dano que vem da frente. Erguer no instante do golpe apara tudo e libera um contra-ataque.`, rows: [['Tecla', 'Shift']] }" @pointerdown.prevent="g.engine!.touchBlock = true" @pointerup="g.engine!.touchBlock = false" @pointerleave="g.engine!.touchBlock = false"><GIcon name="shield" size="60%" /><span class="tecla">Shift</span></button>
        <SkillButton v-for="s in h.skills" :key="s.slot" :s="s" :size="s.slot === 'r' ? '4.7rem' : '4.1rem'" />
      </div>
      <ActionPad v-else :h="h" />

      <CommandBar :h="h" class="absolute" :class="g.ui.touch ? 'left-[calc(148px+2.2rem+var(--sl))] bottom-[calc(.9rem+var(--sb))] portrait:left-[max(.8rem,var(--sl))] portrait:bottom-[calc(154px+var(--sb))]' : 'bottom-3 left-[max(.8rem,var(--sl))]'" />
      <div class="pointer-events-auto absolute flex gap-2.5" :class="g.ui.touch ? 'right-[max(.8rem,var(--sr))] top-[calc(max(.6rem,var(--st))+13.6rem)] flex-col max-[700px]:top-[calc(max(.6rem,var(--st))+11rem)] landscape:right-[calc(250px+var(--sr))] landscape:top-auto landscape:bottom-[calc(.9rem+var(--sb))] landscape:flex-row' : 'bottom-3 right-[max(.8rem,var(--sr))]'">
        <button class="selo quadrado" style="--d: 3.5rem; --k: #7d5a34" aria-label="Construir" v-dica="{ title: 'Construir', text: 'Torres, barreiras, quartéis e economia. O tempo corre mais devagar enquanto você posiciona.', rows: [['Tecla', 'B']] }" data-teste="construir" @click="g.openPanel('construir')"><GIcon name="hammer-nails" size="64%" /><span class="tecla">B</span></button>
        <button v-if="!clean" v-dica="{ title: 'Inventário', text: 'Equipe o herói e use a forja.', rows: [['Tecla', 'I']] }" class="selo quadrado" style="--d: 3.5rem; --k: #4a3a6a" aria-label="Inventário" data-teste="inventario" @click="g.openPanel('inventario')"><GIcon name="knapsack" size="64%" /><span class="tecla">I</span><span v-if="h.bag" class="num absolute -right-1.5 -top-2 rounded-md bg-[#23180d] px-1.5 text-[.8rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">{{ h.bag }}</span></button>
      </div>
    </template>
  </div>
</template>
