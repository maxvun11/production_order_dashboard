import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../api/orders'
import * as importFile from '../orders/importFile'
import { useOrdersStore } from '../stores/orders'
import ImportOrders from './ImportOrders.vue'

beforeEach(() => setActivePinia(createPinia()))
enableAutoUnmount(afterEach)

const HEADER = ['Product Name', 'Quantity (kg)', 'Due Date']
const GOOD = ['Kenya AA', 60, '2999-01-02']

async function choose(rows: importFile.Cell[][]) {
  vi.spyOn(importFile, 'readRows').mockResolvedValue(rows)
  const panel = mount(ImportOrders, { attachTo: document.body })
  Object.defineProperty(panel.get('input').element, 'files', { value: [new File([''], 'orders.csv')] })
  await panel.get('input').trigger('change')
  await flushPromises()
  return panel
}

it('sends nothing until the preview is confirmed', async () => {
  const importOrders = vi.spyOn(useOrdersStore(), 'importOrders').mockResolvedValue()
  const panel = await choose([HEADER, GOOD])
  expect(panel.get('[role="status"]').text()).toBe('orders.csv: 1 order ready to import.')
  expect(importOrders).not.toHaveBeenCalled()

  await panel.get('button').trigger('click')
  await flushPromises()
  expect(importOrders).toHaveBeenCalledWith([{ productName: 'Kenya AA', quantity: 60, dueDate: '2999-01-02', buyer: '' }])
  expect(panel.find('table').exists()).toBe(false)
  expect(panel.emitted()).toHaveProperty('imported')
  expect(document.activeElement).toBe(panel.get('input').element)
})

it('lists bad rows and offers no import button', async () => {
  const panel = await choose([HEADER, GOOD, ['Kenya AA', 0, '2999-01-02']])
  expect(panel.get('[role="alert"]').text()).toContain('Row 3:')
  expect(panel.findAll('button').map((button) => button.text())).toEqual(['Clear'])
})

it('shows server errors with the row number from the file', async () => {
  vi.spyOn(useOrdersStore(), 'importOrders').mockRejectedValue(
    new ApiError('Some values are not valid.', { 'orders.0.dueDate': 'Too early.' }),
  )
  const panel = await choose([HEADER, [null, null, null], GOOD])
  await panel.get('button').trigger('click')
  await flushPromises()
  expect(panel.get('[role="alert"]').text()).toContain('Row 3: Too early.')
  expect(panel.emitted()).toHaveProperty('failed')
})
