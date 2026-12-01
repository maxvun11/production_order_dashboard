import { expect, it } from 'vitest'
import { rowsThatFit } from './fitRows'

it('leaves room for the head and never shows half a row, or none', () => {
  expect([360, 395, 396, 20].map((height) => rowsThatFit(height, 36))).toEqual([9, 9, 10, 1])
})
