import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from '../api/orders'
import type { Order } from '../orders/order'
import type { StockItem } from '../orders/stock'
import { useOrdersStore } from '../stores/orders'
import StockReport from './StockReport.vue'

beforeEach(() => setActivePinia(createPinia()))

const items: StockItem[] = [
  { productName: 'Brazil', onHand: 1500, reserved: 300, available: 1200, cancelled: 40 },
  { productName: 'Decaf', onHand: 5, reserved: 7, available: -2, cancelled: 0 },
  { productName: 'Yunnan', onHand: null, reserved: 24, available: null, cancelled: 0 },
]

async function mountReport() {
  vi.spyOn(api, 'listStock').mockResolvedValue({ data: items })
  const report = mount(StockReport)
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

it('adds stock and shows the new total, and explains missing values', async () => {
  const addStock = vi.spyOn(api, 'addStock').mockResolvedValue({ productName: 'Kenya AA', onHand: 1160 })
  const report = await mountReport()
  await report.get('form.order-form').trigger('submit')
  expect(report.findAll('[aria-invalid="true"]')).toHaveLength(2)

  await report.get('#stock-product').setValue(' Kenya AA ')
  await report.get('#stock-quantity').setValue('60')
  await report.get('form.order-form').trigger('submit')
  await flushPromises()
  expect(addStock).toHaveBeenCalledWith('Kenya AA', 60)
  expect(report.get('[role="status"]').text()).toBe('Kenya AA: 60 kg added, now 1,160 kg in stock.')
  expect(report.get<HTMLInputElement>('#stock-product').element.value).toBe('')
})

it('keeps the text and warns about adding twice when the answer is lost', async () => {
  vi.spyOn(api, 'addStock').mockRejectedValue(new api.ApiError('Cannot reach the server.'))
  const report = await mountReport()
  await report.get('#stock-product').setValue('Brazil')
  await report.get('#stock-quantity').setValue('60')
  await report.get('form.order-form').trigger('submit')
  await flushPromises()

  expect(report.get('form.order-form [role="alert"]').text()).toContain('before you try again')
  expect(report.get<HTMLInputElement>('#stock-quantity').element.value).toBe('60')
  expect(api.listStock).toHaveBeenCalledTimes(2)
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
