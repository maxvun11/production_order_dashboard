import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import * as api from './api/orders'
import App from './App.vue'
import type { Order } from './orders/order'

const order: Order = { id: 1, productName: 'Brazil', quantity: 12, status: 'pending', dueDate: '2030-01-01', buyer: '' }

it('exports the status chosen in the dropdown', async () => {
  const listOrders = vi.spyOn(api, 'listOrders').mockResolvedValue({ data: [order], meta: { page: 1, limit: 20, total: 1 } })
  const app = mount(App, { shallow: true, global: { plugins: [createPinia()] } })
  await flushPromises()
  const link = () => [app.get('a.export').text(), app.get('a.export').attributes('href')]
  expect(link()).toEqual(['Export all orders (CSV)', '/api/orders/export'])

  for (const [status, label] of [
    ['pending', 'Pending'], ['in_progress', 'In Progress'], ['completed', 'Completed'], ['cancelled', 'Cancelled'],
  ]) {
    await app.get('#status-filter').setValue(status)
    await flushPromises()
    expect(link()).toEqual([`Export ${label} orders (CSV)`, `/api/orders/export?status=${status}`])
  }

  listOrders.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } })
  await app.get('#status-filter').setValue('pending')
  await flushPromises()
  expect(app.find('a.export').exists()).toBe(false)
})
