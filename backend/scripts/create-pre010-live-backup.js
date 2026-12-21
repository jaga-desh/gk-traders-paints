import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { env } from '../src/config/env.js'

const targetRoot = 'D:/MariaDB_Backup_2026_12_20'
const schema = 'gk_traders_paints'
const expectedAccount = 'gk_app@127.0.0.1'
const timestamp = new Date().toISOString().replaceAll('-', '').replaceAll(':', '').replaceAll('.', '').replace('T', '-').replace('Z', '')
const target = `${targetRoot}/pre-migration010-live-${timestamp}`
const dumpPath = `${target}/gk_traders_paints.sql`
const metaPath = `${target}/verification.json`
const staging = await mkdtemp(path.join(tmpdir(), 'gk-pre010-backup-'))
const defaults = path.join(staging, 'client.cnf')

function sha256(data) {
  return createHash('sha256').update(data).digest('hex')
}

function secureDirectory(directory) {
  const operator = execFileSync('C:\\Windows\\System32\\whoami.exe', [], { encoding: 'utf8', windowsHide: true }).trim()
  execFileSync('C:\\Windows\\System32\\icacls.exe', [directory, '/inheritance:r'], { encoding: 'utf8', windowsHide: true, stdio: 'pipe' })
  execFileSync('C:\\Windows\\System32\\icacls.exe', [
    directory, '/grant:r', `${operator}:(OI)(CI)F`, 'NT AUTHORITY\\SYSTEM:(OI)(CI)F',
    'BUILTIN\\Administrators:(OI)(CI)F', '/T',
  ], { encoding: 'utf8', windowsHide: true, stdio: 'pipe' })
  const acl = execFileSync('C:\\Windows\\System32\\icacls.exe', [directory, '/T'], { encoding: 'utf8', windowsHide: true, stdio: 'pipe' })
  if (/Authenticated Users|BUILTIN\\Users/i.test(acl)) throw new Error('Protected data directory includes a broad local-reader group.')
}

async function inventory(connection) {
  const [tables] = await connection.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME", [schema])
  const rows = []
  for (const { TABLE_NAME } of tables) {
    const escaped = String(TABLE_NAME).replaceAll('`', '``')
    const [[count]] = await connection.query(`SELECT COUNT(*) total FROM \`${escaped}\``)
    rows.push({ table: TABLE_NAME, rows: Number(count.total) })
  }
  return rows
}

