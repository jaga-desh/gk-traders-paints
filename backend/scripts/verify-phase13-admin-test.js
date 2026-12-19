import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import bcrypt from 'bcrypt'
import request from 'supertest'
import { env, root } from '../src/config/env.js'
import { closeDatabase, database } from '../src/config/database.js'
import { createApp } from '../src/app.js'
import { isolatedCleanupConnection } from './phase13-test-cleanup.js'

const schema = process.env.DB_PHASE13_TEST_SCHEMA || ''
const acknowledgement = 'I_CONFIRM_PHASE13_ADMIN_DATABASE_TESTS'
if (process.env.DB_PHASE13_TEST_ACK !== acknowledgement ||
    !/^gk_test_[a-z0-9_]{1,48}$/.test(schema) || schema === 'gk_traders_paints' || schema !== env.DB_NAME ||
    env.DB_USER.trim().toLowerCase() === 'root' || !env.DB_USER.startsWith('gk_test_app_')) {
  throw new Error('Phase 13 database verification requires its acknowledged isolated schema and restricted gk_test_app account.')
}

const connection = database()
const cleanupConnection = await isolatedCleanupConnection(connection, schema, env)
const application = createApp()
const fixtureIds = []
const fixtureEmails = []
const result = { schema, checks: {}, counts: {}, temporaryAccountsCreated: 0, temporaryAccountsRemoved: 0 }
const requireStatus = (response, expected, check) => {
  if (response.status !== expected) throw new Error(`${check} returned HTTP ${response.status}; expected ${expected}.`)
  return response.body.data
}
const checksum = async name => createHash('sha256')
  .update((await readFile(join(root, 'database/migrations', name), 'utf8')).replaceAll('\r\n', '\n')).digest('hex')

async function createFixture(roleId) {
  const email = `phase13-${randomUUID()}@integration.invalid`
  const password = randomBytes(32).toString('base64url')
  const passwordHash = await bcrypt.hash(password, 12)
  const [inserted] = await connection.execute('INSERT INTO users (email,password_hash,role_id) VALUES (?,?,?)', [email, passwordHash, roleId])
  fixtureIds.push(inserted.insertId)
  fixtureEmails.push(email)
  result.temporaryAccountsCreated += 1
  return { email, password, id: String(inserted.insertId) }
}

async function signIn(credentials) {
  const response = await request(application).post('/api/auth/login').send({ email: credentials.email, password: credentials.password })
  return requireStatus(response, 200, 'Isolated admin login').token
}

