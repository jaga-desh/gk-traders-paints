import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import mysql from 'mysql2/promise'

const expected = {
  host: '127.0.0.1', port: 43320, schema: 'gk_test_phase13i_20261219',
  user: 'gk_mig_phase13i', account: 'gk_mig_phase13i@127.0.0.1',
  dataDir: 'd:/mariadb_backup_2026_12_19/phase13i-20261219-012000/clone/data/'
}
if (process.env.DB_USERNAME_REHEARSAL_ACK !== 'I_CONFIRM_USERNAME_MIGRATION_ON_DISPOSABLE_CLONE' ||
    process.env.DB_HOST !== expected.host || Number(process.env.DB_PORT) !== expected.port ||
    process.env.DB_NAME !== expected.schema || process.env.DB_USER !== expected.user || !process.env.DB_PASSWORD) {
  throw new Error('Username migration rehearsal requires the acknowledged isolated clone profile.')
}

const migrationPath = resolve('database/migrations/009_username_authentication.sql')
const migration = (await readFile(migrationPath, 'utf8')).replaceAll('\r\n', '\n')
const checksum = createHash('sha256').update(migration).digest('hex')
const connection = await mysql.createConnection({
  host: expected.host, port: expected.port, database: expected.schema,
  user: expected.user, password: process.env.DB_PASSWORD, connectTimeout: 5000,
  multipleStatements: false, timezone: 'Z'
})

