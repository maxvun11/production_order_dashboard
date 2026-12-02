import { createClient, type Client } from '@libsql/client'
import type { Express } from 'express'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'
import { openDatabase } from './db/database.ts'

const TODAY = '2026-12-01'
const valid = { productName: 'Kenya AA, light roast', quantity: 25, dueDate: '2026-12-10' }

let db: Client
let app: Express

beforeEach(async () => {
  db = await openDatabase(createClient({ url: ':memory:' }))
  app = createApp(db, () => TODAY)
})
afterEach(() => {
  db.close()
  vi.restoreAllMocks()
})

const putStock = (productName: unknown, onHand: unknown) => request(app).put('/api/stock').send({ productName, onHand })
const create = (change = {}) => request(app).post('/api/orders').send({ ...valid, ...change })
const patch = (id: number | string, body: object) => request(app).patch(`/api/orders/${id}`).send(body)

describe('POST /api/orders', () => {
  it('creates a pending order with a trimmed name', async () => {
    const response = await create({ productName: '  Kenya AA  ', dueDate: TODAY })

    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({ id: 1, productName: 'Kenya AA', quantity: 25, status: 'pending', dueDate: TODAY })
    expect(response.body.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/)
  })

  it.each([
    ['productName', '   '],
    ['quantity', 0],
    ['dueDate', '2027-02-29'],
    ['dueDate', '2026-11-30'],
    ['buyer', 'x'.repeat(121)],
  ])('rejects %s = %j and stores nothing', async (field, value) => {
    const response = await create({ [field]: value })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(Object.keys(response.body.error.details)).toEqual([field])
    expect((await request(app).get('/api/orders')).body.meta.total).toBe(0)
  })

  it('stores SQL in a name as plain text', async () => {
    const productName = "'); DROP TABLE orders; --"
    await create({ productName })
    expect((await request(app).get('/api/orders')).body.data[0].productName).toBe(productName)
  })
})

describe('buyer', () => {
  it('is optional, trimmed, and returned with the order', async () => {
    expect((await create()).body.buyer).toBe('')
    expect((await create({ buyer: '  Harbour Cafe ' })).body.buyer).toBe('Harbour Cafe')
    expect((await request(app).get('/api/orders')).body.data.map((order: { buyer: string }) => order.buyer)).toEqual(['', 'Harbour Cafe'])
  })

  it('cannot be added, changed, or cleared after the order is created', async () => {
    await create({ buyer: 'Harbour Cafe' })
    await create()
    const before = (await request(app).get('/api/orders')).body

    for (const body of [{ buyer: 'Someone else' }, { buyer: '' }, { status: 'in_progress', buyer: 'Someone else' }]) {
      expect((await patch(1, body)).status).toBe(400)
      expect((await patch(2, body)).status).toBe(400)
    }
    expect((await request(app).get('/api/orders')).body).toEqual(before)
  })

  it('is accepted in imports', async () => {
    const orders = [{ ...valid, buyer: 'Harbour Cafe' }, valid]
    expect((await request(app).post('/api/orders/import').send({ orders })).status).toBe(201)
    expect((await request(app).get('/api/orders')).body.data.map((order: { buyer: string }) => order.buyer)).toEqual(['Harbour Cafe', ''])
  })
})

describe('GET /api/orders', () => {
  it('sorts by due date and splits into pages', async () => {
    await create({ dueDate: '2026-12-30' })
    await create({ dueDate: '2026-12-05' })
    await create({ dueDate: '2026-12-20' })

    const first = await request(app).get('/api/orders?limit=2')
    const second = await request(app).get('/api/orders?limit=2&page=2')

    expect(first.body.data.map((order: { id: number }) => order.id)).toEqual([2, 3])
    expect(second.body.data.map((order: { id: number }) => order.id)).toEqual([1])
    expect(second.body.meta).toEqual({ page: 2, limit: 2, total: 3 })
  })

  it('filters by status', async () => {
    await create()
    await create()
    await patch(2, { status: 'in_progress' })

    const response = await request(app).get('/api/orders?status=in_progress')
    expect(response.body.data.map((order: { id: number }) => order.id)).toEqual([2])
    expect(response.body.meta.total).toBe(1)
  })

  it.each(['page=0', 'page=x', 'page=', 'page=1e300', 'limit=101', 'status=lost', 'page=1&page=2'])(
    'rejects ?%s',
    async (query) => {
      expect((await request(app).get(`/api/orders?${query}`)).status).toBe(400)
    },
  )
})

