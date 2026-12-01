import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from '../api/orders'
import type { ProductDemand } from '../orders/order'
import { createLoader } from './loader'

export const useDemandStore = defineStore('demand', () => {
  const products = ref<ProductDemand[]>([])
  const year = ref('') // empty until the server picks one
  const years = ref<string[]>([])

  const { loading, error, load } = createLoader({
    fetch: () => api.getDemand(year.value),
    show: ({ data, meta }) => {
      products.value = data
      years.value = meta.years
      if (data.length) year.value = meta.year // while there is no data, let the server keep picking
    },
    clear: () => { products.value = [] },
  })

  function showYear(target: string): Promise<void> {
    year.value = target
    return load()
  }

  return { products, year, years, loading, error, load, showYear }
})
