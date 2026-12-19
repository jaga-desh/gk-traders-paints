import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { escapeId as quoteIdentifier } from 'mysql2'
import mysql from 'mysql2/promise'
import { root, env } from '../src/config/env.js'

const target = 'gk_traders_paints'
const migration = '007_legacy_schema_reconciliation.sql'
const approvedChecksum = 'fcbbeab97f73232cd42304b2c17636768f1e08334b1aa707fd3384c338a012a0'
const ack = 'I_APPROVE_GK_TRADERS_PAINTS_MIGRATION_007_FCBBEAB97F73232CD42304B2C17636768F1E08334B1AA707FD3384C338A012A0'
const liveUser = 'gk_app'
const liveHost = '127.0.0.1'
const backupPath = process.env.DB_LIVE_RECONCILE_BACKUP || ''
const backupChecksum = 'b95c27abc4caa80c811a6caba81819e87b46dd69d0d6c55bf164ee3f7a40c1b3'
const baselineSchema = process.env.DB_LIVE_BASELINE_SCHEMA || ''
const testedSchema = process.env.DB_LIVE_TESTED_SCHEMA || ''
const dryRun = process.env.DB_LIVE_RECONCILE_DRY_RUN === '1'

if (process.env.DB_LIVE_RECONCILE_ACK !== ack || env.DB_NAME !== target) {
  throw new Error('Live reconciliation stopped: the explicit acknowledgement or exact database target is missing.')
}
if (!/^gk_test_[a-z0-9_]{1,48}$/.test(baselineSchema) || !/^gk_test_[a-z0-9_]{1,48}$/.test(testedSchema) ||
    baselineSchema === testedSchema || baselineSchema === target || testedSchema === target) {
  throw new Error('Live reconciliation stopped: separate acknowledged test schemas are required.')
}
if (!process.env.DB_LIVE_ADMIN_USER || process.env.DB_LIVE_ADMIN_PASSWORD === undefined && process.env.DB_LIVE_ADMIN_ALLOW_EMPTY !== '1') {
  throw new Error('Live reconciliation stopped: supply a separate local administrative account through process environment.')
}

const sqlFile = await readFile(`${root}database/migrations/${migration}`, 'utf8')
const normalizedSql = sqlFile.replaceAll('\r\n', '\n')
const checksum = createHash('sha256').update(normalizedSql).digest('hex')
if (checksum !== approvedChecksum) throw new Error('Live reconciliation stopped: candidate checksum differs from the approved checksum.')
if (/\bDROP\s+(?:TABLE|COLUMN|DATABASE)\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i.test(normalizedSql.replace(/^\s*--.*$/gm, ''))) {
  throw new Error('Live reconciliation stopped: destructive SQL was found in the candidate.')
}

const backupInfo = await stat(backupPath).catch(() => null)
if (!backupInfo?.isFile() || backupInfo.size !== 31792) {
  throw new Error('Live reconciliation stopped: the approved backup file is missing or has an unexpected size.')
}
const backupBytes = await readFile(backupPath)
if (createHash('sha256').update(backupBytes).digest('hex') !== backupChecksum) {
  throw new Error('Live reconciliation stopped: the approved backup checksum does not match.')
}
const backupText = backupBytes.toString('utf8')
if (!backupText.includes('CREATE TABLE') || !backupText.includes('INSERT INTO') ||
    !backupText.includes('10.4.32-MariaDB') || !backupText.includes('Dump completed on') ||
    backupText.includes('USE `gk_traders_paints`') || backupText.includes('CREATE DATABASE')) {
  throw new Error('Live reconciliation stopped: backup completeness or safe restore targeting could not be verified.')
}

function options(database) {
  return {
    host: env.DB_HOST, port: env.DB_PORT, database,
    user: process.env.DB_LIVE_ADMIN_USER,
    password: process.env.DB_LIVE_ADMIN_PASSWORD || '',
    charset: 'utf8mb4', timezone: 'Z', connectTimeout: 5000,
    supportBigNumbers: true, bigNumberStrings: true, multipleStatements: false
  }
}

const admin = await mysql.createConnection(options(target))
let readonlyEnabled = false

const stableRows = values => values.map(row => JSON.stringify(Object.values(row))).join('\n')

