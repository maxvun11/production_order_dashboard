import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import * as api from '../api/orders'
import type { Order } from '../orders/order'
import OrderList from './OrderList.vue'

const order: Order = { id: 1, productName: 'Brazil', quantity: 12, status: 'pending', dueDate: '2030-01-01', buyer: '' }

vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }) // jsdom has none

it('exports the status that is chosen', async () => {
  const listOrders = vi.spyOn(api, 'listOrders').mockResolvedValue({ data: [order], meta: { page: 1, limit: 20, total: 1 } })
  const list = mount(OrderList, { global: { plugins: [createPinia()] } })
  await flushPromises()
  const link = () => [list.get('a.export').text(), list.get('a.export').attributes('href')]
  expect(link()).toEqual(['Export all orders (CSV)', '/api/orders/export'])

  for (const [status, label] of [
    ['pending', 'Pending'], ['in_progress', 'In Progress'], ['completed', 'Completed'], ['cancelled', 'Cancelled'],
  ]) {
    await list.get(`input[value="${status}"]`).setValue()
    await flushPromises()
    expect(link()).toEqual([`Export ${label} orders (CSV)`, `/api/orders/export?status=${status}`])
  }

  listOrders.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } })
  await list.get('input[value="pending"]').setValue()
  await flushPromises()
  expect(list.find('a.export').exists()).toBe(false)
})

it('loads once, with the rows that fit', async () => {
  document.documentElement.style.cssText = '--row: 2.25rem; font-size: 16px'
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(360)
  const listOrders = vi.spyOn(api, 'listOrders').mockResolvedValue({ data: [order], meta: { page: 1, limit: 9, total: 1 } })
  mount(OrderList, { global: { plugins: [createPinia()] } })
  await flushPromises()
  expect(listOrders.mock.calls).toEqual([[1, 9, '']])
})
