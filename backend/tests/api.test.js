import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import bcrypt from 'bcrypt'
import request from 'supertest'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { categories, brands } from '../../frontend/src/utils/catalogue.js'

vi.hoisted(async () => {
  const { randomBytes } = await import('node:crypto')
  process.env.JWT_SECRET = randomBytes(48).toString('hex')
  process.env.DB_USER = ''
  process.env.DB_PASSWORD = ''
  process.env.FRONTEND_URL = 'http://localhost:5173'
})

import { createApp } from '../src/app.js'
import { dbOptions, withTransaction } from '../src/config/database.js'
import { newAdmin } from '../src/validators/credentials.js'
import { can, permissionsForRole } from '../src/services/admin-permissions.js'
import { createMemorySessions } from '../src/services/session-store.js'

const app = createApp()
const password = randomBytes(20).toString('hex')
const username = 'admin.gk'
const email = 'admin@example.invalid'

describe('public API', () => {
  it('is live without MySQL and sets protective headers', async () => {
    const res = await request(app).get('/api/health').expect(200)
    expect(res.body).toEqual({ ok: true, data: { status: 'alive' } })
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-powered-by']).toBeUndefined()
  })
  it.each(['health/ready','categories','brands'])('fails closed on a missing database at %s', async path => {
    const res = await request(app).get('/api/' + path).expect(503)
    expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE')
    expect(res.text).not.toMatch(/password|stack|localhost/i)
  })
  it('uses the configured CORS origin only', async () => {
    await request(app).get('/api/health').set('Origin','https://untrusted.invalid').expect(403)
    await request(app).get('/api/health').set('Origin','http://localhost:5173')
      .expect('Access-Control-Allow-Origin', 'http://localhost:5173')
    const deletionPreflight=await request(app).options('/api/admin/enquiries/41')
      .set('Origin','http://localhost:5173').set('Access-Control-Request-Method','DELETE').expect(204)
    expect(deletionPreflight.headers['access-control-allow-methods']).toContain('DELETE')
  })
  it('distinguishes deferred modules from unknown endpoints', async () => {
    await request(app).get('/api/products').expect(503)
    await request(app).get('/api/products/unknown-product').expect(503)
    await request(app).post('/api/ai/recommendations').expect(501)
    await request(app).get('/api/does-not-exist').expect(404)
  })
  it('keeps the optional loyalty page available with an honest empty state when its migration is absent',async()=>{
    await request(app).get('/api/loyalty').expect(200).expect({ok:true,data:{status:'unavailable',rewards:[],enrollmentAvailable:false}})
  })
  it('reports unavailable banners without exposing schema details when the migration cannot be verified', async () => {
    await request(app).get('/api/homepage/banners').expect(200)
      .expect({ok:true,data:{status:'unavailable',items:[]}})
  })
  it('passes validated catalogue filters to the repository and serves product/category routes', async () => {
    const result = { items: [], total: 0, page: 2, pageSize: 12, facets: { price: { available: false } } }
    const repository = {
      products: vi.fn().mockResolvedValue(result),
      product: vi.fn().mockResolvedValue({ id: '14', slug: 'verified-primer', name: 'Verified Primer' }),
      category: vi.fn().mockResolvedValue({ slug: 'primer', name: 'Primer', product_count: 0 })
    }
    const api = createApp(repository)
    await request(api).get('/api/products?q=base%20coat&category=primer&brand=Asian%20Paints&finish=Matte&size=1L&minPrice=10&maxPrice=80&sort=newest&page=2&pageSize=12')
      .expect(200).expect({ ok: true, data: result })
    expect(repository.products).toHaveBeenCalledWith(expect.objectContaining({
      q: 'base coat', categories: ['primer'], brands: ['Asian Paints'], finishes: ['Matte'],
      sizes: ['1L'], minPrice: 10, maxPrice: 80, sort: 'newest', page: 2, pageSize: 12
    }))
    await request(api).get('/api/products/verified-primer').expect(200)
      .expect({ ok: true, data: { id: '14', slug: 'verified-primer', name: 'Verified Primer' } })
    await request(api).get('/api/categories/primer').expect(200)
      .expect({ ok: true, data: { slug: 'primer', name: 'Primer', product_count: 0 } })
  })
  it('rejects unknown sort values and inconsistent price bounds before repository access', async () => {
    const repository = { products: vi.fn() }
    const api = createApp(repository)
    await request(api).get('/api/products?sort=best-selling').expect(400)
    await request(api).get('/api/products?minPrice=50&maxPrice=10').expect(400)
    await request(api).get('/api/products?pageSize=1000').expect(400)
    expect(repository.products).not.toHaveBeenCalled()
  })
  it('returns public not-found errors for unknown slugs', async () => {
    const api = createApp({ product: vi.fn().mockResolvedValue(undefined), category: vi.fn().mockResolvedValue(undefined) })
    await request(api).get('/api/products/no-such-product').expect(404).expect(response => {
      expect(response.body.error.code).toBe('PRODUCT_NOT_FOUND')
    })
    await request(api).get('/api/categories/no-such-category').expect(404).expect(response => {
      expect(response.body.error.code).toBe('CATEGORY_NOT_FOUND')
    })
  })
  it('serves only repository-approved brand and related product data', async () => {
    const item = { id: '91', slug: 'fixture-finish', name: 'Fixture Finish' }
    const repository = {
      product: vi.fn().mockResolvedValue(item), relatedProducts: vi.fn().mockResolvedValue([]),
      brand: vi.fn().mockResolvedValue({ slug: 'berger', name: 'Berger Paints', product_count: 0 })
    }
    const api = createApp(repository)
    await request(api).get('/api/products/fixture-finish/related').expect(200).expect({ ok: true, data: [] })
    expect(repository.relatedProducts).toHaveBeenCalledWith('fixture-finish')
    await request(api).get('/api/brands/berger').expect(200)
    await request(api).get('/api/brands/invalid%20slug').expect(400)
    expect(repository.brand).toHaveBeenCalledTimes(1)
  })
  it('serves homepage data sections independently with an unavailable status', async () => {
    const home = createApp({
      homeproducts: vi.fn().mockResolvedValue([]),
      homeoffers: vi.fn().mockRejectedValue(new Error('database unavailable')),
      homeblog: vi.fn().mockResolvedValue([{slug:'guide',title:'Verified guide'}])
    })
    await request(home).get('/api/homepage/products').expect(200)
      .expect({ok:true,data:{status:'ready',items:[]}})
    await request(home).get('/api/homepage/offers').expect(200)
      .expect({ok:true,data:{status:'unavailable',items:[]}})
    await request(home).get('/api/homepage/blog').expect(200)
      .expect({ok:true,data:{status:'ready',items:[{slug:'guide',title:'Verified guide'}]}})
  })
  it('serves public blog listing and published article repository responses', async () => {
    const article = { slug: 'colour-preparation', title: 'Preparing a wall', body: 'Clean and dry the surface.' }
    const repository = { blogs: vi.fn().mockResolvedValue([article]), blog: vi.fn().mockResolvedValue(article) }
    const api = createApp(repository)
    await request(api).get('/api/blog').expect(200).expect({ ok: true, data: { items: [article] } })
    await request(api).get('/api/blog/colour-preparation').expect(200).expect({ ok: true, data: { article } })
    repository.blog.mockResolvedValue(undefined)
    await request(api).get('/api/blog/draft-article').expect(404).expect(response => {
      expect(response.body.error.code).toBe('BLOG_NOT_FOUND')
    })
  })
  it('does not expose arbitrary files through public product media', async () => {
    await request(app).get('/api/media/not-a-product-image.png').expect(404)
  })
  it('rejects invalid and malformed input before database access', async () => {
    await request(app).post('/api/auth/login').send({ username, password, role: 'admin' }).expect(400)
    await request(app).post('/api/auth/login').send({ username: "' OR 1=1", password }).expect(400)
    await request(app).post('/api/auth/login').type('json').send('{').expect(400)
  })
  it('limits login attempts', async () => {
    const limited = createApp()
    for (let i = 0; i < 6; i++) await request(limited).post('/api/auth/login').send({}).expect(400)
    await request(limited).post('/api/auth/login').send({}).expect(429)
  })
})

