import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from '../api/orders'
import { formatNumber } from '../format'
import type { StockItem } from '../orders/stock'
import { createLoader } from './loader'

export const useStockStore = defineStore('stock', () => {
  const items = ref<StockItem[]>([])
  const notice = ref('')

  const { loading, error, load } = createLoader({
    fetch: () => api.listStock(),
    show: ({ data }) => { items.value = data },
    clear: () => { items.value = [] },
  })

  /** Throws ApiError so the form can keep its text and show the error. */
  async function add(productName: string, quantity: number): Promise<void> {
    notice.value = ''
    const { productName: name, onHand } = await api.addStock(productName, quantity)
    notice.value = `${name}: ${formatNumber(quantity)} kg added, now ${formatNumber(onHand)} kg in stock.`
    await load()
  }

  /** Replaces the count. Throws ApiError so the field can keep the text and show the error. */
  async function setCount(productName: string, onHand: number): Promise<void> {
    notice.value = ''
    await api.setStock(productName, onHand)
    notice.value = `${productName}: ${formatNumber(onHand)} kg in stock.`
    await load()
  }

  return { items, loading, error, notice, load, add, setCount }
})
