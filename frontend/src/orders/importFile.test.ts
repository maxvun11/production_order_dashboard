// @vitest-environment node -- jsdom files cannot be read
import { describe, expect, it } from 'vitest'
import { parseCsv, parseOrders, readRows, TEMPLATE_CSV, type Cell } from './importFile'

const HEADER: Cell[] = ['Product Name', 'Quantity (kg)', 'Due Date']
const orderFrom = (...cells: Cell[]) => parseOrders([HEADER, cells]).rows[0]!.order
const problemsWith = (...cells: Cell[]) => parseOrders([HEADER, cells]).problems

describe('parseCsv', () => {
  it.each([
    ['commas', 'a,b\r\n1,2\r\n'],
    ['semicolons', 'a;b\n1;2'],
    ['tabs', 'a\tb\r1\t2'],
  ])('reads %s', (_, content) => {
    expect(parseCsv(content)).toEqual([['a', 'b'], ['1', '2']])
  })

  it('reads quoted delimiters, quotes, line breaks, and empty fields', () => {
    expect(parseCsv('a,b,c\n"x, ""y""\nz",,"3"')).toEqual([['a', 'b', 'c'], ['x, "y"\nz', '', '3']])
  })

  it('rejects a quote that never closes', () => {
    expect(() => parseCsv('a,b\n"1,2')).toThrow('closing')
  })
})

describe('parseOrders', () => {
  it('finds columns in any order, skips blank rows, and keeps file row numbers', () => {
    const { rows, problems, ignoredColumns } = parseOrders([
      [null, null, null, null],
      ['due_date', 'Status', 'QTY', 'product', 'Customer name'],
      [null, ' ', null, null],
      ['2999-01-02', 'Completed', 60, ' Kenya AA ', ' Harbour Cafe '],
    ])
    expect(rows).toEqual([{ row: 4, order: { productName: 'Kenya AA', quantity: 60, dueDate: '2999-01-02', buyer: 'Harbour Cafe' } }])
    expect(problems).toEqual([])
    expect(ignoredColumns).toEqual(['Status'])
  })

  it.each([
    [1500, 1500],
    ['1500', 1500],
    ['1500.00', 1500],
    ['1,500', 1500],
  ])('reads quantity %j', (cell, quantity) => {
    expect(orderFrom('Kenya AA', cell, '2999-01-02').quantity).toBe(quantity)
  })

  it.each([0, 1.5, '1,5', '25 kg', '-5', null, true])('rejects quantity %j', (cell) => {
    expect(problemsWith('Kenya AA', cell, '2999-01-02')).toEqual([expect.stringMatching(/^Row 2: .*whole number/)])
  })

  it.each([
    [new Date('2999-03-04T00:00:00Z')],
    ['2999-03-04'],
    ['4/3/2999'],
    ['04.03.2999'],
  ])('reads date %s as 4 March', (cell) => {
    expect(orderFrom('Kenya AA', 60, cell).dueDate).toBe('2999-03-04')
  })

  it.each(['03/25/2999', '2999-02-30', 'soon', 47000, null, new Date(NaN), '2020-01-01'])('rejects date %s', (cell) => {
    expect(problemsWith('Kenya AA', 60, cell)).toEqual([expect.stringMatching(/^Row 2: .*date/)])
  })

  it('does not need a Buyer column', () => {
    expect(orderFrom('Kenya AA', 60, '2999-01-02').buyer).toBe('')
  })

  it('refuses a quantity in another unit', () => {
    expect(parseOrders([['Product', 'Quantity (lb)', 'Due Date'], ['Kenya AA', 60, '2999-01-02']]).problems).toEqual([
      'Column "Quantity (kg)" is missing from row 1.',
    ])
  })

  it('explains empty and oversized files', () => {
    expect(parseOrders([]).problems).toEqual(['The file is empty.'])
    expect(parseOrders(parseCsv(TEMPLATE_CSV)).problems).toEqual(['The file has no orders below its header row.'])
    const many = Array.from({ length: 5001 }, (): Cell[] => ['Kenya AA', 60, '2999-01-02'])
    expect(parseOrders([HEADER, ...many]).problems).toEqual([expect.stringContaining('at most 5000')])
  })
})

describe('readRows', () => {
  const csv = (bytes: number[]) => new File([new Uint8Array(bytes)], 'orders.CSV')

  it('reads accents in UTF-8 (with or without a byte order mark) and Windows-1252', async () => {
    expect(await readRows(csv([0xef, 0xbb, 0xbf, 0xc3, 0xa3]))).toEqual([['ã']])
    expect(await readRows(csv([0xc3, 0xa3]))).toEqual([['ã']])
    expect(await readRows(csv([0xe3]))).toEqual([['ã']])
  })

  it('explains unsupported and damaged files', async () => {
    await expect(readRows(new File(['x'], 'orders.xls'))).rejects.toThrow('.xlsx or .csv')
    await expect(readRows(new File(['x'], 'orders.xlsx'))).rejects.toThrow('could not be read')
  })
})