async function tableCounts(connection, schema) {
  const [tables] = await connection.execute(`SELECT table_name FROM information_schema.tables
    WHERE table_schema=? AND table_type='BASE TABLE' ORDER BY table_name`, [schema])
  const counts = new Map()
  for (const { table_name: tableName } of tables) {
    const [[{ count }]] = await connection.query(`SELECT COUNT(*) AS count FROM ${quoteIdentifier(schema)}.${quoteIdentifier(tableName)}`)
    counts.set(tableName, String(count))
  }
  return counts
}

async function primaryKeyDigests(connection, schema, tableNames) {
  const digests = new Map()
  for (const tableName of tableNames) {
    const [columns] = await connection.execute(`SELECT column_name FROM information_schema.key_column_usage
      WHERE table_schema=? AND table_name=? AND constraint_name='PRIMARY' ORDER BY ordinal_position`, [schema, tableName])
    if (!columns.length) throw new Error(`Preflight stopped: ${tableName} has no primary key.`)
    const names = columns.map(({ column_name: columnName }) => quoteIdentifier(columnName))
    const [rows] = await connection.query(`SELECT ${names.join(',')} FROM ${quoteIdentifier(schema)}.${quoteIdentifier(tableName)} ORDER BY ${names.join(',')}`)
    const digest = createHash('sha256')
    for (const row of rows) digest.update(JSON.stringify(Object.values(row)) + '\n')
    digests.set(tableName, digest.digest('hex'))
  }
  return digests
}

async function originalColumnDataDigests(connection, schema, referenceSchema, tableNames) {
  const digests = new Map()
  for (const tableName of tableNames) {
    const [columns] = await connection.execute(`SELECT column_name FROM information_schema.columns
      WHERE table_schema=? AND table_name=? ORDER BY ordinal_position`, [referenceSchema, tableName])
    const [primary] = await connection.execute(`SELECT column_name FROM information_schema.key_column_usage
      WHERE table_schema=? AND table_name=? AND constraint_name='PRIMARY' ORDER BY ordinal_position`, [referenceSchema, tableName])
    if (!columns.length || !primary.length) throw new Error(`Data comparison stopped: ${tableName} lacks reference columns or a primary key.`)
    const projection = columns.map(({ column_name: name }) => quoteIdentifier(name)).join(',')
    const order = primary.map(({ column_name: name }) => quoteIdentifier(name)).join(',')
    const [rows] = await connection.query(`SELECT ${projection} FROM ${quoteIdentifier(schema)}.${quoteIdentifier(tableName)} ORDER BY ${order}`)
    const digest = createHash('sha256')
    for (const row of rows) digest.update(JSON.stringify(Object.values(row)) + '\n')
    digests.set(tableName, digest.digest('hex'))
  }
  return digests
}

async function metadata(connection, schema) {
  const queries = [
    [`SELECT table_name,engine,table_collation FROM information_schema.tables
      WHERE table_schema=? AND table_type='BASE TABLE' ORDER BY table_name`, [schema]],
    [`SELECT table_name,column_name,ordinal_position,column_type,is_nullable,column_default,extra,
      character_set_name,collation_name,column_key FROM information_schema.columns
      WHERE table_schema=? ORDER BY table_name,ordinal_position`, [schema]],
    [`SELECT table_name,index_name,non_unique,seq_in_index,column_name,collation,sub_part,index_type
      FROM information_schema.statistics WHERE table_schema=? ORDER BY table_name,index_name,seq_in_index`, [schema]],
    [`SELECT table_name,constraint_name,constraint_type FROM information_schema.table_constraints
      WHERE constraint_schema=? ORDER BY table_name,constraint_name`, [schema]],
    [`SELECT k.table_name,k.constraint_name,k.column_name,k.referenced_table_name,k.referenced_column_name,
      r.update_rule,r.delete_rule FROM information_schema.key_column_usage k
      JOIN information_schema.referential_constraints r ON r.constraint_schema=k.constraint_schema
        AND r.constraint_name=k.constraint_name WHERE k.constraint_schema=?
      ORDER BY k.table_name,k.constraint_name,k.ordinal_position`, [schema]]
  ]
  const results = []
  for (const [query, params] of queries) {
    const [rows] = await connection.execute(query, params)
    results.push(stableRows(rows))
  }
  return results
}

