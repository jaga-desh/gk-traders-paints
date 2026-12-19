import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import mysql from 'mysql2/promise'

const target = { host: '127.0.0.1', port: 43322, schema: 'gk_traders_paints', dataDir: 'd:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/' }
if (!process.env.GK_LOCAL_ADMIN_SECRET) throw new Error('A protected local clone administrator credential is required.')
const expectedHash = '8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c'
const path = resolve('database/migrations/009_username_authentication.sql')
const sql = (await readFile(path, 'utf8')).replaceAll('\r\n', '\n')
const checksum = createHash('sha256').update(sql).digest('hex')
if (checksum !== expectedHash) throw new Error('Migration 009 checksum changed; rehearsal stopped.')
const migrationUser = 'gk_mig_submission'
const migrationPassword = randomBytes(36).toString('base64url')
const admin = await mysql.createConnection({ host: target.host, port: target.port, database: target.schema, user: 'root', password: process.env.GK_LOCAL_ADMIN_SECRET, connectTimeout: 5000 })
let runner

const digest = value => createHash('sha256').update(JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item.toString() : item)).digest('hex')
async function metadata(connection) {
  const [columns] = await connection.query(`SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,CHARACTER_SET_NAME,COLLATION_NAME,EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION`)
  const [indexes] = await connection.query(`SELECT TABLE_NAME,INDEX_NAME,COLUMN_NAME,NON_UNIQUE,SEQ_IN_INDEX,SUB_PART,INDEX_TYPE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX`)
  const [foreignKeys] = await connection.query(`SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME,ORDINAL_POSITION FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION`)
  return { columns, indexes, foreignKeys }
}

