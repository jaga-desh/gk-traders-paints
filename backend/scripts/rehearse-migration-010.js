import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import mysql from 'mysql2/promise'
import { dbOptions } from '../src/config/database.js'

export const clone = {
  host: '127.0.0.1',
  port: 43322,
  schema: 'gk_traders_paints',
  dataDir: 'd:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/',
}
export const expectedChecksum = '1f1de7816a3876e7edeb50dcd9f3ebfec009aeddc5ac4835a2adb4ceac8ed09e'
export const featureTables = {
  booking_schedule_mutex: 1,
  bookings: 14,
  booking_events: 10,
  loyalty_members: 9,
  loyalty_rewards: 7,
  loyalty_redemptions: 10,
  loyalty_transactions: 10,
  loyalty_rules: 7,
  homepage_banners: 15,
}
export const expectedIndexes = [
  'idx_bookings_schedule_status', 'idx_bookings_phone_created', 'idx_booking_event_history',
  'idx_loyalty_members_status_created', 'idx_loyalty_rewards_status_cost',
  'idx_loyalty_redemption_history', 'idx_loyalty_tx_history', 'idx_home_banner_public',
]
export const expectedForeignKeys = [
  'fk_booking_event_booking', 'fk_booking_event_actor', 'fk_loyalty_redemption_member',
  'fk_loyalty_redemption_reward', 'fk_loyalty_redemption_creator', 'fk_loyalty_redemption_fulfiller',
  'fk_loyalty_tx_member', 'fk_loyalty_tx_redemption', 'fk_loyalty_tx_actor',
  'fk_loyalty_rules_actor', 'fk_home_banner_media', 'fk_home_banner_creator', 'fk_home_banner_updater',
]
export const legacyPre010Tables = {
  bookings: {
    archive: 'bookings_legacy_pre010',
    columns: ['id', 'reference', 'customer_id', 'customer_name', 'phone', 'email', 'address', 'service', 'property_type', 'preferred_date', 'preferred_time', 'message', 'status', 'internal_notes', 'created_at', 'updated_at'],
    types: ['bigint(20) unsigned', 'varchar(32)', 'bigint(20) unsigned', 'varchar(120)', 'varchar(32)', 'varchar(254)', 'varchar(500)', 'varchar(100)', 'varchar(80)', 'date', 'varchar(40)', 'text', "enum('pending','confirmed','completed','cancelled')", 'text', 'timestamp', 'timestamp'],
    indexes: ['PRIMARY', 'fk_booking_customer', 'idx_bookings_phone', 'idx_bookings_status_date', 'reference'],
    foreignKeys: ['fk_booking_customer'],
  },
  loyalty_transactions: {
    archive: 'loyalty_transactions_legacy_pre010',
    columns: ['id', 'loyalty_account_id', 'reward_id', 'points_change', 'reason', 'approved_by', 'created_at'],
    types: ['bigint(20) unsigned', 'bigint(20) unsigned', 'bigint(20) unsigned', 'int(11)', 'varchar(255)', 'bigint(20) unsigned', 'timestamp'],
    indexes: ['PRIMARY', 'fk_loyalty_tx_admin', 'fk_loyalty_tx_reward', 'idx_loyalty_tx_account_date'],
    foreignKeys: ['fk_loyalty_tx_account', 'fk_loyalty_tx_admin', 'fk_loyalty_tx_reward'],
  },
}

export function splitMigrationSql(source) {
  return source.split(';').map(part => part.split(/\r?\n/).filter(line => !/^\s*--/.test(line)).join('\n').trim()).filter(Boolean)
}

function equal(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(message)
}

async function connect(options) {
  return mysql.createConnection({ ...options, connectTimeout: 5000, multipleStatements: false })
}

async function assertCloneIdentity(connection, expectedAccount) {
  const [[identity]] = await connection.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir,VERSION() version')
  if (identity.schemaName !== clone.schema || identity.account !== expectedAccount || Number(identity.port) !== clone.port ||
      identity.bindAddress !== clone.host || String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== clone.dataDir ||
      !String(identity.version).startsWith('10.4.32-MariaDB')) {
    throw new Error('Disposable clone identity mismatch; no migration was allowed to run.')
  }
  return identity
}

