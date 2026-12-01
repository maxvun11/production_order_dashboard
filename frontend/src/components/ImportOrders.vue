<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ApiError, errorMessage } from '../api/orders'
import { formatNumber, formatOrderCount } from '../format'
import { ImportFileError, MAX_ROWS, parseOrders, readRows, TEMPLATE_CSV, type ImportPreview } from '../orders/importFile'
import { useOrdersStore } from '../stores/orders'

const PREVIEW_ROWS = 10
const MAX_PROBLEMS_SHOWN = 20
const HELP = `Columns: Product Name, Quantity (kg), Due Date and, if you know it, Buyer (it cannot be changed later).
Up to ${formatNumber(MAX_ROWS)} orders on the first sheet.
Dates such as 03/12/2030 are read as day/month/year.
Nothing is added until you confirm.`
const templateUrl = `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE_CSV)}`

const emit = defineEmits<{ imported: []; failed: [] }>()

const store = useOrdersStore()
const input = ref<HTMLInputElement>()
const fileName = ref('')
const preview = ref<ImportPreview | null>(null)
const importing = ref(false)

const problems = computed(() => preview.value?.problems ?? [])
const orderCount = computed(() => formatOrderCount(preview.value?.rows.length ?? 0))

let latestFile = 0

async function onFile() {
  const file = input.value?.files?.[0]
  if (!file || importing.value) return
  const thisFile = ++latestFile
  reset()
  let result: ImportPreview
  try {
    result = parseOrders(await readRows(file))
  } catch (cause) {
    const problem = cause instanceof ImportFileError ? cause.message : 'This file could not be read.'
    result = { rows: [], problems: [problem], ignoredColumns: [] }
  }
  if (thisFile !== latestFile) return // another file was chosen meanwhile
  fileName.value = file.name
  preview.value = result
  if (input.value) input.value.value = '' // so the same file can be chosen again after it is corrected
}

async function submit() {
  if (!preview.value || importing.value) return
  importing.value = true
  try {
    await store.importOrders(preview.value.rows.map(({ order }) => order))
  } catch (cause) {
    preview.value.problems = serverProblems(cause)
  } finally {
    importing.value = false
  }
  await nextTick() // the file input cannot take focus until it is enabled again
  if (problems.value.length) {
    emit('failed')
    input.value?.focus()
  } else {
    cancel()
    emit('imported')
  }
}

/** The server names a row by its position in the list ("orders.3.quantity"); show its row number in the file. */
function serverProblems(cause: unknown): string[] {
  const details = Object.entries(cause instanceof ApiError ? cause.details : {}).map(([path, message]) => {
    const row = preview.value?.rows[Number(path.split('.')[1])]?.row
    return row ? `Row ${row}: ${message}` : message
  })
  return details.length ? details : [errorMessage(cause)]
}

function reset() {
  preview.value = null
  fileName.value = ''
}

function cancel() {
  reset()
  input.value?.focus()
}
</script>

<template>
  <div :data-tip="HELP">
    <label for="import-file">Excel (.xlsx) or CSV file</label>
    <input
      id="import-file"
      ref="input"
      type="file"
      accept=".xlsx,.csv"
      :disabled="importing"
      aria-describedby="import-help"
      @change="onFile"
    />
    <p id="import-help" class="sr-only">{{ HELP }}</p>
  </div>
  <a :href="templateUrl" download="orders-template.csv">Download a template</a>

  <p role="status">
    <template v-if="preview && !problems.length">{{ fileName }}: {{ orderCount }} ready to import.</template>
  </p>

  <div role="alert" class="error">
    <template v-if="problems.length">
      <p>Problems with {{ fileName }}:</p>
      <ul>
        <li v-for="problem in problems.slice(0, MAX_PROBLEMS_SHOWN)" :key="problem">{{ problem }}</li>
        <li v-if="problems.length > MAX_PROBLEMS_SHOWN">and {{ problems.length - MAX_PROBLEMS_SHOWN }} more.</li>
      </ul>
    </template>
  </div>

  <template v-if="preview?.rows.length">
    <p v-if="preview.ignoredColumns.length">
      Ignored columns: {{ preview.ignoredColumns.join(', ') }}. Every imported order starts as Pending.
    </p>
    <div v-if="!problems.length" class="table-scroll" role="region" aria-label="Import preview" tabindex="0">
      <table>
        <caption>First {{ Math.min(PREVIEW_ROWS, preview.rows.length) }} of {{ orderCount }}</caption>
        <thead>
          <tr>
            <th scope="col">Row</th>
            <th scope="col">Product Name</th>
            <th scope="col" class="number">Quantity (kg)</th>
            <th scope="col">Due Date (year-month-day)</th>
            <th scope="col">Buyer</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="{ row, order } in preview.rows.slice(0, PREVIEW_ROWS)" :key="row">
            <th scope="row">{{ row }}</th>
            <td class="name">{{ order.productName }}</td>
            <td class="number">{{ formatNumber(order.quantity) }}</td>
            <td>{{ order.dueDate }}</td>
            <td class="name">{{ order.buyer }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>

  <div v-if="preview" class="actions">
    <button v-if="!problems.length" type="button" class="primary" :aria-disabled="importing" @click="submit">
      {{ importing ? 'Importing…' : `Import ${orderCount}` }}
    </button>
    <button type="button" :aria-disabled="importing" @click="!importing && cancel()">
      {{ problems.length ? 'Clear' : 'Cancel' }}
    </button>
  </div>
</template>

<style scoped>
input { margin-block: 0.25rem 0.5rem; padding: 2rem 1rem; border-style: dashed; cursor: pointer; }
input::file-selector-button { font: inherit; margin-inline-end: 1rem; padding: 0.375rem 0.875rem; border: 1px solid var(--control); border-radius: var(--radius); background: none; color: inherit; cursor: pointer; }
label { color: var(--muted); }
p:not(:empty), .actions { margin-block-start: 0.75rem; }
a { color: inherit; }
</style>
