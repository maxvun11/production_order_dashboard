import { config } from '../config.ts'
import { ORDER_STATUSES } from '../orders/order.ts'
import { createPlantDate } from '../plantDate.ts'
import { productKey } from '../productKey.ts'
import { openDatabase } from './database.ts'

const PRODUCTS = [
  'Ethiopia Yirgacheffe, light roast',
  'Colombia Huila, medium roast',
  'Brazil Santos, medium-dark roast',
  'Sumatra Mandheling, dark roast',
  'Kenya AA, light roast',
  'House espresso blend',
  'Swiss Water decaf',
]
const BUYERS = ['Harbour Cafe', 'Northside Grocers', 'Bean There Hotel Group', '']
const ORDER_COUNT = 45
const DAY_MS = 86_400_000

const db = openDatabase(config.databaseFile)
const plantDate = createPlantDate(config.plantTimeZone)

if (db.prepare('SELECT 1 FROM orders LIMIT 1').get()) {
  console.log('Orders already exist. Nothing was changed.')
} else {
  const insert = db.prepare('INSERT INTO orders (product_name, quantity, status, due_date, buyer) VALUES (?, ?, ?, ?, ?)')
  const insertStock = db.prepare('INSERT OR IGNORE INTO stock (product_key, product_name, on_hand) VALUES (?, ?, ?)')
  db.transaction(() => {
    // The last two products are left uncounted.
    PRODUCTS.slice(0, -2).forEach((name, i) => insertStock.run(productKey(name), name, 500 + i * 250))
    for (let i = 0; i < ORDER_COUNT; i++) {
      const dueInDays = ((i * 11) % 60) - 5 // a few are overdue
      insert.run(
        PRODUCTS[i % PRODUCTS.length],
        ((i * 7) % 20 + 1) * 25,
        ORDER_STATUSES[i % ORDER_STATUSES.length],
        plantDate(new Date(Date.now() + dueInDays * DAY_MS)),
        BUYERS[i % BUYERS.length],
      )
    }
  })()
  console.log(`Added ${ORDER_COUNT} orders.`)
}
db.close()