async function snapshot(connection, schema) {
  const [tableRows] = await connection.execute(`SELECT table_name FROM information_schema.tables
    WHERE table_schema=? AND table_type='BASE TABLE' ORDER BY table_name`, [schema])
  const names = tableRows.map(row => row.table_name)
  return {
    names,
    metadata: await metadata(connection, schema),
    counts: await tableCounts(connection, schema),
    primaryKeys: await primaryKeyDigests(connection, schema, names),
    originalColumnData: await originalColumnDataDigests(connection, schema, schema, names)
  }
}

function assertSameSnapshot(a, b, label) {
  if (JSON.stringify(a.names) !== JSON.stringify(b.names)) throw new Error(`${label}: table inventory differs from the restored reference.`)
  if (JSON.stringify(a.metadata) !== JSON.stringify(b.metadata)) throw new Error(`${label}: schema metadata differs from the restored reference.`)
  if (JSON.stringify([...a.counts]) !== JSON.stringify([...b.counts])) throw new Error(`${label}: one or more table row counts differ from the restored reference.`)
  if (JSON.stringify([...a.primaryKeys]) !== JSON.stringify([...b.primaryKeys])) throw new Error(`${label}: one or more primary-key sets differ from the restored reference.`)
  if (JSON.stringify([...a.originalColumnData]) !== JSON.stringify([...b.originalColumnData])) throw new Error(`${label}: one or more original column values differ from the restored reference.`)
}

