import type { Database } from 'better-sqlite3'
import { productKey } from '../productKey.ts'
import type { ListQuery, NewOrder, Order, OrderStatus } from './order.ts'

const COLUMNS = `id, product_name AS productName, quantity, status, due_date AS dueDate, buyer,
  created_at AS createdAt, updated_at AS updatedAt`

/** Thrown when completing an order would need more stock than there is. Nothing is saved. */
export class NotEnoughStockError extends Error {
  constructor(readonly onHand: number | null) { // null when the product is not in stock at all
    super('Not enough stock')
  }
}

export type OrderRepository = ReturnType<typeof createOrderRepository>

/** SQL for orders. Methods are async so a networked database can replace SQLite in the repositories alone. */
export function createOrderRepository(db: Database) {
  const insert = db.prepare<NewOrder, Order>(
    `INSERT INTO orders (product_name, quantity, due_date, buyer)
     VALUES (@productName, @quantity, @dueDate, @buyer) RETURNING ${COLUMNS}`,
  )
  const selectById = db.prepare<[number], Order>(`SELECT ${COLUMNS} FROM orders WHERE id = ?`)
  const update = db.prepare<{ id: number; from: OrderStatus; to: OrderStatus }, Order>(
    `UPDATE orders SET status = @to, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = @id AND status = @from RETURNING ${COLUMNS}`,
  )

  const selectOnHand = db.prepare<[string], { onHand: number }>('SELECT on_hand AS onHand FROM stock WHERE product_key = ?')
  const takeStock = db.prepare<{ key: string; quantity: number }>(
    'UPDATE stock SET on_hand = on_hand - @quantity WHERE product_key = @key',
  )
  const applyStatus = db.transaction((order: Order, to: OrderStatus): Order | undefined => {
    const updated = update.get({ id: order.id, from: order.status, to })
    if (updated && to === 'completed') {
      const key = productKey(order.productName)
      const onHand = selectOnHand.get(key)?.onHand ?? null
      if (onHand === null || onHand < order.quantity) throw new NotEnoughStockError(onHand) // undoes the update above
      takeStock.run({ key, quantity: order.quantity })
    }
    return updated
  })

  const selectDemandYears = db.prepare<[], { year: string }>(
    `SELECT DISTINCT substr(due_date, 1, 4) AS year FROM orders WHERE status = 'completed' ORDER BY year DESC`,
  )
  const selectDemand = db.prepare<{ from: string; to: string }, { productName: string; month: number; quantity: number }>(
    `SELECT product_name AS productName, CAST(substr(due_date, 6, 2) AS INTEGER) AS month, sum(quantity) AS quantity
     FROM orders WHERE status = 'completed' AND due_date BETWEEN @from AND @to
     GROUP BY product_name, month ORDER BY product_name, month`,
  )
  const insertImport = db.prepare<[string]>('INSERT OR IGNORE INTO imports (content_hash) VALUES (?)')
  const importAll = db.transaction((orders: NewOrder[], contentHash: string): boolean => {
    if (insertImport.run(contentHash).changes === 0) return false
    for (const order of orders) insert.get(order)
    return true
  })

  return {
    async list({ page, limit, status }: ListQuery): Promise<{ orders: Order[]; total: number }> {
      const where = status ? 'WHERE status = @status' : ''
      const params = { status, limit, offset: (page - 1) * limit }
      const orders = db
        .prepare<typeof params, Order>(
          `SELECT ${COLUMNS} FROM orders ${where} ORDER BY due_date, id LIMIT @limit OFFSET @offset`,
        )
        .all(params)
      const count = db.prepare<typeof params, { total: number }>(`SELECT count(*) AS total FROM orders ${where}`)
      return { orders, total: count.get(params)!.total }
    },

    /** Every matching order. shortcut: all in memory at once, stream it past about 100,000 orders. */
    async listAll(status?: OrderStatus): Promise<Order[]> {
      const where = status ? 'WHERE status = @status' : ''
      return db.prepare<{ status?: OrderStatus }, Order>(`SELECT ${COLUMNS} FROM orders ${where} ORDER BY due_date, id`).all({ status })
    },

    async create(order: NewOrder): Promise<Order> {
      return insert.get(order)!
    },

    /** Years that have completed orders, newest first. */
    async demandYears(): Promise<string[]> {
      return selectDemandYears.all().map(({ year }) => year)
    },

    async demandByMonth(year: string): Promise<{ productName: string; month: number; quantity: number }[]> {
      return selectDemand.all({ from: `${year}-01-01`, to: `${year}-12-31` })
    },

    /** Adds every order or none. Returns false if these exact orders were imported before. */
    async createMany(orders: NewOrder[], contentHash: string): Promise<boolean> {
      return importAll.immediate(orders, contentHash)
    },

    async findById(id: number): Promise<Order | undefined> {
      return selectById.get(id)
    },

    /**
     * Completing an order also takes its quantity from stock, and throws NotEnoughStockError if it cannot.
     * Returns undefined if the status changed since `order` was read, so a concurrent status change is never overwritten.
     */
    async updateStatus(order: Order, to: OrderStatus): Promise<Order | undefined> {
      return applyStatus.immediate(order, to)
    },
  }
}
