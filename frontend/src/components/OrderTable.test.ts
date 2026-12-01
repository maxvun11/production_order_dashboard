import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import type { Order } from '../orders/order'
import OrderTable from './OrderTable.vue'

const orders: Order[] = [
  { id: 1, productName: 'Kenya AA', quantity: 1500, status: 'pending', dueDate: '2030-01-01', buyer: 'Harbour Cafe' },
  { id: 2, productName: 'House espresso blend', quantity: 2, status: 'in_progress', dueDate: '2030-01-02', buyer: '' },
  { id: 3, productName: 'Swiss Water decaf', quantity: 3, status: 'completed', dueDate: '2030-01-03', buyer: '' },
  { id: 4, productName: 'Sumatra', quantity: 4, status: 'cancelled', dueDate: '2030-01-04', buyer: '' },
]
const mountTable = (updating = false) => mount(OrderTable, { props: { orders, loading: false, updating } })

it('renders each order with the actions its status allows', () => {
  const rows = mountTable().findAll('tbody tr')

  expect(rows).toHaveLength(4)
  expect(rows[0]!.findAll('th, td').slice(0, 6).map((cell) => cell.text())).toEqual([
    'PO-000001', 'Kenya AA', '1,500', 'Pending', '2030-01-01', 'Harbour Cafe',
  ])
  expect(rows.map((row) => row.findAll('td')[2]!.text())).toEqual(['Pending', 'In Progress', 'Completed', 'Cancelled'])
  expect(rows.map((row) => row.findAll('button').map((button) => button.text()))).toEqual([
    ['Start', 'Cancel order'], ['Move back', 'Complete', 'Cancel order'], [], ['Reopen'],
  ])
})

it('emits the order and its new status', async () => {
  vi.stubGlobal('confirm', () => true)
  const table = mountTable()
  await table.get('[aria-label="Complete PO-000002"]').trigger('click')
  expect(table.emitted('changeStatus')).toEqual([[orders[1], 'completed']])
})

it('ignores the second click of a double-click', async () => {
  const table = mountTable()
  const button = table.get('[aria-label="Complete PO-000002"]').element
  button.dispatchEvent(new MouseEvent('click', { detail: 2 }))
  expect(table.emitted('changeStatus')).toBeUndefined()
})

it('ignores clicks while an update is running', async () => {
  const table = mountTable(true)
  await table.get('[aria-label="Complete PO-000002"]').trigger('click')
  expect(table.emitted('changeStatus')).toBeUndefined()
})

it('asks before completing, which is final, and not before other moves', async () => {
  const confirm = vi.fn(() => false)
  vi.stubGlobal('confirm', confirm)
  const table = mountTable()
  await table.get('[aria-label="Complete PO-000002"]').trigger('click')
  expect(confirm).toHaveBeenCalledWith('Complete PO-000002? This is final.')
  expect(table.emitted('changeStatus')).toBeUndefined()

  await table.get('[aria-label="Cancel order PO-000002"]').trigger('click')
  expect(confirm).toHaveBeenCalledOnce()
  expect(table.emitted('changeStatus')).toEqual([[orders[1], 'cancelled']])
})
