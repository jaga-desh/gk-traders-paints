import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { unlink } from 'node:fs/promises'
import { join } from 'node:path'
import bcrypt from 'bcrypt'
import mysql from 'mysql2/promise'
import request from 'supertest'
import sharp from 'sharp'
import { env, root } from '../src/config/env.js'
import { closeDatabase } from '../src/config/database.js'
import { createApp } from '../src/app.js'
import { isolatedCleanupConnection } from './phase13-test-cleanup.js'

// Pin the schema, server and account together before creating any fixtures.
const profiles = new Map([
  ['gk_test_phase13f_20261218', {
    port: 43317, user: 'gk_test_app_phase13f',
    directory: /\/pre-recovery-20261218-214904\/validation-clone\/data\/?$/
  }],
  ['gk_test_phase13i_20261219', {
    port: 43320, user: 'gk_test_app_phase13i',
    directory: /^D:\/MariaDB_Backup_2026_12_19\/phase13i-20261219-012000\/clone\/data\/?$/
  }]
])
const schema = process.env.DB_PHASE13_TEST_SCHEMA
const profile = profiles.get(schema)
const ack = 'I_CONFIRM_PHASE13_ADMIN_DATABASE_TESTS'
if (process.env.DB_PHASE13_TEST_ACK !== ack || !profile ||
    env.DB_NAME !== schema || env.DB_PORT !== profile.port || env.DB_HOST !== '127.0.0.1' ||
    env.DB_USER !== profile.user || !env.DB_PASSWORD) {
  throw new Error('Management verification requires the acknowledged disposable clone and restricted account.')
}

const connection = await mysql.createConnection({
  host: env.DB_HOST, port: env.DB_PORT, database: schema, user: env.DB_USER, password: env.DB_PASSWORD,
  timezone: 'Z'
})
const [[identity]] = await connection.query('SELECT DATABASE() AS db,@@datadir AS data_dir,@@port AS port,@@bind_address AS bind_address,CURRENT_USER() AS account')
if (identity.db !== schema || Number(identity.port) !== profile.port || identity.bind_address !== '127.0.0.1' ||
    !profile.directory.test(String(identity.data_dir).replaceAll('\\', '/')) ||
    identity.account !== `${profile.user}@127.0.0.1`) {
  await connection.end()
  throw new Error('The database connection does not belong to the approved disposable clone.')
}

const cleanupConnection = await isolatedCleanupConnection(connection, schema, env)
const runtimeConnection = connection

const app = createApp()
const suffix = randomBytes(5).toString('hex')
const fixture = { users: [], productId: null, variantId: null, enquiryId: null, assetIds: [], files: [] }
const checks = []
const pass = name => checks.push(name)
const result = async (call, status, name) => {
  const response = await call
  assert.equal(response.status, status, `${name}: HTTP ${response.status}, ${response.body?.error?.code || ''}`)
  return response.body.data
}
const auth = token => `Bearer ${token}`
const selected = async (sql, values = []) => (await connection.execute(sql, values))[0]
let adminToken
let staffToken
let cleanupError

