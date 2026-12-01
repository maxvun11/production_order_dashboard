import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from '../api/orders'
import type { Order } from '../orders/order'
import type { StockItem } from '../orders/stock'
import { useOrdersStore } from '../stores/orders'
import StockList from './StockList.vue'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }) // jsdom has none
})

const items: StockItem[] = [
  { productName: 'Brazil', onHand: 1500, reserved: 300, available: 1200, cancelled: 40 },
  { productName: 'Decaf', onHand: 5, reserved: 7, available: -2, cancelled: 0 },
  { productName: 'Yunnan', onHand: null, reserved: 24, available: null, cancelled: 0 },
]

async function mountReport() {
  vi.spyOn(api, 'listStock').mockResolvedValue({ data: items })
  const report = mount(StockList)
  await flushPromises()
  return report
}

it('shows stock, shortages, and products that were not counted', async () => {
  const rows = (await mountReport()).findAll('tbody tr')
  expect(rows.map((row) => row.findAll('.number').map((cell) => cell.text()))).toEqual([
    ['300', '1,200', '40'],
    ['7', '-2 (short)', '0'],
    ['24', 'Not counted', '0'],
  ])
  expect(rows.map((row) => row.get('td span').text())).toEqual(['1,500', '5', 'Not counted'])
})

it('sets the count of a listed product, and refuses a bad number', async () => {
  const setStock = vi.spyOn(api, 'setStock').mockResolvedValue({})
  const report = await mountReport()
  await report.get('[aria-label="Set stock of Yunnan"]').trigger('click')
  const input = report.get('[aria-label="Kilograms of Yunnan in stock"]')

  await input.setValue('lots')
  await report.get('td form').trigger('submit')
  expect(report.get('td [role="alert"]').text()).toContain('whole number')
  expect(setStock).not.toHaveBeenCalled()

  await input.setValue('1,200')
  await report.get('td form').trigger('submit')
  await flushPromises()
  expect(setStock).toHaveBeenCalledWith('Yunnan', 1200)
})

it('splits a long list into pages', async () => {
  vi.spyOn(api, 'listStock').mockResolvedValue({
    data: Array.from({ length: 25 }, (_, i) => ({ ...items[0]!, productName: `Bean ${i + 1}` })),
  })
  const report = mount(StockList)
  await flushPromises()
  const names = () => report.findAll('tbody tr').filter(({ element }) => (element as HTMLElement).style.display !== 'none').map((row) => row.get('th').text())
  expect(names()).toHaveLength(20)

  await report.get('[aria-label="Edit stock of Bean 1"]').trigger('click')
  await report.get('td input').setValue('1234')
  await report.get('[aria-label="Next"]').trigger('click')
  expect(names()).toEqual([21, 22, 23, 24, 25].map((i) => `Bean ${i}`))

  await report.get('[aria-label="Previous"]').trigger('click')
  expect(report.get<HTMLInputElement>('td input').element.value).toBe('1234') // not lost with the page
})

it('is refreshed when orders are created, imported, or change status', async () => {
  const listStock = vi.spyOn(api, 'listStock').mockResolvedValue({ data: [] })
  const order: Order = { id: 1, productName: 'Brazil', quantity: 1, status: 'pending', dueDate: '2030-01-01', buyer: '' }
  vi.spyOn(api, 'listOrders').mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } })
  vi.spyOn(api, 'createOrder').mockResolvedValue(order)
  vi.spyOn(api, 'importOrders').mockResolvedValue({ imported: 1 })
  vi.spyOn(api, 'updateOrderStatus').mockResolvedValue(order)

  const store = useOrdersStore()
  await store.create(order)
  await store.importOrders([order])
  await store.updateStatus(order, 'cancelled')
  expect(listStock).toHaveBeenCalledTimes(3)
})
