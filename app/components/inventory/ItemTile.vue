<script setup lang="ts">
import type { Item } from '~/game/data/equipment'
import { RARITIES } from '~/game/data/upgrades'
defineProps<{ it?: Item | null; empty?: string; label?: string; on?: boolean }>()
</script>
<template>
  <button class="relative grid aspect-square w-full place-items-center rounded-lg border-0 p-0 transition-transform active:scale-95" :class="on && 'z-10 scale-105'" :aria-label="it ? `${it.name}, ${RARITIES[it.rarity].name}` : (label ?? 'Espaço vazio')" :title="it?.name ?? label"
    :style="it ? { background: `radial-gradient(circle at 50% 35%, ${RARITIES[it.rarity].color}88, var(--color-carvao) 82%)`, boxShadow: `0 0 0 .13rem ${RARITIES[it.rarity].color}, 0 0 0 .22rem #120b05, inset 0 0 .7rem #000b${on ? `, 0 0 1rem .2rem ${RARITIES[it.rarity].color}` : ''}` } : { background: '#0b0704a8', boxShadow: `0 0 0 .1rem ${on ? 'var(--color-ouro)' : 'color-mix(in srgb, var(--color-ouro-fundo) 67%, transparent)'}, inset 0 .14rem .5rem #000d` }">
    <GIcon v-if="it" :name="it.icon" size="66%" class="drop-shadow-[0_.12rem_.1rem_#000c]" />
    <GIcon v-else-if="empty" :name="empty" size="52%" class="opacity-20" />
    <span v-if="it?.plus" class="num absolute right-1 top-0.5 text-[.8rem] text-ouro [text-shadow:0_0_.2rem_#000]">+{{ it.plus }}</span>
    <span v-if="it?.set" class="absolute bottom-1 left-1 size-2 rounded-full bg-ouro shadow-[0_0_.3rem_#ecc868]" />
    <GIcon v-if="it?.lock" name="padlock" size=".95rem" class="absolute left-0.5 top-0.5 text-ouro drop-shadow-[0_0_.15rem_#000]" />
    <GIcon v-if="it?.fav" name="round-star" size=".95rem" class="absolute bottom-0.5 right-0.5 text-ouro drop-shadow-[0_0_.15rem_#000]" />
  </button>
</template>