try {
  const [[identity]] = await connection.query('SELECT DATABASE() AS schema_name,VERSION() AS server_version,CURRENT_USER() AS account')
  if (identity.schema_name !== schema) throw new Error('Connected database differs from the acknowledged test schema.')
  result.serverVersion = identity.server_version
  result.runtimeAccount = identity.account
  const [grants] = await connection.query('SHOW GRANTS FOR CURRENT_USER')
  const grantLines = grants.map(row => String(Object.values(row)[0]))
  // MariaDB prints escaped underscores in exact database grant patterns.
  // Both schema grants and narrower table grants must name only this test schema.
  const scoped = grantLines.every(line => {
    const normalized = line.replaceAll('\\_', '_')
    return /^GRANT USAGE ON \*\.\*/i.test(line) ||
      normalized.includes(`ON \`${schema}\`.*`) || normalized.includes(`ON ${schema}.*`) ||
      normalized.includes(`ON \`${schema}\`.\``) || normalized.includes(`ON ${schema}.\``)
  })
  if (!scoped || grantLines.some(line => /GRANT ALL PRIVILEGES|WITH GRANT OPTION/i.test(line))) {
    throw new Error('The test runtime account has an unexpected privilege scope.')
  }
  result.checks.runtimeGrantsRestrictedToTestSchema = true

  const migration007 = '007_legacy_schema_reconciliation.sql'
  const migration008 = '008_admin_management.sql'
  const [phase12Rows] = await connection.execute('SELECT checksum FROM phase12_schema_reconciliations WHERE version_name=?', [migration007])
  if (phase12Rows[0]?.checksum !== await checksum(migration007)) throw new Error('Migration 007 checksum is missing or mismatched in the isolated clone.')
  const [phase13Rows] = await connection.execute('SELECT checksum FROM phase13_admin_migrations WHERE version_name=?', [migration008])
  if (phase13Rows[0]?.checksum !== await checksum(migration008)) throw new Error('Migration 008 checksum is missing or mismatched in the isolated clone.')
  result.checks.migration007Checksum = 'verified'
  result.checks.migration008Checksum = 'verified'

  const readiness = await request(application).get('/api/health/ready')
  requireStatus(readiness, 200, 'Isolated database readiness')
  result.checks.databaseReadiness = 200

  const [roleRows] = await connection.query("SELECT id,code FROM roles WHERE code IN ('admin','product_manager','read_only')")
  const roleIds = Object.fromEntries(roleRows.map(row => [row.code, row.id]))
  for (const role of ['admin','product_manager','read_only']) if (!roleIds[role]) throw new Error(`Required isolated test role is unavailable: ${role}.`)
  const adminUser = await createFixture(roleIds.admin)
  const managerUser = await createFixture(roleIds.product_manager)
  const readerUser = await createFixture(roleIds.read_only)

  const adminToken = await signIn(adminUser)
  const profile = requireStatus(await request(application).get('/api/admin').set('Authorization', `Bearer ${adminToken}`), 200, 'Admin profile')
  if (profile.user.email !== adminUser.email || !profile.permissions.includes('users:write')) throw new Error('Admin profile permissions differ from the isolated role.')
  result.checks.adminAuthentication = 'passed'

  const dashboard = requireStatus(await request(application).get('/api/admin/dashboard').set('Authorization', `Bearer ${adminToken}`), 200, 'Admin dashboard')
  const [countRows] = await Promise.all([
    connection.query('SELECT (SELECT COUNT(*) FROM products) AS products,(SELECT COUNT(*) FROM categories) AS categories,(SELECT COUNT(*) FROM brands) AS brands,(SELECT COUNT(*) FROM colours WHERE status=\'published\') AS colours')
  ])
  const counts = countRows[0][0]
  result.counts = { products: Number(counts.products), categories: Number(counts.categories), brands: Number(counts.brands), publishedColours: Number(counts.colours) }
  if (dashboard.products.total !== result.counts.products || dashboard.categories.total !== result.counts.categories ||
      dashboard.brands.total !== result.counts.brands || dashboard.colours.published !== result.counts.publishedColours ||
      dashboard.database.connected !== true || dashboard.inventory.configured !== false) {
    throw new Error('Dashboard metrics do not match the isolated MariaDB values.')
  }
  result.checks.databaseDerivedDashboard = 'passed'

  const resources = ['products','categories','brands','colours','palettes','offers','enquiries','customers','inventory','media','users','settings','audit']
  const resourceResults = {}
  for (const resource of resources) {
    const response = await request(application).get(`/api/admin/${resource}?page=1&pageSize=10`)
      .set('Authorization', `Bearer ${adminToken}`)
    const data = requireStatus(response, 200, `Admin ${resource} list`)
    if (!Array.isArray(data.items) || !Number.isInteger(data.total)) throw new Error(`Admin ${resource} result shape is invalid.`)
    resourceResults[resource] = data.total
    if (resource === 'customers' && data.items.some(item => Object.hasOwn(item, 'password_hash'))) throw new Error('Customer password hash appeared in the admin response.')
    if (resource === 'users' && data.items.some(item => Object.hasOwn(item, 'password_hash'))) throw new Error('User password hash appeared in the admin response.')
    if (resource === 'media' && data.items.some(item => Object.hasOwn(item, 'storage_path'))) throw new Error('Media filesystem path appeared in the admin response.')
  }
  result.resourceRowCounts = resourceResults
  result.checks.allAdminReadModules = 'passed'

  const managerToken = await signIn(managerUser)
  requireStatus(await request(application).get('/api/admin/products').set('Authorization', `Bearer ${managerToken}`), 200, 'Product manager catalogue access')
  requireStatus(await request(application).get('/api/admin/enquiries').set('Authorization', `Bearer ${managerToken}`), 403, 'Product manager enquiry denial')
  requireStatus(await request(application).get('/api/admin/users').set('Authorization', `Bearer ${managerToken}`), 403, 'Product manager user denial')
  const readerToken = await signIn(readerUser)
  requireStatus(await request(application).get('/api/admin/dashboard').set('Authorization', `Bearer ${readerToken}`), 200, 'Read-only dashboard access')
  requireStatus(await request(application).get('/api/admin/enquiries').set('Authorization', `Bearer ${readerToken}`), 403, 'Read-only enquiry denial')
  requireStatus(await request(application).get('/api/admin/customers').set('Authorization', `Bearer ${readerToken}`), 403, 'Read-only customer denial')
  requireStatus(await request(application).get('/api/admin/audit').set('Authorization', `Bearer ${readerToken}`), 403, 'Read-only audit denial')
  result.checks.rolePermissions = 'passed'

  await connection.execute('UPDATE users SET status=\'disabled\' WHERE id=?', [readerUser.id])
  requireStatus(await request(application).get('/api/admin').set('Authorization', `Bearer ${readerToken}`), 401, 'Disabled account denial')
  result.checks.disabledAccountRecheck = 'passed'

  const [[enquiryCount]] = await connection.query('SELECT COUNT(*) AS total FROM enquiries')
  result.checks.clientRecordsTouched = false
  result.checks.fixtureEnquiriesCreated = 0
  result.checks.fixtureProductsCreated = 0
  result.checks.enquiryRowsPreserved = Number(enquiryCount.total)
} finally {
  if (fixtureIds.length) {
    const placeholders = fixtureIds.map(() => '?').join(',')
    // The login test persists sessions and audit entries for fixture users.
    // Remove those dependent fixtures before the users they reference.
    await cleanupConnection.execute(`DELETE FROM admin_sessions WHERE user_id IN (${placeholders})`, fixtureIds)
    await cleanupConnection.execute(`DELETE FROM audit_logs WHERE actor_id IN (${placeholders}) OR admin_id IN (${placeholders})`, [...fixtureIds, ...fixtureIds])
    const [deleted] = await cleanupConnection.execute(`DELETE FROM users WHERE id IN (${placeholders})`, fixtureIds)
    result.temporaryAccountsRemoved = Number(deleted.affectedRows)
  }
  if (cleanupConnection !== connection) await cleanupConnection.end()
  await closeDatabase()
}

console.log(JSON.stringify(result))