let connection
try {
  secureDirectory(staging)
  if (!env.DB_PASSWORD || env.DB_HOST !== '127.0.0.1' || env.DB_PORT !== 3306 || env.DB_NAME !== schema || env.DB_USER !== 'gk_app') {
    throw new Error('The configured restricted live runtime identity is not the expected local account.')
  }
  connection = await mysql.createConnection({ host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: schema, connectTimeout: 4000 })
  const [[identity]] = await connection.query('SELECT DATABASE() schemaName,VERSION() version,@@port port,@@bind_address bindAddress,@@datadir dataDir,CURRENT_USER() account')
  if (identity.schemaName !== schema || Number(identity.port) !== 3306 || identity.bindAddress !== '127.0.0.1' ||
      String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== 'c:/xampp/mysql/data/' || identity.account !== expectedAccount) {
    throw new Error('Live database identity guard failed.')
  }
  const [globalPrivileges] = await connection.query("SELECT PRIVILEGE_TYPE FROM information_schema.USER_PRIVILEGES WHERE PRIVILEGE_TYPE<>'USAGE'")
  if (globalPrivileges.length) throw new Error('Backup account has unexpected global privileges.')
  const before = await inventory(connection)
  const grantee = "'gk_app'@'127.0.0.1'"
  const [globalGrantRows] = await connection.execute('SELECT PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.USER_PRIVILEGES WHERE GRANTEE=? ORDER BY PRIVILEGE_TYPE', [grantee])
  const [schemaGrantRows] = await connection.execute('SELECT TABLE_SCHEMA,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.SCHEMA_PRIVILEGES WHERE GRANTEE=? ORDER BY TABLE_SCHEMA,PRIVILEGE_TYPE', [grantee])
  const [tableGrantRows] = await connection.execute('SELECT TABLE_SCHEMA,TABLE_NAME,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.TABLE_PRIVILEGES WHERE GRANTEE=? ORDER BY TABLE_SCHEMA,TABLE_NAME,PRIVILEGE_TYPE', [grantee])
  const [[marker]] = await connection.execute("SELECT COUNT(*) total FROM schema_migrations WHERE version_name='010_booking_loyalty_banners.sql'")
  if (Number(marker.total) !== 0) throw new Error('Migration 010 is already recorded; this pre-migration backup flow is not applicable.')

  const escapedPassword = env.DB_PASSWORD.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n').replaceAll('\r', '\\r')
  await writeFile(defaults, `[client]\nuser=${env.DB_USER}\npassword="${escapedPassword}"\nhost=127.0.0.1\nport=3306\nprotocol=tcp\n`, { flag: 'wx', mode: 0o600 })
  const temporaryDump = path.join(staging, 'gk_traders_paints.sql')
  const result = await new Promise((resolve, reject) => {
    const child = spawn('C:\\xampp\\mysql\\bin\\mysqldump.exe', [
      `--defaults-extra-file=${defaults}`, '--single-transaction', '--skip-lock-tables', '--quick', '--hex-blob',
      '--skip-triggers', '--skip-events', '--skip-routines', schema,
    ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    const file = []
    child.stdout.on('data', chunk => file.push(chunk))
    child.once('error', reject)
    child.once('close', code => code === 0 ? resolve(Buffer.concat(file)) : reject(new Error(`Logical dump failed with exit code ${code}; diagnostic suppressed.`)))
  })
  if (result.length < 1000) throw new Error('Logical export is unexpectedly small.')
  await writeFile(temporaryDump, result, { flag: 'wx' })
  const text = result.toString('utf8')
  const createdTables = [...text.matchAll(/^CREATE TABLE /gm)].length
  if (!/MariaDB dump/i.test(text.slice(0, 4000)) || createdTables !== before.length || !/^INSERT INTO /m.test(text) || !/Dump completed on/m.test(text)) {
    throw new Error('Logical dump completeness markers or table count failed.')
  }
  const after = await inventory(connection)
  if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('Live table row counts changed during backup verification; no backup was published.')
  const [[afterMarker]] = await connection.execute("SELECT COUNT(*) total FROM schema_migrations WHERE version_name='010_booking_loyalty_banners.sql'")
  if (Number(afterMarker.total) !== 0) throw new Error('Migration 010 state changed during backup verification.')
  await connection.end()
  connection = undefined

  await mkdir(target, { recursive: false })
  secureDirectory(target)
  await writeFile(dumpPath, result, { flag: 'wx' })
  const digest = sha256(result)
  const info = await stat(dumpPath)
  const verification = {
    result: 'passed', scope: 'single-transaction logical dump of gk_traders_paints only',
    source: { schema, port: Number(identity.port), bindAddress: identity.bindAddress, dataDirectory: identity.dataDir, version: identity.version, account: identity.account },
    migration010AbsentBeforeAndAfter: true, tables: before.length, createTableStatements: createdTables,
    tableInventory: before,
    accountInventoryScope: 'restricted runtime account only; privileged server-account inventory is not visible to this credential',
    runtimeAccountGrants: { global: globalGrantRows, schema: schemaGrantRows, tables: tableGrantRows },
    rowCountsMatchedAcrossCapture: true, bytes: info.size, sha256: digest,
    file: dumpPath, credentialsIncludedInVerification: false,
    restoreRehearsal: 'not performed by this backup command', capturedAt: new Date().toISOString(),
  }
  await writeFile(metaPath, JSON.stringify(verification, null, 2) + '\n', { flag: 'wx' })
  const reread = await readFile(dumpPath)
  if (sha256(reread) !== digest || reread.length !== info.size) throw new Error('Saved backup failed its read-back hash verification.')
  console.log(JSON.stringify(verification))
} finally {
  await connection?.end().catch(() => {})
  await rm(staging, { recursive: true, force: true })
}
