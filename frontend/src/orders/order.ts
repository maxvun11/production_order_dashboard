import { formatNumber } from '../format'

export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'

export interface Order {
  id: number
  productName: string
  quantity: number // kilograms of beans
  status: OrderStatus
  dueDate: string // YYYY-MM-DD
  buyer: string // fixed when the order is created; empty if not given
}

/** Kilograms of one product in completed orders, by due month. */
export interface ProductDemand {
  productName: string
  monthly: number[] // January to December
  total: number
}

export type NewOrder = Pick<Order, 'productName' | 'quantity' | 'dueDate' | 'buyer'>

/** A number input holds an empty string until the user types a number. */
export type OrderDraft = Omit<NewOrder, 'quantity'> & { quantity: number | '' }

export type FieldErrors = Partial<Record<keyof NewOrder, string>>

export const MAX_NAME_LENGTH = 120
export const MAX_QUANTITY = 1_000_000

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const STATUS_ACTIONS: Record<OrderStatus, { to: OrderStatus; label: string }[]> = {
  pending: [
    { to: 'in_progress', label: 'Start' },
    { to: 'cancelled', label: 'Cancel order' },
  ],
  in_progress: [
    { to: 'pending', label: 'Move back' },
    { to: 'completed', label: 'Complete' },
    { to: 'cancelled', label: 'Cancel order' },
  ],
  completed: [],
  cancelled: [{ to: 'pending', label: 'Reopen' }],
}

export function formatOrderId(id: number): string {
  return `PO-${String(id).padStart(6, '0')}`
}

/** Today in the browser's time zone. The server makes the final check in the plant's time zone. */
export function todayIso(): string {
  return new Date().toLocaleDateString('en-CA')
}

export function validateOrder(draft: OrderDraft, today = todayIso()): FieldErrors {
  const errors: FieldErrors = {}

  const name = draft.productName.trim()
  if (!name) errors.productName = 'Enter a product name.'
  else if (name.length > MAX_NAME_LENGTH) errors.productName = `Use ${MAX_NAME_LENGTH} characters or fewer.`

  const quantity = Number(draft.quantity)
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    errors.quantity = `Enter a whole number from 1 to ${formatNumber(MAX_QUANTITY)}.`
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) errors.dueDate = 'Enter a valid date.'
  else if (draft.dueDate < today) errors.dueDate = 'Enter a date that is today or later.'

  if (draft.buyer.trim().length > MAX_NAME_LENGTH) {
    errors.buyer = `Use ${MAX_NAME_LENGTH} characters or fewer for the buyer.`
  }

  return errors
}
