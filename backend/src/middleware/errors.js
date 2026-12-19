import multer from 'multer'
import { ZodError } from 'zod'
import { ApiError } from '../utils/http.js'

export function notFound() {
  throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.')
}

export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error)
  let problem = error
  if (error instanceof ZodError || error instanceof multer.MulterError || error.type === 'entity.parse.failed') {
    problem = new ApiError(400, 'INVALID_INPUT', 'Check the supplied fields and try again.')
  } else if (error.type === 'entity.too.large') {
    problem = new ApiError(413, 'TOO_LARGE', 'Request exceeds the size limit.')
  } else if (!(error instanceof ApiError)) {
    console.error('Request failed', req.method, error.code || error.name)
    problem = new ApiError(500, 'INTERNAL_ERROR', 'Unable to process the request.')
  }
  res.status(problem.status).json({ ok: false, error: { code: problem.code, message: problem.message } })
}
