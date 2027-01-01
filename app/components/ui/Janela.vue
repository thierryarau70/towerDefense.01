<script setup lang="ts">
defineProps<{ title: string; wide?: boolean; huge?: boolean; icon?: string }>()
const emit = defineEmits<{ close: [] }>()
</script>
<template>
  <section class="placa pointer-events-auto flex max-h-full min-h-0 w-full min-w-0 flex-col p-3 pt-0" :class="huge ? 'h-full max-w-[120rem]' : wide ? 'max-w-[72rem]' : 'max-w-[46rem]'" role="dialog" :aria-label="title">
    <header class="relative z-10 -mt-3 mb-2 flex shrink-0 items-center justify-center">
      <h2 class="fita text-[1.25rem] leading-tight">{{ title }}</h2>
      <button class="selo absolute -right-3 -top-1" style="--d: 2.9rem; --k: var(--color-vida)" aria-label="Fechar" @click="emit('close')"><GIcon name="cross-mark" size="1.2rem" /></button>
    </header>
    <slot name="top" />
    <div class="rolagem min-h-0 flex-1 px-1 pb-1"><slot /></div>
    <footer v-if="$slots.footer" class="flex shrink-0 flex-wrap items-center justify-center gap-4 pb-2 pt-3"><slot name="footer" /></footer>
  </section>
</template>
