import { z } from 'zod'

export const username = z.string().trim().min(4).max(32).regex(/^[A-Za-z0-9_.]+$/)
  .transform(value => value.toLowerCase())

export const credentials = z.strictObject({
  username,
  password: z.string().min(1).refine(value => Buffer.byteLength(value) <= 72)
})
export const newAdmin = credentials.extend({
  email: z.union([z.email().max(254).toLowerCase(), z.literal(''), z.null()]).optional(),
  password: credentials.shape.password.min(14)
})
