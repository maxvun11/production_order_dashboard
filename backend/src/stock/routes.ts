import { Router } from 'express'
import type { StockService } from './service.ts'
import { stockAdditionSchema, stockCountSchema } from './stock.ts'

export function createStockRoutes(service: StockService): Router {
  const router = Router()

  router.get('/', async (_req, res) => {
    res.json({ data: await service.list() })
  })

  router.post('/', async (req, res) => {
    res.json(await service.add(stockAdditionSchema.parse(req.body)))
  })

  router.put('/', async (req, res) => {
    const count = stockCountSchema.parse(req.body)
    await service.setCount(count)
    res.json(count)
  })

  return router
}
