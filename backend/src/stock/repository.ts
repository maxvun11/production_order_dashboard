import type { Client } from '@libsql/client'
import type { StockAddition, StockCount } from './stock.ts'

interface OrderTotals {
  productName: string
  reserved: number
  cancelled: number
}

export type StockRepository = ReturnType<typeof createStockRepository>

/** SQL for stock counts. Completing an order lowers the count in the orders repository, in one transaction. */
export function createStockRepository(db: Client) {
  return {
    /** Counts and order totals from the same moment, so they always agree. */
    async read(): Promise<{ counts: StockCount[]; totals: OrderTotals[] }> {
      const [counts, totals] = await db.batch(
        [
          'SELECT product_name AS productName, on_hand AS onHand FROM stock',
          `SELECT product_name AS productName,
             sum(iif(status IN ('pending', 'in_progress'), quantity, 0)) AS reserved,
             sum(iif(status = 'cancelled', quantity, 0)) AS cancelled
           FROM orders GROUP BY product_name`,
        ],
        'read',
      )
      return { counts: counts!.rows as unknown as StockCount[], totals: totals!.rows as unknown as OrderTotals[] }
    },

    /** Adds in one statement, so simultaneous additions are all kept. Returns the new count. */
    async add(key: string, { productName, quantity }: StockAddition): Promise<StockCount> {
      const { rows } = await db.execute({
        sql: `INSERT INTO stock (product_key, product_name, on_hand) VALUES (?, ?, ?)
              ON CONFLICT (product_key) DO UPDATE SET on_hand = on_hand + excluded.on_hand
              RETURNING product_name AS productName, on_hand AS onHand`,
        args: [key, productName, quantity],
      })
      return rows[0] as unknown as StockCount
    },

    async setCount(key: string, { productName, onHand }: StockCount): Promise<void> {
      await db.execute({
        sql: `INSERT INTO stock (product_key, product_name, on_hand) VALUES (?, ?, ?)
              ON CONFLICT (product_key) DO UPDATE
                SET on_hand = excluded.on_hand, counted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
        args: [key, productName, onHand],
      })
    },
  }
}
