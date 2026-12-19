import { database } from './database.js'
import { tidb } from './env.js'

// TiDB rejects mysql2's floating-point parameters in LIMIT/OFFSET. Only render
// validated integers here. Search terms and other filters stay server-bound.
export function readRows(sql, params, timeout) {
  const pagination = /LIMIT \? OFFSET \?$/
  if (tidb && pagination.test(sql)) {
    const [limit, offset] = params.slice(-2)
    if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(offset) || offset < 0) {
      throw new RangeError('Invalid pagination')
    }
    sql = sql.replace(pagination, `LIMIT ${limit} OFFSET ${offset}`)
    params = params.slice(0, -2)
  }
  return database().execute({ sql, timeout }, params)
}