async function verifyBackup() {
  const backup = process.env.GK_PRE010_BACKUP || 'D:/MariaDB_Backup_2026_12_19/pre-migration010-rehearsal-20261220-123858'
  const raw = (await readFile(path.join(backup, 'manifest-sha256.csv'), 'utf8')).replace(/^\uFEFF/, '')
  const rows = raw.trim().split(/\r?\n/).slice(1).map(line => {
    const match = line.match(/^"((?:[^"]|"")*)","(\d+)","([a-f\d]{64})"$/i)
    if (!match) throw new Error('The pre-migration clone manifest could not be parsed.')
    return { relative: match[1].replaceAll('""', '"'), bytes: Number(match[2]), sha256: match[3].toLowerCase() }
  })
  let totalBytes = 0
  for (const entry of rows) {
    const file = path.resolve(backup, entry.relative)
    if (!file.startsWith(path.resolve(backup) + path.sep)) throw new Error('Backup manifest contains an unsafe path.')
    const content = await readFile(file)
    totalBytes += content.length
    if (content.length !== entry.bytes || createHash('sha256').update(content).digest('hex') !== entry.sha256) {
      throw new Error('Pre-migration backup checksum failed; execution stopped.')
    }
  }
  return { path: backup, entries: rows.length, bytes: totalBytes }
}

export async function recordBaseline(rootConnection) {
  const [tables] = await rootConnection.execute("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME", [clone.schema])
  const baseline = []
  for (const { TABLE_NAME: name } of tables) {
    const safeName = String(name).replaceAll('`', '``')
    const [[count]] = await rootConnection.query(`SELECT COUNT(*) total FROM \`${clone.schema}\`.\`${safeName}\``)
    let checksum = null
    try {
      const [[row]] = await rootConnection.query(`CHECKSUM TABLE \`${clone.schema}\`.\`${safeName}\``)
      checksum = row.Checksum === null ? null : String(row.Checksum)
    } catch { /* Row counts plus the verified physical pre-migration copy remain available. */ }
    baseline.push({ table: name, rows: Number(count.total), checksum })
  }
  return baseline
}

async function verifyLegacyTable(connection, table, specName = table) {
  const spec = legacyPre010Tables[specName]
  if (!spec) throw new Error(`Unreviewed legacy table ${table}; stopped.`)
  const [[count]] = await connection.query(`SELECT COUNT(*) total FROM \`${clone.schema}\`.\`${table}\``)
  if (Number(count.total) !== 0) throw new Error(`Legacy ${table} contains records; automatic clone reconciliation is unsafe.`)
  const [columns] = await connection.execute('SELECT COLUMN_NAME,COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY ORDINAL_POSITION', [clone.schema, table])
  equal(columns.map(row => row.COLUMN_NAME), spec.columns, `Legacy ${table} column layout differs from the reviewed snapshot.`)
  equal(columns.map(row => String(row.COLUMN_TYPE).toLowerCase()), spec.types, `Legacy ${table} data types differ from the reviewed snapshot.`)
  const [[tableInfo]] = await connection.execute('SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?', [clone.schema, table])
  if (tableInfo?.ENGINE !== 'InnoDB') throw new Error(`Legacy ${table} storage engine differs from the reviewed snapshot.`)
  const [indexes] = await connection.execute('SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY INDEX_NAME', [clone.schema, table])
  equal(indexes.map(row => row.INDEX_NAME).sort(), [...spec.indexes].sort(), `Legacy ${table} indexes differ from the reviewed snapshot.`)
  const [foreignKeys] = await connection.execute('SELECT DISTINCT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY CONSTRAINT_NAME', [clone.schema, table])
  equal(foreignKeys.map(row => row.CONSTRAINT_NAME).sort(), [...spec.foreignKeys].sort(), `Legacy ${table} foreign keys differ from the reviewed snapshot.`)
  const [inbound] = await connection.execute('SELECT TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME=?', [clone.schema, table])
  if (inbound.length) throw new Error(`Legacy ${table} has inbound foreign keys; it cannot be renamed automatically.`)
  const [triggers] = await connection.execute('SELECT TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=? AND EVENT_OBJECT_TABLE=?', [clone.schema, table])
  if (triggers.length) throw new Error(`Legacy ${table} has triggers; it cannot be renamed automatically.`)
  const [views] = await connection.execute('SELECT TABLE_NAME FROM information_schema.VIEWS WHERE TABLE_SCHEMA=? AND VIEW_DEFINITION LIKE ?', [clone.schema, `%${table}%`])
  if (views.length) throw new Error(`A view references legacy ${table}; it cannot be renamed automatically.`)
  return { table, archive: spec.archive, rows: 0, columns: columns.length, indexes: indexes.length, foreignKeys: foreignKeys.length }
}

