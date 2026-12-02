import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from '../api/orders'
import { useOrdersStore } from '../stores/orders'
import DemandReport from './DemandReport.vue'

beforeEach(() => setActivePinia(createPinia()))

const demand = (year: string, years: string[], ...products: [string, number][]): api.Demand => ({
  data: products.map(([productName, total]) => ({ productName, total, monthly: [...Array<number>(11).fill(0), total] })),
  meta: { year, years },
})

it('shows the same figures in the chart and the table', async () => {
  vi.spyOn(api, 'getDemand').mockResolvedValue(demand('2026', ['2026'], ['Colombia', 1500], ['Brazil', 12]))
  const report = mount(DemandReport, { attrs: { expanded: true } })
  await flushPromises()

  expect(report.find('[aria-label="December 2026: Colombia 1,500 kg, Brazil 12 kg"]').exists()).toBe(true)
  expect(report.findAll('tbody tr').map((row) => row.findAll('th, td').at(-1)!.text())).toEqual(['1,500', '12'])
  expect(report.get('tfoot').findAll('td').at(-1)!.text()).toBe('1,512')
})

it('loads the year that is chosen', async () => {
  const getDemand = vi.spyOn(api, 'getDemand').mockResolvedValue(demand('2026', ['2026', '2025'], ['Colombia', 1]))
  const report = mount(DemandReport, { attrs: { expanded: true } })
  await flushPromises()
  getDemand.mockResolvedValue(demand('2025', ['2026', '2025'], ['Brazil', 2]))
  await report.get('select').setValue('2025')
  await flushPromises()

  expect(getDemand.mock.calls).toEqual([[''], ['2025']])
  expect(report.get('caption').text()).toContain('2025')
  expect(report.get('tbody th').text()).toBe('Brazil')
})

it('opens on the latest month with demand, and shows the month that is chosen', async () => {
  const result = demand('2026', ['2026'], ['Colombia', 30], ['Brazil', 10])
  result.data[0]!.monthly[2] = 5
  vi.spyOn(api, 'getDemand').mockResolvedValue(result)
  const report = mount(DemandReport)
  await flushPromises()
  expect(report.get('svg[role="img"]').attributes('aria-label')).toBe('December 2026: 40 kg in total')
  expect(report.findAll('circle[data-tip]').map((part) => part.attributes('data-tip'))).toEqual([
    'Colombia\n30 kg (75%)', 'Brazil\n10 kg (25%)',
  ])

  const colors = (label: string) => report.get(`button[aria-label^="${label}"]`).findAll('.part').map((part) => part.attributes('style'))
  expect(colors('December 2026')).toEqual([
    expect.stringContaining('var(--series-0)'), expect.stringContaining('var(--series-1)'), // each product in its ring color
  ])

  await report.get('[aria-label="March 2026: Colombia 5 kg"]').trigger('click')
  expect(report.get('svg[role="img"]').attributes('aria-label')).toBe('March 2026: 5 kg in total')
})

it('explains when nothing has been completed', async () => {
  vi.spyOn(api, 'getDemand').mockResolvedValue(demand('2026', []))
  const report = mount(DemandReport)
  await flushPromises()
  expect(report.text()).toContain('No completed orders yet')
})

it('updates when an order is completed, but not for other changes', async () => {
  const getDemand = vi.spyOn(api, 'getDemand').mockResolvedValue(demand('2026', []))
  vi.spyOn(api, 'updateOrderStatus').mockImplementation(async (id, status) => ({ ...order, id, status }))
  vi.spyOn(api, 'listStock').mockResolvedValue({ data: [] })
  vi.spyOn(api, 'listOrders').mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } })
  const order = { id: 1, productName: 'Colombia', quantity: 1, status: 'in_progress' as const, dueDate: '2026-12-01', buyer: '' }

  await useOrdersStore().updateStatus(order, 'pending')
  expect(getDemand).not.toHaveBeenCalled()
  await useOrdersStore().updateStatus(order, 'completed')
  expect(getDemand).toHaveBeenCalledOnce()
})
