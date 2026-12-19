import { randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createMemorySessions } from '../src/services/session-store.js'
import { closeDatabase, database } from '../src/config/database.js'

const app = createApp(undefined, undefined, createMemorySessions())
const pool = database()
const results = []
let requestKey
let productId
let productSlug
let authUserId
try {
  const health = await request(app).get('/api/health/ready').expect(200)
  results.push(['readiness', health.status])
  const categories = await request(app).get('/api/categories').expect(200)
  if (categories.body.data.length !== 8) throw new Error('Expected eight preserved category records.')
  results.push(['categories', categories.body.data.length])
  const brands = await request(app).get('/api/brands').expect(200)
  if (brands.body.data.length !== 6) throw new Error('Expected six preserved brand records.')
  results.push(['brands', brands.body.data.length])
  const products = await request(app).get('/api/products').expect(200)
  if (products.body.data.items.length !== 0) throw new Error('Unexpected live products in the restored legacy clone.')
  results.push(['products', products.body.data.total])
  await request(app).get('/api/products/not-a-live-product').expect(404)
  const [[detailTables]] = await pool.query(`SELECT COUNT(*) AS count FROM information_schema.tables
    WHERE table_schema=DATABASE() AND table_name IN ('product_variants','product_documents')`)
  if (Number(detailTables.count) !== 2) throw new Error('Required product detail tables are missing.')
  const [[category]] = await pool.query('SELECT id FROM categories WHERE status=\'active\' ORDER BY id LIMIT 1')
  const [[brand]] = await pool.query('SELECT id FROM brands WHERE status=\'active\' ORDER BY id LIMIT 1')
  if (!category || !brand) throw new Error('No active isolated category/brand fixture is available.')
  productSlug = `legacy-reconciliation-${randomUUID()}`
  const [createdProduct] = await pool.execute(`INSERT INTO products
    (category_id,brand_id,name,slug,description,status,is_active)
    VALUES (?,?,? ,?,'Isolated product detail fixture.','published',1)`,
  [category.id, brand.id, 'Legacy reconciliation test fixture', productSlug])
  productId = createdProduct.insertId
  await pool.execute(`INSERT INTO product_variants
    (product_id,variant_code,colour_name,colour_hex,status,sort_order)
    VALUES (?,?,?,?,'published',0)`, [productId, 'TEST-01', 'Test shade', '#336699'])
  await pool.execute(`INSERT INTO product_documents
    (product_id,title,kind,document_path,status,sort_order)
    VALUES (?,?,? ,?,'published',0)`,
  [productId, 'Isolated technical sheet', 'technical-data', 'https://example.invalid/test.pdf'])
  const detail = await request(app).get(`/api/products/${productSlug}`).expect(200)
  if (detail.body.data.variants?.[0]?.code !== 'TEST-01' ||
      detail.body.data.documents?.[0]?.title !== 'Isolated technical sheet') {
    throw new Error('Product detail query did not return the isolated variant and document fixture.')
  }
  results.push(['product-detail-variant-document-queries', 'passed'])
  const colours = await request(app).get('/api/colours').expect(200)
  if (colours.body.data.total !== 0) throw new Error('Legacy colours must remain unpublished pending review.')
  results.push(['verified-colours', colours.body.data.total])
  const palettes = await request(app).get('/api/palettes').expect(200)
  if (palettes.body.data.total !== 0) throw new Error('Legacy palettes must remain unpublished pending review.')
  results.push(['published-palettes', palettes.body.data.total])
  const offers = await request(app).get('/api/offers').expect(200)
  if (offers.body.data.total !== 0) throw new Error('Legacy offers must remain unpublished pending review.')
  results.push(['published-offers', offers.body.data.total])
  const settings = await request(app).get('/api/settings').expect(200)
  if (settings.body.data.directory !== 'database') throw new Error('Expected settings to use the reconciled database.')
  results.push(['settings', settings.body.data.directory])

  requestKey = randomUUID()
  const submission = { requestKey, name: 'Reconciliation isolated fixture', contactMethod: 'phone',
    phone: '+919876543210', type: 'general', message: 'Isolated reconciliation persistence verification.' }
  const created = await request(app).post('/api/enquiries').send(submission).expect(201)
  const [[stored]] = await pool.execute('SELECT reference,request_hash FROM enquiries WHERE request_key=?', [requestKey])
  if (stored?.reference !== created.body.data.reference) throw new Error('Enquiry was not persisted with its response reference.')
  const retry = await request(app).post('/api/enquiries').send(submission).expect(200)
  if (!retry.body.data.duplicate) throw new Error('Enquiry idempotency check failed.')
  results.push(['enquiry-persistence-and-idempotency', 'passed'])

  const [[admin]] = await pool.execute(`SELECT u.id,u.email,r.code AS role,u.status FROM users u
    JOIN roles r ON r.id=u.role_id WHERE u.status='active' ORDER BY u.id LIMIT 1`)
  if (!admin || admin.role !== 'admin') throw new Error('The migrated owner account did not map to the admin role.')
  const denied = await request(app).post('/api/auth/login').send({ email: admin.email, password: 'invalid-reconciliation-fixture' }).expect(401)
  if (denied.body.error?.code !== 'INVALID_CREDENTIALS') throw new Error('Stored-user authentication query did not return the controlled invalid-credentials response.')
  const testEmail = `phase12-${randomUUID()}@example.invalid`
  const testPassword = `isolated-${randomUUID()}`
  const testHash = await bcrypt.hash(testPassword, 4)
  const [createdUser] = await pool.execute(`INSERT INTO users (role_id,email,password_hash,status)
    SELECT id,?,?,'active' FROM roles WHERE code='admin' ORDER BY id LIMIT 1`, [testEmail, testHash])
  if (Number(createdUser.affectedRows) !== 1) throw new Error('Could not create the temporary isolated admin-auth fixture.')
  authUserId = createdUser.insertId
  const authenticated = await request(app).post('/api/auth/login').send({ email: testEmail, password: testPassword }).expect(200)
  if (typeof authenticated.body.data?.token !== 'string') throw new Error('Stored-user authentication did not issue a session in the isolated clone.')
  const adminSession = await request(app).get('/api/admin').set('authorization', `Bearer ${authenticated.body.data.token}`).expect(200)
  if (adminSession.body.data?.user?.role !== 'admin') throw new Error('The isolated stored-user session did not authorize the admin route.')
  results.push(['stored-user-authentication-and-admin-session', 'passed'])
} finally {
  if (authUserId) await pool.execute('DELETE FROM users WHERE id=?', [authUserId]).catch(() => {})
  if (requestKey) await pool.execute('DELETE FROM enquiries WHERE request_key=?', [requestKey]).catch(() => {})
  if (productId) {
    await pool.execute('DELETE FROM product_documents WHERE product_id=?', [productId]).catch(() => {})
    await pool.execute('DELETE FROM product_variants WHERE product_id=?', [productId]).catch(() => {})
    await pool.execute('DELETE FROM products WHERE id=?', [productId]).catch(() => {})
  }
  await closeDatabase()
}
console.log(JSON.stringify({ checks: results, cleanup: 'all isolated enquiry, product, and authentication fixtures removed' }, null, 2))
