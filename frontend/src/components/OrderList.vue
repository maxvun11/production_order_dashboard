<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { exportUrl } from '../api/orders'
import { useFitRows } from '../fitRows'
import { formatOrderCount } from '../format'
import { STATUS_LABELS, type OrderStatus } from '../orders/order'
import { useOrdersStore } from '../stores/orders'
import Icon from './Icon.vue'
import OrderTable from './OrderTable.vue'
import PaginationNav from './PaginationNav.vue'
import Panel from './Panel.vue'

const store = useOrdersStore()
const box = ref<HTMLElement>()
const rows = useFitRows(box)
watch(rows, store.setPageSize)
onMounted(() => {
  store.pageSize = rows.value // so that the first load asks for what fits
  void store.load()
})

const exportLabel = computed(() =>
  store.statusFilter ? `Export ${STATUS_LABELS[store.statusFilter]} orders (CSV)` : 'Export all orders (CSV)',
)

const filters = [['', 'All'], ...Object.entries(STATUS_LABELS)] as [OrderStatus | '', string][]
</script>

<template>
  <Panel id="orders" title="Order list" hint="Every order, by due date." :error="store.error" @reload="store.load">
    <template #tools>
      <fieldset>
        <legend class="sr-only">Status</legend>
        <label v-for="[status, label] in filters" :key="status" :data-tip="`${label} orders`">
          <input type="radio" name="status-filter" class="sr-only" :value="status" :checked="store.statusFilter === status" @change="store.filterBy(status)" />
          <span v-if="status" class="dot" :class="status" aria-hidden="true" /><span :class="{ text: status }">{{ label }}</span>
        </label>
      </fieldset>
      <PaginationNav
        v-if="store.pageCount > 1"
        label="Order pages"
        :page="store.page"
        :page-count="store.pageCount"
        :count="formatOrderCount(store.total)"
        @change="store.goToPage"
      />
      <a v-if="store.orders.length" class="export icon-button" :href="exportUrl(store.statusFilter)" :data-tip="exportLabel" download>
        <Icon name="download" /><span class="sr-only">{{ exportLabel }}</span>
      </a>
    </template>

    <div ref="box" class="fit">
      <OrderTable
        v-if="store.orders.length"
        :orders="store.orders"
        :loading="store.loading"
        :updating="store.updating"
        @change-status="store.updateStatus"
      />
      <p v-else-if="store.loading">Loading orders…</p>
      <p v-else-if="!store.error">No orders found.</p>
    </div>
  </Panel>
</template>

<style scoped>
fieldset { display: flex; gap: 0.125rem; margin: 0 auto 0 0.5rem; padding: 0; border: 0; min-width: 0; }
label { position: relative; display: flex; align-items: center; gap: 0.375rem; min-height: 1.75rem; padding-inline: 0.625rem; border-radius: 0.375rem; color: var(--muted); font-size: 0.75rem; white-space: nowrap; cursor: pointer; }
label:hover { color: var(--ink); }
label:has(:checked) { background: var(--raised); color: var(--ink); }
label:has(:focus-visible) { outline: 2px solid var(--ink); }
@media (hover: hover) {
  @container (max-width: 48rem) { .text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
}
@media (hover: none) { fieldset { flex-wrap: wrap; margin-inline-start: 0; } }
</style>
