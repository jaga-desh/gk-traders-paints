import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import dotenv from 'dotenv'
import mysql from 'mysql2/promise'
import dns from 'node:dns'
import { freshDir, clonePort } from '../../backend/scripts/fresh-clone-files.js'
import { connectWithBoundedRetry } from '../../backend/scripts/recovery-connection-diagnostic-core.js'

const acknowledgement = 'I_CONFIRM_ISOLATED_TEST_DATABASE'
const root = process.cwd()
const projectEnv = dotenv.parse(readFileSync(resolve(root, '.env'), 'utf8'))
const clientDatabase = projectEnv.DB_NAME || 'gk_traders_paints'
if ((process.env.DB_INTEGRATION_ACK || projectEnv.DB_INTEGRATION_ACK) !== acknowledgement) {
  throw new Error(`Set DB_INTEGRATION_ACK=${acknowledgement} only after confirming this is an isolated test schema.`)
}
const configuredName = process.env.DB_INTEGRATION_NAME || projectEnv.DB_INTEGRATION_NAME || ''
const configuredUser = process.env.DB_INTEGRATION_USER || projectEnv.DB_INTEGRATION_USER || ''
const configuredPassword = process.env.DB_INTEGRATION_PASSWORD || projectEnv.DB_INTEGRATION_PASSWORD || ''
const tidbProfile = process.env.GK_TIDB_INTEGRATION_PROFILE === 'true'
if (!/^gk_test_[a-z0-9_]{1,48}$/.test(configuredName)) throw new Error('DB_INTEGRATION_NAME must begin with gk_test_.')
if (configuredName === clientDatabase) throw new Error('Integration schema must be distinct from the client database.')
if (!configuredUser || !configuredPassword || configuredUser.trim().toLowerCase() === 'root') {
  throw new Error('Use dedicated non-root integration credentials.')
}
process.env.DB_INTEGRATION_NAME = configuredName
process.env.DB_INTEGRATION_USER = configuredUser
process.env.DB_INTEGRATION_PASSWORD = configuredPassword
process.env.DB_INTEGRATION_CLIENT_NAME = clientDatabase
process.env.DB_HOST = process.env.DB_INTEGRATION_HOST || projectEnv.DB_INTEGRATION_HOST || '127.0.0.1'
process.env.DB_PORT = process.env.DB_INTEGRATION_PORT || projectEnv.DB_INTEGRATION_PORT || '3306'
process.env.DB_TLS = tidbProfile ? (process.env.DB_INTEGRATION_TLS || '') : (process.env.DB_INTEGRATION_TLS || projectEnv.DB_TLS || 'false')
process.env.DB_NAME = configuredName
process.env.DB_USER = configuredUser
process.env.DB_PASSWORD = configuredPassword
if (Number(process.env.DB_PORT) === clonePort) {
  const id = /^gk_test_submission_20261219_([0-9a-f]{10})$/.exec(configuredName)?.[1]
  if (!id || process.env.DB_HOST !== '127.0.0.1' || configuredUser !== 'gk_probe_' + id) throw new Error('Unapproved fresh test identity.')
  const db = await mysql.createConnection({ host:'127.0.0.1', port:clonePort, database:configuredName, user:configuredUser, password:configuredPassword })
  try {
    const [[row]] = await db.query('SELECT CURRENT_USER() account, DATABASE() db, @@datadir dir, @@port port, @@bind_address addr')
    if (row.account !== configuredUser+'@127.0.0.1' || row.db !== configuredName || Number(row.port) !== clonePort ||
      row.addr !== '127.0.0.1' || row.dir.replaceAll('\\','/').toLowerCase() !== (freshDir+'/probe-'+id+'/data/').toLowerCase()) {
      throw new Error('Fresh test server guard mismatch.')
    }
    process.env.GK_VERIFIED_PROBE = id
  } finally { await db.end() }
} else delete process.env.GK_VERIFIED_PROBE
if (tidbProfile) {
  if (!/^[a-z0-9.-]+\.tidbcloud\.com$/i.test(process.env.DB_HOST) || Number(process.env.DB_PORT)!==4000 ||
      configuredName!=='gk_test_tidb_20261220' || !configuredUser.endsWith('.gk_test_20261220') || process.env.DB_TLS!=='true') {
    throw new Error('TiDB integration is restricted to the configured TLS test schema and gk_test account.')
  }
  dns.setDefaultResultOrder('ipv4first')
  const connected=await connectWithBoundedRetry(options=>mysql.createConnection(options),{host:process.env.DB_HOST,port:4000,database:configuredName,user:configuredUser,password:configuredPassword,connectTimeout:20000,ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}})
  const connection=connected.connection
  try {
    const [[identity]]=await connection.query('SELECT DATABASE() db,CURRENT_USER() account,VERSION() version,@@tidb_enable_check_constraint checks_enabled,@@tidb_enable_foreign_key foreign_keys_enabled')
    if(identity.db!==configuredName||!String(identity.version).includes('TiDB')||!String(identity.account).startsWith(configuredUser+'@')||Number(identity.checks_enabled)!==1||Number(identity.foreign_keys_enabled)!==1||!connection.connection.stream.authorized) {
      throw new Error('Read-only TiDB integration preflight identity or TLS check failed.')
    }
    process.env.GK_VERIFIED_TIDB_TEST='true'
    process.env.GK_VERIFIED_TIDB_SCHEMA=configuredName
  } finally { await connection.end() }
} else {
  delete process.env.GK_VERIFIED_TIDB_TEST
  delete process.env.GK_VERIFIED_TIDB_SCHEMA
}
