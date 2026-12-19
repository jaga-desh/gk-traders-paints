import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'

const schema = 'gk_traders_paints'
const migrationFile = 'database/migrations/009_username_authentication.sql'
const expectedChecksum = '8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c'
const backup = 'D:/MariaDB_Backup_2026_12_19/pre009-20261219-113916'
const migrationUser = 'gk_mig_phase13j_live'
const migrationPassword = randomBytes(36).toString('base64url')
const localSql = (await readFile(migrationFile, 'utf8')).replaceAll('\r\n', '\n')
const checksum = createHash('sha256').update(localSql).digest('hex')
if (checksum !== expectedChecksum) throw new Error('Migration checksum differs from approved Migration 009.')
if (process.env.GK_APPROVED_BACKUP_PATH?.replaceAll('\\', '/') !== backup) throw new Error('Verified pre-009 backup path acknowledgement is missing.')
if (!process.env.GK_LOCAL_ADMIN_SECRET) throw new Error('Private local administrator credential is unavailable.')

const admin = await mysql.createConnection({ host: '127.0.0.1', port: 3306, database: schema, user: 'root', password: process.env.GK_LOCAL_ADMIN_SECRET, connectTimeout: 5000, supportBigNumbers: true, bigNumberStrings: true })
let runner
let temporaryAccountCreated = false
const digest = value => createHash('sha256').update(JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item.toString() : item)).digest('hex')

async function metadata(db) {
  const [columns] = await db.query(`SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,CHARACTER_SET_NAME,COLLATION_NAME,EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION`)
  const [indexes] = await db.query(`SELECT TABLE_NAME,INDEX_NAME,COLUMN_NAME,NON_UNIQUE,SEQ_IN_INDEX,SUB_PART,INDEX_TYPE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX`)
  const [foreignKeys] = await db.query(`SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME,ORDINAL_POSITION FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION`)
  return { columns, indexes, foreignKeys }
}

async function tableChecksums(db) {
  const [tables] = await db.query(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME NOT IN ('schema_migrations','users') ORDER BY TABLE_NAME`)
  const values = []
  for (const { TABLE_NAME } of tables) {
    const escaped = TABLE_NAME.replaceAll('`', '``')
    const [[row]] = await db.query(`CHECKSUM TABLE \`${escaped}\``)
    values.push([TABLE_NAME, row.Checksum])
  }
  return values
}

