/** Names are typed by hand, so "kenya  AA" and "Kenya AA" count as one product, however an accent was typed. */
export function productKey(name: string): string {
  return name.normalize().trim().toLowerCase().replace(/\s+/g, ' ')
}
