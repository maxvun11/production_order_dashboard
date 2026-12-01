import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/orders'
import type { Order } from '../orders/order'
import { useOrdersStore } from './orders'

vi.mock('../api/orders', async (original) => ({
  ...(await original<typeof api>()),
  listOrders: vi.fn(),
  createOrder: vi.fn(),
  updateOrderStatus: vi.fn(),
  listStock: vi.fn(),
}))

const order = (id: number): Order => ({ id, productName: 'Kenya AA', quantity: 1, status: 'pending', dueDate: '2030-01-01', buyer: '' })
const pageOf = (data: Order[], total = data.length) => ({ data, meta: { page: 1, limit: 20, total } })
const listOrders = vi.mocked(api.listOrders)
const updateOrderStatus = vi.mocked(api.updateOrderStatus)

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
})

describe('orders store', () => {
  it('ignores a slow response for an old filter', async () => {
    const store = useOrdersStore()
    let finishSlow!: (page: api.OrderPage) => void
    listOrders.mockReturnValueOnce(new Promise((resolve) => (finishSlow = resolve)))
    listOrders.mockResolvedValueOnce(pageOf([order(2)]))

    const slow = store.load()
    await store.filterBy('completed')
    finishSlow(pageOf([order(1)]))
    await slow

    expect(store.orders.map(({ id }) => id)).toEqual([2])
    expect(store.loading).toBe(false)
  })

  it('returns to the first page when the filter changes', async () => {
    const store = useOrdersStore()
    listOrders.mockResolvedValue(pageOf([order(1)], 60))

    await store.goToPage(3)
    await store.filterBy('cancelled')

    expect(listOrders).toHaveBeenLastCalledWith(1, 20, 'cancelled')
  })

  it('keeps the first order on screen when the page size changes', async () => {
    const store = useOrdersStore()
    listOrders.mockResolvedValue(pageOf([order(1)], 60))
    await store.goToPage(3) // orders 41 to 60
    await store.setPageSize(7)
    expect(listOrders).toHaveBeenLastCalledWith(6, 7, '') // orders 36 to 42

    await store.setPageSize(7)
    expect(listOrders).toHaveBeenCalledTimes(2)
  })

  it('steps back when the current page no longer exists', async () => {
    const store = useOrdersStore()
    listOrders.mockResolvedValueOnce(pageOf([], 20)).mockResolvedValueOnce(pageOf([order(1)], 20))

    await store.goToPage(2)

    expect(listOrders).toHaveBeenLastCalledWith(1, 20, '')
    expect(store.page).toBe(1)
    expect(store.loading).toBe(false)
  })

  it('refreshes the list and keeps the message when an update is rejected', async () => {
    const store = useOrdersStore()
    updateOrderStatus.mockRejectedValueOnce(new api.ApiError('Changed by someone else.'))
    listOrders.mockResolvedValueOnce(pageOf([order(1)]))

    await store.updateStatus(order(1), 'in_progress')

    expect(store.error).toBe('Changed by someone else.')
    expect(store.orders).toHaveLength(1)
    expect(store.updating).toBe(false)

    listOrders.mockResolvedValue(pageOf([order(1)]))
    await store.setPageSize(7) // the window changed, which answers nothing
    expect(store.error).toBe('Changed by someone else.')
    await store.load()
    expect(store.error).toBe('')
  })

  it('does not show old rows when loading fails', async () => {
    const store = useOrdersStore()
    listOrders.mockResolvedValueOnce(pageOf([order(1)])).mockRejectedValueOnce(new api.ApiError('Offline.'))

    await store.load()
    await store.filterBy('completed')

    expect(store.orders).toEqual([])
    expect(store.error).toBe('Offline.')
  })
})
