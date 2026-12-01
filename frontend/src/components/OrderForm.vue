<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import { ApiError, errorMessage } from '../api/orders'
import { MAX_NAME_LENGTH, MAX_QUANTITY, todayIso, validateOrder, type FieldErrors, type OrderDraft } from '../orders/order'
import { useOrdersStore } from '../stores/orders'
import FormField from './FormField.vue'
import Panel from './Panel.vue'

const emptyDraft = (): OrderDraft => ({ productName: '', quantity: '', dueDate: '', buyer: '' })

const store = useOrdersStore()
const form = ref<HTMLFormElement>()
const draft = reactive(emptyDraft())
const errors = ref<FieldErrors>({})
const formError = ref('')
const saving = ref(false)

async function submit() {
  if (saving.value) return
  formError.value = ''
  errors.value = validateOrder(draft)
  if (Object.keys(errors.value).length) return focusFirst('[aria-invalid="true"]')

  saving.value = true
  try {
    await store.create({
      ...draft,
      productName: draft.productName.trim(),
      quantity: Number(draft.quantity),
      buyer: draft.buyer.trim(),
    })
    Object.assign(draft, emptyDraft())
    await focusFirst('input')
  } catch (cause) {
    formError.value = errorMessage(cause)
    errors.value = cause instanceof ApiError ? cause.details : {}
    await focusFirst('[aria-invalid="true"]')
  } finally {
    saving.value = false
  }
}

async function focusFirst(selector: string) {
  await nextTick()
  form.value?.querySelector<HTMLElement>(selector)?.focus()
}
</script>

<template>
  <Panel id="add-order" title="Add order" hint="New orders start as Pending.">
    <form ref="form" class="order-form" novalidate @submit.prevent="submit">
      <FormField
        id="product-name"
        v-model="draft.productName"
        label="Product"
        type="text"
        required
        :maxlength="MAX_NAME_LENGTH"
        :error="errors.productName"
      />
      <FormField
        id="quantity"
        v-model="draft.quantity"
        label="Quantity (kg)"
        type="number"
        required
        min="1"
        step="1"
        :max="MAX_QUANTITY"
        :error="errors.quantity"
      />
      <FormField
        id="due-date"
        v-model="draft.dueDate"
        label="Due date"
        type="date"
        required
        :min="todayIso()"
        :error="errors.dueDate"
      />
      <FormField
        id="buyer"
        v-model="draft.buyer"
        label="Buyer (optional)"
        type="text"
        autocomplete="off"
        :maxlength="MAX_NAME_LENGTH"
        :error="errors.buyer"
        help="Cannot be changed after the order is created."
      />

      <button type="submit" class="primary" :aria-disabled="saving">{{ saving ? 'Adding…' : 'Add order' }}</button>
      <p role="alert" class="error">{{ formError }}</p>
    </form>
  </Panel>
</template>
