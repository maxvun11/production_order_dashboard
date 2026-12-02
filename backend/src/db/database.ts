import { readFileSync } from 'node:fs'
import type { Client } from '@libsql/client'

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

/** Creates the tables if they are missing, and upgrades old ones. */
export async function openDatabase(db: Client): Promise<Client> {
  if (db.protocol === 'file') await db.execute('PRAGMA journal_mode = WAL') // readers do not block the writer
  if (await hasOutdatedOrders(db)) await rebuildOrders(db)
  else await db.executeMultiple(schema)
  return db
}

/** True for databases created before orders could be cancelled. */
async function hasOutdatedOrders(db: Client): Promise<boolean> {
  const { rows: [table] } = await db.execute("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
  return table !== undefined && !String(table.sql).includes("'cancelled'")
}

/** SQLite cannot change the list of allowed statuses in place, so this copies the orders into a new table. */
async function rebuildOrders(db: Client): Promise<void> {
  const { rows: [buyer] } = await db.execute("SELECT 1 FROM pragma_table_info('orders') WHERE name = 'buyer'")
  await db.executeMultiple(`
    BEGIN IMMEDIATE;
    DROP INDEX IF EXISTS orders_by_due_date;
    DROP INDEX IF EXISTS orders_by_status_due_date;
    ALTER TABLE orders RENAME TO orders_old;
    ${schema}
    INSERT INTO orders (id, product_name, quantity, status, due_date, buyer, created_at, updated_at)
      SELECT id, product_name, quantity, status, due_date, ${buyer ? 'buyer' : "''"}, created_at, updated_at
      FROM orders_old;
    DROP TABLE orders_old;
    COMMIT;
  `)
}