try {
  const [[{ role_id }]] = await connection.query("SELECT id AS role_id FROM roles WHERE code='admin'")
  const [[{ category_id, brand_id }]] = await connection.query("SELECT (SELECT id FROM categories WHERE status='active' ORDER BY id LIMIT 1) AS category_id,(SELECT id FROM brands WHERE status='active' ORDER BY id LIMIT 1) AS brand_id")
  assert.ok(role_id && category_id && brand_id)
  const adminEmail = `phase13f-admin-${suffix}@integration.invalid`
  const adminPassword = randomBytes(32).toString('base64url')
  const [createdAdmin] = await connection.execute('INSERT INTO users(email,password_hash,role_id,status) VALUES (?,?,?,\'active\')',
    [adminEmail, await bcrypt.hash(adminPassword, 12), role_id])
  const adminId = createdAdmin.insertId
  fixture.users.push(adminId)
  adminToken = (await result(request(app).post('/api/auth/login').send({ email: adminEmail, password: adminPassword }), 200, 'admin login')).token
  assert.equal((await selected('SELECT COUNT(*) AS n FROM admin_sessions WHERE user_id=? AND revoked_at IS NULL', [adminId]))[0].n, 1)
  pass('stored admin login and session')

  await result(request(app).get('/api/admin/products'), 401, 'anonymous admin access')
  await result(request(app).post('/api/admin/products').set('Authorization', auth(adminToken)).send({ name: 'Invalid', role: 'owner' }), 400, 'invalid product input')
  pass('unauthorized access and strict input rejection')

  const productSlug = `phase13f-test-paint-${suffix}`
  const product = await result(request(app).post('/api/admin/products').set('Authorization', auth(adminToken)).send({
    name: 'Phase 13F isolated paint', slug: productSlug, categoryId: Number(category_id), brandId: Number(brand_id),
    description: 'Disposable database verification fixture.', priceInr: '1250.00', status: 'draft', stockTrackingEnabled: true,
    packaging: ['1 L', '4 L']
  }), 201, 'product create')
  fixture.productId = Number(product.id)
  assert.equal((await selected('SELECT status FROM products WHERE id=?', [fixture.productId]))[0].status, 'draft')
  assert.equal((await selected('SELECT COUNT(*) AS n FROM product_packaging_sizes WHERE product_id=?', [fixture.productId]))[0].n, 2)
  pass('product and packaging persistence')

  const published = await result(request(app).post(`/api/admin/products/${fixture.productId}/update`).set('Authorization', auth(adminToken)).send({
    status: 'published', expectedUpdatedAt: new Date(product.updated_at).toISOString()
  }), 200, 'product publication')
  assert.equal((await selected('SELECT status FROM products WHERE id=?', [fixture.productId]))[0].status, 'published')
  await result(request(app).get(`/api/products/${productSlug}`), 200, 'public product after publication')
  await result(request(app).post(`/api/admin/products/${fixture.productId}/update`).set('Authorization', auth(adminToken)).send({
    shortDescription: 'Stale change', expectedUpdatedAt: new Date(product.updated_at).toISOString()
  }), 409, 'stale product edit')
  assert.notEqual(new Date(published.updated_at).getTime(), new Date(product.updated_at).getTime())
  pass('publication and concurrent edit protection')

  const variant = await result(request(app).post(`/api/admin/products/${fixture.productId}/variants`).set('Authorization', auth(adminToken)).send({
    variantCode: `phase13f-${suffix}`, sku: `PH13F-${suffix}`, sizeLabel: '1 L', priceInr: '350.00',
    status: 'published', stockTrackingEnabled: true
  }), 201, 'variant create')
  fixture.variantId = Number(variant.id)
  await result(request(app).post(`/api/admin/products/${fixture.productId}/variants/${fixture.variantId}/update`).set('Authorization', auth(adminToken)).send({
    variantCode: `phase13f-${suffix}`, availability: 'In stock', expectedUpdatedAt: new Date(variant.updated_at).toISOString()
  }), 200, 'variant update')
  assert.equal((await selected('SELECT availability FROM product_variants WHERE id=?', [fixture.variantId]))[0].availability, 'In stock')
  pass('variant create and edit persistence')

  await result(request(app).post('/api/admin/inventory/adjust').set('Authorization', auth(adminToken)).send({
    itemType: 'product', itemId: fixture.productId, mode: 'set', quantity: '12.500', reason: 'Verified opening quantity'
  }), 200, 'opening inventory')
  await result(request(app).post('/api/admin/inventory/adjust').set('Authorization', auth(adminToken)).send({
    itemType: 'product', itemId: fixture.productId, mode: 'decrease', quantity: '2.500', reason: 'Isolated stock check'
  }), 200, 'inventory decrease')
  const history = await result(request(app).get(`/api/admin/inventory/product/${fixture.productId}/history`).set('Authorization', auth(adminToken)), 200, 'inventory history')
  assert.equal(history.length, 2)
  assert.equal(Number((await selected('SELECT stock_quantity FROM products WHERE id=?', [fixture.productId]))[0].stock_quantity), 10)
  await result(request(app).post('/api/admin/inventory/adjust').set('Authorization', auth(adminToken)).send({
    itemType: 'product', itemId: fixture.productId, mode: 'decrease', quantity: '100.000', reason: 'Rejected negative stock'
  }), 422, 'negative inventory rollback')
  assert.equal((await selected('SELECT COUNT(*) AS n FROM inventory_adjustments WHERE product_id=?', [fixture.productId]))[0].n, 2)
  pass('inventory changes, history and rollback')

  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#20a0d0' } }).png().toBuffer()
  const image = await result(request(app).post('/api/uploads').set('Authorization', auth(adminToken))
    .attach('image', png, { filename: 'phase13f.png', contentType: 'image/png' }), 201, 'image upload')
  fixture.assetIds.push(Number(image.id))
  fixture.files.push(image.filename)
  await result(request(app).post(`/api/admin/media/${image.id}/associate`).set('Authorization', auth(adminToken)).send({
    productId: fixture.productId, altText: 'Isolated paint sample', sortOrder: 0, isPrimary: true
  }), 200, 'image association')
  assert.equal((await selected('SELECT COUNT(*) AS n FROM product_images WHERE product_id=?', [fixture.productId]))[0].n, 1)
  await result(request(app).get(`/api/media/${image.filename}`), 200, 'public associated image')
  await result(request(app).post(`/api/admin/media/${image.id}/disassociate`).set('Authorization', auth(adminToken)).send({
    productId: fixture.productId
  }), 200, 'image disassociation')
  assert.equal((await selected('SELECT COUNT(*) AS n FROM product_images WHERE product_id=?', [fixture.productId]))[0].n, 0)
  pass('image upload, association, public visibility and removal')

  const pdfParts = ['%PDF-1.4\n']
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Contents 4 0 R >>',
    '<< /Length 0 >>\nstream\n\nendstream'
  ]
  const offsets = [0]
  for (const [index, body] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdfParts.join(''), 'ascii'))
    pdfParts.push(`${index + 1} 0 obj\n${body}\nendobj\n`)
  }
  const start = Buffer.byteLength(pdfParts.join(''), 'ascii')
  pdfParts.push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
  for (const offset of offsets.slice(1)) pdfParts.push(`${String(offset).padStart(10, '0')} 00000 n \n`)
  pdfParts.push(`trailer\n<< /Root 1 0 R /Size ${offsets.length} >>\nstartxref\n${start}\n%%EOF\n`)
  const pdf = Buffer.from(pdfParts.join(''), 'ascii')
  const document = await result(request(app).post('/api/admin/documents').set('Authorization', auth(adminToken))
    .field('productId', String(fixture.productId)).field('title', 'Isolated technical sheet').field('kind', 'technical-data')
    .attach('document', pdf, { filename: 'technical.pdf', contentType: 'application/pdf' }), 201, 'document upload')
  const [[storedDocument]] = await connection.execute('SELECT document_path,status,updated_at FROM product_documents WHERE id=?', [document.id])
  assert.equal(storedDocument.status, 'draft')
  fixture.files.push(storedDocument.document_path.split('/').at(-1))
  const [[documentAsset]] = await connection.execute('SELECT id FROM media_assets WHERE storage_path=?', [storedDocument.document_path.split('/').at(-1)])
  fixture.assetIds.push(Number(documentAsset.id))
  await result(request(app).post(`/api/admin/documents/${document.id}/update`).set('Authorization', auth(adminToken)).send({
    title: 'Isolated technical sheet', kind: 'technical-data', status: 'published', expectedUpdatedAt: new Date(document.updated_at).toISOString()
  }), 200, 'document publication')
  await result(request(app).get(storedDocument.document_path), 200, 'public published document')
  pass('manufacturer PDF upload, metadata and publication')

  const staffEmail = `phase13f-staff-${suffix}@integration.invalid`
  const staffPassword = randomBytes(32).toString('base64url')
  const staff = await result(request(app).post('/api/admin/users').set('Authorization', auth(adminToken)).send({
    email: staffEmail, displayName: 'Isolated support', role: 'customer_support', status: 'active', password: staffPassword
  }), 201, 'staff create')
  fixture.users.push(Number(staff.id))
  assert.equal((await selected('SELECT COUNT(*) AS n FROM users WHERE id=? AND password_hash IS NOT NULL', [staff.id]))[0].n, 1)
  staffToken = (await result(request(app).post('/api/auth/login').send({ email: staffEmail, password: staffPassword }), 200, 'staff login')).token
  await result(request(app).get('/api/admin/enquiries').set('Authorization', auth(staffToken)), 200, 'support enquiry read')
  await result(request(app).get('/api/admin/products').set('Authorization', auth(staffToken)), 403, 'support product denial')
  pass('staff persistence and role-based access')

  const requestKey = randomUUID()
  const enquiry = await result(request(app).post('/api/enquiries').send({
    requestKey, name: 'Phase 13F isolated customer', contactMethod: 'phone', phone: '+91 98765 43210',
    type: 'general', message: 'Isolated persistence verification only.'
  }), 201, 'customer enquiry create')
  assert.ok(enquiry.reference)
  const [[enquiryRecord]] = await connection.execute('SELECT id,status,updated_at FROM enquiries WHERE request_key=?', [requestKey])
  fixture.enquiryId = Number(enquiryRecord.id)
  await result(request(app).post(`/api/admin/enquiries/${fixture.enquiryId}/update`).set('Authorization', auth(adminToken)).send({
    status: 'in_progress', assignedTo: Number(staff.id), internalNote: 'Isolated verification note',
    expectedUpdatedAt: new Date(enquiryRecord.updated_at).toISOString()
  }), 200, 'enquiry assignment')
  const [[savedEnquiry]] = await connection.execute('SELECT status,assigned_to FROM enquiries WHERE id=?', [fixture.enquiryId])
  assert.equal(savedEnquiry.status, 'in_progress')
  assert.equal(Number(savedEnquiry.assigned_to), Number(staff.id))
  assert.equal((await selected('SELECT COUNT(*) AS n FROM enquiry_internal_notes WHERE enquiry_id=?', [fixture.enquiryId]))[0].n, 1)
  pass('customer enquiry, assignment and internal note persistence')

  const staffDetail = await result(request(app).get(`/api/admin/users/${staff.id}`).set('Authorization', auth(adminToken)), 200, 'staff detail')
  await result(request(app).post(`/api/admin/users/${staff.id}/update`).set('Authorization', auth(adminToken)).send({
    status: 'disabled', expectedUpdatedAt: new Date(staffDetail.updated_at).toISOString()
  }), 200, 'staff disable')
  await result(request(app).get('/api/admin').set('Authorization', auth(staffToken)), 401, 'disabled staff session')
  assert.equal((await selected('SELECT COUNT(*) AS n FROM admin_sessions WHERE user_id=? AND revoked_at IS NOT NULL', [staff.id]))[0].n, 1)
  pass('staff disable and session revocation')

  const [auditRows] = await connection.execute('SELECT action_name FROM audit_logs WHERE actor_id=?', [adminId])
  const actions = new Set(auditRows.map(row => row.action_name))
  for (const action of ['products_created', 'products_updated', 'variant_created', 'inventory_adjusted',
    'media_uploaded', 'media_associated', 'manufacturer_document_uploaded', 'staff_account_created', 'enquiry_updated']) {
    assert.ok(actions.has(action), `Missing audit action ${action}`)
  }
  pass('database audit trail')

  await result(request(app).post('/api/admin/logout').set('Authorization', auth(adminToken)), 200, 'admin logout')
  await result(request(app).get('/api/admin').set('Authorization', auth(adminToken)), 401, 'revoked admin token')
  pass('explicit logout and token rejection')
} finally {
  const connection = cleanupConnection
  await connection.beginTransaction()
  try {
    if (fixture.enquiryId) {
      await connection.execute('DELETE FROM enquiry_internal_notes WHERE enquiry_id=?', [fixture.enquiryId])
      await connection.execute('DELETE FROM enquiries WHERE id=?', [fixture.enquiryId])
    }
    if (fixture.productId) {
      await connection.execute('DELETE FROM inventory_adjustments WHERE product_id=? OR variant_id=?', [fixture.productId, fixture.variantId || 0])
      await connection.execute('DELETE FROM media_asset_links WHERE entity_type=\'product\' AND entity_id=?', [fixture.productId])
      await connection.execute('DELETE FROM product_images WHERE product_id=?', [fixture.productId])
      const [documents] = await connection.execute('SELECT id FROM product_documents WHERE product_id=?', [fixture.productId])
      for (const document of documents) await connection.execute('DELETE FROM media_asset_links WHERE entity_type=\'document\' AND entity_id=?', [document.id])
      await connection.execute('DELETE FROM product_documents WHERE product_id=?', [fixture.productId])
      await connection.execute('DELETE FROM product_variants WHERE product_id=?', [fixture.productId])
      await connection.execute('DELETE FROM product_packaging_sizes WHERE product_id=?', [fixture.productId])
    }
    for (const id of fixture.assetIds) {
      await connection.execute('DELETE FROM media_asset_links WHERE media_asset_id=?', [id])
      await connection.execute('DELETE FROM media_assets WHERE id=?', [id])
    }
    if (fixture.productId) await connection.execute('DELETE FROM products WHERE id=?', [fixture.productId])
    for (const id of fixture.users) await connection.execute('DELETE FROM admin_sessions WHERE user_id=?', [id])
    if (fixture.users.length) {
      const placeholders = fixture.users.map(() => '?').join(',')
      await connection.execute(`DELETE FROM audit_logs WHERE actor_id IN (${placeholders}) OR admin_id IN (${placeholders})`,
        [...fixture.users, ...fixture.users])
      for (const id of fixture.users.toReversed()) await connection.execute('DELETE FROM users WHERE id=?', [id])
    }
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    cleanupError = error
  } finally {
    await connection.end()
    if (connection !== runtimeConnection) await runtimeConnection.end()
    await closeDatabase()
  }
  for (const filename of fixture.files) {
    assert.match(filename, /^[0-9a-f-]{36}\.(?:webp|pdf)$/i)
    await unlink(join(root, 'backend/uploads', filename))
  }
}
if (cleanupError) throw cleanupError

console.log(JSON.stringify({ schema, checks, passed: checks.length, failed: 0, skipped: 0,
  fixturesRemoved: true, originalClientTouched: false }))