describe('GET /api/orders/export', () => {
  const HEADER = 'Order ID,Product Name,Quantity (kg),Status,Due Date,Buyer'
  const exported = async (query = '') => {
    const response = await request(app).get(`/api/orders/export${query}`)
    expect(response.status).toBe(200)
    expect(response.text.startsWith('\uFEFF')).toBe(true) // so Excel reads accents
    return { response, lines: response.text.slice(1).trimEnd().split('\r\n') }
  }

  it('exports every order with one status, not just one page, in list order', async () => {
    for (let i = 0; i < 25; i++) await create({ dueDate: `2026-12-${String(30 - i).padStart(2, '0')}`, buyer: 'Harbour Cafe' })
    await patch(1, { status: 'cancelled' })
    await patch(2, { status: 'in_progress' })

    const pending = await exported('?status=pending')
    expect(pending.lines).toHaveLength(1 + 23)
    expect(pending.lines[0]).toBe(HEADER)
    expect(pending.lines[1]).toBe('PO-000025,"Kenya AA, light roast",25,Pending,2026-12-06,Harbour Cafe')
    expect((await exported('?status=cancelled')).lines.slice(1)).toEqual(['PO-000001,"Kenya AA, light roast",25,Cancelled,2026-12-30,Harbour Cafe'])
    expect((await exported('?status=in_progress')).lines).toHaveLength(2)
    expect((await exported('?status=completed')).lines).toEqual([HEADER])
    expect((await exported()).lines).toHaveLength(1 + 25)
  })

  it('names the file after the status and the day', async () => {
    const { response } = await exported('?status=in_progress')
    expect(response.headers['content-disposition']).toBe('attachment; filename=orders-in-progress-2026-12-01.csv')
    expect(response.headers['content-type']).toBe('text/csv; charset=utf-8')
    expect((await exported()).response.headers['content-disposition']).toContain('orders-all-2026-12-01.csv')
  })

  it.each(['status=lost', 'status=', 'status=pending&status=completed'])('rejects ?%s', async (query) => {
    expect((await request(app).get(`/api/orders/export?${query}`)).status).toBe(400)
  })
})

describe('POST /api/orders/import', () => {
  const send = (orders: unknown) => request(app).post('/api/orders/import').send({ orders })
  const total = async () => (await request(app).get('/api/orders')).body.meta.total

  it('adds every order as pending, up to the limit', async () => {
    const response = await send(
      Array.from({ length: 5000 }, (_, i) => ({ ...valid, productName: `Lot ${i} `.padEnd(120, '豆'), buyer: '咖'.repeat(120) })),
    )

    expect(response.status).toBe(201)
    expect(response.body).toEqual({ imported: 5000 })
    expect((await request(app).get('/api/orders?status=pending')).body.meta.total).toBe(5000)
  })

  it('adds nothing when any row is bad, and names the row', async () => {
    const badQuantity = await send([valid, { ...valid, quantity: 0 }])
    const pastDate = await send([valid, valid, { ...valid, dueDate: '2026-11-30' }])

    expect([badQuantity.status, pastDate.status]).toEqual([400, 400])
    expect(Object.keys(badQuantity.body.error.details)).toEqual(['orders.1.quantity'])
    expect(Object.keys(pastDate.body.error.details)).toEqual(['orders.2.dueDate'])
    expect(await total()).toBe(0)
  })

  it('does not import the same orders twice', async () => {
    const results = await Promise.all([send([valid]), send([valid])])
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409])
    expect(await total()).toBe(1)
    expect((await send([{ ...valid, quantity: 26 }])).status).toBe(201)
  })

  it('can be retried after a failure part-way through', async () => {
    await db.execute("CREATE TRIGGER fail BEFORE INSERT ON orders WHEN NEW.quantity = 26 BEGIN SELECT RAISE(ABORT, 'disk'); END")
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const orders = [valid, { ...valid, quantity: 26 }]
    expect((await send(orders)).status).toBe(500)
    expect(await total()).toBe(0)

    await db.execute('DROP TRIGGER fail')
    expect((await send(orders)).status).toBe(201)
  })

  it.each([[[]], [undefined], ['text'], [Array(5001).fill(valid)]])('rejects an unusable list', async (orders) => {
    expect((await send(orders)).status).toBe(400)
  })
})

