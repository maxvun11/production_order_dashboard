<script setup lang="ts">
import Icon from './Icon.vue'

defineProps<{ label: string; page: number; pageCount: number; count: string }>()
defineEmits<{ change: [page: number] }>()
</script>

<template>
  <nav class="actions" :aria-label="label">
    <button type="button" class="icon-button" data-tip="Previous" aria-label="Previous" :disabled="page <= 1" @click="$emit('change', page - 1)">
      <Icon name="previous" />
    </button>
    <span aria-live="polite" :data-tip="count">
      <span class="sr-only">Page</span> {{ page }}/{{ pageCount }} <span class="sr-only">({{ count }})</span>
    </span>
    <button type="button" class="icon-button" data-tip="Next" aria-label="Next" :disabled="page >= pageCount" @click="$emit('change', page + 1)">
      <Icon name="next" />
    </button>
  </nav>
</template>
