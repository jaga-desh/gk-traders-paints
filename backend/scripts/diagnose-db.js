import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { connect } from 'node:net'
import { createHash } from 'node:crypto'
import mysql from 'mysql2/promise'
import { root, env } from '../src/config/env.js'
import { dbOptions } from '../src/config/database.js'

const reconciliationName = '007_legacy_schema_reconciliation.sql'
const adminMigrationName = '008_admin_management.sql'
const featureMigrationName = '010_booking_loyalty_banners.sql'
const expectedMigrations = (await readdir(join(root, 'database/migrations')))
  .filter(name => /^\d{3}_[a-z_]+\.sql$/.test(name) && ![reconciliationName, adminMigrationName, featureMigrationName].includes(name))
  .sort()

const report = {
  database_target: `${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`,
  tcp: 'not checked',
  credential_configuration: !env.DB_USER || !env.DB_PASSWORD
    ? 'missing restricted DB_USER or DB_PASSWORD'
    : env.DB_USER.trim().toLowerCase() === 'root' ? 'rejected root account' : 'configured',
  authentication: 'not checked',
  server_version: 'not verified',
  migration_history: 'not checked',
  migrations: expectedMigrations.map(name => ({ name, status: 'legacy history unknown; not recorded' })),
  legacy_reconciliation: { name: reconciliationName, status: 'unknown' },
  phase13_admin_schema: { name: adminMigrationName, status: 'prepared; not part of ordinary setup' },
  bookings_loyalty_banners: { name: featureMigrationName, status: 'prepared; isolated rehearsal required' }
}

function checkTcp() {
  return new Promise(resolve => {
    const socket = connect({ host: env.DB_HOST, port: env.DB_PORT })
    const finish = result => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(2500, () => finish('timeout'))
    socket.once('connect', () => finish('reachable'))
    socket.once('error', error => finish(error.code || 'connection error'))
  })
}

report.tcp = await checkTcp()

if (report.tcp === 'reachable') {
  let connection
  try {
    const options = dbOptions()
    connection = await mysql.createConnection(options)
    report.authentication = 'authenticated'
    const [[server]] = await connection.query('SELECT VERSION() AS version, DATABASE() AS database_name')
    report.server_version = server.version

    try {
      const [history] = await connection.query('SELECT version_name, checksum FROM schema_migrations ORDER BY version_name')
      const applied = new Map(history.map(row => [row.version_name, row.checksum]))
      report.migration_history = 'readable'
      report.migrations = await Promise.all(expectedMigrations.map(async name => {
        if (!applied.has(name)) return { name, status: 'legacy history unknown; not recorded' }
        const sql = (await readFile(join(root, 'database/migrations', name), 'utf8')).replaceAll('\r\n', '\n')
        const checksum = createHash('sha256').update(sql).digest('hex')
        return { name, status: applied.get(name) === checksum ? 'recorded' : 'checksum mismatch' }
      }))
      if (history.some((row, index) => expectedMigrations[index] !== row.version_name)) {
        report.migration_history = 'contains unknown or out-of-order entries; review required'
      }
    } catch (error) {
      if (error.code === 'ER_NO_SUCH_TABLE') report.migration_history = 'schema_migrations table missing'
      else if (error.code === 'ER_TABLEACCESS_DENIED_ERROR') report.migration_history = 'unavailable (schema_migrations is missing or this account lacks SELECT)'
      else report.migration_history = `unavailable (${error.code || 'query error'})`
    }
    try {
      const [rows] = await connection.query('SELECT checksum FROM phase13_admin_migrations WHERE version_name=?', [adminMigrationName])
      const sql = (await readFile(join(root, 'database/migrations', adminMigrationName), 'utf8')).replaceAll('\r\n', '\n')
      const expected = createHash('sha256').update(sql).digest('hex')
      report.phase13_admin_schema.status = rows[0]?.checksum === expected
        ? 'separately applied; checksum verified'
        : rows.length ? 'checksum mismatch; review required' : 'not applied'
    } catch (error) {
      report.phase13_admin_schema.status = error.code === 'ER_NO_SUCH_TABLE'
        ? 'not applied; migration tracker missing'
      : error.code === 'ER_TABLEACCESS_DENIED_ERROR'
        ? 'not visible to runtime account; verify using migration administrator access'
        : `unavailable (${error.code || 'query error'})`
    }
    try {
      const [rows] = await connection.query('SELECT checksum FROM phase12_schema_reconciliations WHERE version_name=?', [reconciliationName])
      const sql = (await readFile(join(root, 'database/migrations', reconciliationName), 'utf8')).replaceAll('\r\n', '\n')
      const expected = createHash('sha256').update(sql).digest('hex')
      report.legacy_reconciliation.status = rows[0]?.checksum === expected
        ? 'recorded; checksum verified'
        : rows.length ? 'checksum mismatch; review required' : 'not recorded'
    } catch (error) {
      report.legacy_reconciliation.status = error.code === 'ER_NO_SUCH_TABLE'
        ? 'not recorded; reconciliation tracker missing'
        : `unavailable (${error.code || 'query error'})`
    }
    try {
      const [rows]=await connection.query('SELECT checksum FROM schema_migrations WHERE version_name=?',[featureMigrationName])
      const sql=(await readFile(join(root,'database/migrations',featureMigrationName),'utf8')).replaceAll('\r\n','\n')
      const expected=createHash('sha256').update(sql).digest('hex')
      const [tables]=await connection.query(`SELECT TABLE_NAME AS name FROM information_schema.TABLES
        WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners')`)
      const actual=new Set(tables.map(row=>row.name))
      if(rows[0]?.checksum===expected&&actual.size===9)report.bookings_loyalty_banners.status='recorded; checksum and all nine feature tables verified'
      else if(rows.length)report.bookings_loyalty_banners.status='marker checksum or feature table mismatch; manual review required'
      else report.bookings_loyalty_banners.status=`not applied; ${actual.size} of nine feature tables present without a migration marker`
    }catch(error){
      report.bookings_loyalty_banners.status=`unavailable (${error.code||'query error'})`
    }
  } catch (error) {
    report.authentication = error.message === 'Configure a restricted database user and password.'
      ? 'not configured: restricted DB_USER and DB_PASSWORD are required'
      : `failed (${error.code || 'configuration or connection error'})`
  } finally {
    if (connection) await connection.end()
  }
} else {
  report.authentication = 'not attempted because the configured TCP endpoint is unreachable'
}

console.log(JSON.stringify(report, null, 2))
if (report.tcp !== 'reachable' || report.authentication !== 'authenticated') process.exitCode = 1
