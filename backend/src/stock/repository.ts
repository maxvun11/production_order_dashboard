import type { Database } from 'better-sqlite3'
import type { StockAddition, StockCount } from './stock.ts'

interface OrderTotals {
  productName: string
  reserved: number
  cancelled: number
}

export type StockRepository = ReturnType<typeof createStockRepository>

/** SQL for stock counts. Completing an order lowers the count in the orders repository, in one transaction. */
export function createStockRepository(db: Database) {
  const selectCounts = db.prepare<[], StockCount>('SELECT product_name AS productName, on_hand AS onHand FROM stock')
  const selectTotals = db.prepare<[], OrderTotals>(
    `SELECT product_name AS productName,
       sum(iif(status IN ('pending', 'in_progress'), quantity, 0)) AS reserved,
       sum(iif(status = 'cancelled', quantity, 0)) AS cancelled
     FROM orders GROUP BY product_name`,
  )
  const upsert = db.prepare<{ key: string } & StockCount>(
    `INSERT INTO stock (product_key, product_name, on_hand) VALUES (@key, @productName, @onHand)
     ON CONFLICT (product_key) DO UPDATE
       SET on_hand = excluded.on_hand, counted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
  const add = db.prepare<{ key: string } & StockAddition, StockCount>(
    `INSERT INTO stock (product_key, product_name, on_hand) VALUES (@key, @productName, @quantity)
     ON CONFLICT (product_key) DO UPDATE SET on_hand = on_hand + excluded.on_hand
     RETURNING product_name AS productName, on_hand AS onHand`,
  )
  const read = db.transaction(() => ({ counts: selectCounts.all(), totals: selectTotals.all() }))

  return {
    /** Counts and order totals from the same moment, so they always agree. */
    async read(): Promise<{ counts: StockCount[]; totals: OrderTotals[] }> {
      return read()
    },

    /** Adds in one statement, so simultaneous additions are all kept. Returns the new count. */
    async add(key: string, addition: StockAddition): Promise<StockCount> {
      return add.get({ key, ...addition })!
    },

    async setCount(key: string, count: StockCount): Promise<void> {
      upsert.run({ key, ...count })
    },
  }
}