describe('administration', () => {
  const user = { id: '7', username, email, role: 'admin' }
  const repository = { findByLoginIdentifier: vi.fn(), findById: vi.fn() }
  const sessions=createMemorySessions()
  const admin = createApp(repository,undefined,sessions)
  let auth
  beforeAll(async () => {
    repository.findByLoginIdentifier.mockResolvedValue({ ...user, password_hash: await bcrypt.hash(password, 4) })
    repository.findById.mockResolvedValue(user)
    const res = await request(admin).post('/api/auth/login').send({ username, password }).expect(200)
    auth = 'Bearer ' + res.body.data.token
  })
  it('denies anonymous and malformed sessions', async () => {
    await request(admin).get('/api/admin').expect(401)
    await request(admin).get('/api/admin').set('Authorization', 'Bearer malformed').expect(401)
    await request(admin).post('/api/uploads').expect(401)
  })
  it('issues a valid session and rechecks the role for each request', async () => {
    const result = await request(admin).get('/api/admin').set('Authorization', auth).expect(200)
    expect(result.body.data.user).toEqual(user)
    repository.findById.mockResolvedValueOnce({ ...user, role: 'staff' })
    const staffProfile = await request(admin).get('/api/admin').set('Authorization', auth).expect(200)
    expect(staffProfile.body.data.permissions).toContain('enquiries:read')
    expect(staffProfile.body.data.permissions).not.toContain('products:write')
    repository.findById.mockResolvedValueOnce({ ...user, role: 'staff' })
    await request(admin).get('/api/admin/products').set('Authorization', auth).expect(403)
    repository.findById.mockResolvedValueOnce(undefined)
    await request(admin).get('/api/admin').set('Authorization', auth).expect(401)
  })
  it('serves live admin repository results behind the matching permission', async () => {
    const adminData = {
      dashboard: vi.fn().mockResolvedValue({ products: { total: 3 }, inventory: { configured: false } }),
      listResource: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 }),
      listInventory: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 })
    }
    const api = createApp(repository, adminData,sessions)
    await request(api).get('/api/admin/dashboard').set('Authorization', auth).expect(200)
      .expect({ ok: true, data: { products: { total: 3 }, inventory: { configured: false } } })
    await request(api).get('/api/admin/products?q=primer&page=2&pageSize=12&sort=name&direction=desc')
      .set('Authorization', auth).expect(200)
    expect(adminData.listResource).toHaveBeenCalledWith('products', {
      query: 'primer', status: '', page: 2, pageSize: 12, sort: 'name', direction: 'desc'
    })
    await request(api).get('/api/admin/products?pageSize=1000').set('Authorization', auth).expect(400)
    await request(api).get('/api/admin/not-a-module').set('Authorization', auth).expect(404)
  })
  it('limits support and read-only roles to their assigned data', async () => {
    expect(can('customer_support', 'enquiries:read')).toBe(true)
    expect(can('customer_support', 'users:write')).toBe(false)
    expect(can('read_only', 'dashboard:read')).toBe(true)
    expect(can('read_only', 'customers:read')).toBe(false)
    expect(permissionsForRole('read_only')).toEqual(['dashboard:read', 'catalog:read', 'inventory:read'])
    expect(permissionsForRole('content_manager')).toContain('blog:write')
    expect(can('content_manager','users:write')).toBe(false)
    expect(can('customer_support','bookings:write')).toBe(true)
    expect(can('customer_support','loyalty:write')).toBe(false)
    expect(can('content_manager','banners:write')).toBe(true)
    expect(can('read_only','enquiries:export')).toBe(false)
    repository.findById.mockResolvedValueOnce({ ...user, role: 'read_only' })
    await request(admin).get('/api/admin/enquiries').set('Authorization', auth).expect(403)
    repository.findById.mockResolvedValueOnce({ ...user, role: 'read_only' })
    await request(admin).get('/api/admin/customers').set('Authorization', auth).expect(403)
  })
  it('rejects incorrect credentials', async () => {
    await request(admin).post('/api/auth/login').send({ username, password: password + 'x' }).expect(401)
  })
  it('denies direct mutations by read-only users before reaching persistence',async()=>{
    const management={createManagedResource:vi.fn(),adjustInventory:vi.fn()}
    const api=createApp(repository,undefined,sessions,management)
    repository.findById.mockResolvedValueOnce({...user,role:'read_only'})
    await request(api).post('/api/admin/products').set('Authorization',auth).send({name:'Test'}).expect(403)
    repository.findById.mockResolvedValueOnce({...user,role:'read_only'})
    await request(api).post('/api/admin/inventory/adjust').set('Authorization',auth).send({}).expect(403)
    expect(management.createManagedResource).not.toHaveBeenCalled()
    expect(management.adjustInventory).not.toHaveBeenCalled()
  })
  it('protects enquiry and booking edit and delete routes with server-side write permissions', async () => {
    const management = {
      updateEnquiry: vi.fn().mockResolvedValue({ id: '41', status: 'in_progress' }),
      deleteEnquiries: vi.fn().mockResolvedValue({ deleted: 1 }),
      deleteBookings: vi.fn().mockResolvedValue({ deleted: 2 })
    }
    const api = createApp(repository, undefined, sessions, management)
    const enquiryUpdate = { status: 'in_progress', expectedUpdatedAt: '2026-12-20T10:00:00.000Z' }

    await request(api).delete('/api/admin/enquiries/41').expect(401)
    repository.findById.mockResolvedValueOnce({ ...user, role: 'read_only' })
    await request(api).delete('/api/admin/enquiries/41').set('Authorization', auth).expect(403)
    expect(management.deleteEnquiries).not.toHaveBeenCalled()

    repository.findById.mockResolvedValue(user)
    await request(api).post('/api/admin/enquiries/41/update').set('Authorization', auth).send(enquiryUpdate).expect(200)
    expect(management.updateEnquiry).toHaveBeenCalledWith('41', expect.objectContaining(enquiryUpdate), expect.objectContaining({ id: user.id }))

    await request(api).delete('/api/admin/enquiries/41').set('Authorization', auth).expect(200)
    expect(management.deleteEnquiries).toHaveBeenCalledWith(['41'], expect.objectContaining({ id: user.id }))
    await request(api).delete('/api/admin/bookings/bulk').set('Authorization', auth).send({ ids: ['51', '52'] }).expect(200)
    expect(management.deleteBookings).toHaveBeenCalledWith(['51', '52'], expect.objectContaining({ id: user.id }))
    await request(api).delete('/api/admin/enquiries/bulk').set('Authorization', auth).send({ ids: ['41', '41'] }).expect(400)
    await request(api).delete('/api/admin/constructor/1').set('Authorization', auth).expect(404)
  })
  it('protects new booking, loyalty and banner routes with server-side permissions',async()=>{
    await request(admin).get('/api/admin/bookings/calendar').expect(401)
    await request(admin).post('/api/admin/loyalty/points/adjust').send({}).expect(401)
    await request(admin).post('/api/admin/banners').send({}).expect(401)
    const api=createApp(repository,undefined,sessions)
    repository.findById.mockResolvedValueOnce({...user,role:'read_only'})
    await request(api).get('/api/admin/bookings/calendar').set('Authorization',auth).expect(403)
    repository.findById.mockResolvedValueOnce({...user,role:'read_only'})
    await request(api).post('/api/admin/loyalty/points/adjust').set('Authorization',auth).send({}).expect(403)
    repository.findById.mockResolvedValueOnce({...user,role:'read_only'})
    await request(api).post('/api/admin/banners').set('Authorization',auth).send({}).expect(403)
  })
  it('validates a product write before persistence and returns only confirmed saves',async()=>{
    const management={createManagedResource:vi.fn().mockResolvedValue({id:'42',status:'draft'})}
    const api=createApp(repository,undefined,sessions,management)
    const data={name:'Isolated fixture',slug:'isolated-fixture',brandId:1,categoryId:1,sku:'TEST-42',status:'draft'}
    await request(api).post('/api/admin/products').set('Authorization',auth).send({...data,role:'owner'}).expect(400)
    expect(management.createManagedResource).not.toHaveBeenCalled()
    const response=await request(api).post('/api/admin/products').set('Authorization',auth).send(data).expect(201)
    expect(response.body.data.id).toBe('42')
    expect(management.createManagedResource).toHaveBeenCalledWith('products',data,expect.objectContaining({id:user.id}))
  })
  it('reports failed persistence without returning a successful mutation',async()=>{
    const management={createManagedResource:vi.fn().mockRejectedValue(new Error('private database detail'))}
    const api=createApp(repository,undefined,sessions,management)
    const response=await request(api).post('/api/admin/categories').set('Authorization',auth).send({name:'Fixture',slug:'fixture'}).expect(503)
    expect(response.body.ok).toBe(false)
    expect(JSON.stringify(response.body)).not.toContain('private database detail')
  })
  it('revokes a signed-in session on logout and rejects the token afterward', async () => {
    const sessions = createMemorySessions()
    const api = createApp(repository, undefined, sessions)
    repository.findByLoginIdentifier.mockResolvedValue({ ...user, password_hash: await bcrypt.hash(password, 4) })
    repository.findById.mockResolvedValue(user)
    const login = await request(api).post('/api/auth/login').send({ username, password }).expect(200)
    const authorization = `Bearer ${login.body.data.token}`
    await request(api).get('/api/admin').set('Authorization', authorization).expect(200)
    await request(api).post('/api/admin/logout').set('Authorization', authorization).expect(200)
    await request(api).get('/api/admin').set('Authorization', authorization).expect(401)
  })
  it('checks uploaded file contents even when the MIME type appears valid', async () => {
    await request(admin).post('/api/uploads').set('Authorization', auth)
      .attach('image', Buffer.from('<svg></svg>'), { filename: 'sample.png', contentType: 'image/png' }).expect(400)
  })
  it('prevents bcrypt truncation and short passwords', () => {
    expect(newAdmin.safeParse({ username, password: 'x'.repeat(13) }).success).toBe(false)
    expect(newAdmin.safeParse({ username, password: 'é'.repeat(37) }).success).toBe(false)
    expect(newAdmin.safeParse({ username, password }).success).toBe(true)
    expect(newAdmin.safeParse({ username: 'ab!', password }).success).toBe(false)
    expect(newAdmin.parse({ username: 'Admin.GK', password }).username).toBe('admin.gk')
  })
})

