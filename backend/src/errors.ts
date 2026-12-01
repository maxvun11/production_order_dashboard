import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string>,
  ) {
    super(message)
  }
}

export function validationError(details: Record<string, string>): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Some values are not valid.', details)
}

export const notFoundHandler: RequestHandler = () => {
  throw new AppError(404, 'NOT_FOUND', 'This address does not exist.')
}

export const errorHandler: ErrorRequestHandler = (cause, _req, res, next) => {
  if (res.headersSent) return next(cause)
  const { status, code, message, details } = toAppError(cause)
  if (status >= 500) console.error(cause)
  res.status(status).json({ error: { code, message, details } })
}

function toAppError(cause: unknown): AppError {
  if (cause instanceof AppError) return cause
  if (cause instanceof ZodError) return validationError(fieldMessages(cause))
  // Express and its JSON parser mark client mistakes with a 4xx status.
  const status = (cause as { status?: unknown } | null)?.status
  if (status === 413) return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request is too large.')
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return new AppError(status, 'BAD_REQUEST', 'The request could not be read.')
  }
  return new AppError(500, 'INTERNAL_ERROR', 'The server had a problem. Try again.')
}

/** The first message for each field. */
function fieldMessages(error: ZodError): Record<string, string> {
  const details: Record<string, string> = {}
  for (const issue of error.issues) details[issue.path.join('.') || 'request'] ??= issue.message
  return details
}
