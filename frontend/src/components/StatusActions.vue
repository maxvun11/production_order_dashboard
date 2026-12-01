<script setup lang="ts">
import { ref, watch } from 'vue'
import { formatOrderId, STATUS_ACTIONS, type Order, type OrderStatus } from '../orders/order'
import Icon from './Icon.vue'

const ICONS = { in_progress: 'start', pending: 'back', completed: 'check', cancelled: 'close' } as const

const props = defineProps<{ order: Order; updating: boolean }>()
const emit = defineEmits<{ change: [status: OrderStatus] }>()

const group = ref<HTMLElement>()

function change(status: OrderStatus) {
  if (status === 'completed' && !confirm(`Complete ${formatOrderId(props.order.id)}? This is final.`)) return
  emit('change', status)
}

// The clicked button disappears when the status changes, so keep keyboard focus in this row.
watch(
  () => props.order.status,
  () => {
    if (group.value?.contains(document.activeElement)) group.value.focus()
  },
)
</script>

<template>
  <!--
    aria-disabled instead of disabled: a disabled button would drop keyboard focus.
    detail > 1 is the rest of a double-click, which could land on a button that has just taken this one's place.
  -->
  <div ref="group" class="actions reveal" role="group" tabindex="-1" :aria-label="`Actions for ${formatOrderId(order.id)}`">
    <button
      v-for="action in STATUS_ACTIONS[order.status]"
      :key="action.to"
      type="button"
      class="icon-button"
      :class="action.to"
      :data-tip="action.label"
      :aria-disabled="updating"
      :aria-label="`${action.label} ${formatOrderId(order.id)}`"
      @click="!updating && $event.detail < 2 && change(action.to)"
    >
      <Icon :name="ICONS[action.to]" /><span class="label">{{ action.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.actions { justify-content: flex-end; }
/* A touch screen cannot hover to find out what an icon does. */
@media (hover: hover) { .label { display: none; } }
@media (hover: none) { .icon-button { display: inline-flex; align-items: center; gap: 0.25rem; width: auto; padding-inline: 0.375rem; } }
.completed:hover { color: var(--accent); }
.cancelled:hover { color: var(--error); }
</style>
