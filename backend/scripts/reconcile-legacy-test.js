import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import mysql from 'mysql2/promise'
import { root } from '../src/config/env.js'
import { dbOptions } from '../src/config/database.js'

const version = '007_legacy_schema_reconciliation.sql'
const testName = process.env.DB_LEGACY_TEST_NAME || ''
if (process.env.DB_LEGACY_RECONCILE_ACK !== 'I_CONFIRM_RESTORED_TEST_SCHEMA' ||
    !/^gk_test_[a-z0-9_]{1,48}$/.test(testName)) {
  throw new Error('Set DB_LEGACY_TEST_NAME to a restored gk_test_* schema and DB_LEGACY_RECONCILE_ACK=I_CONFIRM_RESTORED_TEST_SCHEMA.')
}
const source = (await readFile(join(root, 'database/migrations', version), 'utf8')).replaceAll('\r\n', '\n')
const checksum = createHash('sha256').update(source).digest('hex')
const statements = source.replace(/^\s*--.*$/gm, '').split(/;[ \t]*(?:\n|$)/).map(value => value.trim()).filter(Boolean)
let alreadyApplied = false
let connection
try {
  connection = await mysql.createConnection(dbOptions(
    process.env.DB_LEGACY_TEST_USER,
    process.env.DB_LEGACY_TEST_PASSWORD
  ))
  const [[target]] = await connection.query('SELECT DATABASE() AS schema_name')
  if (target.schema_name !== testName) throw new Error('Connected schema does not match the acknowledged restored test schema.')
  const [[{ trackerExists }]] = await connection.execute(`SELECT COUNT(*) AS trackerExists FROM information_schema.tables
    WHERE table_schema=? AND table_name='phase12_schema_reconciliations'`, [testName])
  if (Number(trackerExists)) {
    const [[record]] = await connection.execute('SELECT checksum FROM phase12_schema_reconciliations WHERE version_name=?', [version])
    if (record) {
      if (record.checksum !== checksum) throw new Error('Reconciliation checksum differs from the recorded version.')
      console.log('Reconciliation checksum already recorded; no SQL was rerun.')
      alreadyApplied = true
    }
  }
  if (!alreadyApplied) {
    for (const [index, statement] of statements.entries()) {
      const constraint = /^ALTER TABLE\s+`?(\w+)`?\s+ADD CONSTRAINT\s+IF NOT EXISTS\s+`?(\w+)`?/i.exec(statement)
      try {
        if (constraint) {
          const [[{ present }]] = await connection.execute(`SELECT COUNT(*) AS present FROM information_schema.table_constraints
            WHERE table_schema=? AND table_name=? AND constraint_name=?`, [testName, constraint[1], constraint[2]])
          if (Number(present)) continue
          await connection.query(statement.replace(/ADD CONSTRAINT\s+IF NOT EXISTS/i, 'ADD CONSTRAINT'))
        } else await connection.query(statement)
      }
      catch (error) {
        console.error(`Statement ${index + 1}/${statements.length} failed (${error.code || error.name}).`)
        throw error
      }
    }
    await connection.execute(`INSERT INTO phase12_schema_reconciliations (version_name,checksum,source_profile)
      VALUES (?,?,?)`, [version, checksum, 'audited-xampp-legacy-23-table'])
    console.log('Reconciliation SQL completed and its checksum was recorded in the isolated test schema.')
  }
} catch (error) {
  console.error('Isolated legacy reconciliation stopped.', error.code || error.message)
  process.exitCode = 1
} finally {
  if (connection) await connection.end()
}
