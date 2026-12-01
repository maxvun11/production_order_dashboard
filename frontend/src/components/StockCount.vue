<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { errorMessage } from '../api/orders'
import { formatNumber } from '../format'
import { parseStockCount, STOCK_COUNT_ERROR, type StockItem } from '../orders/stock'
import { useStockStore } from '../stores/stock'
import Icon from './Icon.vue'

const props = defineProps<{ item: StockItem }>()

const store = useStockStore()
const editing = ref(false)
const draft = ref('')
const saving = ref(false)
const error = ref('')
const input = ref<HTMLInputElement>()
const editButton = ref<HTMLButtonElement>()

async function edit() {
  draft.value = props.item.onHand === null ? '' : String(props.item.onHand)
  error.value = ''
  editing.value = true
  await nextTick()
  input.value?.focus()
}

async function close() {
  if (saving.value) return
  editing.value = false
  await nextTick()
  editButton.value?.focus()
}

async function submit() {
  if (saving.value) return
  const count = parseStockCount(draft.value.trim())
  error.value = count === null ? STOCK_COUNT_ERROR : ''
  if (count === null) return

  // Saved even if it looks unchanged: another manager may have changed it since.
  saving.value = true
  try {
    await store.setCount(props.item.productName, count)
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    saving.value = false
  }
  if (!error.value) await close()
}
</script>

<template>
  <form v-if="editing" class="actions" @submit.prevent="submit" @keydown.esc.stop="close">
    <input
      ref="input"
      v-model="draft"
      type="text"
      autocomplete="off"
      inputmode="numeric"
      :aria-label="`Kilograms of ${item.productName} in stock`"
      :aria-invalid="Boolean(error)"
    />
    <button type="submit" class="icon-button" aria-label="Save" data-tip="Save" :aria-disabled="saving"><Icon name="check" /></button>
    <button type="button" class="icon-button" aria-label="Cancel" data-tip="Cancel" :aria-disabled="saving" @click="close"><Icon name="close" /></button>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
  </form>
  <div v-else class="actions">
    <span>{{ item.onHand === null ? 'Not counted' : formatNumber(item.onHand) }}</span>
    <button
      ref="editButton"
      type="button"
      class="icon-button reveal"
      :data-tip="item.onHand === null ? 'Set count' : 'Edit'"
      :aria-label="`${item.onHand === null ? 'Set' : 'Edit'} stock of ${item.productName}`"
      @click="edit"
    >
      <Icon name="edit" />
    </button>
  </div>
</template>

<style scoped>
input { width: 5.5rem; min-height: 1.75rem; }
.error { white-space: normal; }
</style>
