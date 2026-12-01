<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import { errorMessage } from '../api/orders'
import { MAX_NAME_LENGTH } from '../orders/order'
import { parseStockCount, STOCK_COUNT_ERROR } from '../orders/stock'
import { useStockStore } from '../stores/stock'
import FormField from './FormField.vue'
import Panel from './Panel.vue'

const store = useStockStore()
const draft = reactive({ productName: '', quantity: '' })
const errors = reactive({ productName: '', quantity: '', form: '' })
const saving = ref(false)
const form = ref<HTMLFormElement>()

async function add() {
  if (saving.value) return
  const name = draft.productName.trim()
  const quantity = parseStockCount(draft.quantity.trim())
  errors.form = ''
  errors.productName = name ? '' : 'Enter a product name.'
  errors.quantity = quantity === null ? STOCK_COUNT_ERROR : ''
  if (name && quantity !== null) {
    saving.value = true
    try {
      await store.add(name, quantity)
      Object.assign(draft, { productName: '', quantity: '' })
    } catch (cause) {
      // The stock may have been added even though the answer was lost, and adding again would count it twice.
      errors.form = `${errorMessage(cause)} Check the stock list before you try again.`
      void store.load()
    } finally {
      saving.value = false
    }
  }
  await nextTick()
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"], input')?.focus()
}
</script>

<template>
  <Panel id="add-stock" title="Add stock" hint="Adds to what is already in stock.">
    <form ref="form" class="order-form" novalidate aria-labelledby="add-stock-heading" @submit.prevent="add">
      <FormField
        id="stock-product"
        v-model="draft.productName"
        label="Product"
        type="text"
        autocomplete="off"
        required
        :maxlength="MAX_NAME_LENGTH"
        :error="errors.productName"
      />
      <FormField
        id="stock-quantity"
        v-model="draft.quantity"
        label="Add (kg)"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        required
        :error="errors.quantity"
        help="Added to what is already in stock. To correct a wrong count, use Edit in the stock list."
      />
      <button type="submit" :aria-disabled="saving">{{ saving ? 'Adding…' : 'Add stock' }}</button>
      <p role="alert" class="error">{{ errors.form }}</p>
    </form>
  </Panel>
</template>
