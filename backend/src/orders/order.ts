import { z } from 'zod'

export const ORDER_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['in_progress', 'cancelled'],
  in_progress: ['pending', 'completed', 'cancelled'],
  completed: [],
  cancelled: ['pending'],
}

export interface Order {
  id: number
  productName: string
  quantity: number // kilograms of beans
  status: OrderStatus
  dueDate: string // YYYY-MM-DD
  buyer: string // fixed when the order is created; empty if not given
  createdAt: string
  updatedAt: string
}

export function formatOrderId(id: number): string {
  return `PO-${String(id).padStart(6, '0')}`
}

const MAX_NAME_LENGTH = 120
const MAX_QUANTITY = 1_000_000
const NAME_ERROR = `Enter a product name of ${MAX_NAME_LENGTH} characters or fewer.`
const BUYER_ERROR = `Use ${MAX_NAME_LENGTH} characters or fewer for the buyer.`
const QUANTITY_ERROR = `Enter a whole number from 1 to ${MAX_QUANTITY.toLocaleString('en')}.`

const status = z.enum(ORDER_STATUSES, { error: `Use one of: ${ORDER_STATUSES.join(', ')}.` })

export const productNameSchema = z.string(NAME_ERROR).trim().min(1, NAME_ERROR).max(MAX_NAME_LENGTH, NAME_ERROR)

// Strict, so a client that sends a field this API ignores gets an error instead of a silent no-op.
export const newOrderSchema = z.strictObject({
  productName: productNameSchema,
  quantity: z.int(QUANTITY_ERROR).min(1, QUANTITY_ERROR).max(MAX_QUANTITY, QUANTITY_ERROR),
  dueDate: z.iso.date('Enter a valid date as YYYY-MM-DD.'),
  buyer: z.string(BUYER_ERROR).trim().max(MAX_NAME_LENGTH, BUYER_ERROR).default(''),
})
export type NewOrder = z.infer<typeof newOrderSchema>

const MAX_IMPORT_ROWS = 5000
const IMPORT_ERROR = `Import 1 to ${MAX_IMPORT_ROWS.toLocaleString('en')} orders at a time.`

export const importSchema = z.strictObject({
  orders: z.array(newOrderSchema, IMPORT_ERROR).min(1, IMPORT_ERROR).max(MAX_IMPORT_ROWS, IMPORT_ERROR),
})

export const demandQuerySchema = z.object({
  year: z.string().regex(/^\d{4}$/, 'Use a four-digit year.').optional(),
})

/** Kilograms of one product in completed orders, by due month. */
export interface ProductDemand {
  productName: string
  monthly: number[] // January to December
  total: number
}

export const statusUpdateSchema = z.strictObject({ status })

export const orderIdSchema = z.object({ id: z.coerce.number().int().positive() })

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: status.optional(),
})
export type ListQuery = z.infer<typeof listQuerySchema>

export const exportQuerySchema = listQuerySchema.pick({ status: true })