async function assertPostMigration(connection, before) {
  const [columns] = await connection.execute(`SELECT table_name,column_name,column_type,is_nullable,column_default,
    character_set_name,collation_name,extra,column_key FROM information_schema.columns
    WHERE table_schema=? ORDER BY table_name,ordinal_position`, [target])
  const afterColumns = new Map(columns.map(row => [`${row.table_name}.${row.column_name}`, row]))
  const [baselineColumns] = await connection.execute(`SELECT table_name,column_name,column_type,is_nullable,column_default,
    character_set_name,collation_name,extra,column_key FROM information_schema.columns
    WHERE table_schema=? ORDER BY table_name,ordinal_position`, [baselineSchema])
  for (const prior of baselineColumns) {
    const current = afterColumns.get(`${prior.table_name}.${prior.column_name}`)
    if (!current) throw new Error(`Verification stopped: original column ${prior.table_name}.${prior.column_name} is missing.`)
    const expectedNullablePhone = prior.table_name === 'enquiries' && prior.column_name === 'phone'
    for (const key of ['column_type', 'column_default', 'character_set_name', 'collation_name', 'extra', 'column_key']) {
      if (expectedNullablePhone && key === 'column_default' && prior[key] === null && current[key] === 'NULL') continue
      if (current[key] !== prior[key]) throw new Error(`Verification stopped: original column definition changed at ${prior.table_name}.${prior.column_name}.`)
    }
    if (!expectedNullablePhone && current.is_nullable !== prior.is_nullable) {
      throw new Error(`Verification stopped: unexpected nullability change at ${prior.table_name}.${prior.column_name}.`)
    }
    if (expectedNullablePhone && (current.is_nullable !== 'YES' || current.column_type !== 'varchar(32)')) {
      throw new Error('Verification stopped: enquiries.phone does not match the reviewed nullable varchar(32) definition.')
    }
  }

  const [oldIndexes] = await connection.execute(`SELECT table_name,index_name,non_unique,seq_in_index,column_name,
    collation,sub_part,index_type FROM information_schema.statistics WHERE table_schema=?
    ORDER BY table_name,index_name,seq_in_index`, [baselineSchema])
  const [newIndexes] = await connection.execute(`SELECT table_name,index_name,non_unique,seq_in_index,column_name,
    collation,sub_part,index_type FROM information_schema.statistics WHERE table_schema=?`, [target])
  const indexSet = new Set(newIndexes.map(row => JSON.stringify(Object.values(row))))
  if (oldIndexes.some(row => !indexSet.has(JSON.stringify(Object.values(row))))) {
    throw new Error('Verification stopped: an original index or index column is missing or changed.')
  }

  const [oldConstraints] = await connection.execute(`SELECT table_name,constraint_name,constraint_type
    FROM information_schema.table_constraints WHERE constraint_schema=?`, [baselineSchema])
  const [newConstraints] = await connection.execute(`SELECT table_name,constraint_name,constraint_type
    FROM information_schema.table_constraints WHERE constraint_schema=?`, [target])
  const constraintSet = new Set(newConstraints.map(row => JSON.stringify(Object.values(row))))
  if (oldConstraints.some(row => !constraintSet.has(JSON.stringify(Object.values(row))))) {
    throw new Error('Verification stopped: an original constraint is missing or changed.')
  }

  const counts = await tableCounts(connection, target)
  for (const [name, count] of before.counts) {
    if (counts.get(name) !== count) throw new Error(`Verification stopped: original table ${name} row count changed.`)
  }
  const keys = await primaryKeyDigests(connection, target, before.names)
  for (const [name, digest] of before.primaryKeys) {
    if (keys.get(name) !== digest) throw new Error(`Verification stopped: original primary-key set changed in ${name}.`)
  }
  const data = await originalColumnDataDigests(connection, target, baselineSchema, before.names)
  for (const [name, digest] of before.originalColumnData) {
    if (data.get(name) !== digest) throw new Error(`Verification stopped: original column values changed in ${name}.`)
  }

  const requiredTables = ['users', 'schema_migrations', 'phase12_schema_reconciliations', 'product_packaging_sizes',
    'product_variants', 'product_documents', 'colour_palettes', 'palette_colours', 'colour_products',
    'offer_products', 'offer_brands', 'offer_categories', 'business_settings']
  for (const table of requiredTables) if (!counts.has(table)) throw new Error(`Verification stopped: required table ${table} is missing.`)
  const [[{ migrationRows }]] = await connection.query('SELECT COUNT(*) AS migrationRows FROM schema_migrations')
  if (Number(migrationRows) !== 0) throw new Error('Verification stopped: canonical migrations 001–006 were unexpectedly marked applied.')

  const [[{ sourceSizes }]] = await connection.query('SELECT COUNT(*) AS sourceSizes FROM product_sizes')
  const [[{ mappedSizes }]] = await connection.query('SELECT COUNT(*) AS mappedSizes FROM product_packaging_sizes')
  if (Number(mappedSizes) < Number(sourceSizes)) throw new Error('Verification stopped: one or more legacy product sizes were not mapped.')
  const [[{ sourceLinks }]] = await connection.query('SELECT COUNT(*) AS sourceLinks FROM colour_collection_items')
  const [[{ mappedLinks }]] = await connection.query('SELECT COUNT(*) AS mappedLinks FROM palette_colours')
  if (Number(mappedLinks) !== Number(sourceLinks)) throw new Error('Verification stopped: legacy collection-to-colour links were not fully mapped.')
  const [[{ adminRows }]] = await connection.query('SELECT COUNT(*) AS adminRows FROM admins')
  const [[{ userRows }]] = await connection.query(`SELECT COUNT(*) AS userRows FROM users u JOIN roles r ON r.id=u.role_id
    WHERE u.status='active' AND r.code='admin'`)
  if (Number(userRows) < Number(adminRows)) throw new Error('Verification stopped: an active legacy admin lacks a canonical admin projection.')
}

async function addRuntimeReadGrants(connection) {
  const tables = ['schema_migrations', 'phase12_schema_reconciliations', 'roles', 'users', 'product_packaging_sizes',
    'product_variants', 'product_documents', 'colour_palettes', 'palette_colours', 'colour_products',
    'offer_products', 'offer_brands', 'offer_categories', 'business_settings']
  for (const table of tables) {
    await connection.query(`GRANT SELECT ON ${quoteIdentifier(target)}.${quoteIdentifier(table)} TO '${liveUser}'@'${liveHost}'`)
  }
  const [privileges] = await connection.execute(`SELECT table_schema,table_name,privilege_type FROM information_schema.table_privileges
    WHERE grantee=?`, [`'${liveUser}'@'${liveHost}'`])
  const granted = new Set(privileges.map(row => `${row.table_schema}.${row.table_name}:${row.privilege_type}`))
  for (const table of tables) {
    if (!granted.has(`${target}.${table}:SELECT`)) throw new Error(`Verification stopped: gk_app lacks SELECT on ${table}.`)
  }
  const [global] = await connection.execute(`SELECT privilege_type FROM information_schema.user_privileges
    WHERE grantee=? AND privilege_type<>'USAGE'`, [`'${liveUser}'@'${liveHost}'`])
  if (global.length) throw new Error('Verification stopped: the runtime account has an unexpected global privilege.')
  const [schemaWide] = await connection.execute(`SELECT privilege_type FROM information_schema.schema_privileges
    WHERE grantee=? AND table_schema=?`, [`'${liveUser}'@'${liveHost}'`, target])
  if (schemaWide.length) throw new Error('Verification stopped: the runtime account has an unexpected schema-wide privilege.')
  return tables
}

