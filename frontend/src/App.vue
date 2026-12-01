<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { exportUrl } from './api/orders'
import DemandReport from './components/DemandReport.vue'
import ImportOrders from './components/ImportOrders.vue'
import OrderForm from './components/OrderForm.vue'
import OrderTable from './components/OrderTable.vue'
import PaginationNav from './components/PaginationNav.vue'
import StockReport from './components/StockReport.vue'
import { STATUS_LABELS, type OrderStatus } from './orders/order'
import { useOrdersStore } from './stores/orders'

const store = useOrdersStore()
onMounted(store.load)

const exportLabel = computed(() =>
  store.statusFilter ? `Export ${STATUS_LABELS[store.statusFilter]} orders (CSV)` : 'Export all orders (CSV)',
)

function onFilterChange(event: Event) {
  store.filterBy((event.target as HTMLSelectElement).value as OrderStatus | '')
}
</script>

<template>
  <main>
    <h1>Coffee bean production orders</h1>

    <section aria-labelledby="new-order-heading">
      <h2 id="new-order-heading">New order</h2>
      <OrderForm />
    </section>

    <section aria-labelledby="import-heading">
      <h2 id="import-heading">Import orders</h2>
      <ImportOrders />
    </section>

    <section aria-labelledby="orders-heading">
      <h2 id="orders-heading">Orders</h2>

      <label for="status-filter">Status</label>
      <select id="status-filter" :value="store.statusFilter" @change="onFilterChange">
        <option value="">All</option>
        <option v-for="(label, status) in STATUS_LABELS" :key="status" :value="status">{{ label }}</option>
      </select>
      <a v-if="store.orders.length" class="export" :href="exportUrl(store.statusFilter)" download>{{ exportLabel }}</a>

      <p role="status">{{ store.notice }}</p>
      <p role="alert" class="error">{{ store.error }}</p>
      <button v-if="store.error" type="button" @click="store.load">Reload</button>

      <template v-if="store.orders.length">
        <OrderTable
          :orders="store.orders"
          :loading="store.loading"
          :updating="store.updating"
          @change-status="store.updateStatus"
        />
        <PaginationNav
          :page="store.page"
          :page-count="store.pageCount"
          :total="store.total"
          @change="store.goToPage"
        />
      </template>
      <p v-else-if="store.loading">Loading orders…</p>
      <p v-else-if="!store.error">No orders found.</p>
    </section>

    <section aria-labelledby="stock-heading">
      <h2 id="stock-heading">Stock</h2>
      <StockReport />
    </section>

    <section aria-labelledby="demand-heading">
      <h2 id="demand-heading">Product demand</h2>
      <DemandReport />
    </section>
  </main>
</template>
