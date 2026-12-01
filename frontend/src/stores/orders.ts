import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '../api/orders'
import { formatOrderCount } from '../format'
import { formatOrderId, STATUS_LABELS, type NewOrder, type Order, type OrderStatus } from '../orders/order'
import { useDemandStore } from './demand'
import { createLoader } from './loader'
import { useStockStore } from './stock'

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([])
  const total = ref(0)
  const page = ref(1)
  const pageSize = ref(20)
  const statusFilter = ref<OrderStatus | ''>('')
  const updating = ref(false)
  const notice = ref('')

  const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))

  const { loading, error: loadError, load: fetchPage } = createLoader({
    fetch: () => api.listOrders(page.value, pageSize.value, statusFilter.value),
    show: async ({ data, meta }): Promise<void> => {
      orders.value = data
      total.value = meta.total
      if (page.value > pageCount.value) {
        page.value = pageCount.value
        await fetchPage()
      }
    },
    clear: () => { orders.value = [] },
  })

  const refusal = ref('') // why the last change was refused
  const error = computed(() => loadError.value || refusal.value)

  function load(): Promise<void> {
    refusal.value = ''
    return fetchPage()
  }

  /** Every change to an order can change what stock is reserved. */
  function refresh(): Promise<void> {
    void useStockStore().load()
    return load()
  }

  function goToPage(target: number): Promise<void> {
    notice.value = ''
    page.value = target
    return load()
  }

  /** Keeps the first order on screen on screen, and a refusal too: the manager may still be reading it. */
  async function setPageSize(size: number): Promise<void> {
    if (size === pageSize.value) return
    page.value = Math.floor(((page.value - 1) * pageSize.value) / size) + 1
    pageSize.value = size
    await fetchPage()
  }

  function filterBy(status: OrderStatus | ''): Promise<void> {
    statusFilter.value = status
    return goToPage(1)
  }

  /** Throws ApiError so the form can show errors beside its fields. */
  async function create(input: NewOrder): Promise<void> {
    notice.value = ''
    const order = await api.createOrder(input)
    notice.value = `Order ${formatOrderId(order.id)} added.`
    await refresh()
  }

  /** Throws ApiError so the import panel can list the rows with problems. */
  async function importOrders(input: NewOrder[]): Promise<void> {
    notice.value = ''
    const { imported } = await api.importOrders(input)
    notice.value = `${formatOrderCount(imported)} imported.`
    await refresh()
  }

  async function updateStatus(order: Order, status: OrderStatus): Promise<void> {
    if (updating.value) return
    updating.value = true
    notice.value = ''
    let failure = ''
    try {
      await api.updateOrderStatus(order.id, status)
      notice.value = `Order ${formatOrderId(order.id)} is now ${STATUS_LABELS[status]}.`
      if (status === 'completed') void useDemandStore().load()
    } catch (cause) {
      failure = api.errorMessage(cause)
    }
    await refresh() // on failure too: what is on screen may be out of date
    refusal.value = failure
    updating.value = false
  }

  return {
    orders, total, page, pageSize, pageCount, statusFilter, loading, updating, error, notice,
    load, goToPage, setPageSize, filterBy, create, importOrders, updateStatus,
  }
})
