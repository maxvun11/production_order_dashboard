export function formatNumber(value: number): string {
  return value.toLocaleString('en')
}

export function formatOrderCount(count: number): string {
  return `${count} ${count === 1 ? 'order' : 'orders'}`
}

/** Reads "1500", "1500.00", and "1,500". Anything else becomes NaN. */
export function parseWholeNumber(text: string): number {
  return /^(\d+|\d{1,3}(,\d{3})+)(\.0+)?$/.test(text) ? Number(text.replaceAll(',', '')) : NaN
}
