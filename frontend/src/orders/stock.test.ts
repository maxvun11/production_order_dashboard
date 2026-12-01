import { expect, it } from 'vitest'
import { parseStockCount } from './stock'

it.each([
  ['0', 0],
  ['1500', 1500],
  ['1,500', 1500],
  ['10000000', 10_000_000],
  ['10000001', null],
  ['', null],
  ['-1', null],
  ['1.5', null],
  ['1,5', null],
  ['5 kg', null],
])('reads stock count %j as %j', (text, count) => {
  expect(parseStockCount(text)).toBe(count)
})
