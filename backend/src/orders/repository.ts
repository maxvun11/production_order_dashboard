import type { Client, ResultSet } from '@libsql/client'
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

/** The rows of a result, whose columns are named after the fields of T. */
const rowsOf = <T>(result: ResultSet | undefined) => result!.rows as unknown as T[]

/** SQL for orders. A batch is one transaction in one network call, and nothing in it is kept if any part fails. */
export function createOrderRepository(db: Client) {
  return {
    async list({ page, limit, status }: ListQuery): Promise<{ orders: Order[]; total: number }> {
      const where = status ? 'WHERE status = ?' : ''
      const filter = status ? [status] : []
      const [orders, count] = await db.batch(
        [
          {
            sql: `SELECT ${COLUMNS} FROM orders ${where} ORDER BY due_date, id LIMIT ? OFFSET ?`,
            args: [...filter, limit, (page - 1) * limit],
          },
          { sql: `SELECT count(*) AS total FROM orders ${where}`, args: filter },
        ],
        'read',
      )
      return { orders: rowsOf<Order>(orders), total: rowsOf<{ total: number }>(count)[0]!.total }
    },

    /** Every matching order. shortcut: all in memory at once, stream it past about 100,000 orders. */
    async listAll(status?: OrderStatus): Promise<Order[]> {
      const where = status ? 'WHERE status = ?' : ''
      return rowsOf(await db.execute({ sql: `SELECT ${COLUMNS} FROM orders ${where} ORDER BY due_date, id`, args: status ? [status] : [] }))
    },

    async create({ productName, quantity, dueDate, buyer }: NewOrder): Promise<Order> {
      const result = await db.execute({
        sql: `INSERT INTO orders (product_name, quantity, due_date, buyer) VALUES (?, ?, ?, ?) RETURNING ${COLUMNS}`,
        args: [productName, quantity, dueDate, buyer],
      })
      return rowsOf<Order>(result)[0]!
    },

    /** Years that have completed orders, newest first. */
    async demandYears(): Promise<string[]> {
      const result = await db.execute(
        `SELECT DISTINCT substr(due_date, 1, 4) AS year FROM orders WHERE status = 'completed' ORDER BY year DESC`,
      )
      return rowsOf<{ year: string }>(result).map(({ year }) => year)
    },

    async demandByMonth(year: string): Promise<{ productName: string; month: number; quantity: number }[]> {
      return rowsOf(
        await db.execute({
          sql: `SELECT product_name AS productName, CAST(substr(due_date, 6, 2) AS INTEGER) AS month, sum(quantity) AS quantity
                FROM orders WHERE status = 'completed' AND due_date BETWEEN ? AND ?
                GROUP BY product_name, month ORDER BY product_name, month`,
          args: [`${year}-01-01`, `${year}-12-31`],
        }),
      )
    },

    /** Adds every order or none. Returns false if these exact orders were imported before. */
    async createMany(orders: NewOrder[], contentHash: string): Promise<boolean> {
      const [imported] = await db.batch(
        [
          { sql: 'INSERT OR IGNORE INTO imports (content_hash) VALUES (?)', args: [contentHash] },
          {
            // changes() is how many rows the statement above added.
            sql: `INSERT INTO orders (product_name, quantity, due_date, buyer)
                  SELECT value ->> 'productName', value ->> 'quantity', value ->> 'dueDate', value ->> 'buyer'
                  FROM json_each(?) WHERE changes() = 1 ORDER BY key`,
            args: [JSON.stringify(orders)],
          },
        ],
        'write',
      )
      return imported!.rowsAffected === 1
    },

    async findById(id: number): Promise<Order | undefined> {
      return rowsOf<Order>(await db.execute({ sql: `SELECT ${COLUMNS} FROM orders WHERE id = ?`, args: [id] }))[0]
    },

    /**
     * Completing an order also takes its quantity from stock, and throws NotEnoughStockError if it cannot.
     * Returns undefined if the status changed since `order` was read, so a concurrent status change is never overwritten.
     */
    async updateStatus(order: Order, to: OrderStatus): Promise<Order | undefined> {
      const update = `UPDATE orders SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = ?`
      const args = [to, order.id, order.status]
      if (to !== 'completed') {
        return rowsOf<Order>(await db.execute({ sql: `${update} RETURNING ${COLUMNS}`, args }))[0]
      }

      const key = productKey(order.productName)
      const [updated, , current, stock] = await db.batch(
        [
          {
            sql: `${update} AND EXISTS (SELECT 1 FROM stock WHERE product_key = ? AND on_hand >= ?) RETURNING ${COLUMNS}`,
            args: [...args, key, order.quantity],
          },
          // changes() is how many orders the statement above completed.
          { sql: 'UPDATE stock SET on_hand = on_hand - ? WHERE product_key = ? AND changes() = 1', args: [order.quantity, key] },
          { sql: 'SELECT status FROM orders WHERE id = ?', args: [order.id] },
          { sql: 'SELECT on_hand AS onHand FROM stock WHERE product_key = ?', args: [key] },
        ],
        'write',
      )
      const completed = rowsOf<Order>(updated)[0]
      if (!completed && rowsOf<Order>(current)[0]?.status === order.status) {
        throw new NotEnoughStockError(rowsOf<{ onHand: number }>(stock)[0]?.onHand ?? null)
      }
      return completed
    },
  }
}
