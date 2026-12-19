import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { z } from 'zod'

export const root = fileURLToPath(new URL('../../../', import.meta.url))
dotenv.config({ path: root + '.env', quiet: true })

const port = z.coerce.number().int().min(1).max(65535)
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: port.default(4000),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:5173'),
  DB_HOST: z.string().min(1).default('127.0.0.1'),
  DB_PORT: port.default(3306),
  DB_NAME: z.string().regex(/^[a-zA-Z0-9_]{1,64}$/).default('gk_traders_paints'),
  DB_USER: z.string().trim().default(''),
  DB_PASSWORD: z.string().default(''),
  DB_TLS: z.enum(['true', 'false']).default('false'),
  DB_TLS_CA: z.string().optional(),
  JWT_SECRET: z.string().default('')
})
const result = schema.safeParse(process.env)
if (!result.success) throw new Error('Invalid environment configuration. Check .env.example.')
export const env = result.data
export const hasSecret = env.JWT_SECRET.length >= 43
export const tidb = /^[a-z0-9.-]+\.tidbcloud\.com$/i.test(env.DB_HOST)
if (tidb && env.DB_TLS !== 'true') throw new Error('TiDB Cloud requires verified TLS.')
if (env.NODE_ENV === 'production') {
  const url = new URL(env.FRONTEND_URL)
  if (!hasSecret || url.protocol !== 'https:' || url.origin !== env.FRONTEND_URL ||
      !tidb || !env.DB_USER.endsWith('.gk_app') || !env.DB_PASSWORD || env.DB_TLS !== 'true') {
    throw new Error('Production requires an exact HTTPS frontend origin, strong JWT secret and restricted TiDB Cloud TLS connection.')
  }
}
