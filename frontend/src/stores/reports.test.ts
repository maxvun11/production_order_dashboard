import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/orders'
import { useDemandStore } from './demand'
import { useStockStore } from './stock'

beforeEach(() => setActivePinia(createPinia()))

const demand = (year: string): api.Demand => ({
  data: [{ productName: `Sold in ${year}`, monthly: Array<number>(12).fill(1), total: 12 }],
  meta: { year, years: ['2026', '2025'] },
})
const item = { productName: 'Brazil', onHand: 10, reserved: 0, available: 10, cancelled: 0 }

describe('demand store', () => {
  it('ignores a slow response for a year that is no longer chosen', async () => {
    const store = useDemandStore()
    let finishSlow!: (demand: api.Demand) => void
    vi.spyOn(api, 'getDemand')
      .mockReturnValueOnce(new Promise((resolve) => (finishSlow = resolve)))
      .mockResolvedValueOnce(demand('2025'))

    const slow = store.showYear('2026')
    await store.showYear('2025')
    finishSlow(demand('2026'))
    await slow

    expect(store.products[0]!.productName).toBe('Sold in 2025')
    expect(store.year).toBe('2025')
  })

  it('does not show old figures when loading fails', async () => {
    const store = useDemandStore()
    vi.spyOn(api, 'getDemand').mockResolvedValueOnce(demand('2026')).mockRejectedValueOnce(new api.ApiError('Offline.'))
    await store.load()
    await store.showYear('2025')
    expect([store.products, store.error, store.loading]).toEqual([[], 'Offline.', false])
  })
})

it('stock store does not show old counts when loading fails', async () => {
  const store = useStockStore()
  vi.spyOn(api, 'listStock').mockResolvedValueOnce({ data: [item] }).mockRejectedValueOnce(new api.ApiError('Offline.'))
  await store.load()
  expect(store.items).toEqual([item])
  await store.load()
  expect([store.items, store.error, store.loading]).toEqual([[], 'Offline.', false])
})
