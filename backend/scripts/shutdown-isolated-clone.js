import path from 'node:path'
import { pathToFileURL } from 'node:url'
import mysql from 'mysql2/promise'

async function main() {
  const password = process.env.GK_LOCAL_ADMIN_SECRET
  if (!password) throw new Error('Clone administrator credential is required through the private local launcher.')
  const db = await mysql.createConnection({ host: '127.0.0.1', port: 43322, database: 'gk_traders_paints', user: 'root', password, connectTimeout: 5000 })
  try {
    const [[identity]] = await db.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir')
    if (identity.schemaName !== 'gk_traders_paints' || identity.account !== 'root@localhost' || Number(identity.port) !== 43322 || identity.bindAddress !== '127.0.0.1' ||
        String(identity.dataDir).replaceAll('\\', '/').toLowerCase() !== 'd:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/') throw new Error('Shutdown target identity mismatch; no shutdown sent.')
    try { await db.query('SHUTDOWN') }
    catch (error) {
      if (!['PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'ECONNREFUSED'].includes(error.code)) throw error
    }
  } finally { await db.end().catch(() => {}) }
  console.log(JSON.stringify({ clone: '127.0.0.1:43322', gracefulShutdownRequested: true, passwordEmitted: false }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1 })
}
