<script setup lang="ts">
import { computed } from 'vue'
import { formatNumber } from '../format'
import { MONTHS, monthTotals } from '../orders/demandChart'
import type { ProductDemand } from '../orders/order'

const props = defineProps<{ products: ProductDemand[]; year: string }>()

const totals = computed(() => monthTotals(props.products))
const grandTotal = computed(() => props.products.reduce((sum, { total }) => sum + total, 0))
</script>

<template>
  <div class="table-scroll" role="region" aria-label="Product demand table" tabindex="0">
    <table>
      <caption class="sr-only">Kilograms by product and due month, {{ year }}</caption>
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th v-for="month in MONTHS" :key="month" scope="col" class="number">
            <abbr :title="month">{{ month.slice(0, 3) }}</abbr>
          </th>
          <th scope="col" class="number">Total</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ productName, monthly, total } in products" :key="productName">
          <th scope="row" class="name" :data-tip="productName">{{ productName }}</th>
          <td v-for="(quantity, month) in monthly" :key="month" class="number" :class="{ zero: !quantity }">
            {{ formatNumber(quantity) }}
          </td>
          <td class="number"><strong>{{ formatNumber(total) }}</strong></td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">All products</th>
          <td v-for="(quantity, month) in totals" :key="month" class="number" :class="{ zero: !quantity }">
            {{ formatNumber(quantity) }}
          </td>
          <td class="number"><strong>{{ formatNumber(grandTotal) }}</strong></td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>

<style scoped>
abbr { text-decoration: none; }
td { font-variant-numeric: tabular-nums; }
.zero { color: var(--muted); }
</style>
