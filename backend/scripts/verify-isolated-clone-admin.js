import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { pathToFileURL } from 'node:url'
import { accountGrantFingerprint } from './rehearse-migration-010.js'

const clone = {
  host: '127.0.0.1', port: 43322, schema: 'gk_traders_paints',
  dataDir: 'd:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/',
}

async function main() {
  const root = path.resolve(import.meta.dirname, '../..')
  const password = process.env.GK_LOCAL_ADMIN_SECRET
  if (!password) throw new Error('Clone administrator credential is required through the private launcher.')
  const db = await mysql.createConnection({ host: clone.host, port: clone.port, database: clone.schema, user: 'root', password, connectTimeout: 5000 })
  try {
    const [[identity]] = await db.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir,VERSION() version')
    if (identity.schemaName !== clone.schema || identity.account !== 'root@localhost' || Number(identity.port) !== clone.port ||
        identity.bindAddress !== clone.host || String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== clone.dataDir ||
        !String(identity.version).startsWith('10.4.32-MariaDB')) throw new Error('Clone administrator connection identity mismatch; stopped before test setup.')

    const sql009 = (await readFile(path.resolve(root, 'database/migrations/009_username_authentication.sql'), 'utf8')).replaceAll('\r\n', '\n')
    const [history] = await db.query('SELECT version_name,checksum FROM schema_migrations ORDER BY version_name')
    if (history.length !== 1 || history[0].version_name !== '009_username_authentication.sql' ||
        history[0].checksum !== (await import('node:crypto')).createHash('sha256').update(sql009).digest('hex')) {
      throw new Error('Clone must be at the verified 009 baseline before owner tests; stopped.')
    }
    const [[ownerCount]] = await db.query("SELECT COUNT(*) total FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
    const [tables] = await db.execute("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME", [clone.schema])
    const tableState = []
    for (const { TABLE_NAME } of tables) {
      const name = String(TABLE_NAME).replaceAll('`', '``')
      const [[rowCount]] = await db.query(`SELECT COUNT(*) total FROM \`${clone.schema}\`.\`${name}\``)
      const [[checksum]] = await db.query(`CHECKSUM TABLE \`${clone.schema}\`.\`${name}\``)
      tableState.push({ table: TABLE_NAME, rows: Number(rowCount.total), checksum: checksum.Checksum === null ? null : String(checksum.Checksum) })
      const [integrity] = await db.query(`CHECK TABLE \`${clone.schema}\`.\`${name}\``)
      if (integrity.some(row => row.Msg_type === 'error' || (row.Msg_type === 'status' && row.Msg_text !== 'OK'))) throw new Error(`Clone base-table integrity failed for ${TABLE_NAME}.`)
    }
    const [roles] = await db.query('SELECT r.code role,u.status,COUNT(*) count FROM users u JOIN roles r ON r.id=u.role_id GROUP BY r.code,u.status ORDER BY r.code,u.status')
    const accountGrantInventory = await accountGrantFingerprint(db)
    const [featureTables] = await db.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN ('booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners') ORDER BY TABLE_NAME", [clone.schema])
    const legacyNames = featureTables.map(row => row.TABLE_NAME)
    if (Number(ownerCount.total) !== 0 || JSON.stringify(legacyNames) !== JSON.stringify(['bookings', 'loyalty_transactions'])) throw new Error('Clone is not at the approved 009 state with the two reviewed legacy table names; stopped.')
    const legacyPre010Tables = []
    for (const name of legacyNames) {
      const [[row]] = await db.query(`SELECT COUNT(*) total FROM \`${clone.schema}\`.\`${name}\``)
      if (Number(row.total) !== 0) throw new Error(`Legacy ${name} contains rows; owner-test setup is unsafe.`)
      legacyPre010Tables.push({ table: name, rows: 0 })
    }
    const baseline = {
      identity: { schema: clone.schema, account: identity.account, port: Number(identity.port), bindAddress: identity.bindAddress, dataDir: identity.dataDir, version: identity.version },
      migrationHistory: history.map(row => ({ name: row.version_name, checksum: row.checksum })),
      tables: tableState,
      legacyPre010Tables,
      roleStatusCounts: roles.map(row => ({ role: row.role, status: row.status, count: Number(row.count) })),
      accountGrantInventory,
    }
    const evidenceDir = path.resolve(root, 'docs/screenshots/database-rehearsal')
    await (await import('node:fs/promises')).mkdir(evidenceDir, { recursive: true })
    await writeFile(path.join(evidenceDir, 'clone-pre010-baseline.json'), JSON.stringify(baseline, null, 2) + '\n')
    console.log(JSON.stringify({ clone: { schema: clone.schema, port: clone.port, bindAddress: identity.bindAddress, dataDir: identity.dataDir, version: identity.version }, ownerOrSuperAdminCount: 0, migrationHistory: '009 verified', canonicalMigration010TablesPresent: 0, emptyLegacyNameConflicts: legacyPre010Tables, baseTables: tables.length, accountEntries: accountGrantInventory.accountEntries, grantEntries: accountGrantInventory.grantEntries, privateCredentialEmitted: false }))
  } finally { await db.end() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1 })
}
