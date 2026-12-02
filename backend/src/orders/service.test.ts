import { createClient } from '@libsql/client'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/database.ts'
import { createOrderRepository } from './repository.ts'
import { createOrderService, type OrderService } from './service.ts'

const TODAY = '2026-12-01'
const newOrder = { productName: 'Kenya AA', quantity: 25, dueDate: '2026-12-10', buyer: 'Harbour Cafe' }

let service: OrderService
beforeEach(async () => {
  service = createOrderService(createOrderRepository(await openDatabase(createClient({ url: ':memory:' }))), () => TODAY)
})

const countOrders = async () => (await service.list({ page: 1, limit: 20 })).total

describe('creating an order', () => {
  it('saves it as pending with an ID and timestamps', async () => {
    const order = await service.create(newOrder)

    expect(order).toMatchObject({ ...newOrder, id: 1, status: 'pending' })
    expect(order.createdAt).toBe(order.updatedAt)
    expect((await service.list({ page: 1, limit: 20 })).orders).toEqual([order])
  })

  it('gives each order its own ID', async () => {
    const [first, second] = [await service.create(newOrder), await service.create(newOrder)]
    expect([first.id, second.id]).toEqual([1, 2])
  })

  it('accepts an order due today', async () => {
    expect((await service.create({ ...newOrder, dueDate: TODAY })).dueDate).toBe(TODAY)
  })

  it('refuses an order due in the past and saves nothing', async () => {
    await expect(service.create({ ...newOrder, dueDate: '2026-11-30' })).rejects.toMatchObject({
      status: 400,
      details: { dueDate: expect.stringContaining('today or later') },
    })
    expect(await countOrders()).toBe(0)
  })
})

describe('updating a status', () => {
  it('refuses an unknown order', async () => {
    await expect(service.updateStatus(99, 'in_progress')).rejects.toMatchObject({ status: 404 })
  })

  it('refuses a move that is not allowed and names both statuses', async () => {
    const { id } = await service.create(newOrder)
    await expect(service.updateStatus(id, 'completed')).rejects.toMatchObject({
      status: 409,
      message: 'This order is Pending, so it cannot be changed to Completed.',
    })
  })

  it('lets only one of two simultaneous updates win', async () => {
    const { id } = await service.create(newOrder)

    // Both read "pending" before either writes.
    const start = () => service.updateStatus(id, 'in_progress')
    const results = await Promise.allSettled([start(), start()])

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected'])
    expect(results[1]).toMatchObject({ reason: { status: 409, code: 'CONFLICT' } })
  })
})

it('reports an order that changed meanwhile, not its missing stock, when it can no longer be completed', async () => {
  const repository = createOrderRepository(await openDatabase(createClient({ url: ':memory:' })))
  const started = (await repository.updateStatus(await repository.create(newOrder), 'in_progress'))!
  await repository.updateStatus(started, 'cancelled')
  expect(await repository.updateStatus(started, 'completed')).toBeUndefined()
})
