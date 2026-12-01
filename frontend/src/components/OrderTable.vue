<script setup lang="ts">
import { formatNumber } from '../format'
import { formatOrderId, STATUS_LABELS, type Order, type OrderStatus } from '../orders/order'
import StatusActions from './StatusActions.vue'

defineProps<{ orders: Order[]; loading: boolean; updating: boolean }>()
defineEmits<{ changeStatus: [order: Order, status: OrderStatus] }>()
</script>

<template>
  <div role="region" aria-labelledby="orders-heading" tabindex="0">
    <table :aria-busy="loading">
      <thead>
        <tr>
          <th scope="col" class="id">Order</th>
          <th scope="col">Product</th>
          <th scope="col" class="number">kg</th>
          <th scope="col">Status</th>
          <th scope="col">Due</th>
          <th scope="col" class="buyer">Buyer</th>
          <th scope="col"><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="order in orders" :key="order.id">
          <th scope="row" class="id">{{ formatOrderId(order.id) }}</th>
          <td class="name" :data-tip="order.productName">{{ order.productName }}</td>
          <td class="number">{{ formatNumber(order.quantity) }}</td>
          <td><span class="status"><span class="dot" :class="order.status" aria-hidden="true" />{{ STATUS_LABELS[order.status] }}</span></td>
          <td><time :datetime="order.dueDate">{{ order.dueDate }}</time></td>
          <td class="name buyer" :data-tip="order.buyer">{{ order.buyer }}</td>
          <td>
            <StatusActions
              :order="order"
              :updating="updating"
              @change="(status) => $emit('changeStatus', order, status)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.id { color: var(--muted); }
.buyer { width: 22%; }
.status { display: inline-flex; vertical-align: middle; align-items: center; gap: 0.5rem; }
@container (max-width: 44rem) { .buyer { display: none; } }
@container (max-width: 34rem) { .id { display: none; } }
</style>
