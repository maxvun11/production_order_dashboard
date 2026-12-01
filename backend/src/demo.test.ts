import request from 'supertest'
import { expect, it } from 'vitest'
import demo from './demo.ts'

it('starts empty and keeps what is added', async () => {
  expect((await request(demo).get('/api/orders')).body.meta.total).toBe(0)
  expect((await request(demo).get('/api/stock')).body.data).toEqual([])

  await request(demo).post('/api/stock').send({ productName: 'Kenya AA', quantity: 60 }).expect(200)
  expect((await request(demo).get('/api/stock')).body.data).toHaveLength(1)
})
