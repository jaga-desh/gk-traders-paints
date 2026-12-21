import mysql from 'mysql2/promise'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const hosts = ['localhost', '127.0.0.1', '::1']
let stage = 'target-guard'

function safeError(error) {
  return { code: String(error?.code || 'unknown'), errno: Number(error?.errno || 0), ...(error?.safeDetails ? { details: error.safeDetails } : {}) }
}

async function requestGracefulShutdown(connection) {
  try {
    await connection.query('SHUTDOWN')
    return { request: 'accepted' }
  } catch (error) {
    // A successful MariaDB SHUTDOWN can close its client socket before mysql2 gets a response.
    return { request: 'connection-closed', code: String(error?.code || 'unknown') }
  }
}

async function main() {
  const mode = process.env.GK_CLONE_RECOVERY_MODE
  const port = Number(process.env.GK_CLONE_RECOVERY_PORT || 0)
  const expectedPort = mode === 'reset' || mode === 'verify' ? 43323 : 43322
  if (port !== expectedPort || !['reset', 'verify', 'verify-active'].includes(mode)) {
    throw new Error('Recovery target guard failed.')
  }
  const password = process.env.GK_CLONE_RECOVERY_SECRET
  const expectedDataDir = String(process.env.GK_CLONE_RECOVERY_DATA_DIR || '').replaceAll('\\', '/').toLowerCase().replace(/\/?$/, '/')
  if (!password) throw new Error('Private local recovery credential is missing.')

  const options = { host: '127.0.0.1', port, database: 'gk_traders_paints', user: 'root', connectTimeout: 5000, multipleStatements: false }
  if (mode !== 'reset') options.password = password
  const connection = await mysql.createConnection(options)
  try {
    stage = 'instance-identity'
    const [[identity]] = await connection.query('SELECT CURRENT_USER() account,@@port port,@@datadir dataDir,@@bind_address bindAddress,VERSION() version')
    const normalized = String(identity.dataDir).replaceAll('\\', '/').toLowerCase()
    if (Number(identity.port) !== port || identity.bindAddress !== '127.0.0.1' ||
        (mode !== 'reset' && identity.account !== 'root@localhost') ||
        !String(identity.version).startsWith('10.4.32-MariaDB') || (port === 43323 && normalized !== expectedDataDir)) {
      const error = new Error('Recovery server identity mismatch.')
      error.safeDetails = { account: identity.account, port: Number(identity.port), bindAddress: identity.bindAddress, dataDir: identity.dataDir, version: identity.version }
      throw error
    }

    stage = 'root-account-metadata'
    const [rootRows] = await connection.query("SELECT User,Host,plugin,Shutdown_priv,Super_priv,Grant_priv FROM mysql.user WHERE User='root' ORDER BY Host")
    if (rootRows.length !== 3 || rootRows.map(row => row.Host).sort().join('|') !== ['127.0.0.1', '::1', 'localhost'].join('|') ||
        rootRows.some(row => row.plugin !== 'mysql_native_password' || row.Shutdown_priv !== 'Y' || row.Super_priv !== 'Y' || row.Grant_priv !== 'Y')) {
      throw new Error('Existing root host or grant inventory differs from the reviewed clone snapshot.')
    }

    if (mode === 'reset') {
      stage = 'flush-grants'
      await connection.query('FLUSH PRIVILEGES')
      stage = 'update-root-passwords'
      for (const host of hosts) {
        const statement = `ALTER USER 'root'@${mysql.escape(host)} IDENTIFIED VIA mysql_native_password USING PASSWORD(${mysql.escape(password)})`
        await connection.query(statement)
      }
      stage = 'verify-root-metadata'
      const [after] = await connection.query("SELECT User,Host,plugin,Shutdown_priv,Super_priv,Grant_priv FROM mysql.user WHERE User='root' ORDER BY Host")
      if (JSON.stringify(after.map(row => [row.User, row.Host, row.plugin, row.Shutdown_priv, row.Super_priv, row.Grant_priv])) !==
          JSON.stringify(rootRows.map(row => [row.User, row.Host, row.plugin, row.Shutdown_priv, row.Super_priv, row.Grant_priv]))) {
        throw new Error('Root host or grant inventory changed during clone credential recovery.')
      }
      const shutdown = await requestGracefulShutdown(connection)
      console.log(JSON.stringify({ target: 'disposable clone diagnostic recovery copy', port, rootHosts: 3, plugin: 'mysql_native_password', hashesRead: false, grantsPreserved: true, shutdown, secretEmitted: false }))
      return
    }

    stage = 'verify-owner-and-migration-state'
    const [[owner]] = await connection.query("SELECT COUNT(*) total FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
    const [history] = await connection.query('SELECT version_name FROM schema_migrations ORDER BY version_name')
    const [featureTables] = await connection.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='gk_traders_paints' AND TABLE_NAME IN ('booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners')")
    const legacyNames = featureTables.map(row => row.TABLE_NAME).sort()
    const legacyCounts = []
    for (const name of legacyNames) {
      const [[row]] = await connection.query(`SELECT COUNT(*) total FROM \`${name}\``)
      legacyCounts.push({ table: name, rows: Number(row.total) })
    }
    if (Number(owner.total) !== 0 || history.length !== 1 || history[0].version_name !== '009_username_authentication.sql' ||
        JSON.stringify(legacyNames) !== JSON.stringify(['bookings', 'loyalty_transactions']) || legacyCounts.some(row => row.rows !== 0)) {
      const error = new Error('Recovered clone is not in the expected owner-free 009 baseline.')
      error.safeDetails = { ownerOrSuperAdminCount: Number(owner.total), migrationNames: history.map(row => row.version_name), legacyNameConflicts: legacyCounts }
      throw error
    }
    const [grants] = await connection.query("SHOW GRANTS FOR 'root'@'localhost'")
    if (!grants.some(row => Object.values(row).some(value => /ALL PRIVILEGES ON \*\.\*.*WITH GRANT OPTION/i.test(String(value))))) {
      throw new Error('Existing root grant was not preserved.')
    }
    let emptyRejected = false
    try {
      const empty = await mysql.createConnection({ host: '127.0.0.1', port, user: 'root', password: '', connectTimeout: 2500 })
      await empty.end()
    } catch (error) { emptyRejected = error.code === 'ER_ACCESS_DENIED_ERROR' }
    if (!emptyRejected) throw new Error('Passwordless root authentication was not rejected.')
    const shutdown = process.env.GK_CLONE_RECOVERY_SHUTDOWN === '1' ? await requestGracefulShutdown(connection) : { request: 'not-requested' }
    console.log(JSON.stringify({ target: mode === 'verify-active' ? 'approved clone' : 'diagnostic recovery copy', port, authenticatedAccount: 'root@localhost', emptyPasswordRejected: true, ownerOrSuperAdminCount: 0, migrationHistory: '009 verified', canonicalMigration010Tables: 0, emptyLegacyNameConflicts: legacyCounts, rootGrantsPreserved: true, shutdown, secretEmitted: false }))
  } finally {
    await connection.end().catch(() => {})
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => {
    process.stderr.write(`${JSON.stringify({ error: 'clone authentication recovery check failed', stage, ...safeError(error) })}\n`)
    process.exitCode = 1
  })
}
