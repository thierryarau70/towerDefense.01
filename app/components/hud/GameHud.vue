<script setup lang="ts">
const g = useGameStore()
const a = useAccountStore()
const h = computed(() => g.hud)
const quiet = computed(() => !!g.boss)
</script>
<template>
  <div v-if="h" class="pointer-events-none absolute inset-0 transition-opacity duration-300" :class="quiet && 'opacity-0'">
    <!-- alerta de vida baixa -->
    <div v-if="h.hero.danger" class="absolute inset-0 animate-[pulsa_1s_infinite] shadow-[inset_0_0_9rem_1rem_#a3101099]" />

    <template v-if="g.ui.touch">
      <Joystick :class="a.settings.leftHanded ? 'right-0' : 'left-0'" />
    </template>

    <HeroPlate :h="h" class="absolute left-[max(.8rem,var(--sl))] top-[max(.7rem,var(--st))]" />
    <WavePlate :h="h" class="absolute left-1/2 top-[max(.5rem,var(--st))] -translate-x-1/2 portrait:left-[37%] portrait:top-[calc(max(.7rem,var(--st))+7.6rem)]" />
    <BossBar v-if="h.boss" :b="h.boss" class="absolute left-1/2 top-[calc(max(.5rem,var(--st))+7.2rem)] -translate-x-1/2 portrait:top-[calc(max(.7rem,var(--st))+13.6rem)]" />

    <div class="absolute right-[max(.8rem,var(--sr))] top-[max(.6rem,var(--st))] flex flex-col items-end gap-2">
      <ResourceBar :h="h" />
      <div class="flex items-start gap-2">
        <div class="pointer-events-auto flex flex-col gap-2 max-[700px]:flex-row">
          <button class="selo quadrado" style="--d: 2.7rem" aria-label="Pausar" title="Pausar (P)" data-teste="pausa" @click="g.openPanel('pausa')"><GIcon name="pause-button" size="58%" /></button>
          <button class="selo quadrado" style="--d: 2.7rem" :class="h.speed > 1 && 'ligado'" aria-label="Velocidade do jogo" title="Velocidade (G)" @click="g.toggleSpeed()"><span class="num text-[1rem]">{{ dec(h.speed) }}x</span></button>
          <button class="selo quadrado" style="--d: 2.7rem" :class="a.settings.autoAttack && 'ligado'" aria-label="Ataque automático" :aria-pressed="a.settings.autoAttack" title="Ataque automático (V)" @click="g.toggleAuto()"><span class="titulo text-[.78rem]">Auto</span></button>
        </div>
        <MiniMap />
      </div>
    </div>

    <Notices class="absolute left-[max(.8rem,var(--sl))] top-[calc(max(.7rem,var(--st))+8rem)] portrait:top-[calc(max(.7rem,var(--st))+15rem)]" />

    <!-- herói caído -->
    <div v-if="!h.hero.alive" class="absolute inset-x-0 top-[40%] text-center">
      <div class="titulo text-[2rem] text-[#ffb0a0] [text-shadow:0_.15rem_.4rem_#000]">Você tombou</div>
      <div class="num text-[1.15rem] [text-shadow:0_0_.4rem_#000]">De volta à fortaleza em {{ Math.ceil(h.hero.respawn) }} s. O exército continua lutando.</div>
    </div>

    <BuildControls v-if="h.build" :h="h" />
    <template v-else>
      <!-- interação -->
      <button v-if="h.near && !g.panel" class="btn btn-ouro pointer-events-auto absolute left-1/2 -translate-x-1/2" :class="g.ui.touch ? 'bottom-[calc(1.2rem+var(--sb))] portrait:bottom-[calc(17rem+var(--sb))]' : 'bottom-[7.4rem]'" data-teste="interagir" @click="g.engine?.interact()"><GIcon name="hand" />{{ h.near.label }}<span class="tecla">F</span></button>

      <!-- barra de combate no computador -->
      <div v-if="!g.ui.touch" class="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-end gap-3">
        <button class="selo pointer-events-auto" style="--d: 3.4rem; --k: #2f5a3a" :class="!h.hero.canDodge && 'opacity-60'" aria-label="Esquivar" title="Esquivar (Espaço)" @click="g.engine?.dodge()"><GIcon name="dodging" size="62%" /><span class="tecla">Espaço</span></button>
        <SkillButton v-for="s in h.skills" :key="s.slot" :s="s" :size="s.slot === 'r' ? '4.7rem' : '4.1rem'" />
      </div>
      <ActionPad v-else :h="h" />

      <CommandBar :h="h" class="absolute" :class="g.ui.touch ? 'left-[calc(148px+2.2rem+var(--sl))] bottom-[calc(.9rem+var(--sb))] portrait:left-[max(.8rem,var(--sl))] portrait:bottom-[calc(154px+var(--sb))]' : 'bottom-3 left-[max(.8rem,var(--sl))]'" />
      <div class="pointer-events-auto absolute flex gap-2.5" :class="g.ui.touch ? 'right-[max(.8rem,var(--sr))] top-[calc(max(.6rem,var(--st))+13.6rem)] flex-col max-[700px]:top-[calc(max(.6rem,var(--st))+11rem)] landscape:right-[calc(250px+var(--sr))] landscape:top-auto landscape:bottom-[calc(.9rem+var(--sb))] landscape:flex-row' : 'bottom-3 right-[max(.8rem,var(--sr))]'">
        <button class="selo quadrado" style="--d: 3.5rem; --k: #7d5a34" aria-label="Construir" title="Construir (B)" data-teste="construir" @click="g.openPanel('construir')"><GIcon name="hammer-nails" size="64%" /><span class="tecla">B</span></button>
        <button class="selo quadrado" style="--d: 3.5rem; --k: #4a3a6a" aria-label="Inventário" title="Inventário (I)" data-teste="inventario" @click="g.openPanel('inventario')"><GIcon name="knapsack" size="64%" /><span class="tecla">I</span><span v-if="h.bag" class="num absolute -right-1.5 -top-2 rounded-md bg-[#23180d] px-1.5 text-[.8rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">{{ h.bag }}</span></button>
      </div>
    </template>
  </div>
</template>
