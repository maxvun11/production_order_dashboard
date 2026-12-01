import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import * as api from './api/orders'
import App from './App.vue'
import { useOrdersStore } from './stores/orders'
import { useStockStore } from './stores/stock'

it('expands one panel at a time, and shows the latest notice', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }) // jsdom has none
  HTMLElement.prototype.hidePopover = () => {} // nor popovers
  vi.spyOn(api, 'listOrders').mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } })
  vi.spyOn(api, 'listStock').mockResolvedValue({ data: [] })
  vi.spyOn(api, 'getDemand').mockResolvedValue({ data: [], meta: { year: '2026', years: [] } })
  const app = mount(App, { global: { plugins: [createPinia()] } })
  await flushPromises()
  const visible = () =>
    app.findAll('.panel').filter(({ element }) => (element as HTMLElement).style.display !== 'none').map((panel) => panel.get('h2').text())
  const all = ['Demand', 'Add order', 'Order list', 'Add stock', 'Stock list']
  expect(visible()).toEqual(all)

  await app.get('[aria-label="Expand Order list"]').trigger('click')
  expect(visible()).toEqual(['Order list'])
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) // from anywhere, not only inside the panel
  await flushPromises()
  expect(visible()).toEqual(all)

  useOrdersStore().notice = 'Order added.'
  await flushPromises()
  useStockStore().notice = 'Stock added.'
  await flushPromises()
  expect(app.get('main [role="status"]').text()).toBe('Stock added.')
})
