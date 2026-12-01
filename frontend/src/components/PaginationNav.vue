<script setup lang="ts">
import { formatOrderCount } from '../format'

defineProps<{ page: number; pageCount: number; total: number }>()
defineEmits<{ change: [page: number] }>()
</script>

<template>
  <nav class="actions" aria-label="Order pages">
    <button type="button" :disabled="page <= 1" @click="$emit('change', page - 1)">Previous</button>
    <span aria-live="polite">Page {{ page }} of {{ pageCount }} ({{ formatOrderCount(total) }})</span>
    <button type="button" :disabled="page >= pageCount" @click="$emit('change', page + 1)">Next</button>
  </nav>
</template>
