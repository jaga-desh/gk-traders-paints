import mysql from 'mysql2/promise'

// Fixture cleanup can use a separate identity only on this exact disposable clone.
export async function isolatedCleanupConnection(runtimeConnection, schema, env) {
  const password = process.env.DB_PHASE13_CLEANUP_PASSWORD
  if (!password) return runtimeConnection
  if (schema !== 'gk_test_phase13i_20261219' || env.DB_NAME !== schema ||
      env.DB_HOST !== '127.0.0.1' || env.DB_PORT !== 43320 ||
      env.DB_USER !== 'gk_test_app_phase13i') {
    throw new Error('Fixture cleanup requires the acknowledged Phase 13I disposable clone.')
  }
  const connection = await mysql.createConnection({
    host: env.DB_HOST, port: env.DB_PORT, database: schema,
    user: 'root', password, connectTimeout: 5000
  })
  const [[identity]] = await connection.query(
    'SELECT DATABASE() AS db, CURRENT_USER() AS account, @@datadir AS data_dir, @@port AS port, @@bind_address AS bind_address'
  )
  if (identity.db !== schema || identity.account !== 'root@localhost' || Number(identity.port) !== 43320 ||
      identity.bind_address !== '127.0.0.1' ||
      String(identity.data_dir).replaceAll('\\', '/') !==
      'D:/MariaDB_Backup_2026_12_19/phase13i-20261219-012000/clone/data/') {
    await connection.end()
    throw new Error('Fixture cleanup connection is outside the disposable clone.')
  }
  return connection
}
