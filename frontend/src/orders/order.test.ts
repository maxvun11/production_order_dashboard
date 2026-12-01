import { describe, expect, it } from 'vitest'
import { validateOrder } from './order'

const today = '2026-12-01'
const valid = { productName: 'Kenya AA', quantity: 5, dueDate: today, buyer: '' }

describe('validateOrder', () => {
  it('accepts a valid order due today', () => {
    expect(validateOrder(valid, today)).toEqual({})
  })

  it.each([
    ['productName', { productName: '   ' }],
    ['productName', { productName: 'x'.repeat(121) }],
    ['quantity', { quantity: '' as const }],
    ['quantity', { quantity: 0 }],
    ['quantity', { quantity: 1.5 }],
    ['quantity', { quantity: 1_000_001 }],
    ['buyer', { buyer: 'x'.repeat(121) }],
    ['dueDate', { dueDate: '' }],
    ['dueDate', { dueDate: '2026-11-30' }],
    ['dueDate', { dueDate: '12026-12-01' }],
  ])('rejects a bad %s: %o', (field, change) => {
    expect(Object.keys(validateOrder({ ...valid, ...change }, today))).toEqual([field])
  })
})
