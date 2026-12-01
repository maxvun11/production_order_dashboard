import { productKey } from '../productKey.ts'
import type { StockRepository } from './repository.ts'
import type { StockAddition, StockCount, StockItem } from './stock.ts'

export type StockService = ReturnType<typeof createStockService>

export function createStockService(repository: StockRepository) {
  return {
    /** Every product that was counted or ordered, by name. shortcut: one unpaged list, page it past about 1,000 products. */
    async list(): Promise<StockItem[]> {
      const { counts, totals } = await repository.read()
      const items = new Map<string, StockItem>()
      for (const { productName, onHand } of counts) {
        items.set(productKey(productName), { productName, onHand, reserved: 0, available: onHand, cancelled: 0 })
      }
      for (const { productName, reserved, cancelled } of totals) {
        const key = productKey(productName)
        const item = items.get(key) ?? { productName, onHand: null, reserved: 0, available: null, cancelled: 0 }
        item.reserved += reserved
        item.cancelled += cancelled
        if (item.onHand !== null) item.available = item.onHand - item.reserved
        items.set(key, item)
      }
      return [...items.values()].sort((a, b) => a.productName.localeCompare(b.productName))
    },

    async add(addition: StockAddition): Promise<StockCount> {
      return repository.add(productKey(addition.productName), addition)
    },

    async setCount(count: StockCount): Promise<void> {
      await repository.setCount(productKey(count.productName), count)
    },
  }
}
