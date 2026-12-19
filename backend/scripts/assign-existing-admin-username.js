import { createInterface } from 'node:readline/promises'
import { database, closeDatabase } from '../src/config/database.js'
import { env } from '../src/config/env.js'
import { audit } from '../src/models/admin-store.js'

const expectedDatabase = 'gk_traders_paints'
const username = 'gk_admin'

async function prompt(label) {
  const input = createInterface({ input: process.stdin, output: process.stdout, terminal: true, historySize: 0 })
  try { return await input.question(label) } finally { input.close() }
}

let connection
let lockAcquired = false
let inTransaction = false
try {
  if (env.NODE_ENV === 'production') throw new Error('This local transition CLI refuses NODE_ENV=production.')
  if (!process.stdin.isTTY) throw new Error('Run this command in an interactive local terminal.')
  if (env.DB_NAME !== expectedDatabase || !['127.0.0.1', 'localhost'].includes(env.DB_HOST) || Number(env.DB_PORT) !== 3306) {
    throw new Error('Target guard failed. Expected the original loopback database on port 3306.')
  }

  const db = database()
  const [[identity]] = await db.query('SELECT DATABASE() AS schema_name, CURRENT_USER() AS account, @@port AS port, @@bind_address AS bind_address')
  if (identity.schema_name !== expectedDatabase || Number(identity.port) !== 3306 ||
      !['127.0.0.1', '::1', 'localhost'].includes(identity.bind_address) || !identity.account.startsWith('gk_')) {
    throw new Error('Connected database identity or loopback binding did not match the approved target.')
  }

  const [admins] = await db.execute(`SELECT u.id, u.username, u.status, r.code AS role
    FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id`)
  if (admins.length !== 1 || admins[0].status !== 'active' || admins[0].username !== null) {
    throw new Error('Expected exactly one active admin with no username. No changes were made.')
  }
  const [duplicates] = await db.execute('SELECT id FROM users WHERE username=?', [username])
  if (duplicates.length) throw new Error('The approved username is already assigned. No changes were made.')

  process.stdout.write(`Target: ${identity.schema_name} on loopback port ${identity.port}\n`)
  process.stdout.write(`Account: ${identity.account}\nExisting active admin account ID: ${admins[0].id}\nUsername to assign: ${username}\n`)
  const confirmation = await prompt(`Type ASSIGN EXISTING ADMIN ${admins[0].id} TO ${username}: `)
  if (confirmation !== `ASSIGN EXISTING ADMIN ${admins[0].id} TO ${username}`) {
    throw new Error('Explicit confirmation did not match. No changes were made.')
  }

  connection = await db.getConnection()
  const [locks] = await connection.execute("SELECT GET_LOCK('gk:existing-admin-username-assignment',10) AS acquired")
  if (Number(locks[0]?.acquired) !== 1) throw new Error('Another admin username assignment is in progress.')
  lockAcquired = true
  await connection.beginTransaction()
  inTransaction = true

  const [lockedAdmins] = await connection.execute(`SELECT u.id, u.username, u.status, r.code AS role
    FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id FOR UPDATE`)
  if (lockedAdmins.length !== 1 || String(lockedAdmins[0].id) !== String(admins[0].id) ||
      lockedAdmins[0].status !== 'active' || lockedAdmins[0].username !== null) {
    throw new Error('Admin account changed after inspection. No update was made.')
  }
  const [nameConflict] = await connection.execute('SELECT id FROM users WHERE username=? FOR UPDATE', [username])
  if (nameConflict.length) throw new Error('The approved username became unavailable. No update was made.')
  const [updated] = await connection.execute('UPDATE users SET username=? WHERE id=? AND username IS NULL', [username, admins[0].id])
  if (updated.affectedRows !== 1) throw new Error('Admin username update did not affect exactly one account.')
  await audit(connection, null, 'admin_username_assigned', 'users', admins[0].id,
    { username, method: 'operator_confirmed_local_cli' })
  await connection.commit()
  inTransaction = false
  process.stdout.write(`Username assigned to existing admin account ID ${admins[0].id}. Password hash and role were not changed.\n`)
} catch (error) {
  if (inTransaction && connection) {
    try { await connection.rollback() } catch { /* Keep the original failure. */ }
  }
  process.stderr.write(`Admin username assignment stopped. ${error.code || error.message}\n`)
  process.exitCode = 1
} finally {
  if (connection && lockAcquired) {
    try { await connection.execute("SELECT RELEASE_LOCK('gk:existing-admin-username-assignment')") } catch { /* Closing releases the lock. */ }
  }
  if (connection) connection.release()
  await closeDatabase()
}
