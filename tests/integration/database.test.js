import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import bcrypt from 'bcrypt'
import request from 'supertest'
import { createApp } from '../../backend/src/app.js'
import { closeDatabase, database } from '../../backend/src/config/database.js'
import { env, root } from '../../backend/src/config/env.js'
import { createMemorySessions, databaseSessions } from '../../backend/src/services/session-store.js'
import { isolatedCleanupConnection } from '../../backend/scripts/phase13-test-cleanup.js'
import { store } from '../../backend/src/models/store.js'

const migrationDirectory = join(root, 'database/migrations')
const app = createApp(undefined, undefined, createMemorySessions())
let pool
let enquiryKey
let adminEmail
let staffEmail
let adminUsername
let staffUsername
let cleanup = null

beforeAll(async () => {
  if (env.DB_NAME !== process.env.DB_INTEGRATION_NAME || env.DB_NAME === process.env.DB_INTEGRATION_CLIENT_NAME) {
    throw new Error('Refusing integration tests outside the explicitly isolated schema.')
  }
  pool = database()
  await pool.query('SELECT 1')
  const identity = { DB_NAME: env.DB_NAME, DB_HOST: env.DB_HOST, DB_PORT: env.DB_PORT, DB_USER: env.DB_USER }
  cleanup = await isolatedCleanupConnection(pool, env.DB_NAME, identity)
})

afterAll(async () => {
  if (pool && enquiryKey) await cleanup.execute('DELETE FROM enquiries WHERE request_key=?', [enquiryKey])
  if (pool && adminEmail) await cleanup.execute('DELETE FROM users WHERE email=?', [adminEmail])
  if (pool && staffEmail) await cleanup.execute('DELETE FROM users WHERE email=?', [staffEmail])
  if (cleanup && cleanup !== pool) await cleanup.end()
  await closeDatabase()
})

