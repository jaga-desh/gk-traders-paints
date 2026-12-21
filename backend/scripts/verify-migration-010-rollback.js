import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import mysql from 'mysql2/promise'
import { accountGrantFingerprint, verifyLiveBaseline } from './rehearse-migration-010.js'

const clone = { host: '127.0.0.1', port: 43322, schema: 'gk_traders_paints', dataDir: 'd:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/' }
const featureTables = ['booking_schedule_mutex', 'bookings', 'booking_events', 'loyalty_members', 'loyalty_rewards', 'loyalty_redemptions', 'loyalty_transactions', 'loyalty_rules', 'homepage_banners']

async function main() {
  const root = path.resolve(import.meta.dirname, '../..')
  const password = process.env.GK_LOCAL_ADMIN_SECRET
  if (!password) throw new Error('Clone administrator credential is required through the private local launcher.')
  const baseline = JSON.parse(await readFile(path.resolve(root, 'docs/screenshots/database-rehearsal/clone-pre010-baseline.json'), 'utf8'))
  const db = await mysql.createConnection({ host: clone.host, port: clone.port, database: clone.schema, user: 'root', password, connectTimeout: 5000 })
  try {
    const [[identity]] = await db.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir,VERSION() version')
    if (identity.schemaName !== clone.schema || identity.account !== 'root@localhost' || Number(identity.port) !== clone.port || identity.bindAddress !== clone.host ||
        String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== clone.dataDir || !String(identity.version).startsWith('10.4.32-MariaDB')) throw new Error('Restored clone identity mismatch; stopped.')
    const migrationSql = (await readFile(path.resolve(root, 'database/migrations/009_username_authentication.sql'), 'utf8')).replaceAll('\r\n', '\n')
    const migration009Checksum = createHash('sha256').update(migrationSql).digest('hex')
    const [history] = await db.query('SELECT version_name,checksum FROM schema_migrations ORDER BY version_name')
    if (history.length !== 1 || history[0].version_name !== '009_username_authentication.sql' || history[0].checksum !== migration009Checksum) throw new Error('Rollback did not restore the pre-010 009 migration history.')
    const [featureRows] = await db.execute(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN (${featureTables.map(() => '?').join(',')})`, [clone.schema, ...featureTables])
    const legacyNames = featureRows.map(row => row.TABLE_NAME).sort()
    if (JSON.stringify(legacyNames) !== JSON.stringify(['bookings', 'loyalty_transactions'])) throw new Error('Rollback did not restore the two original legacy table names.')
    for (const table of legacyNames) {
      const [[count]] = await db.query(`SELECT COUNT(*) total FROM \`${table}\``)
      if (Number(count.total) !== 0) throw new Error(`Rollback legacy table ${table} row count differs from its empty baseline.`)
    }
    const [[marker]] = await db.execute("SELECT COUNT(*) total FROM schema_migrations WHERE version_name='010_booking_loyalty_banners.sql'")
    if (Number(marker.total)) throw new Error('Migration 010 marker remains after restoration.')

    const [names] = await db.execute("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME", [clone.schema])
    const actual = []
    for (const { TABLE_NAME: table } of names) {
      const name = String(table).replaceAll('`', '``')
      const [[count]] = await db.query(`SELECT COUNT(*) total FROM \`${clone.schema}\`.\`${name}\``)
      const [[sum]] = await db.query(`CHECKSUM TABLE \`${clone.schema}\`.\`${name}\``)
      actual.push({ table, rows: Number(count.total), checksum: sum.Checksum === null ? null : String(sum.Checksum) })
      const [integrity] = await db.query(`CHECK TABLE \`${clone.schema}\`.\`${name}\``)
      if (integrity.some(row => row.Msg_type === 'error' || (row.Msg_type === 'status' && row.Msg_text !== 'OK'))) throw new Error(`Restored clone table integrity failed for ${table}.`)
    }
    if (JSON.stringify(actual) !== JSON.stringify(baseline.tables)) throw new Error('Restored clone schema rows/checksums do not match the recorded pre-migration state.')

    const [owners] = await db.query("SELECT COUNT(*) total FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
    if (Number(owners[0].total) !== 0) throw new Error('Restored owner-test source clone is not owner-free.')
    const grants = await accountGrantFingerprint(db)
    if (JSON.stringify(grants) !== JSON.stringify(baseline.accountGrantInventory)) throw new Error('Restored clone account/grant inventory differs from its recorded baseline.')

    const live = await verifyLiveBaseline(root)
    const verification = {
      clone: { schema: identity.schemaName, port: Number(identity.port), bindAddress: identity.bindAddress, dataDir: identity.dataDir, version: identity.version },
      preMigrationSnapshotRestored: true,
      canonicalMigration010TablesPresent: 0,
      emptyLegacyNameConflictsRestored: legacyNames,
      migration010MarkerPresent: false,
      migration009MarkerRestored: true,
      existingCloneTables: actual.length,
      existingCloneRowsAndChecksumsMatch: true,
      tableIntegrityChecks: actual.length,
      cloneAccountsAndGrantsMatch: true,
      liveBaselineUnchanged: true,
      privateCredentialsEmitted: false,
    }
    const output = path.resolve(root, 'docs/screenshots/database-rehearsal/rollback-result.json')
    await (await import('node:fs/promises')).writeFile(output, JSON.stringify({ ...verification, liveBaseline: live }, null, 2) + '\n')
    console.log(JSON.stringify(verification))
  } finally { await db.end() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1 })
}
