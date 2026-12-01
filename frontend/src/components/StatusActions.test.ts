import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import type { Order } from '../orders/order'
import StatusActions from './StatusActions.vue'

enableAutoUnmount(afterEach)

const order: Order = { id: 1, productName: 'Brazil', quantity: 12, status: 'pending', dueDate: '2030-01-01', buyer: '' }
const mountActions = () => mount(StatusActions, { props: { order, updating: false }, attachTo: document.body })

it('keeps keyboard focus in the row when the pressed button disappears', async () => {
  const actions = mountActions()
  actions.get('button').element.focus()
  await actions.setProps({ order: { ...order, status: 'completed' } })
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Actions for PO-000001')
})

it('does not take focus from elsewhere when the status changes', async () => {
  const actions = mountActions()
  await actions.setProps({ order: { ...order, status: 'completed' } })
  expect(document.activeElement).toBe(document.body)
})
