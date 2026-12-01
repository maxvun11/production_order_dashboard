import { createHash } from 'node:crypto'
import { toCsv } from '../csv.ts'
import { AppError, validationError } from '../errors.ts'
import { productKey } from '../productKey.ts'
import { formatOrderId, STATUS_LABELS, STATUS_TRANSITIONS, type ListQuery, type NewOrder, type Order, type OrderStatus, type ProductDemand } from './order.ts'
import { NotEnoughStockError, type OrderRepository } from './repository.ts'

export type OrderService = ReturnType<typeof createOrderService>

export function createOrderService(repository: OrderRepository, today: () => string) {
  const PAST_DATE = 'Enter a date that is today or later.'

  return {
    list(query: ListQuery) {
      return repository.list(query)
    },

    /** The columns of the dashboard's order table. */
    async exportCsv(status?: OrderStatus): Promise<{ fileName: string; content: string }> {
      const orders = await repository.listAll(status)
      const rows = orders.map((order) => [
        formatOrderId(order.id), order.productName, order.quantity, STATUS_LABELS[order.status], order.dueDate, order.buyer,
      ])
      return {
        fileName: `orders-${status?.replace('_', '-') ?? 'all'}-${today()}.csv`,
        content: toCsv([['Order ID', 'Product Name', 'Quantity (kg)', 'Status', 'Due Date', 'Buyer'], ...rows]),
      }
    },

    async create(input: NewOrder): Promise<Order> {
      if (input.dueDate < today()) throw validationError({ dueDate: PAST_DATE })
      return repository.create(input)
    },

    async importAll(orders: NewOrder[]): Promise<void> {
      const earliest = today()
      const details: Record<string, string> = {}
      orders.forEach((order, index) => {
        if (order.dueDate < earliest) details[`orders.${index}.dueDate`] = PAST_DATE
      })
      if (Object.keys(details).length) throw validationError(details)

      const contentHash = createHash('sha256').update(JSON.stringify(orders)).digest('hex')
      if (!(await repository.createMany(orders, contentHash))) {
        throw new AppError(409, 'ALREADY_IMPORTED', 'These orders were already imported, so nothing was added.')
      }
    },

    /** Without a year: this year if it has completed orders, otherwise the newest year that has any. */
    async demand(requestedYear?: string): Promise<{ products: ProductDemand[]; year: string; years: string[] }> {
      const years = await repository.demandYears()
      const thisYear = today().slice(0, 4)
      const year = requestedYear ?? (years.includes(thisYear) ? thisYear : (years[0] ?? thisYear))

      const products = new Map<string, ProductDemand>()
      for (const { productName, month, quantity } of await repository.demandByMonth(year)) {
        const key = productKey(productName)
        const product = products.get(key) ?? { productName, monthly: Array<number>(12).fill(0), total: 0 }
        product.monthly[month - 1]! += quantity
        product.total += quantity
        products.set(key, product)
      }
      return { products: [...products.values()].sort((a, b) => b.total - a.total), year, years }
    },

    async updateStatus(id: number, to: OrderStatus): Promise<Order> {
      const order = await repository.findById(id)
      if (!order) throw new AppError(404, 'NOT_FOUND', 'This order does not exist.')
      if (!STATUS_TRANSITIONS[order.status].includes(to)) {
        throw new AppError(
          409,
          'INVALID_TRANSITION',
          `This order is ${STATUS_LABELS[order.status]}, so it cannot be changed to ${STATUS_LABELS[to]}.`,
        )
      }
      const updated = await repository.updateStatus(order, to).catch((cause) => {
        throw cause instanceof NotEnoughStockError ? notEnoughStock(order, cause.onHand) : cause
      })
      if (!updated) throw new AppError(409, 'CONFLICT', 'Someone else just changed this order.')
      return updated
    },
  }
}

function notEnoughStock({ productName, quantity }: Order, onHand: number | null): AppError {
  const problem =
    onHand === null
      ? `${productName} is not in stock.`
      : `This order needs ${quantity.toLocaleString('en')} kg of ${productName}, but only ${onHand.toLocaleString('en')} kg is in stock.`
  return new AppError(409, 'NOT_ENOUGH_STOCK', `${problem} Add stock before completing it.`)
}