export async function preserveLegacyTables(connection, presentTables) {
  const present = presentTables.map(row => row.TABLE_NAME).sort()
  equal(present, ['bookings', 'loyalty_transactions'], 'Unexpected Migration 010 or legacy table set; stopped before DDL.')
  const verified = []
  for (const table of Object.keys(legacyPre010Tables)) {
    const spec = legacyPre010Tables[table]
    const [[archiveCount]] = await connection.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?', [clone.schema, spec.archive])
    if (Number(archiveCount.total)) throw new Error(`Preservation table ${spec.archive} already exists; stopped without replacement.`)
    verified.push(await verifyLegacyTable(connection, table))
  }
  await connection.query('RENAME TABLE `bookings` TO `bookings_legacy_pre010`, `loyalty_transactions` TO `loyalty_transactions_legacy_pre010`')
  for (const { table, archive } of verified) {
    const [[source]] = await connection.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?', [clone.schema, table])
    const [[target]] = await connection.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?', [clone.schema, archive])
    if (Number(source.total) || Number(target.total) !== 1) throw new Error(`Legacy table preservation rename did not verify for ${table}.`)
    await verifyLegacyTable(connection, archive, table)
  }
  return verified
}

export async function accountGrantFingerprint(rootConnection) {
  const [accounts] = await rootConnection.query('SELECT User,Host FROM mysql.user ORDER BY User,Host')
  const grantRows = {}
  for (const table of ['information_schema.USER_PRIVILEGES', 'information_schema.SCHEMA_PRIVILEGES', 'information_schema.TABLE_PRIVILEGES', 'information_schema.COLUMN_PRIVILEGES', 'mysql.procs_priv', 'mysql.roles_mapping', 'mysql.proxies_priv']) {
    const [rows] = await rootConnection.query(`SELECT * FROM ${table}`)
    grantRows[table] = rows.map(row => JSON.stringify(row)).sort()
  }
  const material = JSON.stringify({ accounts, grantRows })
  return { accountEntries: accounts.length, grantEntries: Object.values(grantRows).reduce((sum, rows) => sum + rows.length, 0), sha256: createHash('sha256').update(material).digest('hex') }
}

