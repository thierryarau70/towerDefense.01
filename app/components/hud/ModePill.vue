<script setup lang="ts">
import type { Hud } from '~/game/core/hud'
const p = defineProps<{ h: Hud; slim?: boolean }>()
const m = computed(() => p.h.mode)
/** os objetivos ficam abertos até a primeira horda; depois, só quando pedirem */
const pinned = ref<boolean | null>(null)
const open = computed(() => m.value.goals.length > 0 && (pinned.value ?? (p.h.wave.n === 0 && !p.slim)))
const text = computed(() => `${m.value.diffName}. ${m.value.twists.map(t => `${t.name}: ${t.text}`).join(' ')}`)
</script>
<template>
  <div v-if="m.show && !h.boss" class="pointer-events-auto flex flex-col items-center">
    <component :is="m.goals.length ? 'button' : 'div'" v-dica="m.goals.length ? null : { title: m.name, text }" class="flex min-h-[1.6rem] items-center gap-1.5 rounded-md border-0 bg-[#120b06e6] px-2 py-0.5 text-[.88rem] font-bold text-[#fff1cd] shadow-[0_0_0_.1rem_#8a6424]" data-teste="modo" :aria-expanded="m.goals.length ? open : undefined" @click="m.goals.length && (pinned = !open)">
      <GIcon :name="m.icon" size="1.15rem" /><span v-if="!slim || !m.line">{{ m.name }}</span><span v-if="m.line" class="num text-ouro">{{ m.line }}</span>
      <GIcon v-if="m.diff !== 'veterano'" :name="m.diffIcon" size="1.1rem" :style="{ color: m.diffColor }" :aria-label="m.diffName" />
      <span v-if="m.falls !== null" class="num flex items-center gap-0.5 text-[#ffb39a]" :aria-label="`${m.falls} quedas permitidas`"><GIcon name="heart-plus" size="1rem" />{{ m.falls }}</span>
      <GIcon v-if="m.goals.length" name="checked-shield" size="1rem" class="text-ouro" />
    </component>
    <ul v-if="open" class="m-0 mt-1 grid list-none gap-1 rounded-md bg-[#120b06e6] p-2 text-left text-[.9rem] leading-tight shadow-[0_0_0_.1rem_#8a6424]" data-teste="objetivos">
      <li v-for="q in m.goals" :key="q.text" class="flex items-center gap-2" :class="q.done && 'text-[#b8e58c]'"><GIcon :name="q.done ? 'checked-shield' : 'target-arrows'" size="1.1rem" class="shrink-0" /><span class="max-w-[16rem]">{{ q.text }}</span><b v-if="q.need > 1" class="num ml-auto pl-2">{{ q.now }}/{{ q.need }}</b></li>
    </ul>
  </div>
</template>
