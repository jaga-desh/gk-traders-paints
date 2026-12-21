import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import mysql from 'mysql2/promise'
import { root, env } from '../src/config/env.js'
import { dbOptions } from '../src/config/database.js'

const folder = join(root, 'database')
const migrationDir = join(folder, 'migrations')
const readSql = async file => (await readFile(file, 'utf8')).replaceAll('\r\n', '\n')

// Only reviewed, local SQL files. Each statement must end with a semicolon at EOL.
async function runFile(connection, sql) {
  const statements = sql.replace(/^\s*--.*$/gm, '').split(/;[ \t]*(?:\n|$)/)
  for (const statement of statements) {
    if (statement.trim()) await connection.query(statement)
  }
}

async function prepare(connection) {
  const lock = 'gk:' + createHash('sha256').update(env.DB_NAME).digest('hex').slice(0, 48)
  const [[{ acquired }]] = await connection.execute('SELECT GET_LOCK(?, 0) AS acquired', [lock])
  if (Number(acquired) !== 1) throw new Error('Setup is already running.')
  const [existing] = await connection.query('SHOW TABLES')
  // Legacy reconciliation is profile-specific and has its own guarded runner.
  // It must never be picked up by the canonical empty-schema bootstrap.
  const files = (await readdir(migrationDir))
    .filter(name => /^\d{3}_[a-z_]+\.sql$/.test(name) &&
      !['007_legacy_schema_reconciliation.sql', '008_admin_management.sql', '010_booking_loyalty_banners.sql'].includes(name))
    .sort()
  if (files[0] !== '001_initial.sql') throw new Error('Baseline missing.')
  const applied = new Map()
  if (existing.length) {
    if (!existing.some(row => Object.values(row)[0] === 'schema_migrations')) {
      throw new Error('Existing database detected. Use a new empty schema.')
    }
    const [history] = await connection.query('SELECT version_name, checksum FROM schema_migrations ORDER BY version_name')
    if (!history.length || history.some((row, i) => files[i] !== row.version_name)) {
      throw new Error('Unknown or incomplete migration history. Review before continuing.')
    }
    for (const row of history) applied.set(row.version_name, row.checksum)
  }

  for (const file of files) {
    const sql = await readSql(join(migrationDir, file))
    const checksum = createHash('sha256').update(sql).digest('hex')
    if (applied.has(file)) {
      if (applied.get(file) !== checksum) throw new Error('Migration checksum mismatch.')
      continue
    }
    await runFile(connection, sql)
    await connection.execute('INSERT INTO schema_migrations (version_name, checksum) VALUES (?, ?)', [file, checksum])
  }
  await runFile(connection, await readSql(join(folder, 'seed.sql')))
}

let connection
try {
  const migrationUser = process.env.DB_MIGRATION_USER
  const options = migrationUser ? dbOptions(migrationUser, process.env.DB_MIGRATION_PASSWORD || '') : dbOptions()
  connection = await mysql.createConnection(options)
  await prepare(connection)
  console.log('Migration history verified and reference data seeded.')
} catch (error) {
  if (connection) await connection.rollback().catch(() => {})
  console.error('Database setup stopped.', error.code || error.message)
  process.exitCode = 1
} finally {
  // Closing this dedicated connection also releases the advisory lock.
  if (connection) await connection.end()
}
