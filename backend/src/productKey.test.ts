import { expect, it } from 'vitest'
import { productKey } from './productKey.ts'

it.each([
  ['kenya  AA', ' Kenya AA '],
  ['São Paulo', 'São Paulo'], // one letter "ã", and "a" followed by a tilde
])('treats %j and %j as one product', (a, b) => {
  expect(productKey(a)).toBe(productKey(b))
})

it('keeps different spellings apart', () => {
  expect(productKey('Colombia')).not.toBe(productKey('Columbia'))
})
