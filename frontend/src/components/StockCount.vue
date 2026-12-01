<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { errorMessage } from '../api/orders'
import { formatNumber } from '../format'
import { parseStockCount, STOCK_COUNT_ERROR, type StockItem } from '../orders/stock'
import { useStockStore } from '../stores/stock'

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
  <form v-if="editing" class="actions" @submit.prevent="submit" @keydown.esc="close">
    <input
      ref="input"
      v-model="draft"
      type="text"
      autocomplete="off"
      inputmode="numeric"
      :aria-label="`Kilograms of ${item.productName} in stock`"
      :aria-invalid="Boolean(error)"
    />
    <button type="submit" :aria-disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
    <button type="button" :aria-disabled="saving" @click="close">Cancel</button>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
  </form>
  <div v-else class="actions">
    <span>{{ item.onHand === null ? 'Not counted' : formatNumber(item.onHand) }}</span>
    <button
      ref="editButton"
      type="button"
      :aria-label="`${item.onHand === null ? 'Set' : 'Edit'} stock of ${item.productName}`"
      @click="edit"
    >
      {{ item.onHand === null ? 'Set count' : 'Edit' }}
    </button>
  </div>
</template>

<style scoped>
.error { white-space: normal; }
</style>
