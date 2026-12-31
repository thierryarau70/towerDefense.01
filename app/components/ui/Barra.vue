<script setup lang="ts">
defineProps<{ v: number; max: number; color: string; label?: string; echo?: boolean }>()
</script>
<template>
  <div class="barra" role="meter" :aria-valuenow="Math.round(v)" :aria-valuemax="Math.round(max)" aria-valuemin="0">
    <i v-if="echo" class="eco" :style="{ transform: `scaleX(${Math.max(0, Math.min(1, v / max))})` }" />
    <i :style="{ '--k': color, transform: `scaleX(${Math.max(0, Math.min(1, v / (max || 1)))})` }" />
    <span v-if="label">{{ label }}</span>
    <slot />
  </div>
</template>
