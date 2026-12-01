import type { ProductDemand } from './order'

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** More colors than this cannot be told apart, so smaller products are combined. */
const MAX_SERIES = 8

export interface Series {
  name: string
  monthly: number[]
  slot: number | null // position in the color palette; null for the combined "Other" series
}

/** `products` must be sorted with the biggest first. A product keeps the color it had in `previous`. */
export function toSeries(products: ProductDemand[], previous: Series[]): Series[] {
  const shown = products.length > MAX_SERIES ? products.slice(0, MAX_SERIES - 1) : products
  const rest = products.slice(shown.length)

  const slots = new Map<string, number>()
  for (const { name, slot } of previous) {
    if (slot !== null && shown.some(({ productName }) => productName === name)) slots.set(name, slot)
  }
  const taken = new Set(slots.values())
  const free = Array.from({ length: MAX_SERIES }, (_, slot) => slot).filter((slot) => !taken.has(slot))
  for (const { productName } of shown) {
    if (!slots.has(productName)) slots.set(productName, free.shift()!)
  }

  const series: Series[] = shown
    .map(({ productName, monthly }) => ({ name: productName, monthly, slot: slots.get(productName)! }))
    .sort((a, b) => a.slot - b.slot) // neighbors in this order were checked for color-blind safety
  if (rest.length) series.push({ name: `Other (${rest.length} products)`, monthly: monthTotals(rest), slot: null })
  return series
}

export function seriesColor(slot: number | null): string {
  return slot === null ? 'var(--series-other)' : `var(--series-${slot})`
}

export function monthTotals(items: { monthly: number[] }[]): number[] {
  return MONTHS.map((_, month) => items.reduce((sum, { monthly }) => sum + monthly[month]!, 0))
}

/** The last month with any quantity, or January when there is none. */
export function latestMonth(items: { monthly: number[] }[]): number {
  return monthTotals(items).reduce((latest, total, month) => (total > 0 ? month : latest), 0)
}

/** Round axis values from 0 to at least `max`, in whole kilograms. */
export function axisTicks(max: number): number[] {
  const rough = Math.max(1, max / 4)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough)!
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step)
}