export async function validateFeatureSchema(rootConnection) {
  const tableNames = Object.keys(featureTables)
  const tableList = tableNames.map(() => '?').join(',')
  const indexList = expectedIndexes.map(() => '?').join(',')
  const [tables] = await rootConnection.execute(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME IN (${tableList}) ORDER BY TABLE_NAME`, [clone.schema, ...tableNames])
  // MariaDB's metadata collation can order underscores differently from JS.
  equal(tables.map(row => row.TABLE_NAME).sort(), Object.keys(featureTables).sort(), 'Expected all nine Migration 010 tables.')

  const [columns] = await rootConnection.execute(`SELECT TABLE_NAME,COUNT(*) total FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME IN (${tableList}) GROUP BY TABLE_NAME ORDER BY TABLE_NAME`, [clone.schema, ...tableNames])
  const columnCounts = Object.fromEntries(columns.map(row => [row.TABLE_NAME, Number(row.total)]))
  equal(Object.entries(columnCounts).sort(), Object.entries(featureTables).sort(), 'Migration 010 column counts differ from the reviewed SQL.')

  const [indexes] = await rootConnection.execute(`SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME IN (${tableList}) AND INDEX_NAME IN (${indexList}) ORDER BY INDEX_NAME`, [clone.schema, ...tableNames, ...expectedIndexes])
  equal(indexes.map(row => row.INDEX_NAME).sort(), [...expectedIndexes].sort(), 'One or more expected Migration 010 indexes are missing.')

  const [foreignKeys] = await rootConnection.execute(`SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND TABLE_NAME IN (${tableList}) AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY CONSTRAINT_NAME`, [clone.schema, ...tableNames])
  equal(foreignKeys.map(row => row.CONSTRAINT_NAME).sort(), [...expectedForeignKeys].sort(), 'Migration 010 foreign-key definitions differ from the reviewed SQL.')

  const [checks] = await rootConnection.execute(`SELECT CONSTRAINT_NAME FROM information_schema.CHECK_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=? AND TABLE_NAME IN (${tableList}) ORDER BY CONSTRAINT_NAME`, [clone.schema, ...tableNames])
  if (checks.length !== 7) throw new Error(`Expected seven Migration 010 CHECK constraints; found ${checks.length}.`)

  const [[mutex]] = await rootConnection.query(`SELECT COUNT(*) total FROM \`${clone.schema}\`.booking_schedule_mutex WHERE id=1`)
  const [[rules]] = await rootConnection.query(`SELECT COUNT(*) total FROM \`${clone.schema}\`.loyalty_rules WHERE id=1 AND enabled=FALSE AND requires_verified_purchase=TRUE`)
  if (Number(mutex.total) !== 1 || Number(rules.total) !== 1) throw new Error('Migration singleton default rows did not verify.')
  return { tables: tables.length, columns: Object.values(columnCounts).reduce((sum, value) => sum + value, 0), indexes: indexes.length, foreignKeys: foreignKeys.length, checkConstraints: checks.length, singletonRowsVerified: true }
}

export async function verifyLiveBaseline(root) {
  const expected = JSON.parse(await readFile(path.resolve(root, 'docs/screenshots/database-rehearsal/live-baseline.json'), 'utf8'))
  const live = await connect(dbOptions())
  try {
    const [[identity]] = await live.query('SELECT DATABASE() schemaName,@@port port,@@datadir dataDir,@@bind_address bindAddress,VERSION() version')
    if (identity.schemaName !== 'gk_traders_paints' || Number(identity.port) !== 3306 ||
        String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== 'c:/xampp/mysql/data/' || identity.bindAddress !== '127.0.0.1') {
      throw new Error('The live database no longer matches its baseline identity.')
    }
    const [tables] = await live.execute("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME", [identity.schemaName])
    const counts = []
    for (const { TABLE_NAME: name } of tables) {
      const escaped = String(name).replaceAll('`', '``')
      const [[row]] = await live.query(`SELECT COUNT(*) total FROM \`${escaped}\``)
      counts.push({ table: name, rows: Number(row.total) })
    }
    const [roles] = await live.query('SELECT r.code role,u.status,COUNT(*) count FROM users u JOIN roles r ON r.id=u.role_id GROUP BY r.code,u.status ORDER BY r.code,u.status')
    const [grants] = await live.query("SELECT TABLE_SCHEMA,TABLE_NAME,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.TABLE_PRIVILEGES WHERE GRANTEE=CONCAT(QUOTE(SUBSTRING_INDEX(CURRENT_USER(),'@',1)),'@',QUOTE(SUBSTRING_INDEX(CURRENT_USER(),'@',-1))) ORDER BY TABLE_SCHEMA,TABLE_NAME,PRIVILEGE_TYPE")
    const [migration] = await live.query("SELECT version_name,checksum FROM schema_migrations WHERE version_name='010_booking_loyalty_banners.sql'")
    const actual = {
      identity: { schema: identity.schemaName, port: Number(identity.port), dataDir: identity.dataDir, bindAddress: identity.bindAddress, version: identity.version },
      baseTableNames: tables.map(row => row.TABLE_NAME), accessibleRowCounts: counts,
      inaccessibleTableNames: [],
      roleStatusCounts: roles.map(row => ({ role: row.role, status: row.status, count: Number(row.count) })),
      runtimeTableGrantRows: grants.map(row => ({ schema: row.TABLE_SCHEMA, table: row.TABLE_NAME, privilege: row.PRIVILEGE_TYPE, grantable: row.IS_GRANTABLE })),
      migration010: migration.map(row => ({ version: row.version_name, checksum: row.checksum })),
    }
    for (const key of Object.keys(actual)) {
      if (JSON.stringify(actual[key]) !== JSON.stringify(expected[key])) throw new Error(`Live database baseline changed in ${key}; test stopped.`)
    }
    return { identityVerified: true, tableCount: tables.length, rowCountsMatched: true, roleCountsMatched: true, runtimeGrantsMatched: true, migration010StillAbsent: migration.length === 0 }
  } finally { await live.end() }
}

