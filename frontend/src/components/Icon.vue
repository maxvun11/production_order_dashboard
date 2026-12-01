<script setup lang="ts">
const PATHS = {
  expand: 'M4 10V4h6M20 14v6h-6',
  collapse: 'M10 4v6H4M14 20v-6h6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  start: 'M8 5v14l11-7z',
  back: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  check: 'M5 13l5 5L20 7',
  close: 'M6 6l12 12M18 6 6 18',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
}
export type IconName = keyof typeof PATHS
defineProps<{ name: IconName }>()
</script>

<template>
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="PATHS[name]" />
  </svg>
</template>
