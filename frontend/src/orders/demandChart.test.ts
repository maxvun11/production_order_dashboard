import { describe, expect, it } from 'vitest'
import { axisTicks, toSeries } from './demandChart'

const product = (productName: string, total: number) => ({ productName, total, monthly: [total, ...Array<number>(11).fill(0)] })
const products = (count: number) => Array.from({ length: count }, (_, i) => product(`P${i}`, 100 - i))

describe('toSeries', () => {
  it('shows 8 products, and combines the smallest beyond that', () => {
    expect(toSeries(products(8), []).map(({ name }) => name)).toEqual(['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'])

    const ten = toSeries(products(10), [])
    expect(ten).toHaveLength(8)
    expect(ten.at(-1)).toMatchObject({ name: 'Other (3 products)', slot: null })
    expect(ten.at(-1)!.monthly[0]).toBe(93 + 92 + 91)
  })

  it('keeps a product in its color when the ranking changes, and never shares a color', () => {
    const before = toSeries([product('Kenya', 3), product('Brazil', 2), product('Decaf', 1)], [])
    const after = toSeries([product('Sumatra', 9), product('Decaf', 5), product('Brazil', 1)], before)

    expect(after.map(({ name, slot }) => [name, slot])).toEqual([['Sumatra', 0], ['Brazil', 1], ['Decaf', 2]])
  })
})

describe('axisTicks', () => {
  it.each([
    [0, [0, 1]],
    [1, [0, 1]],
    [3, [0, 1, 2, 3]],
    [42, [0, 20, 40, 60]],
    [1000, [0, 500, 1000]],
    [1_000_000, [0, 500_000, 1_000_000]],
  ])('covers %i', (max, ticks) => {
    expect(axisTicks(max)).toEqual(ticks)
  })
})