async function metadata() {
  const [columns] = await connection.query(`SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,
    CHARACTER_SET_NAME,COLLATION_NAME,EXTRA FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION`)
  const [indexes] = await connection.query(`SELECT TABLE_NAME,INDEX_NAME,COLUMN_NAME,NON_UNIQUE,SEQ_IN_INDEX,
    SUB_PART,INDEX_TYPE FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX`)
  const [foreignKeys] = await connection.query(`SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME,ORDINAL_POSITION FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
    ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION`)
  return { columns, indexes, foreignKeys }
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

try {
  const [[identity]] = await connection.query(`SELECT DATABASE() AS schemaName,CURRENT_USER() AS account,
    @@port AS port,@@bind_address AS bindAddress,@@datadir AS dataDir,VERSION() AS version`)
  if (identity.schemaName !== expected.schema || identity.account !== expected.account ||
      Number(identity.port) !== expected.port || identity.bindAddress !== '127.0.0.1' ||
      String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== expected.dataDir) {
    throw new Error('The database connection does not match the authorized disposable clone.')
  }
  const [grants] = await connection.query('SHOW GRANTS')
  const grantLines = grants.map(row => Object.values(row)[0])
  const grantsParsed = grantLines.map(line => {
    const match = /^GRANT\s+(.+?)\s+ON\s+(.+?)\s+TO\s/i.exec(line)
    return match ? { privileges: match[1].toUpperCase(), scope: match[2].replaceAll('\\_', '_').toLowerCase() } : null
  }).filter(Boolean)
  const hasBroadGrant = grantsParsed.some(({ privileges, scope }) => scope === '*.*' && privileges !== 'USAGE')
  const hasExpectedSchemaGrant = grantsParsed.some(({ scope }) => scope === `\`${expected.schema}\`.*`)
  if (hasBroadGrant || !hasExpectedSchemaGrant) {
    throw new Error('Migration account grant scope does not meet the isolated schema policy.')
  }

  const [userColumns] = await connection.query(`SELECT COLUMN_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users'`)
  const available = new Set(userColumns.map(row => row.COLUMN_NAME))
  if (!available.has('id')) throw new Error('Expected users table is unavailable.')
  const [history] = await connection.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',
    ['009_username_authentication.sql'])
  if (history.length && history[0].checksum !== checksum) throw new Error('Existing Migration 009 checksum does not match.')
  const beforeMetadata = await metadata()
  const originalUserColumns = beforeMetadata.columns.filter(row => row.TABLE_NAME === 'users' && row.COLUMN_NAME !== 'username')
    .map(row => `\`${row.COLUMN_NAME.replaceAll('`', '``')}\``).join(',')
  const [beforeUsers] = await connection.query(`SELECT ${originalUserColumns} FROM users ORDER BY id`)
  const beforeUsersDigest = digest(beforeUsers)

  const statements = migration.replace(/^\s*--.*$/gm, '').split(/;[ \t]*(?:\n|$)/).map(sql => sql.trim()).filter(Boolean)
  for (const statement of statements) await connection.query(statement)
  if (!history.length) {
    await connection.execute('INSERT INTO schema_migrations (version_name,checksum) VALUES (?,?)',
      ['009_username_authentication.sql', checksum])
  }
  // The DDL uses IF NOT EXISTS and can be rerun after MariaDB's implicit DDL commits.
  for (const statement of statements) await connection.query(statement)

  const [afterUsers] = await connection.query(`SELECT ${originalUserColumns} FROM users ORDER BY id`)
  if (digest(afterUsers) !== beforeUsersDigest) throw new Error('User records changed during the additive migration.')
  const afterMetadata = await metadata()
  const expectedNewColumn = afterMetadata.columns.find(row => row.TABLE_NAME === 'users' && row.COLUMN_NAME === 'username')
  const emailColumn = afterMetadata.columns.find(row => row.TABLE_NAME === 'users' && row.COLUMN_NAME === 'email')
  const usernameIndex = afterMetadata.indexes.find(row => row.TABLE_NAME === 'users' && row.INDEX_NAME === 'uq_users_username')
  if (!expectedNewColumn || expectedNewColumn.COLUMN_TYPE !== 'varchar(32)' ||
      expectedNewColumn.IS_NULLABLE !== 'YES' || expectedNewColumn.COLLATION_NAME !== 'ascii_general_ci' ||
      emailColumn?.IS_NULLABLE !== 'YES' || !usernameIndex || Number(usernameIndex.NON_UNIQUE) !== 0) {
    throw new Error('Username columns or uniqueness constraints did not match Migration 009.')
  }

  const oldColumns = beforeMetadata.columns.filter(row => !(row.TABLE_NAME === 'users' && ['email','username'].includes(row.COLUMN_NAME)))
  const newColumns = afterMetadata.columns.filter(row => !(row.TABLE_NAME === 'users' && ['email','username'].includes(row.COLUMN_NAME)))
  const oldIndexes = beforeMetadata.indexes.filter(row => !(row.TABLE_NAME === 'users' && row.INDEX_NAME === 'uq_users_username'))
  const newIndexes = afterMetadata.indexes.filter(row => !(row.TABLE_NAME === 'users' && row.INDEX_NAME === 'uq_users_username'))
  if (digest(oldColumns) !== digest(newColumns) || digest(oldIndexes) !== digest(newIndexes) ||
      digest(beforeMetadata.foreignKeys) !== digest(afterMetadata.foreignKeys)) {
    throw new Error('Unrelated schema metadata changed during Migration 009.')
  }
  const [[record]] = await connection.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',
    ['009_username_authentication.sql'])
  if (record?.checksum !== checksum) throw new Error('Migration 009 tracking record is missing or incorrect.')
  const [historyRows] = await connection.query('SELECT version_name FROM schema_migrations ORDER BY version_name')

  console.log(JSON.stringify({
    result: 'passed', schema: identity.schemaName, serverVersion: identity.version,
    migration: '009_username_authentication.sql', checksum, repeatExecution: 'passed',
    existingUserRecordsPreserved: beforeUsers.length, userRowDigestMatched: true,
    usernameNullableForExistingAccounts: true, emailOptional: true,
    uniqueUsernameIndex: 'uq_users_username', unrelatedColumnsIndexesForeignKeysUnchanged: true,
    migrationTracking: 'checksum verified', trackedVersions: historyRows.map(row => row.version_name),
    migrationAccountSchemaScoped: true, broadGlobalPrivileges: false,
    migrationAccountGrantRows: grantsParsed.length
  }))
} finally {
  await connection.end()
}
