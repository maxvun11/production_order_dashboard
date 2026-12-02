import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient } from '@libsql/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { openDatabase } from './database.ts'

let folder: string
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'orders-')) })
afterEach(() => {
  try { rmSync(folder, { recursive: true }) } catch { /* on Windows the driver lets go of the file late */ }
})

it.each([
  ['buyers', '', ''],
  ['cancelled orders', "buyer TEXT NOT NULL DEFAULT 'Harbour Cafe',", 'Harbour Cafe'],
])('upgrades a database made before %s and keeps its orders', async (_, buyerColumn, buyer) => {
  const url = `file:${join(folder, 'old.db')}`
  const old = createClient({ url })
  await old.executeMultiple(`
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT, product_name TEXT NOT NULL, quantity INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed')), due_date TEXT NOT NULL,
      ${buyerColumn} created_at TEXT NOT NULL, updated_at TEXT NOT NULL) STRICT;
    CREATE INDEX orders_by_due_date ON orders (due_date, id);
    CREATE INDEX orders_by_status_due_date ON orders (status, due_date, id);
    INSERT INTO orders (id, product_name, quantity, status, due_date, created_at, updated_at)
      VALUES (7, 'Brazil', 12, 'completed', '2026-12-01', 'c', 'u');`)
  old.close()

  ;(await openDatabase(createClient({ url }))).close()
  const db = await openDatabase(createClient({ url })) // opening again must change nothing
  const rows = async (sql: string) => (await db.execute(sql)).rows
  expect(await rows('SELECT * FROM orders')).toMatchObject([
    { id: 7, product_name: 'Brazil', quantity: 12, status: 'completed', due_date: '2026-12-01', buyer, created_at: 'c', updated_at: 'u' },
  ])
  const added = await db.execute("INSERT INTO orders (product_name, quantity, status, due_date) VALUES ('B', 1, 'cancelled', 'd')")
  expect(added.lastInsertRowid).toBe(8n)
  const indexes = await rows("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'orders_by%' AND tbl_name = 'orders' ORDER BY name")
  expect(indexes.map(({ name }) => name)).toEqual(['orders_by_due_date', 'orders_by_product', 'orders_by_status_due_date'])
  expect(await rows("SELECT 1 FROM sqlite_master WHERE name = 'orders_old'")).toEqual([])
  db.close()
})
