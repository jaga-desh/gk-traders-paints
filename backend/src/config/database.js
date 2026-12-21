import mysql from 'mysql2/promise'
import dns from 'node:dns'
import { env, tidb } from './env.js'

export function dbOptions(user = env.DB_USER, password = env.DB_PASSWORD) {
  if (!user || !password || /(^|\.)root$/i.test(user.trim())) {
    throw new Error('Configure a restricted database user and password.')
  }
  if (tidb) dns.setDefaultResultOrder('ipv4first')
  return {
    host: env.DB_HOST, port: env.DB_PORT, database: env.DB_NAME,
    user, password, charset: 'utf8mb4', timezone: 'Z', connectTimeout: tidb ? 20000 : 3000,
    ...(env.DB_TLS === 'true' ? { ssl: {
      rejectUnauthorized: true, verifyIdentity: true, minVersion: 'TLSv1.2',
      ...(env.DB_TLS_CA ? { ca: env.DB_TLS_CA.replaceAll('\\n', '\n') } : {})
    }} : {}),
    supportBigNumbers: true, bigNumberStrings: true, multipleStatements: false
  }
}

let pool
export async function closeDatabase() {
  if (pool) await pool.end()
  pool = undefined
}

export function dbPoolOptions() {
  return { ...dbOptions(), connectionLimit: 8, queueLimit: 32, maxIdle: 4, idleTimeout: 45000 }
}

export function database() {
  if (!pool) pool = mysql.createPool(dbPoolOptions())
  return pool
}

export async function withTransaction(db, work) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const value = await work(connection)
    await connection.commit()
    return value
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