describe('database safeguards', () => {
  it('rejects privileged and empty credentials', () => {
    expect(() => dbOptions('ROOT', password)).toThrow()
    expect(() => dbOptions('restricted', '')).toThrow()
    expect(dbOptions('restricted', password).multipleStatements).toBe(false)
  })
  it('rolls back and releases connections on error', async () => {
    const connection = { beginTransaction: vi.fn(), commit: vi.fn(), rollback: vi.fn(), release: vi.fn() }
    await expect(withTransaction({ getConnection: async () => connection }, () => {
      throw new Error('failure')
    })).rejects.toThrow('failure')
    expect(connection.commit).not.toHaveBeenCalled()
    expect(connection.rollback).toHaveBeenCalledOnce()
    expect(connection.release).toHaveBeenCalledOnce()
  })
  it('keeps the baseline and navigation aligned with safe seed data', () => {
    const read = name => readFileSync(new URL('../../database/' + name, import.meta.url), 'utf8')
    const baseline = read('schema.sql')
    const seed = read('seed.sql')
    expect(read('migrations/001_initial.sql')).toContain('email VARCHAR(254) NOT NULL UNIQUE')
    expect(baseline).toContain('username VARCHAR(32) CHARACTER SET ascii COLLATE ascii_general_ci UNIQUE')
    expect(baseline).toContain('email VARCHAR(254) NULL UNIQUE')
    expect(read('migrations/009_username_authentication.sql')).toMatch(/ADD COLUMN IF NOT EXISTS username VARCHAR\(32\)/)
    expect(baseline.match(/CREATE TABLE /g)).toHaveLength(21)
    expect(baseline + seed).not.toMatch(/\b(DROP|TRUNCATE|DELETE|REPLACE)\b/i)
    expect(seed).not.toMatch(/INSERT INTO (users|products|offers)\b/i)
    for (const { name, slug } of categories) expect(seed).toContain("'" + name + "', '" + slug + "'")
    for (const brand of brands) expect(seed).toContain("'" + brand + "'")
  })
  it('keeps the product catalogue migration additive and free of seeded inventory', () => {
    const migration = readFileSync(new URL('../../database/migrations/002_product_catalogue_fields.sql', import.meta.url), 'utf8')
    expect(migration).toMatch(/ALTER TABLE products[\s\S]*ADD COLUMN product_code/)
    expect(migration).toMatch(/CREATE TABLE product_packaging_sizes/)
    expect(migration).not.toMatch(/\b(DROP|TRUNCATE|DELETE|REPLACE|INSERT INTO products)\b/i)
  })
  it('keeps the product detail migration additive and free of invented records', () => {
    const migration = readFileSync(new URL('../../database/migrations/003_product_details.sql', import.meta.url), 'utf8')
    expect(migration).toMatch(/CREATE TABLE product_variants/)
    expect(migration).toMatch(/CREATE TABLE product_documents/)
    expect(migration).not.toMatch(/\b(DROP|TRUNCATE|DELETE|REPLACE|INSERT INTO products)\b/i)
  })
})

