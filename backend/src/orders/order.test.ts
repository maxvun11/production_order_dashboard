import { describe, expect, it } from 'vitest'
import { formatOrderId, newOrderSchema, STATUS_TRANSITIONS } from './order.ts'

const valid = { productName: 'Kenya AA', quantity: 25, dueDate: '2026-12-10' }

/** The fields that validation complains about. */
const rejectedFields = (input: unknown) =>
  newOrderSchema.safeParse(input).error?.issues.map(({ path }) => path.join('.')) ?? []

describe('order validation', () => {
  it('accepts a valid order, trims text, and leaves the buyer empty by default', () => {
    expect(newOrderSchema.parse({ ...valid, productName: '  Kenya AA ' })).toEqual({ ...valid, buyer: '' })
  })

  it.each([1, 1_000_000])('accepts a quantity at the limit: %i', (quantity) => {
    expect(rejectedFields({ ...valid, quantity })).toEqual([])
  })

  it.each([0, -1, 1.5, 1_000_001, '25', null, NaN])('rejects quantity %j', (quantity) => {
    expect(rejectedFields({ ...valid, quantity })).toContain('quantity')
  })

  it.each(['2028-02-29', '2026-12-31'])('accepts the real date %s', (dueDate) => {
    expect(rejectedFields({ ...valid, dueDate })).toEqual([])
  })

  it.each(['2027-02-29', '2026-13-01', '31/12/2026', '2026-12-10T00:00:00Z', '', null])('rejects due date %j', (dueDate) => {
    expect(rejectedFields({ ...valid, dueDate })).toContain('dueDate')
  })

  it.each(['', '   ', 'x'.repeat(121), 5])('rejects product name %j', (productName) => {
    expect(rejectedFields({ ...valid, productName })).toContain('productName')
  })

  it.each(['x'.repeat(121), 5, null])('rejects buyer %j', (buyer) => {
    expect(rejectedFields({ ...valid, buyer })).toEqual(['buyer'])
  })

  it('rejects fields the client may not set', () => {
    expect(newOrderSchema.safeParse({ ...valid, status: 'completed' }).success).toBe(false)
  })

  it('reports every bad field at once', () => {
    expect(rejectedFields({ productName: '', quantity: 0, dueDate: 'soon' })).toEqual(['productName', 'quantity', 'dueDate'])
  })
})

it('never lets a completed order change', () => {
  expect(STATUS_TRANSITIONS.completed).toEqual([])
})

it('pads order IDs to six digits without cutting longer ones', () => {
  expect([formatOrderId(7), formatOrderId(1_234_567)]).toEqual(['PO-000007', 'PO-1234567'])
})
