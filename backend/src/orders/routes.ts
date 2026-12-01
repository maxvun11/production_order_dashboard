import { Router } from 'express'
import { demandQuerySchema, exportQuerySchema, importSchema, listQuerySchema, newOrderSchema, orderIdSchema, statusUpdateSchema } from './order.ts'
import type { OrderService } from './service.ts'

export function createOrderRoutes(service: OrderService): Router {
  const router = Router()

  router.get('/', async (req, res) => {
    const query = listQuerySchema.parse(req.query)
    const { orders, total } = await service.list(query)
    res.json({ data: orders, meta: { page: query.page, limit: query.limit, total } })
  })

  router.get('/demand', async (req, res) => {
    const { products, year, years } = await service.demand(demandQuerySchema.parse(req.query).year)
    res.json({ data: products, meta: { year, years } })
  })

  router.get('/export', async (req, res) => {
    const { fileName, content } = await service.exportCsv(exportQuerySchema.parse(req.query).status)
    res.attachment(fileName).send(content)
  })

  router.post('/', async (req, res) => {
    res.status(201).json(await service.create(newOrderSchema.parse(req.body)))
  })

  router.post('/import', async (req, res) => {
    const { orders } = importSchema.parse(req.body)
    await service.importAll(orders)
    res.status(201).json({ imported: orders.length })
  })

  router.patch('/:id', async (req, res) => {
    const { id } = orderIdSchema.parse(req.params)
    const { status } = statusUpdateSchema.parse(req.body)
    res.json(await service.updateStatus(id, status))
  })

  return router
}
