import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

export function openDatabase(file: string): Database.Database {
  const db = new Database(file)
  db.pragma('journal_mode = WAL') // readers do not block the writer
  db.transaction(() => {
    if (hasOutdatedOrders(db)) rebuildOrders(db)
    else db.exec(schema)
  }).immediate()
  return db
}

/** True for databases created before orders could be cancelled. */
function hasOutdatedOrders(db: Database.Database): boolean {
  const table = db
    .prepare<[], { sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
    .get()
  return table !== undefined && !table.sql.includes("'cancelled'")
}

/** SQLite cannot change the list of allowed statuses in place, so this copies the orders into a new table. */
function rebuildOrders(db: Database.Database): void {
  const hasBuyer = db.prepare("SELECT 1 FROM pragma_table_info('orders') WHERE name = 'buyer'").get()
  db.exec(`
    DROP INDEX IF EXISTS orders_by_due_date;
    DROP INDEX IF EXISTS orders_by_status_due_date;
    ALTER TABLE orders RENAME TO orders_old;
    ${schema}
    INSERT INTO orders (id, product_name, quantity, status, due_date, buyer, created_at, updated_at)
      SELECT id, product_name, quantity, status, due_date, ${hasBuyer ? 'buyer' : "''"}, created_at, updated_at
      FROM orders_old;
    DROP TABLE orders_old;
  `)
}