async function assertMatchesTestedMetadata(connection) {
  const [liveMetadata, testedMetadata] = await Promise.all([
    metadata(connection, target),
    metadata(connection, testedSchema)
  ])
  if (JSON.stringify(liveMetadata) !== JSON.stringify(testedMetadata)) {
    throw new Error('Verification stopped: live migrated schema metadata differs from the isolated-tested schema.')
  }
}

async function verifyNoUnexpectedConnections(connection) {
  const [[{ connectionId }]] = await connection.query('SELECT CONNECTION_ID() AS connectionId')
  const [sessions] = await connection.execute(`SELECT user FROM information_schema.processlist
    WHERE db=? AND id<>? AND user NOT IN ('system user','event_scheduler')`, [target, connectionId])
  const unexpected = sessions.filter(session => session.user !== liveUser && session.user !== 'gk_traders_api')
  if (unexpected.length) throw new Error('Maintenance window check stopped: an unreviewed client database session is active.')
}

try {
  const [[identity]] = await admin.query('SELECT DATABASE() AS databaseName,VERSION() AS serverVersion,CURRENT_USER() AS actor')
  if (identity.databaseName !== target || !/10\.4\.32-MariaDB/i.test(identity.serverVersion)) {
    throw new Error('Live reconciliation stopped: target schema or MariaDB server differs from the reviewed environment.')
  }

  const tested = await mysql.createConnection(options(testedSchema))
  try {
    const [[record]] = await tested.execute(`SELECT checksum FROM phase12_schema_reconciliations WHERE version_name=?`, [migration])
    if (record?.checksum !== checksum) throw new Error('Live reconciliation stopped: the isolated tested schema does not record this exact checksum.')
  } finally {
    await tested.end()
  }

  const baseline = await snapshot(admin, baselineSchema)
  const [tables] = await admin.execute(`SELECT table_name FROM information_schema.tables
    WHERE table_schema=? AND table_type='BASE TABLE' ORDER BY table_name`, [target])
  const hasCanonicalTracker = tables.some(row => row.table_name === 'schema_migrations')
  const hasReconciliationTracker = tables.some(row => row.table_name === 'phase12_schema_reconciliations')
  const baselineTables = new Set(baseline.names)
  const isLegacySchema = tables.length === baseline.names.length && tables.every(row => baselineTables.has(row.table_name))
  if (baseline.names.length !== 23) throw new Error('Live reconciliation stopped: expected exactly 23 audited legacy tables.')

  let resumeVerification = false
  if (hasCanonicalTracker || hasReconciliationTracker) {
    if (!hasCanonicalTracker || !hasReconciliationTracker) {
      throw new Error('Live reconciliation stopped: only one migration tracker exists; inspect the partial schema before recovery.')
    }
    const [existing] = await admin.execute(`SELECT checksum FROM phase12_schema_reconciliations WHERE version_name=?`, [migration]).catch(() => [[]])
    if (existing?.[0]?.checksum === checksum) {
      await assertPostMigration(admin, baseline)
      await assertMatchesTestedMetadata(admin)
      console.log(JSON.stringify({ target, status: 'already reconciled', checksum, sqlExecuted: false }))
      process.exitCode = 0
      throw Object.assign(new Error('RECONCILIATION_ALREADY_APPLIED'), { code: 'RECONCILIATION_ALREADY_APPLIED' })
    }
    const [[{ migrationRows }]] = await admin.query('SELECT COUNT(*) AS migrationRows FROM schema_migrations')
    const [[{ reconciliationRows }]] = await admin.query('SELECT COUNT(*) AS reconciliationRows FROM phase12_schema_reconciliations')
    if (Number(migrationRows) || Number(reconciliationRows)) {
      throw new Error('Live reconciliation stopped: tracker rows exist without the approved Migration 007 marker.')
    }
    await assertPostMigration(admin, baseline)
    await assertMatchesTestedMetadata(admin)
    resumeVerification = true
  } else if (isLegacySchema) {
    const before = await snapshot(admin, target)
    assertSameSnapshot(before, baseline, 'Live preflight')
  } else {
    throw new Error('Live reconciliation stopped: partial schema has no complete, verified Migration 007 structure.')
  }

  const statements = normalizedSql.replace(/^\s*--.*$/gm, '').split(/;[ \t]*(?:\n|$)/).map(value => value.trim()).filter(Boolean)
  if (dryRun) {
    console.log(JSON.stringify({ target, status: 'preflight passed', checksum, backupBytes: backupInfo.size,
      legacyTables: baseline.names.length, migrationStatements: statements.length, destructiveOperations: 0,
      liveVsRestoredSchemaDifferences: isLegacySchema ? 0 : null,
      liveVsRestoredRowCountDifferences: isLegacySchema ? 0 : null,
      resumedVerification: resumeVerification, sqlExecuted: false }))
  } else {
    await verifyNoUnexpectedConnections(admin)
    const [[{ currentReadOnly }]] = await admin.query('SELECT @@GLOBAL.read_only AS currentReadOnly')
    if (Number(currentReadOnly) !== 0) throw new Error('Live reconciliation stopped: MariaDB is already in read-only mode.')
    await admin.query('SET GLOBAL read_only=ON')
    readonlyEnabled = true
    const [[{ enabledReadOnly }]] = await admin.query('SELECT @@GLOBAL.read_only AS enabledReadOnly')
    if (Number(enabledReadOnly) !== 1) throw new Error('Live reconciliation stopped: could not prevent concurrent writes.')

    let statementIndex = 0
    for (const statement of resumeVerification ? [] : statements) {
      statementIndex += 1
      const constraint = /^ALTER TABLE\s+`?(\w+)`?\s+ADD CONSTRAINT\s+IF NOT EXISTS\s+`?(\w+)`?/i.exec(statement)
      try {
        if (constraint) {
          const [[{ present }]] = await admin.execute(`SELECT COUNT(*) AS present FROM information_schema.table_constraints
            WHERE constraint_schema=? AND table_name=? AND constraint_name=?`, [target, constraint[1], constraint[2]])
          if (!Number(present)) await admin.query(statement.replace(/ADD CONSTRAINT\s+IF NOT EXISTS/i, 'ADD CONSTRAINT'))
        } else await admin.query(statement)
      } catch (error) {
        throw new Error(`Migration stopped at statement ${statementIndex}/${statements.length} (${error.code || error.name}); inspect committed DDL before recovery.`, { cause: error })
      }
    }

    await assertPostMigration(admin, baseline)
    await assertMatchesTestedMetadata(admin)
    const runtimeGrants = await addRuntimeReadGrants(admin)
    await admin.execute(`INSERT INTO phase12_schema_reconciliations (version_name,checksum,source_profile)
      VALUES (?,?,?)`, [migration, checksum, 'audited-xampp-23-table'])
    const [[{ recordedChecksum }]] = await admin.execute(`SELECT checksum AS recordedChecksum
      FROM phase12_schema_reconciliations WHERE version_name=?`, [migration])
    if (recordedChecksum !== checksum) throw new Error('Post-apply verification stopped: reconciliation checksum mismatch.')
    await assertPostMigration(admin, baseline)
    await assertMatchesTestedMetadata(admin)

    console.log(JSON.stringify({ target, status: resumeVerification ? 'migration verified and tracking resumed' : 'migration applied and verified', checksum,
      originalTablesPreserved: baseline.names.length, originalRowCountsPreserved: true,
      originalPrimaryKeySetsPreserved: true, originalColumnDataPreserved: true, originalIndexesAndConstraintsPreserved: true,
      canonicalMigrationRows: 0, reconciliationMarker: recordedChecksum,
      runtimeReadGrantsAdded: runtimeGrants, concurrentWritesBlocked: true }))
  }
} catch (error) {
  if (error.code === 'RECONCILIATION_ALREADY_APPLIED') {
    process.exitCode = 0
  } else {
    console.error(error.message || 'Live reconciliation failed; credential and SQL details withheld.')
    process.exitCode = 1
  }
} finally {
  if (readonlyEnabled) await admin.query('SET GLOBAL read_only=OFF').catch(() => {})
  await admin.end().catch(() => {})
}
