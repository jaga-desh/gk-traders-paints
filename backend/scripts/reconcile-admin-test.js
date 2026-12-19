import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import mysql from 'mysql2/promise'
import { root } from '../src/config/env.js'

const schema = process.env.DB_ADMIN_TEST_SCHEMA || ''
const ack = 'I_CONFIRM_PHASE13_ADMIN_TEST_SCHEMA'
if (process.env.DB_ADMIN_TEST_ACK !== ack || !/^gk_test_[a-z0-9_]{1,48}$/.test(schema) || schema === 'gk_traders_paints') {
  throw new Error('Migration 008 test stopped: specify a separate acknowledged gk_test_* schema.')
}

const version = '008_admin_management.sql'
const sql = (await readFile(join(root, 'database/migrations', version), 'utf8')).replaceAll('\r\n', '\n')
const checksum = createHash('sha256').update(sql).digest('hex')
if (/\bDROP\s+(?:TABLE|COLUMN|DATABASE)\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i.test(sql.replace(/^\s*--.*$/gm, ''))) {
  throw new Error('Migration 008 test stopped: destructive SQL was found.')
}

const connection = await mysql.createConnection({
  host: process.env.DB_ADMIN_TEST_HOST || '127.0.0.1',
  port: Number(process.env.DB_ADMIN_TEST_PORT || 3306),
  database: schema,
  user: process.env.DB_ADMIN_TEST_USER,
  password: process.env.DB_ADMIN_TEST_PASSWORD || '',
  connectTimeout: 5000,
  multipleStatements: false
})
try {
  const [[identity]] = await connection.query('SELECT DATABASE() AS schema_name')
  if (identity.schema_name !== schema) throw new Error('Connected test schema differs from the acknowledged target.')
  const [[phase12]] = await connection.execute(`SELECT checksum FROM phase12_schema_reconciliations
    WHERE version_name='007_legacy_schema_reconciliation.sql'`)
  if (phase12?.checksum !== 'fcbbeab97f73232cd42304b2c17636768f1e08334b1aa707fd3384c338a012a0') {
    throw new Error('Migration 008 requires the reviewed restored legacy profile with the verified 007 marker.')
  }
  const [[{ markerExists }]] = await connection.execute(`SELECT COUNT(*) AS markerExists FROM information_schema.tables
    WHERE table_schema=? AND table_name='phase13_admin_migrations'`, [schema])
  if (Number(markerExists)) {
    const [[marker]] = await connection.execute('SELECT checksum FROM phase13_admin_migrations WHERE version_name=?', [version])
    if (marker?.checksum === checksum) {
      console.log(JSON.stringify({ schema, migration: version, checksum, status: 'already applied; no SQL rerun' }))
      process.exitCode = 0
    } else {
      throw new Error('Existing Phase 13 test marker does not match the current Migration 008 checksum.')
    }
  } else {
    const statements = sql.replace(/^\s*--.*$/gm, '').split(/;[ \t]*(?:\n|$)/).map(value => value.trim()).filter(Boolean)
    for (const [index, statement] of statements.entries()) {
      const constraint = /^ALTER TABLE\s+`?(\w+)`?\s+ADD CONSTRAINT\s+IF NOT EXISTS\s+`?(\w+)`?/i.exec(statement)
      try {
        if (constraint) {
          const [[{ present }]] = await connection.execute(`SELECT COUNT(*) AS present FROM information_schema.table_constraints
            WHERE constraint_schema=? AND table_name=? AND constraint_name=?`, [schema, constraint[1], constraint[2]])
          if (!Number(present)) await connection.query(statement.replace(/ADD CONSTRAINT\s+IF NOT EXISTS/i, 'ADD CONSTRAINT'))
        } else await connection.query(statement)
      } catch (error) {
        throw new Error(`Migration 008 test stopped at statement ${index + 1}/${statements.length} (${error.code || error.name}); inspect only the isolated clone before retry.`, { cause: error })
      }
    }
    await connection.execute(`INSERT INTO phase13_admin_migrations (version_name,checksum,source_profile)
      VALUES (?,?,?)`, [version, checksum, 'restored-legacy-profile-007'])
    const [tables] = await connection.execute(`SELECT table_name FROM information_schema.tables
      WHERE table_schema=? AND table_name IN ('admin_role_permissions','inventory_adjustments','media_assets') ORDER BY table_name`, [schema])
    console.log(JSON.stringify({ schema, migration: version, checksum, status: 'applied to isolated clone',
      destructiveOperations: 0, additionsVerified: tables.map(row => row.table_name), liveClientTouched: false }))
  }
} finally {
  await connection.end()
}
