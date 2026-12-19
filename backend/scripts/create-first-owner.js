import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { database, closeDatabase } from '../src/config/database.js'
import { env, tidb } from '../src/config/env.js'
import { requireAdminSchema } from '../src/models/admin-store.js'
import { createFirstOwner } from '../src/services/administrators.js'
import { username } from '../src/validators/credentials.js'

async function prompt(label) {
  const input = createInterface({ input: process.stdin, output: process.stdout, terminal: true, historySize: 0 })
  try { return await input.question(label) } finally { input.close() }
}

async function promptSecret(label) {
  if (!process.stdin.isTTY) throw new Error('Use an interactive terminal for private password entry.')
  const muted = new Writable({ write(_chunk, _encoding, done) { done() } })
  const input = createInterface({ input: process.stdin, output: muted, terminal: true, historySize: 0 })
  try {
    process.stdout.write(label)
    return await input.question('')
  } finally { input.close() }
}

try {
  if (env.NODE_ENV === 'production') throw new Error('First-owner setup CLI refuses NODE_ENV=production.')
  const cloud = process.argv[2] === '--tidb'
  if (cloud !== tidb || (cloud && (env.DB_TLS !== 'true' || !env.DB_USER.endsWith('.gk_app') ||
      env.DB_PORT !== 4000 || env.DB_NAME !== 'gk_traders_paints'))) throw new Error('Unexpected owner target.')
  if (!process.stdin.isTTY) throw new Error('Run this command in an interactive local terminal.')
  const db = database()
  const [[identity]] = await db.query('SELECT DATABASE() AS schema_name, CURRENT_USER() AS account')
  if (identity.schema_name !== env.DB_NAME || !identity.account.startsWith(env.DB_USER + '@') ||
      (!cloud && !identity.account.startsWith('gk_'))) {
    throw new Error('Database identity guard failed. No account was created.')
  }
  if (cloud) {
    await requireAdminSchema()
    const [[row]] = await db.query("SELECT VERSION() ver, (SELECT COUNT(*) FROM schema_migrations WHERE version_name='009_username_authentication.sql') provisionable")
    if (!row.ver.includes('TiDB') || Number(row.provisionable)!==1) throw new Error('Cloud schema check failed.')
    process.stdout.write('Target database: TiDB Cloud / gk_traders_paints (restricted gk_app)\n')
  } else process.stdout.write(`Target database: ${identity.schema_name}\nRuntime account: ${identity.account}\n`)
  const displayName = (await prompt('Confirmed owner display name: ')).trim()
  const normalizedUsername = (await prompt('Confirmed owner username: ')).trim().toLowerCase()
  const email = (await prompt('Optional contact email (press Enter to skip): ')).trim().toLowerCase() || null
  const parsedUsername = username.safeParse(normalizedUsername)
  if (!displayName || displayName.length > 120 || !parsedUsername.success ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new Error('Enter a display name, valid username, and valid optional email.')
  }
  if (cloud && (displayName !== 'GK' || parsedUsername.data !== 'gk_owner')) throw new Error('Cloud owner identity does not match.')
  const phrase = (cloud ? 'TIDB ' : '') + 'CREATE FIRST OWNER ' + parsedUsername.data
  const confirmation = await prompt(`Type ${phrase} to continue: `)
  if (confirmation !== phrase) throw new Error('Explicit owner provisioning confirmation did not match.')
  const password = await promptSecret('New owner password (hidden, minimum 14 characters, maximum 72 bytes): ')
  const repeated = await promptSecret('Confirm owner password (hidden): ')
  if (password !== repeated) throw new Error('Password confirmation did not match.')
  if (password.length < 14 || Buffer.byteLength(password) > 72 || !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new Error('Password must be 14–72 bytes and include lowercase, uppercase, numeric, and symbol characters.')
  }
  const result = await createFirstOwner(db, { username: parsedUsername.data, email, displayName, password })
  process.stdout.write(`First owner created: ${result.username} (${result.role}, ${result.status}). Sign in at ${cloud ? 'the deployed site on /admin/login' : 'http://localhost:5173/admin/login'}\n`)
} catch (error) {
  process.stderr.write(`First-owner provisioning stopped. ${error.code || error.message}\n`)
  process.exitCode = 1
} finally {
  await closeDatabase()
}
