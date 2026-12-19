export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function success(res, data, status = 200) {
  return res.status(status).json({ ok: true, data })
}

export function unavailable() {
  return new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database is not ready.')
}

export function pending() {
  throw new ApiError(501, 'NOT_IMPLEMENTED', 'This feature is in development.')
}