// Phase 8 isolated route fixtures; nothing is written to the store database.
describe('verified shade and palette routes',()=>{
  it('accepts bounded filters, pagination and read-only detail requests',async()=>{
    const item={slug:'fixture-shade',name:'Fixture shade',hex:'#123456',code:'FIXTURE',brand:{name:'Fixture brand',slug:'fixture-brand'}}
    const result={items:[item],total:1,page:1,pageSize:12}
    const fixture={colours:vi.fn(async()=>result),colour:vi.fn(async slug=>slug==='fixture-shade'?item:null),colourProducts:vi.fn(async()=>({items:[],total:0,page:1,pageSize:24})),palettes:vi.fn(async()=>({items:[{slug:'fixture-palette',name:'Fixture palette'}],total:1})),palette:vi.fn(async slug=>slug==='fixture-palette'?{slug,name:'Fixture palette',colours:[item]}:null)}
    const isolated=createApp(fixture)
    await request(isolated).get('/api/colours?q=fixture&family=Blues&brand=fixture-brand&finish=matte&pageSize=12').expect(200).expect({ok:true,data:result})
    expect(fixture.colours).toHaveBeenCalledWith({q:'fixture',family:'Blues',brand:'fixture-brand',finish:'matte',page:1,pageSize:12,sort:'name-asc'})
    await request(isolated).get('/api/colours?pageSize=49').expect(400)
    await request(isolated).get('/api/colours?sort=unsafe').expect(400)
    await request(isolated).get('/api/colours/fixture-shade').expect(200)
    await request(isolated).get('/api/colours/missing').expect(404)
    await request(isolated).get('/api/colours/fixture-shade/products').expect(200)
    await request(isolated).get('/api/colours/missing/products').expect(404)
    await request(isolated).get('/api/palettes').expect(200)
    await request(isolated).get('/api/palettes/fixture-palette').expect(200)
    await request(isolated).get('/api/palettes/missing').expect(404)
  })
  it.each(['colours','colours/fixture-shade','palettes/fixture-palette'])('fails closed without database at %s',async path=>{
    await request(app).get('/api/'+path).expect(503)
  })
  it('adds verified shade publication without inserting or removing store data',()=>{
    const migration=readFileSync(new URL('../../database/migrations/004_colour_gallery.sql',import.meta.url),'utf8')
    expect(migration).toContain("DEFAULT 'draft'");expect(migration).toContain('CREATE TABLE colour_products');expect(migration).not.toMatch(/\b(DROP|TRUNCATE|DELETE|REPLACE|INSERT INTO)\b/i)
  })
})