try {
  const [[identity]] = await admin.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir,VERSION() version')
  const dataDir = String(identity.dataDir).replaceAll('\\', '/').toLowerCase()
  if (identity.schemaName !== schema || identity.account !== 'root@localhost' || Number(identity.port) !== 3306 || identity.bindAddress !== '127.0.0.1' || dataDir !== 'c:/xampp/mysql/data/') throw new Error('Original MariaDB identity check failed; migration stopped.')

  const sql = await readFile(`${backup}/logical/all-databases.sql`)
  const backupHash = createHash('sha256').update(sql).digest('hex')
  if (sql.length < 1000 || backupHash !== '66f865cc0645718eac6c661de87c7db1a3bdef2f51156a7cad1504d906ab03e5') throw new Error('Pre-009 logical backup verification failed.')

  const [history] = await admin.query('SELECT version_name,checksum FROM schema_migrations ORDER BY version_name')
  const marker = history.find(row => row.version_name === '009_username_authentication.sql')
  if (marker) throw new Error('Migration 009 is already recorded; no change made.')
  const [[col]] = await admin.query(`SELECT COUNT(*) total FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='users' AND COLUMN_NAME='username'`, [schema])
  if (Number(col.total)) throw new Error('Username column exists without the expected migration marker; manual review required.')
  const [eight] = await admin.execute('SELECT checksum FROM phase13_admin_migrations WHERE version_name=?', ['008_admin_management.sql'])
  const expected008 = createHash('sha256').update((await readFile('database/migrations/008_admin_management.sql', 'utf8')).replaceAll('\r\n', '\n')).digest('hex')
  if (eight[0]?.checksum !== expected008) throw new Error('Migration 008 marker does not match the reviewed file.')

  const [[accountBaseline]] = await admin.query(`SELECT COUNT(*) count FROM mysql.user`)
  const [[schemaGrantBaseline]] = await admin.query(`SELECT COUNT(*) count FROM information_schema.SCHEMA_PRIVILEGES WHERE TABLE_SCHEMA=?`, [schema])
  const [[tableGrantBaseline]] = await admin.query(`SELECT COUNT(*) count FROM information_schema.TABLE_PRIVILEGES WHERE TABLE_SCHEMA=?`, [schema])
  const beforeMeta = await metadata(admin)
  const beforeChecksums = await tableChecksums(admin)
  const beforeColumns = beforeMeta.columns.filter(column => column.TABLE_NAME === 'users')
  const beforeIndexes = beforeMeta.indexes.filter(index => index.TABLE_NAME === 'users')
  const email = beforeColumns.find(column => column.COLUMN_NAME === 'email')
  if (!email || email.IS_NULLABLE !== 'NO') throw new Error('Original users.email does not match the reviewed pre-migration schema.')
  const userColumnList = beforeColumns.map(column => `\`${column.COLUMN_NAME.replaceAll('`', '``')}\``).join(',')
  const [beforeUsers] = await admin.query(`SELECT ${userColumnList} FROM users ORDER BY id`)

  const [[existingAccount]] = await admin.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?', [migrationUser, '127.0.0.1'])
  if (Number(existingAccount.total)) throw new Error('Temporary live migration account already exists; no account changed.')
  await admin.query(`CREATE USER '${migrationUser}'@'127.0.0.1' IDENTIFIED BY '${migrationPassword}'`)
  temporaryAccountCreated = true
  await admin.query(`GRANT ALTER ON \`${schema}\`.users TO '${migrationUser}'@'127.0.0.1'`)
  await admin.query(`GRANT SELECT,INSERT ON \`${schema}\`.schema_migrations TO '${migrationUser}'@'127.0.0.1'`)

  runner = await mysql.createConnection({ host: '127.0.0.1', port: 3306, database: schema, user: migrationUser, password: migrationPassword, connectTimeout: 5000, multipleStatements: false })
  const [[runnerIdentity]] = await runner.query('SELECT CURRENT_USER() account,DATABASE() schemaName,@@port port,@@bind_address bindAddress')
  if (runnerIdentity.account !== `${migrationUser}@127.0.0.1` || runnerIdentity.schemaName !== schema || Number(runnerIdentity.port) !== 3306 || runnerIdentity.bindAddress !== '127.0.0.1') throw new Error('Restricted migration account identity did not match target.')

  const [globalGrants] = await runner.query('SELECT PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.USER_PRIVILEGES WHERE GRANTEE=?', [`'${migrationUser}'@'127.0.0.1'`])
  if (globalGrants.some(grant => grant.PRIVILEGE_TYPE !== 'USAGE' || grant.IS_GRANTABLE !== 'NO')) throw new Error('Migration account has an unexpected global privilege.')
  const [scopeGrants] = await runner.query('SELECT TABLE_SCHEMA,TABLE_NAME,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.TABLE_PRIVILEGES WHERE GRANTEE=?', [`'${migrationUser}'@'127.0.0.1'`])
  const exact = new Set(scopeGrants.map(grant => `${grant.TABLE_SCHEMA}.${grant.TABLE_NAME}:${grant.PRIVILEGE_TYPE}:${grant.IS_GRANTABLE}`))
  if (exact.size !== 3 || !exact.has(`${schema}.users:ALTER:NO`) || !exact.has(`${schema}.schema_migrations:SELECT:NO`) || !exact.has(`${schema}.schema_migrations:INSERT:NO`)) throw new Error('Migration account privileges do not match the minimum scope.')
  const [schemaGrants] = await runner.query('SELECT TABLE_SCHEMA,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.SCHEMA_PRIVILEGES WHERE GRANTEE=?', [`'${migrationUser}'@'127.0.0.1'`])
  if (schemaGrants.length) throw new Error('Migration account unexpectedly has schema-wide grants.')

  const statements = localSql.replace(/^\s*--.*$/gm, '').split(/;[ \t]*(?:\n|$)/).map(part => part.trim()).filter(Boolean)
  for (const statement of statements) await runner.query(statement)
  await runner.execute('INSERT INTO schema_migrations(version_name,checksum) VALUES(?,?)', ['009_username_authentication.sql', checksum])
  for (const statement of statements) await runner.query(statement)

  const afterMeta = await metadata(admin)
  const afterColumns = afterMeta.columns.filter(column => column.TABLE_NAME === 'users')
  const afterIndexes = afterMeta.indexes.filter(index => index.TABLE_NAME === 'users')
  const [afterUsers] = await admin.query(`SELECT ${userColumnList},username FROM users ORDER BY id`)
  const [storedMarker] = await runner.execute('SELECT checksum FROM schema_migrations WHERE version_name=?', ['009_username_authentication.sql'])
  const username = afterColumns.find(column => column.COLUMN_NAME === 'username')
  const nextEmail = afterColumns.find(column => column.COLUMN_NAME === 'email')
  const usernameIndex = afterIndexes.filter(index => index.INDEX_NAME === 'uq_users_username')
  const previousColumnsPreserved = beforeColumns.every(previous => afterColumns.some(next => previous.COLUMN_NAME === next.COLUMN_NAME && digest(previous.COLUMN_NAME === 'email' ? { ...previous, IS_NULLABLE: 'YES' } : previous) === digest(next)))
  const previousIndexesPreserved = beforeIndexes.every(previous => afterIndexes.some(next => digest(previous) === digest(next)))
  const unrelatedMetadataPreserved = digest({ columns: beforeMeta.columns.filter(row => row.TABLE_NAME !== 'users'), indexes: beforeMeta.indexes.filter(row => row.TABLE_NAME !== 'users'), foreignKeys: beforeMeta.foreignKeys }) === digest({ columns: afterMeta.columns.filter(row => row.TABLE_NAME !== 'users'), indexes: afterMeta.indexes.filter(row => row.TABLE_NAME !== 'users'), foreignKeys: afterMeta.foreignKeys })
  if (!username || username.COLUMN_TYPE !== 'varchar(32)' || username.IS_NULLABLE !== 'YES' || username.COLLATION_NAME !== 'ascii_general_ci' || nextEmail?.IS_NULLABLE !== 'YES' || usernameIndex.length !== 1 || Number(usernameIndex[0].NON_UNIQUE) !== 0 || !previousColumnsPreserved || !previousIndexesPreserved || !unrelatedMetadataPreserved || digest(beforeUsers) !== digest(afterUsers.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'username')))) || storedMarker[0]?.checksum !== checksum) throw new Error('Post-migration verification failed; inspect the additive schema and tracker before further action.')
  const afterChecksums = await tableChecksums(admin)
  if (digest(beforeChecksums) !== digest(afterChecksums)) throw new Error('Client table checksums changed during Migration 009.')
  const [integrity] = await admin.query('CHECK TABLE users,roles,products,categories,brands,product_variants,product_images,enquiries,offers,blog_posts')
  if (integrity.some(row => row.Msg_text !== 'OK')) throw new Error('One or more application table integrity checks failed.')

  await runner.end()
  runner = undefined
  await admin.query(`DROP USER '${migrationUser}'@'127.0.0.1'`)
  temporaryAccountCreated = false
  const [[remainingAccount]] = await admin.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?', [migrationUser, '127.0.0.1'])
  const [[accountCountAfter]] = await admin.query('SELECT COUNT(*) count FROM mysql.user')
  const [[schemaGrantsAfter]] = await admin.query('SELECT COUNT(*) count FROM information_schema.SCHEMA_PRIVILEGES WHERE TABLE_SCHEMA=?', [schema])
  const [[tableGrantsAfter]] = await admin.query('SELECT COUNT(*) count FROM information_schema.TABLE_PRIVILEGES WHERE TABLE_SCHEMA=?', [schema])
  if (Number(remainingAccount.total) || Number(accountCountAfter.count) !== Number(accountBaseline.count) || Number(schemaGrantsAfter.count) !== Number(schemaGrantBaseline.count) || Number(tableGrantsAfter.count) !== Number(tableGrantBaseline.count)) throw new Error('Migration account cleanup or grant baseline did not verify.')

  console.log(JSON.stringify({ result: 'passed', target: 'original loopback database', schema, port: 3306, serverVersion: identity.version, backupLogicalSha256: backupHash, migration: '009_username_authentication.sql', checksum, migrationTracking: 'verified', repeatExecution: 'passed', existingUsersPreserved: beforeUsers.length, usernamesAssigned: 0, clientTableChecksumsUnchanged: true, selectedIntegrityChecks: 'passed', temporaryAccountRemoved: true, originalAccountAndGrantCountsRestored: true, credentialsEmitted: false }))
} finally {
  if (runner) await runner.end().catch(() => {})
  if (temporaryAccountCreated) await admin.query(`DROP USER IF EXISTS '${migrationUser}'@'127.0.0.1'`).catch(() => {})
  await admin.end().catch(() => {})
}
