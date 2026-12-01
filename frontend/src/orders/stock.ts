import { formatNumber, parseWholeNumber } from '../format'

/** All quantities are kilograms. */
export interface StockItem {
  productName: string
  onHand: number | null // null until someone counts it
  reserved: number // in pending and in-progress orders
  available: number | null // onHand minus reserved
  cancelled: number // in cancelled orders
}

const MAX_STOCK = 10_000_000
export const STOCK_COUNT_ERROR = `Enter a whole number from 0 to ${formatNumber(MAX_STOCK)}.`

/** Returns null for anything that is not a valid stock count. */
export function parseStockCount(text: string): number | null {
  const count = parseWholeNumber(text)
  return count <= MAX_STOCK ? count : null
}
