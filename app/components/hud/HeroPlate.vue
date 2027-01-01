<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
defineProps<{ h: Hud; slim?: boolean }>()
const BLESS = { furia: 'Fúria', vida: 'Vida', vento: 'Vento' }
</script>
<template>
  <div class="flex items-start gap-2">
    <div class="relative shrink-0">
      <div class="moldura !rounded-full" :class="[slim ? 'size-[3.6rem]' : 'size-[4.6rem]', !h.hero.alive && 'grayscale']"><img :src="h.hero.spec ? `/img/retratos/caminho-${h.hero.spec}-b.webp` : `/img/retratos/heroi-${h.hero.cls}.webp`" alt="" class="size-full scale-110 object-cover" draggable="false"></div>
      <span v-if="h.hero.evo" class="absolute -top-1.5 left-1/2 flex -translate-x-1/2 rounded bg-carvao px-1 text-ouro" :aria-label="`Evolução ${h.hero.evo} de 3`" data-teste="estrelas"><GIcon v-for="i in h.hero.evo" :key="i" name="round-star" size=".85rem" /></span>
      <span class="num absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-md bg-carvao px-2 text-[.95rem] leading-snug text-ouro shadow-[0_0_0_.1rem_#c79a45]" :aria-label="`Nível ${h.hero.level}`">{{ h.hero.level }}</span>
    </div>
    <div class="pt-0.5 portrait:w-[7.5rem]" :class="slim ? 'w-[10rem]' : 'w-[13.5rem]'">
      <div v-if="!slim" class="titulo mb-1 truncate text-[.92rem] leading-none text-ouro-claro [text-shadow:0_.1rem_.2rem_#000,0_0_.4rem_#000]">{{ h.hero.name }}</div>
      <Barra class="h-[1.25rem] text-[.82rem]" :v="h.hero.hp" :max="h.hero.maxHp" color="var(--color-ameaca)" echo :label="`${fmt(h.hero.hp)} / ${fmt(h.hero.maxHp)}`">
        <i v-if="h.hero.shield > 1" :style="{ '--k': '#dbeeffb0', transform: `scaleX(${Math.min(1, h.hero.shield / h.hero.maxHp)})`, height: '30%' }" />
      </Barra>
      <Barra class="mt-[.38rem] h-[.85rem] text-[.66rem]" :v="h.hero.mana" :max="h.hero.maxMana" color="#2f74d0" :label="fmt(h.hero.mana)" />
      <Barra class="mt-[.36rem] h-[.42rem]" :v="h.hero.xp" :max="h.hero.need" color="#e2b23f" />
      <Barra class="mt-[.32rem] h-[.3rem] w-3/5" :v="h.hero.energy" :max="1" color="#6fbf5a" />
      <div v-if="h.hero.form > 0" class="mr-1 mt-1 inline-flex items-center gap-1 rounded bg-[#2a1804e0] px-1.5 text-[.8rem] font-bold text-[#ffe08a] shadow-[0_0_.6rem_#f0c86a]" data-teste="forma"><GIcon name="laurel-crown" size="1rem" />Forma lendária {{ Math.ceil(h.hero.form) }}s</div>
      <div v-if="h.blessing" class="mt-1 inline-flex items-center gap-1 rounded bg-[#0a1a20cc] px-1.5 text-[.8rem] font-bold text-[#a8ecff]"><GIcon name="sun-radiations" size="1rem" />Bênção da {{ BLESS[h.blessing.id] }} {{ Math.ceil(h.blessing.t) }}s</div>
    </div>
  </div>
</template>
