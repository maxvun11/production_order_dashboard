<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useFitRows } from '../fitRows'
import { formatNumber } from '../format'
import { useStockStore } from '../stores/stock'
import PaginationNav from './PaginationNav.vue'
import Panel from './Panel.vue'
import StockCount from './StockCount.vue'

const store = useStockStore()
onMounted(store.load)

const box = ref<HTMLElement>()
const rows = useFitRows(box)
const chosenPage = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(store.items.length / rows.value)))
const page = computed(() => Math.min(chosenPage.value, pageCount.value))
// Other pages are hidden, not removed, so that a count being typed is kept.
const onPage = (index: number) => Math.floor(index / rows.value) === page.value - 1
</script>

<template>
  <Panel id="stock" title="Stock list" hint="Kilograms of each product." :error="store.error" @reload="store.load">
    <template #tools>
      <PaginationNav
        v-if="pageCount > 1"
        label="Stock pages"
        :page="page"
        :page-count="pageCount"
        :count="`${store.items.length} products`"
        @change="chosenPage = $event"
      />
    </template>

    <div ref="box" class="fit">
      <div v-if="store.items.length" role="region" aria-labelledby="stock-heading" tabindex="0">
        <table :aria-busy="store.loading">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col" data-tip="Counted, plus stock added, minus completed orders">In stock</th>
              <th scope="col" class="number" data-tip="Needed by Pending and In Progress orders">Reserved</th>
              <th scope="col" class="number" data-tip="In stock minus reserved">Available</th>
              <th scope="col" class="number" data-tip="In cancelled orders, so not reserved">Cancelled</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in store.items" v-show="onPage(index)" :key="item.productName">
              <th scope="row" class="name" :data-tip="item.productName">{{ item.productName }}</th>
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
      <p v-else-if="!store.error">No products yet. Use Add stock.</p>
    </div>
  </Panel>
</template>
