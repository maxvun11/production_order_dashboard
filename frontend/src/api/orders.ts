import type { NewOrder, Order, OrderStatus, ProductDemand } from '../orders/order'
import type { StockItem } from '../orders/stock'

export interface OrderPage {
  data: Order[]
  meta: { page: number; limit: number; total: number }
}

export interface Demand {
  data: ProductDemand[]
  meta: { year: string; years: string[] }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly details: Record<string, string> = {},
  ) {
    super(message)
  }
}

export function errorMessage(cause: unknown): string {
  return cause instanceof ApiError ? cause.message : 'Something went wrong. Try again.'
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, init)
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.')
  }
  // A proxy or a crashed server can answer with something that is not JSON.
  const body = await response.json().catch(() => null)
  if (!response.ok || body === null) {
    throw new ApiError(body?.error?.message ?? 'The server had a problem. Try again.', body?.error?.details)
  }
  return body
}

function send<T>(method: 'POST' | 'PATCH' | 'PUT', path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function listOrders(page: number, limit: number, status: OrderStatus | ''): Promise<OrderPage> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (status) query.set('status', status)
  return request(`/api/orders?${query}`)
}

/** A download of every order with this status, or of all orders. */
export function exportUrl(status: OrderStatus | ''): string {
  return `/api/orders/export${status ? `?status=${status}` : ''}`
}

/** Without a year, the server picks the most useful one. */
export function getDemand(year: string): Promise<Demand> {
  return request(`/api/orders/demand${year ? `?year=${year}` : ''}`)
}

export function listStock(): Promise<{ data: StockItem[] }> {
  return request('/api/stock')
}

/** Adds to what is in stock and returns the new total. */
export function addStock(productName: string, quantity: number): Promise<{ productName: string; onHand: number }> {
  return send('POST', '/api/stock', { productName, quantity })
}

/** Replaces the count. */
export function setStock(productName: string, onHand: number): Promise<unknown> {
  return send('PUT', '/api/stock', { productName, onHand })
}

export function createOrder(order: NewOrder): Promise<Order> {
  return send('POST', '/api/orders', order)
}

export function importOrders(orders: NewOrder[]): Promise<{ imported: number }> {
  return send('POST', '/api/orders/import', { orders })
}

export function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  return send('PATCH', `/api/orders/${id}`, { status })
}