describe('isolated MariaDB and API integration', () => {
  it('connects to the acknowledged test schema and verifies database readiness', async () => {
    const [[server]] = await pool.query('SELECT VERSION() AS version, DATABASE() AS database_name')
    expect(server.version).toMatch(/MariaDB|MySQL|TiDB/i)
    expect(server.database_name).toBe(process.env.DB_INTEGRATION_NAME)
    const [grantRows] = await pool.query('SHOW GRANTS')
    const grants = grantRows.map(row => Object.values(row)[0]).map(line => {
      const match = /^GRANT\s+(.+?)\s+ON\s+(.+?)\s+TO\s/i.exec(line)
      return match ? { privileges:match[1].toUpperCase(),scope:match[2].replaceAll('\\_','_').replaceAll('`','').replaceAll("'",'').toLowerCase() } : null
    }).filter(Boolean)
    expect(grants.some(grant => grant.scope.startsWith(`${server.database_name}.`))).toBe(true)
    expect(grants.some(grant => grant.scope==='*.*'&&grant.privileges!=='USAGE')).toBe(false)
    await request(app).get('/api/health/ready').expect(200)
  })

  it('has ordered migrations with checksums matching the reviewed local files', async () => {
    const files = (await readdir(migrationDirectory))
      // 007 and 008 are profile-specific approvals, not ordinary canonical setup migrations.
      .filter(name => /^\d{3}_[a-z_]+\.sql$/.test(name) &&
      !['007_legacy_schema_reconciliation.sql', '008_admin_management.sql', '010_booking_loyalty_banners.sql'].includes(name))
      .sort()
    const [history] = await pool.query('SELECT version_name, checksum FROM schema_migrations ORDER BY version_name')
    const freshProbe = process.env.DB_INTEGRATION_PORT === '43324' && !!process.env.GK_VERIFIED_PROBE
    if (process.env.GK_VERIFIED_TIDB_TEST==='true') {
      expect(process.env.GK_VERIFIED_TIDB_SCHEMA).toBe(process.env.DB_INTEGRATION_NAME)
      expect(history.map(row=>row.version_name)).toEqual(['009_username_authentication.sql','010_booking_loyalty_banners.sql'])
      for(const [table,name] of [['phase12_schema_reconciliations','007_legacy_schema_reconciliation.sql'],['phase13_admin_migrations','008_admin_management.sql']]){
        const [[marker]]=await pool.execute(`SELECT checksum FROM ${table} WHERE version_name=?`,[name])
        const sql=(await readFile(join(migrationDirectory,name),'utf8')).replaceAll('\r\n','\n')
        expect(marker?.checksum).toBe(createHash('sha256').update(sql).digest('hex'))
      }
      const [[ten]]=await pool.query("SELECT checksum FROM schema_migrations WHERE version_name='010_booking_loyalty_banners.sql'")
      const tidbSql=(await readFile(join(root,'database/tidb-migrations/010_booking_loyalty_banners.sql'),'utf8')).replaceAll('\r\n','\n')
      expect(ten?.checksum).toBe(createHash('sha256').update(tidbSql).digest('hex'))
    } else if (/^gk_test_submission_20261219(?:_r2|_[0-9a-f]{10})?$/.test(process.env.DB_INTEGRATION_NAME) && (process.env.DB_INTEGRATION_PORT === '43322' || freshProbe) && process.env.DB_INTEGRATION_HOST === '127.0.0.1') {
      // This restored clone has intentionally unknown pre-existing history. Rehearsal records only 009.
      expect(history.map(row => row.version_name)).toEqual(['009_username_authentication.sql'])
    } else {
      expect(history.map(row => row.version_name)).toEqual(files)
      expect(history.some(row => row.version_name === '007_legacy_schema_reconciliation.sql')).toBe(false)
      expect(history.some(row => row.version_name === '008_admin_management.sql')).toBe(false)
    }
    for (const row of history) {
      const directory=process.env.GK_VERIFIED_TIDB_TEST==='true'&&row.version_name==='010_booking_loyalty_banners.sql'
        ? join(root,'database/tidb-migrations') : migrationDirectory
      const sql = (await readFile(join(directory, row.version_name), 'utf8')).replaceAll('\r\n', '\n')
      expect(row.checksum).toBe(createHash('sha256').update(sql).digest('hex'))
    }
  })

  it('has the expected schema and reference categories/brands', async () => {
    const [[result]] = await pool.query('SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type=\'BASE TABLE\'')
    expect(Number(result.count)).toBeGreaterThan(20)
    const [categories] = await pool.query('SELECT slug FROM categories WHERE status=\'active\'')
    const [brands] = await pool.query('SELECT slug FROM brands WHERE status=\'active\'')
    const categorySlugs = new Set(categories.map(row => row.slug))
    const brandSlugs = new Set(brands.map(row => row.slug))
    expect(categorySlugs.size).toBe(categories.length)
    expect(brandSlugs.size).toBe(brands.length)
    expect(categorySlugs.size).toBeGreaterThan(0)
    expect(brandSlugs.size).toBeGreaterThan(0)
    const [[brandNames]] = await pool.query("SELECT GROUP_CONCAT(name ORDER BY name SEPARATOR '|') AS names FROM brands WHERE status='active'")
    expect(brandNames.names).toContain('Berger Paints')
    expect(brandNames.names).toContain('Indigo Paints')
  })

  it('serves live categories, brands, and database-backed catalogue/colour/offer counts', async () => {
    const categories = await request(app).get('/api/categories').expect(200)
    const [categoryRows] = await pool.query("SELECT slug FROM categories WHERE status='active' ORDER BY sort_order,name")
    expect(categories.body.data.map(row => row.slug)).toEqual(categoryRows.map(row => row.slug))
    const brands = await request(app).get('/api/brands').expect(200)
    const [brandRows] = await pool.query("SELECT slug FROM brands WHERE status='active' ORDER BY name")
    expect(brands.body.data.map(row => row.slug)).toEqual(brandRows.map(row => row.slug))
    for (const brand of brands.body.data) expect(brand.name.trim().length).toBeGreaterThan(0)
    const products = await request(app).get('/api/products').expect(200)
    const [[publishedProducts]] = await pool.query("SELECT COUNT(*) AS total FROM products p JOIN brands b ON b.id=p.brand_id AND b.status='active' JOIN categories c ON c.id=p.category_id AND c.status='active' WHERE p.status='published'")
    expect(products.body.data.total).toBe(Number(publishedProducts.total))
    expect(products.body.data.total).toBeGreaterThanOrEqual(products.body.data.items.length)
    const colours = await request(app).get('/api/colours').expect(200)
    const [[publishedColours]] = await pool.query("SELECT COUNT(*) AS total FROM colours WHERE status='published'")
    expect(colours.body.data.total).toBe(Number(publishedColours.total))
    const palettes = await request(app).get('/api/palettes').expect(200)
    const [[publishedPalettes]] = await pool.query("SELECT COUNT(*) AS total FROM colour_palettes WHERE status='published'")
    expect(palettes.body.data.total).toBe(Number(publishedPalettes.total))
    const offers = await request(app).get('/api/offers').expect(200)
    const [[publicOffers]] = await pool.query("SELECT COUNT(*) AS total FROM offers WHERE status='published' AND starts_at<=UTC_TIMESTAMP() AND (ends_at IS NULL OR ends_at>=UTC_TIMESTAMP())")
    expect(offers.body.data.total).toBe(Number(publicOffers.total))
    const settings = await request(app).get('/api/settings').expect(200)
    expect(settings.body.data.directory).toBe('database')
  })

  it('persists an isolated enquiry and verifies reference/idempotency behavior', async () => {
    enquiryKey = randomUUID()
    const payload = { requestKey: enquiryKey, name: 'Phase 12 Integration Fixture', contactMethod: 'phone',
      phone: '+919876543210', type: 'general', message: 'Automated isolated database persistence check.' }
    const first = await request(app).post('/api/enquiries').send(payload).expect(201)
    expect(first.body.data.reference).toMatch(/^GK-[A-F0-9]{16}$/)
    expect(first.body.data.duplicate).toBe(false)
    const [[stored]] = await pool.execute('SELECT reference,request_hash,enquiry_type FROM enquiries WHERE request_key=?', [enquiryKey])
    expect(stored.reference).toBe(first.body.data.reference)
    expect(stored.enquiry_type).toBe('general')
    const retry = await request(app).post('/api/enquiries').send(payload).expect(200)
    expect(retry.body.data.reference).toBe(first.body.data.reference)
    expect(retry.body.data.duplicate).toBe(true)
    await request(app).post('/api/enquiries').send({ ...payload, message: 'Changed test payload.' }).expect(409)
  })

  it('authenticates isolated staff, reads real admin metrics and enforces role permissions', async () => {
    adminEmail = `phase12-${randomUUID()}@integration.invalid`
    adminUsername = `phase12_${randomUUID().replaceAll('-', '').slice(0, 18)}`
    const password = randomBytes(32).toString('base64url')
    const hash = await bcrypt.hash(password, 12)
    await pool.execute('INSERT INTO users (username,email,password_hash,role_id) SELECT ?,?,?,id FROM roles WHERE code=?',
      [adminUsername, adminEmail, hash, 'admin'])
    const [[rawAuthRow]] = await pool.execute(`SELECT u.id,u.username,u.password_hash,r.code AS role FROM users u
      JOIN roles r ON r.id=u.role_id WHERE u.status='active' AND (u.username=? OR (u.username IS NULL AND LOWER(u.email)=?)) LIMIT 1`,
    [adminUsername,adminUsername])
    expect(rawAuthRow).toMatchObject({ username: adminUsername, role: 'admin' })
    const authRow = await store.findByLoginIdentifier(adminUsername)
    expect(authRow).toMatchObject({ username: adminUsername, role: 'admin' })
    expect(await bcrypt.compare(password, authRow.password_hash)).toBe(true)
    const login = await request(app).post('/api/auth/login').send({ username: adminUsername, password }).expect(200)
    expect(login.body.data.token).toBeTruthy()
    const [[admin]] = await pool.execute('SELECT id FROM users WHERE username=?', [adminUsername])
    const expiredTokenId = randomUUID()
    const futureTokenId = randomUUID()
    await pool.execute('INSERT INTO admin_sessions (token_id,user_id,expires_at) VALUES (?,?,?),(?,?,?)', [
      expiredTokenId, admin.id, new Date(Date.now() - 60_000),
      futureTokenId, admin.id, new Date(Date.now() + 60_000),
    ])
    expect(await databaseSessions.isActive(expiredTokenId, admin.id)).toBe(false)
    expect(await databaseSessions.isActive(futureTokenId, admin.id)).toBe(true)
    await cleanup.execute('DELETE FROM admin_sessions WHERE token_id IN (?,?)', [expiredTokenId, futureTokenId])
    const profile = await request(app).get('/api/admin').set('Authorization', `Bearer ${login.body.data.token}`).expect(200)
    expect(profile.body.data.user).toMatchObject({ username: adminUsername, email: adminEmail })
    const dashboard = await request(app).get('/api/admin/dashboard').set('Authorization', `Bearer ${login.body.data.token}`).expect(200)
    expect(dashboard.body.data.database.connected).toBe(true)
    expect(dashboard.body.data.inventory).toEqual({ configured: false, trackedProducts: null, lowStock: null, available:null, unknownQuantity:null })
    const products = await request(app).get('/api/admin/products?page=1&pageSize=10&sort=name&direction=asc')
      .set('Authorization', `Bearer ${login.body.data.token}`).expect(200)
    const [[actualProducts]] = await pool.query('SELECT COUNT(*) AS total FROM products')
    expect(products.body.data.total).toBe(Number(actualProducts.total))

    staffEmail = `phase13-staff-${randomUUID()}@integration.invalid`
    staffUsername = `phase13_${randomUUID().replaceAll('-', '').slice(0, 18)}`
    const staffPassword = randomBytes(32).toString('base64url')
    const staffHash = await bcrypt.hash(staffPassword, 12)
    await pool.execute('INSERT INTO users (username,email,password_hash,role_id) SELECT ?,?,?,id FROM roles WHERE code=?',
      [staffUsername, staffEmail, staffHash, 'staff'])
    const staffLogin = await request(app).post('/api/auth/login').send({ username: staffUsername, password: staffPassword }).expect(200)
    const inbox = await request(app).get('/api/admin/enquiries').set('Authorization', `Bearer ${staffLogin.body.data.token}`).expect(200)
    const [[actualEnquiries]] = await pool.query('SELECT COUNT(*) AS total FROM enquiries')
    expect(inbox.body.data.total).toBe(Number(actualEnquiries.total))
    await request(app).get('/api/admin/users').set('Authorization', `Bearer ${staffLogin.body.data.token}`).expect(403)
  })

  it('rolls back a temporary transaction fixture without persistent test rows', async () => {
    const connection = await pool.getConnection()
    const fixtureUsername = `rollback_${randomUUID().replaceAll('-', '').slice(0,18)}`
    try {
      await connection.beginTransaction()
      const passwordHash = await bcrypt.hash(randomBytes(32).toString('base64url'), 12)
      await connection.execute("INSERT INTO users (username,email,password_hash,role_id,status) SELECT ?,NULL,?,id,'active' FROM roles WHERE code='staff'",
        [fixtureUsername,passwordHash])
      await connection.rollback()
      const [[result]] = await connection.execute('SELECT COUNT(*) AS count FROM users WHERE username=?', [fixtureUsername])
      expect(Number(result.count)).toBe(0)
    } finally {
      connection.release()
    }
  })
})