async function main() {
  const root = path.resolve(import.meta.dirname, '../..')
  const secret = process.env.GK_LOCAL_ADMIN_SECRET
  if (!secret) throw new Error('Enter the disposable clone administrator password through the approved private local launcher.')
  const migrationPath = path.resolve(root, 'database/migrations/010_booking_loyalty_banners.sql')
  const source = (await readFile(migrationPath, 'utf8')).replaceAll('\r\n', '\n')
  const checksum = createHash('sha256').update(source).digest('hex')
  if (checksum !== expectedChecksum) throw new Error('Migration 010 checksum mismatch; no statements were executed.')
  const backup = await verifyBackup()
  const baseline = await verifyLiveBaseline(root)
  const cloneBaseline = JSON.parse(await readFile(path.resolve(root, 'docs/screenshots/database-rehearsal/clone-pre010-baseline.json'), 'utf8'))

  const rootConnection = await connect({ host: clone.host, port: clone.port, database: clone.schema, user: 'root', password: secret })
  const username = `gk_mig_rehearsal_${randomBytes(5).toString('hex')}`
  const password = randomBytes(36).toString('base64url')
  let accountCreated = false
  let migrationConnection
  try {
    const identity = await assertCloneIdentity(rootConnection, 'root@localhost')
    const [history] = await rootConnection.query('SELECT version_name,checksum FROM schema_migrations ORDER BY version_name')
    if (history.length !== 1 || history[0].version_name !== '009_username_authentication.sql') throw new Error('Clone migration history is not exactly the verified 009 baseline.')
    if (history[0].checksum !== createHash('sha256').update((await readFile(path.resolve(root, 'database/migrations/009_username_authentication.sql'), 'utf8')).replaceAll('\r\n', '\n')).digest('hex')) {
      throw new Error('Migration 009 baseline checksum differs; stopped.')
    }
    const initialTableList = Object.keys(featureTables).map(() => '?').join(',')
    const [present] = await rootConnection.execute(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN (${initialTableList})`, [clone.schema, ...Object.keys(featureTables)])
    const allowedLegacyNames = ['bookings', 'loyalty_transactions']
    if (present.map(row => row.TABLE_NAME).sort().join('|') !== allowedLegacyNames.join('|')) throw new Error('Unexpected Migration 010 or legacy table set; stopped before DDL.')
    const [[mediaEnum]] = await rootConnection.execute("SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='media_assets' AND COLUMN_NAME='media_type'", [clone.schema])
    if (!mediaEnum || !String(mediaEnum.COLUMN_TYPE).startsWith('enum(') || String(mediaEnum.COLUMN_TYPE).includes('homepage-banner')) throw new Error('Clone media_assets enum is not at the expected pre-010 state.')
    const before = await recordBaseline(rootConnection)
    const accountGrantsBefore = await accountGrantFingerprint(rootConnection)
    equal(before, cloneBaseline.tables, 'Clone source tables changed after the owner-test baseline was recorded.')
    equal(accountGrantsBefore, cloneBaseline.accountGrantInventory, 'Clone accounts or grants changed after the owner-test baseline was recorded.')
    const legacyBefore = before.filter(row => allowedLegacyNames.includes(row.table))
    if (legacyBefore.length !== 2 || legacyBefore.some(row => row.rows !== 0)) throw new Error('Both legacy-name tables must be empty and recorded before reconciliation.')
    const legacyReconciliation = await preserveLegacyTables(rootConnection, present)
    const statements = splitMigrationSql(source)
    if (statements.length !== 12) throw new Error(`Unexpected migration statement count ${statements.length}; stopped.`)

    await rootConnection.query(`CREATE USER '${username}'@'127.0.0.1' IDENTIFIED BY '${password}'`)
    accountCreated = true
    await rootConnection.query(`GRANT SELECT,INSERT,CREATE,ALTER,INDEX,REFERENCES ON \`${clone.schema}\`.* TO '${username}'@'127.0.0.1'`)
    migrationConnection = await connect({ host: clone.host, port: clone.port, database: clone.schema, user: username, password })
    await assertCloneIdentity(migrationConnection, `${username}@127.0.0.1`)

    const [[global]] = await migrationConnection.query("SELECT COUNT(*) total FROM information_schema.USER_PRIVILEGES WHERE GRANTEE=? AND PRIVILEGE_TYPE<>'USAGE'", [`'${username}'@'127.0.0.1'`])
    const [schemaGrants] = await migrationConnection.query("SELECT PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.SCHEMA_PRIVILEGES WHERE GRANTEE=?", [`'${username}'@'127.0.0.1'`])
    const granted = schemaGrants.map(row => row.PRIVILEGE_TYPE).sort()
    equal(granted, ['ALTER', 'CREATE', 'INDEX', 'INSERT', 'REFERENCES', 'SELECT'], 'Migration account grants were not exactly schema-scoped.')
    if (Number(global.total) !== 0 || schemaGrants.some(row => row.IS_GRANTABLE !== 'NO')) throw new Error('Migration account has global or grant-option privileges.')
    let unrelatedDenied = false
    try { await migrationConnection.query('SELECT COUNT(*) FROM mysql.user') } catch (error) { unrelatedDenied = ['ER_TABLEACCESS_DENIED_ERROR', 'ER_DBACCESS_DENIED_ERROR'].includes(error.code) }
    if (!unrelatedDenied) throw new Error('Migration account could read an unrelated system schema.')
    const liveAttempt = await mysql.createConnection({ host: clone.host, port: 3306, database: 'gk_traders_paints', user: username, password, connectTimeout: 2500 }).then(async connection => { await connection.end(); return 'connected' }).catch(error => error.code)
    if (liveAttempt !== 'ER_ACCESS_DENIED_ERROR') throw new Error('Clone-only migration account did not reject authentication on live port 3306.')

    for (const statement of statements) await migrationConnection.query(statement)
    const schemaResult = await validateFeatureSchema(rootConnection)
    const after = await recordBaseline(rootConnection)
    const legacyArchiveNames = Object.values(legacyPre010Tables).map(spec => spec.archive)
    const afterLegacy = after.filter(row => legacyArchiveNames.includes(row.table)).map(row => ({ ...row, table: row.table === 'bookings_legacy_pre010' ? 'bookings' : 'loyalty_transactions' })).sort((a, b) => a.table.localeCompare(b.table))
    equal(afterLegacy, legacyBefore, 'Legacy table records/checksums did not survive the non-destructive rename.')
    const preservedBefore = before.filter(row => !Object.hasOwn(featureTables, row.table) && !allowedLegacyNames.includes(row.table) && row.table !== 'schema_migrations')
    const afterExisting = after.filter(row => !Object.hasOwn(featureTables, row.table) && !legacyArchiveNames.includes(row.table) && row.table !== 'schema_migrations')
    equal(afterExisting, preservedBefore, 'An existing clone table changed during Migration 010.')

    await migrationConnection.execute('INSERT INTO schema_migrations (version_name,checksum) VALUES (?,?)', ['010_booking_loyalty_banners.sql', checksum])
    const [[marker]] = await rootConnection.execute('SELECT COUNT(*) total FROM schema_migrations WHERE version_name=? AND checksum=?', ['010_booking_loyalty_banners.sql', checksum])
    if (Number(marker.total) !== 1) throw new Error('Migration 010 tracking marker did not verify.')

    for (const statement of statements) await migrationConnection.query(statement)
    const repeatSchemaResult = await validateFeatureSchema(rootConnection)
    const [[repeatMarker]] = await rootConnection.execute('SELECT COUNT(*) total FROM schema_migrations WHERE version_name=? AND checksum=?', ['010_booking_loyalty_banners.sql', checksum])
    if (Number(repeatMarker.total) !== 1) throw new Error('Repeated migration altered migration tracking.')
    const afterRepeat = await recordBaseline(rootConnection)
    const repeatedLegacy = afterRepeat.filter(row => legacyArchiveNames.includes(row.table)).map(row => ({ ...row, table: row.table === 'bookings_legacy_pre010' ? 'bookings' : 'loyalty_transactions' })).sort((a, b) => a.table.localeCompare(b.table))
    equal(repeatedLegacy, legacyBefore, 'Repeated Migration 010 changed preserved legacy tables.')
    const repeatedExisting = afterRepeat.filter(row => !Object.hasOwn(featureTables, row.table) && !legacyArchiveNames.includes(row.table) && row.table !== 'schema_migrations')
    equal(repeatedExisting, preservedBefore, 'Repeated Migration 010 changed an existing clone table.')
    const liveAfter = await verifyLiveBaseline(root)
    await rootConnection.query(`DROP USER IF EXISTS '${username}'@'127.0.0.1'`)
    accountCreated = false
    const accountGrantsAfter = await accountGrantFingerprint(rootConnection)
    equal(accountGrantsAfter, accountGrantsBefore, 'Clone accounts or grants differ after the temporary migration account was removed.')
    const result = {
      cloneIdentity: { port: Number(identity.port), bindAddress: identity.bindAddress, dataDir: identity.dataDir, version: identity.version },
      migration: { file: '010_booking_loyalty_banners.sql', sha256: checksum, statements: statements.length, applied: true, repeatExecution: 'passed' },
      preMigrationBackup: backup,
      legacyTableReconciliation: { preserved: legacyReconciliation, renamedTo: legacyArchiveNames, existingRowsPreserved: true },
      schema: schemaResult,
      repeatSchema: repeatSchemaResult,
      existingCloneRowsAndChecksumsPreserved: true,
      migrationTracking: 'one matching 010 marker; 009 retained',
      migrationAccount: { privileges: granted, globalPrivileges: 0, grantOption: false, unrelatedSchemaAccess: 'denied', livePort3306Authentication: 'denied', accountWillBeRemoved: true },
      cloneAccountGrantInventory: { beforeAndAfterMatched: true, fingerprint: accountGrantsAfter.sha256, accountEntries: accountGrantsAfter.accountEntries, grantEntries: accountGrantsAfter.grantEntries },
      preMigrationTables: before,
      liveBaseline: { before: baseline, after: liveAfter, unchanged: true },
      privateCredentialsEmitted: false,
    }
    const evidenceDir = path.resolve(root, 'docs/screenshots/database-rehearsal')
    await (await import('node:fs/promises')).mkdir(evidenceDir, { recursive: true })
    await (await import('node:fs/promises')).writeFile(path.join(evidenceDir, 'migration010-result.json'), JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally {
    if (migrationConnection) await migrationConnection.end().catch(() => {})
    if (accountCreated) await rootConnection.query(`DROP USER IF EXISTS '${username}'@'127.0.0.1'`).catch(() => {})
    await rootConnection.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
}
