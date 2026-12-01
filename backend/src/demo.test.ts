import request from 'supertest'
import { expect, it } from 'vitest'
import { openDatabase } from './db/database.ts'
import { addSampleData } from './db/sampleData.ts'
import { createPlantDate } from './plantDate.ts'
import demo from './demo.ts'

it('serves the sample data', async () => {
  const { body } = await request(demo).get('/api/orders').expect(200)
  expect(body.meta.total).toBe(45)
})

it('adds sample data once', () => {
  const db = openDatabase(':memory:')
  expect([addSampleData(db, createPlantDate()), addSampleData(db, createPlantDate())]).toEqual([45, 0])
})
