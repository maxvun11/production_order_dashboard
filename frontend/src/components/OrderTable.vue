<script setup lang="ts">
import { formatNumber } from '../format'
import { formatOrderId, STATUS_LABELS, type Order, type OrderStatus } from '../orders/order'
import StatusActions from './StatusActions.vue'

defineProps<{ orders: Order[]; loading: boolean; updating: boolean }>()
defineEmits<{ changeStatus: [order: Order, status: OrderStatus] }>()
</script>

<template>
  <div class="table-scroll" role="region" aria-labelledby="orders-heading" tabindex="0">
    <table :aria-busy="loading">
      <thead>
        <tr>
          <th scope="col">Order ID</th>
          <th scope="col">Product Name</th>
          <th scope="col" class="number">Quantity (kg)</th>
          <th scope="col">Status</th>
          <th scope="col">Due Date</th>
          <th scope="col">Buyer</th>
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="order in orders" :key="order.id">
          <th scope="row">{{ formatOrderId(order.id) }}</th>
          <td class="name">{{ order.productName }}</td>
          <td class="number">{{ formatNumber(order.quantity) }}</td>
          <td>{{ STATUS_LABELS[order.status] }}</td>
          <td><time :datetime="order.dueDate">{{ order.dueDate }}</time></td>
          <td class="name">{{ order.buyer }}</td>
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
