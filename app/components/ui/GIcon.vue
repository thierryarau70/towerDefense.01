<script setup lang="ts">
import { ICONS } from '~/utils/icons'
defineProps<{ name: string; size?: string }>()
</script>
<template><svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" class="shrink-0" :style="{ width: size ?? '1.4em', height: size ?? '1.4em' }" v-html="ICONS[name] ?? ICONS['cancel']" /></template>