describe('GET /api/orders/demand', () => {
  const demand = (query = '') => request(app).get(`/api/orders/demand${query}`)
  const add = (productName: string, quantity: number, dueDate: string, status = 'completed') =>
    db.execute({
      sql: 'INSERT INTO orders (product_name, quantity, due_date, status) VALUES (?, ?, ?, ?)',
      args: [productName, quantity, dueDate, status],
    })
  const months = (values: Record<number, number>) => Array.from({ length: 12 }, (_, i) => values[i + 1] ?? 0)

  it('adds up completed orders by product and due month, biggest product first', async () => {
    await add('Brazil', 10, '2026-01-31')
    await add('Kenya AA', 30, '2026-01-01')
    await add('Kenya AA', 5, '2026-12-31')
    await add('Kenya AA', 7, '2026-12-01')
    await add('Kenya AA', 1000, '2026-12-01', 'pending')
    await add('Kenya AA', 1000, '2026-12-01', 'in_progress')
    await add('Kenya AA', 1000, '2026-12-01', 'cancelled')
    await add('Kenya AA', 1000, '2025-12-31')
    await add('Kenya AA', 1000, '2027-01-01')

    expect((await demand()).body).toEqual({
      data: [
        { productName: 'Kenya AA', monthly: months({ 1: 30, 12: 12 }), total: 42 },
        { productName: 'Brazil', monthly: months({ 1: 10 }), total: 10 },
      ],
      meta: { year: '2026', years: ['2027', '2026', '2025'] },
    })
  })

  it('counts different capitals and spacing as one product', async () => {
    await add('Café  Santos', 1, '2026-03-01')
    await add('CAFÉ Santos', 2, '2026-03-01')
    const { body } = await demand()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].total).toBe(3)
  })

  it('picks a year when none is given', async () => {
    expect((await demand()).body).toEqual({ data: [], meta: { year: '2026', years: [] } })
    await add('Kenya AA', 1, '2025-05-05')
    expect((await demand()).body.meta.year).toBe('2025')
    expect((await demand('?year=2030')).body).toEqual({ data: [], meta: { year: '2030', years: ['2025'] } })
  })

  it.each(['year=26', 'year=abcd', 'year='])('rejects ?%s', async (query) => {
    expect((await demand(`?${query}`)).status).toBe(400)
  })
})

describe('PATCH /api/orders/:id', () => {
  it('allows start, move back, and complete', async () => {
    await putStock(valid.productName, 1000)
    await create()
    for (const status of ['in_progress', 'pending', 'in_progress', 'completed']) {
      const response = await patch(1, { status })
      expect(response.status).toBe(200)
      expect(response.body.status).toBe(status)
    }
  })

  it('allows cancelling an open order and reopening it', async () => {
    await create()
    for (const status of ['cancelled', 'pending', 'in_progress', 'cancelled', 'pending']) {
      const response = await patch(1, { status })
      expect(response.status).toBe(200)
      expect(response.body.status).toBe(status)
    }
  })

  it.each([
    [[], 'pending'],
    [[], 'completed'],
    [['in_progress', 'completed'], 'pending'],
    [['in_progress', 'completed'], 'in_progress'],
    [['in_progress', 'completed'], 'cancelled'],
    [['cancelled'], 'in_progress'],
    [['cancelled'], 'completed'],
    [['cancelled'], 'cancelled'],
  ])('after %j, rejects %s and changes nothing', async (steps, status) => {
    await putStock(valid.productName, 1000)
    await create()
    for (const step of steps) await patch(1, { status: step })
    const before = (await request(app).get('/api/orders')).body

    const response = await patch(1, { status })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('INVALID_TRANSITION')
    expect((await request(app).get('/api/orders')).body).toEqual(before)
  })

  it('rejects bad input and unknown orders', async () => {
    await create()
    expect((await patch(1, { status: 'roasting' })).status).toBe(400)
    expect((await patch(1, {})).status).toBe(400)
    expect((await patch(1, { status: 'in_progress', quantity: 9 })).status).toBe(400)
    expect((await patch('abc', { status: 'in_progress' })).status).toBe(400)
    expect((await patch(99, { status: 'in_progress' })).status).toBe(404)
  })
})

