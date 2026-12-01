import type { Database } from 'better-sqlite3'
import express, { type Express } from 'express'
import { errorHandler, notFoundHandler } from './errors.ts'
import { createOrderRepository } from './orders/repository.ts'
import { createOrderRoutes } from './orders/routes.ts'
import { createOrderService } from './orders/service.ts'
import { createStockRepository } from './stock/repository.ts'
import { createStockRoutes } from './stock/routes.ts'
import { createStockService } from './stock/service.ts'

export function createApp(db: Database, today: () => string): Express {
  const orderService = createOrderService(createOrderRepository(db), today)
  const stockService = createStockService(createStockRepository(db))

  const app = express()
  app.disable('x-powered-by')
  app.use('/api/orders/import', express.json({ limit: '6mb' })) // up to 5,000 orders
  app.use(express.json({ limit: '10kb' }))
  app.use('/api/orders', createOrderRoutes(orderService))
  app.use('/api/stock', createStockRoutes(stockService))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
