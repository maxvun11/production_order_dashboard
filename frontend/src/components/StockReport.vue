<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue'
import { errorMessage } from '../api/orders'
import { formatNumber } from '../format'
import { MAX_NAME_LENGTH } from '../orders/order'
import { parseStockCount, STOCK_COUNT_ERROR } from '../orders/stock'
import { useStockStore } from '../stores/stock'
import FormField from './FormField.vue'
import StockCount from './StockCount.vue'

const store = useStockStore()
onMounted(store.load)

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
      errors.form = `${errorMessage(cause)} Check the stock in the table before you try again.`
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
  <p class="intro">
    Kilograms. Available is what is in stock minus what Pending and In Progress orders need. Completing an order takes
    its quantity out of stock, so there must be enough.
  </p>

  <p role="status">{{ store.notice }}</p>
  <p role="alert" class="error">{{ store.error }}</p>
  <button v-if="store.error" type="button" @click="store.load">Reload</button>

  <div v-if="store.items.length" class="table-scroll" role="region" aria-labelledby="stock-heading" tabindex="0">
    <table :aria-busy="store.loading">
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th scope="col">In stock</th>
          <th scope="col" class="number">Reserved</th>
          <th scope="col" class="number">Available</th>
          <th scope="col" class="number">Cancelled orders</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in store.items" :key="item.productName">
          <th scope="row" class="name">{{ item.productName }}</th>
          <td><StockCount :item="item" /></td>
          <td class="number">{{ formatNumber(item.reserved) }}</td>
          <td class="number">
            <template v-if="item.available === null">Not counted</template>
            <strong v-else-if="item.available < 0" class="error">{{ formatNumber(item.available) }} (short)</strong>
            <template v-else>{{ formatNumber(item.available) }}</template>
          </td>
          <td class="number">{{ formatNumber(item.cancelled) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <p v-else-if="store.loading">Loading stock…</p>
  <p v-else-if="!store.error">No products yet. Add one below.</p>

  <h3 id="add-stock-heading">Add stock</h3>
  <form ref="form" class="order-form" novalidate aria-labelledby="add-stock-heading" @submit.prevent="add">
    <FormField
      id="stock-product"
      v-model="draft.productName"
      label="Product Name"
      type="text"
      autocomplete="off"
      required
      :maxlength="MAX_NAME_LENGTH"
      :error="errors.productName"
    />
    <FormField
      id="stock-quantity"
      v-model="draft.quantity"
      label="Quantity to add (kg)"
      type="text"
      inputmode="numeric"
      autocomplete="off"
      required
      :error="errors.quantity"
      help="Added to what is already in stock. To correct a wrong count, use Edit in the table."
    />
    <button type="submit" :aria-disabled="saving">{{ saving ? 'Adding…' : 'Add stock' }}</button>
    <p role="alert" class="error">{{ errors.form }}</p>
  </form>
</template>
