<script setup lang="ts">
withDefaults(defineProps<{ size?: string }>(), { size: '1.4rem' })
</script>
<template>
  <svg :style="{ width: size, height: size }" viewBox="0 0 48 48" class="gira-sempre shrink-0" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="#0007" stroke-width="6" /><circle cx="24" cy="24" r="19" fill="none" stroke="var(--color-ouro)" stroke-width="5" stroke-linecap="round" stroke-dasharray="42 90" /><circle cx="24" cy="24" r="19" fill="none" stroke="#fff3cf" stroke-width="5" stroke-linecap="round" stroke-dasharray="8 111" stroke-dashoffset="-36" /></svg>
</template>