describe('stock', () => {
  const stock = async () => (await request(app).get('/api/stock')).body.data
  const move = async (id: number, ...steps: string[]) => {
    for (const status of steps) await patch(id, { status })
  }

  it('reserves open orders, takes completed ones from stock, and frees cancelled ones', async () => {
    await putStock('Kenya AA', 100)
    for (let i = 0; i < 4; i++) await create({ productName: 'Kenya AA', quantity: 10 * (i + 1) })
    expect(await stock()).toEqual([{ productName: 'Kenya AA', onHand: 100, reserved: 100, available: 0, cancelled: 0 }])

    await move(2, 'in_progress') // 20 kg
    await move(3, 'in_progress', 'completed') // 30 kg
    await move(4, 'cancelled') // 40 kg
    expect(await stock()).toEqual([{ productName: 'Kenya AA', onHand: 70, reserved: 30, available: 40, cancelled: 40 }])

    await move(4, 'pending')
    expect(await stock()).toEqual([{ productName: 'Kenya AA', onHand: 70, reserved: 70, available: 0, cancelled: 0 }])
  })

  it('adds to existing stock, or starts a new product', async () => {
    const add = (productName: unknown, quantity: unknown) => request(app).post('/api/stock').send({ productName, quantity })
    expect((await add('Brazil', 100)).body).toEqual({ productName: 'Brazil', onHand: 100 })
    expect((await add(' BRAZIL ', 50)).body).toEqual({ productName: 'Brazil', onHand: 150 })

    await create({ productName: 'Brazil', quantity: 130 })
    await move(1, 'in_progress', 'completed')
    expect((await add('Brazil', 70)).body).toEqual({ productName: 'Brazil', onHand: 90 }) // 150 - 130 + 70

    await Promise.all(Array.from({ length: 10 }, () => add('Brazil', 5)))
    expect(await stock()).toMatchObject([{ productName: 'Brazil', onHand: 140 }])

    await putStock('Brazil', 60) // correcting a count still replaces it
    expect(await stock()).toMatchObject([{ onHand: 60 }])

    for (const quantity of [-1, 1.5, '5', undefined]) expect((await add('Brazil', quantity)).status).toBe(400)
    expect(await stock()).toMatchObject([{ onHand: 60 }])
  })

  it('lists ordered products that were never counted', async () => {
    await create({ productName: 'Decaf', quantity: 5 })
    await move(1, 'cancelled')
    await create({ productName: 'Brazil', quantity: 7 })
    expect(await stock()).toEqual([
      { productName: 'Brazil', onHand: null, reserved: 7, available: null, cancelled: 0 },
      { productName: 'Decaf', onHand: null, reserved: 0, available: null, cancelled: 5 },
    ])
  })

  it('does not take orders completed before a new count', async () => {
    await putStock('Brazil', 10)
    await create({ productName: 'Brazil', quantity: 7 })
    await move(1, 'in_progress', 'completed')
    await putStock('Brazil', 50)
    expect(await stock()).toMatchObject([{ onHand: 50, available: 50 }])
  })

  it('shows a shortage below zero', async () => {
    await putStock('Brazil', 5)
    await create({ productName: 'Brazil', quantity: 7 })
    expect(await stock()).toMatchObject([{ onHand: 5, available: -2 }])
  })

  it('refuses to complete an order for a product that is not in stock', async () => {
    await create({ productName: 'Malaysia', quantity: 30 })
    await move(1, 'in_progress')
    const response = await patch(1, { status: 'completed' })

    expect(response.status).toBe(409)
    expect(response.body.error).toEqual({ code: 'NOT_ENOUGH_STOCK', message: 'Malaysia is not in stock. Add stock before completing it.' })
    expect((await request(app).get('/api/orders')).body.data[0].status).toBe('in_progress')
    expect((await request(app).get('/api/orders/demand')).body.data).toEqual([])
  })

  it('refuses to complete an order for more than is in stock, then allows it once stock is added', async () => {
    await create({ productName: 'Malaysia', quantity: 30 })
    await move(1, 'in_progress')
    for (const [onHand, message] of [
      [0, 'This order needs 30 kg of Malaysia, but only 0 kg is in stock. Add stock before completing it.'],
      [29, 'This order needs 30 kg of Malaysia, but only 29 kg is in stock. Add stock before completing it.'],
    ]) {
      await putStock('malaysia', onHand)
      expect((await patch(1, { status: 'completed' })).body.error.message).toBe(message)
      expect(await stock()).toMatchObject([{ onHand, reserved: 30 }])
    }
    await request(app).post('/api/stock').send({ productName: 'Malaysia', quantity: 1 })
    expect((await patch(1, { status: 'completed' })).status).toBe(200)
    expect(await stock()).toMatchObject([{ onHand: 0, reserved: 0 }])
  })

  it('never sells the same stock twice', async () => {
    await putStock('Malaysia', 50)
    for (const id of [1, 2, 3]) {
      await create({ productName: 'Malaysia', quantity: 30 })
      await move(id, 'in_progress')
    }
    const results = await Promise.all([1, 2, 3].map((id) => patch(id, { status: 'completed' })))
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409, 409])
    expect(await stock()).toMatchObject([{ onHand: 20, reserved: 60 }])
  })

  it('needs no stock to create, start, move back, cancel, or reopen an order', async () => {
    await create({ productName: 'Malaysia', quantity: 30 })
    for (const status of ['in_progress', 'pending', 'cancelled', 'pending']) expect((await patch(1, { status })).status).toBe(200)
  })

  it('matches names despite capitals and spacing, and replaces the count', async () => {
    await putStock('Kenya AA', 100)
    await putStock(' kenya  aa ', 60)
    await create({ productName: 'KENYA AA', quantity: 10 })
    await create({ productName: 'Kenya  aa', quantity: 5 })
    await move(1, 'in_progress', 'completed')
    expect(await stock()).toEqual([{ productName: 'Kenya AA', onHand: 50, reserved: 5, available: 45, cancelled: 0 }])
  })

  it('takes stock once when two managers complete the same order', async () => {
    await putStock('Kenya AA', 100)
    await create({ productName: 'Kenya AA', quantity: 10 })
    await move(1, 'in_progress')
    const results = await Promise.all([patch(1, { status: 'completed' }), patch(1, { status: 'completed' })])
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(await stock()).toMatchObject([{ onHand: 90 }])
  })

  it('keeps the order and the stock in step when the database fails part-way', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await putStock('Kenya AA', 100)
    await create({ productName: 'Kenya AA', quantity: 10 })
    await move(1, 'in_progress')
    await db.execute("CREATE TRIGGER fail BEFORE UPDATE ON stock BEGIN SELECT RAISE(ABORT, 'disk'); END")
    expect((await patch(1, { status: 'completed' })).status).toBe(500)
    expect((await request(app).get('/api/orders')).body.data[0].status).toBe('in_progress')
  })

  it.each([
    ['productName', '  ', 5],
    ['productName', 'x'.repeat(121), 5],
    ['onHand', 'Kenya AA', -1],
    ['onHand', 'Kenya AA', 1.5],
    ['onHand', 'Kenya AA', '5'],
    ['onHand', 'Kenya AA', 10_000_001],
  ])('rejects a bad %s', async (field, productName, onHand) => {
    const response = await putStock(productName, onHand)
    expect(response.status).toBe(400)
    expect(Object.keys(response.body.error.details)).toEqual([field])
    expect(await stock()).toEqual([])
  })
})

describe('errors', () => {
  it('answers broken JSON, oversized bodies, and unknown addresses in one format', async () => {
    const broken = await request(app).post('/api/orders').type('json').send('{"productName":')
    const large = await create({ productName: 'x'.repeat(20_000) })
    const unknown = await request(app).get('/api/nothing')

    expect([broken.status, large.status, unknown.status]).toEqual([400, 413, 404])
    for (const { body } of [broken, large, unknown]) {
      expect(body.error).toEqual({ code: expect.any(String), message: expect.any(String) })
    }
  })

  it('hides internal details when the database fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    db.close()
    const response = await request(app).get('/api/orders')

    expect(response.status).toBe(500)
    expect(response.body.error).toEqual({ code: 'INTERNAL_ERROR', message: 'The server had a problem. Try again.' })
  })
})
