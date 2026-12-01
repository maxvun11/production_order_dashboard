import { z } from 'zod'
import { productNameSchema } from '../orders/order.ts'

const MAX_STOCK = 10_000_000
const STOCK_ERROR = `Enter a whole number from 0 to ${MAX_STOCK.toLocaleString('en')}.`

const kilograms = z.int(STOCK_ERROR).min(0, STOCK_ERROR).max(MAX_STOCK, STOCK_ERROR)

export const stockCountSchema = z.strictObject({ productName: productNameSchema, onHand: kilograms })
export type StockCount = z.infer<typeof stockCountSchema>

export const stockAdditionSchema = z.strictObject({ productName: productNameSchema, quantity: kilograms })
export type StockAddition = z.infer<typeof stockAdditionSchema>

/** All quantities are kilograms. */
export interface StockItem {
  productName: string
  onHand: number | null // null until someone counts it
  reserved: number // in pending and in-progress orders
  available: number | null // onHand minus reserved
  cancelled: number // in cancelled orders
}