try {
  const [[identity]] = await admin.query(`SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir,VERSION() version`)
  if (identity.schemaName !== target.schema || identity.account !== 'root@localhost' || Number(identity.port) !== target.port || identity.bindAddress !== '127.0.0.1' || String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== target.dataDir) throw new Error('Migration rehearsal target is not the verified isolated restoration.')
  const [[exists]] = await admin.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?', [migrationUser, '127.0.0.1'])
  if (Number(exists.total)) throw new Error('Temporary clone migration account already exists; no account was changed.')
  const [[marker]] = await admin.execute('SELECT COUNT(*) total FROM schema_migrations WHERE version_name=?', ['009_username_authentication.sql'])
  const [[hasColumn]] = await admin.query(`SELECT COUNT(*) total FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='users' AND COLUMN_NAME='username'`, [target.schema])
  if (Number(marker.total) || Number(hasColumn.total)) throw new Error('The clone is not at the expected pre-009 schema state.')
  const [[preMarker]] = await admin.execute('SELECT checksum FROM phase13_admin_migrations WHERE version_name=?', ['008_admin_management.sql'])
  const local008 = createHash('sha256').update((await readFile(resolve('database/migrations/008_admin_management.sql'), 'utf8')).replaceAll('\r\n', '\n')).digest('hex')
  if (preMarker?.checksum !== local008) throw new Error('Restored clone does not have the verified 008 marker.')
  const beforeMeta = await metadata(admin)
  const userColumnList = beforeMeta.columns.filter(column => column.TABLE_NAME === 'users').map(column => `\`${column.COLUMN_NAME.replaceAll('`', '``')}\``).join(',')
  const [beforeUsers] = await admin.query(`SELECT ${userColumnList} FROM users ORDER BY id`)
  await admin.query(`CREATE USER '${migrationUser}'@'127.0.0.1' IDENTIFIED BY '${migrationPassword}'`)
  await admin.query(`GRANT ALTER ON \`${target.schema}\`.users TO '${migrationUser}'@'127.0.0.1'`)
  await admin.query(`GRANT SELECT,INSERT ON \`${target.schema}\`.schema_migrations TO '${migrationUser}'@'127.0.0.1'`)
  runner = await mysql.createConnection({ host: target.host, port: target.port, database: target.schema, user: migrationUser, password: migrationPassword, connectTimeout: 5000, multipleStatements: false })
  const [[runnerIdentity]] = await runner.query('SELECT CURRENT_USER() account,DATABASE() schemaName,@@port port,@@bind_address bindAddress,@@datadir dataDir')
  if (runnerIdentity.account !== `${migrationUser}@127.0.0.1` || runnerIdentity.schemaName !== target.schema || Number(runnerIdentity.port) !== target.port) throw new Error('Restricted migration identity verification failed.')
  const [grantRows] = await runner.query('SHOW GRANTS')
  const grantText = grantRows.map(row => String(Object.values(row)[0]))
  const grantStatus = {
    noGlobalPrivilege: !grantText.some(line => /^GRANT\s+(?!USAGE\b)[\s\S]+\s+ON\s+`?\*`?\.`?\*`?/i.test(line)),
    noGrantOption: !grantText.some(line => /WITH GRANT OPTION/i.test(line)),
    alterUsers: grantText.some(line => /GRANT\s+ALTER\s+ON\s+`?gk_traders_paints`?\.`?users`?/i.test(line)),
    trackingReadInsert: grantText.some(line => /GRANT\s+SELECT,\s*INSERT\s+ON\s+`?gk_traders_paints`?\.`?schema_migrations`?/i.test(line))
  }
  if (!Object.values(grantStatus).every(Boolean)) throw new Error('Temporary migration account exceeded its exact clone-only grant policy.')
  const statements = sql.replace(/^\s*--.*$/gm, '').split(/;[ \t]*(?:\n|$)/).map(part => part.trim()).filter(Boolean)
  for (const statement of statements) await runner.query(statement)
  await runner.execute('INSERT INTO schema_migrations (version_name,checksum) VALUES (?,?)', ['009_username_authentication.sql', checksum])
  for (const statement of statements) await runner.query(statement)
  const afterMeta = await metadata(admin)
  const [afterUsers] = await admin.query(`SELECT ${userColumnList},username FROM users ORDER BY id`)
  const newColumn = afterMeta.columns.find(column => column.TABLE_NAME === 'users' && column.COLUMN_NAME === 'username')
  const emailColumn = afterMeta.columns.find(column => column.TABLE_NAME === 'users' && column.COLUMN_NAME === 'email')
  const usernameIndex = afterMeta.indexes.filter(index => index.TABLE_NAME === 'users' && index.INDEX_NAME === 'uq_users_username')
  const unchangedColumns = beforeMeta.columns.filter(column => !(column.TABLE_NAME === 'users' && column.COLUMN_NAME === 'email'))
    .every(column => afterMeta.columns.some(next => digest(column) === digest(next)))
  const unchangedIndexes = beforeMeta.indexes.every(index => afterMeta.indexes.some(next => digest(index) === digest(next)))
  const unchangedForeignKeys = digest(beforeMeta.foreignKeys) === digest(afterMeta.foreignKeys)
  const [tracking] = await runner.execute('SELECT checksum FROM schema_migrations WHERE version_name=?', ['009_username_authentication.sql'])
  if (!newColumn || newColumn.COLUMN_TYPE !== 'varchar(32)' || newColumn.IS_NULLABLE !== 'YES' || newColumn.COLLATION_NAME !== 'ascii_general_ci' || emailColumn?.IS_NULLABLE !== 'YES' || usernameIndex.length !== 1 || Number(usernameIndex[0].NON_UNIQUE) !== 0 || digest(beforeUsers) !== digest(afterUsers.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'username')))) || !unchangedColumns || !unchangedIndexes || !unchangedForeignKeys || tracking[0]?.checksum !== checksum) throw new Error('Post-migration schema or account preservation verification failed.')
  const [history] = await runner.query('SELECT version_name FROM schema_migrations ORDER BY version_name')
  if (!history.some(row => row.version_name === '009_username_authentication.sql')) throw new Error('Migration tracking verification failed.')
  console.log(JSON.stringify({ result: 'passed', environment: 'isolated restored clone only', schema: target.schema, port: target.port, serverVersion: identity.version, migration: '009_username_authentication.sql', checksum, usernameNullable: true, emailOptional: true, usernameUniqueIndex: true, existingUserRowsPreserved: beforeUsers.length, passwordAndRoleColumnsPreserved: true, foreignKeysPreserved: unchangedForeignKeys, repeatExecution: 'passed', trackingChecksumVerified: true, historicalMigrations001to006Stamped: false, migrationGrantStatus: grantStatus }))
} finally {
  if (runner) await runner.end().catch(() => {})
  await admin.execute(`DROP USER IF EXISTS '${migrationUser}'@'127.0.0.1'`).catch(() => {})
  await admin.end().catch(() => {})
}
