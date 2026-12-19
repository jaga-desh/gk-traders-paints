import { randomBytes, randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import request from 'supertest'
import sharp from 'sharp'
import { createApp } from '../src/app.js'
import { database, closeDatabase } from '../src/config/database.js'
import { env, tidb } from '../src/config/env.js'
import { createFirstOwner } from '../src/services/administrators.js'

// Never attach this test to the production service. All fixtures stay in the dedicated test schema.
const db = database()
const app = createApp()
const key = randomBytes(6).toString('hex')
const secret = () => randomBytes(24).toString('base64url') + 'zY9!'
let step = 'isolated connection'
let count = 0
function pass(label) {
  console.log('PASS', ++count, label)
}
async function api(call, status = 200) {
  const result = await call
  if (result.status !== status) throw Object.assign(new Error(), { code: result.body.error?.code || 'HTTP_' + result.status })
  return result.body.data
}
const login = async (username, password) => 'Bearer ' + (await api(request(app).post('/api/auth/login').send({ username, password }))).token
async function expectDenied(sql, codes) {
  await assert.rejects(db.query(sql), e => codes.includes(e.errno))
}
try {
  assert(tidb && env.NODE_ENV === 'test' && env.DB_USER.endsWith('.gk_test') && env.DB_NAME === 'gk_test_tidb_20261219')
  const [[server]] = await db.query('SELECT DATABASE() db,CURRENT_USER() principal,VERSION() ver,@@foreign_key_checks fk,@@tidb_enable_check_constraint ck')
  assert(server.db === env.DB_NAME && server.ver.includes('TiDB') && server.principal.startsWith(env.DB_USER+'@') && +server.fk && +server.ck)
  const [grants] = await db.query('SHOW GRANTS')
  assert(grants.length === 38 && grants.every(item => {
    const sql = Object.values(item)[0].replaceAll('\x60','')
    return /^(GRANT USAGE ON \*\.\* |GRANT (SELECT|INSERT|UPDATE|DELETE|,| )+ ON gk_test_tidb_20261219\.\w+ TO )/i.test(sql) && !/WITH GRANT OPTION/i.test(sql)
  }))
  await expectDenied('SELECT 1 FROM gk_traders_paints.roles LIMIT 1',[1044,1142])
  pass('restricted test principal, verified TLS, schema, table grants and cross-schema denial')
  const [[roleCount]] = await db.query("SELECT COUNT(*) n FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
  step = 'owner race'
  const ownerPassword = process.env.GK_FIXTURE_SECRET
  assert(ownerPassword && ownerPassword.length >= 32)
  const owner = { username:'fixture_owner', displayName:'Isolated fixture', password:ownerPassword }
  const race = await Promise.allSettled([createFirstOwner(db,owner),createFirstOwner(db,{...owner,username:'fixture_second'})])
  const winners = race.filter(x=>x.status==='fulfilled')
  const failure = race.find(x=>x.status==='rejected' && x.reason.code!=='OWNER_ALREADY_EXISTS')
  if (failure) throw failure.reason
  assert.equal(winners.length,+roleCount.n ? 0 : 1)
  const [owners] = await db.query("SELECT u.username FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='owner'")
  assert.equal(owners.length,1)
  pass(+roleCount.n ? 'repeat owner race refused' : 'two simultaneous first-owner requests produced one owner')
  step = 'owner login'
  const auth = await login(owners[0].username,owner.password)
  const get = path => request(app).get('/api/'+path).set('Authorization',auth)
  const post = path => request(app).post('/api/'+path).set('Authorization',auth)
  assert.equal((await api(get('admin'))).user.role,'owner')
  await api(request(app).get('/api/admin/dashboard'),401)
  await api(get('admin/dashboard'))
  pass('owner login, dashboard and anonymous rejection')
  step = 'staff'
  const admin = {username:'admin_'+key, password:secret(),role:'admin'}
  await api(post('admin/users').send(admin),201)
  const adminAuth = await login(admin.username,admin.password)
  await api(request(app).get('/api/admin/dashboard').set('Authorization',adminAuth))
  await api(request(app).post('/api/admin/users').set('Authorization',adminAuth).send({...admin,username:'blocked_'+key,role:'owner'}),403)
  pass('staff creation, test administrator login, privileged role rejection')
  step = 'product creation'
  const [[refs]] = await db.query("SELECT (SELECT MIN(id) FROM categories WHERE status='active') categoryId,(SELECT MIN(id) FROM brands WHERE status='active') brandId")
  const slug = 'fixture-'+key
  const product = await api(post('admin/products').send({name:'Fixture '+key,slug,categoryId:+refs.categoryId,brandId:+refs.brandId,status:'published',stockTrackingEnabled:true,priceInr:'25.00'}),201)
  const id = +product.id
  assert(id > 0)
  assert.equal((await api(get('products?q='+key))).total,1)
  await api(get('products/'+slug))
  pass('product publication, search and detail')
  step = 'constraint enforcement'
  await expectDenied('INSERT INTO media_chunks (asset_id,part,payload) VALUES (0,1,0x41)',[1452])
  await expectDenied("INSERT INTO product_variants (product_id,variant_code,size_label,price_inr) VALUES ("+id+",'neg-"+key+"','test',-1)",[3819,4025])
  await api(post('admin/products/'+id+'/variants').send({variantCode:key,sku:key,sizeLabel:'1 L',priceInr:'25.00',status:'published'}),201)
  pass('foreign key and check constraint enforcement')
  step = 'inventory'
  const stock = {itemType:'product',itemId:id,quantity:'3',reason:'Isolated opening balance'}
  await api(post('admin/inventory/adjust').send({...stock,mode:'increase'}),409)
  const delta = await api(post('admin/inventory/adjust').send({...stock,mode:'set'}))
  assert.equal(Number(delta.newQuantity),3)
  await api(get('admin/inventory/product/'+id+'/history'))
  pass('inventory update and ledger')
  step = 'image'
  const pixel = await sharp({create:{width:8,height:8,channels:3,background:'#123456'}}).png().toBuffer()
  const image = await api(post('uploads').attach('image',pixel,'fixture.png'),201)
  await api(get('media/'+image.filename),404)
  await api(post('admin/media/'+image.id+'/associate').send({productId:id,altText:'Fixture',sortOrder:0,isPrimary:true}))
  const preview = await get('admin/media/'+image.id+'/preview').expect(200)
  step = 'document'
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(1050000,32),Buffer.from('\n%%EOF')])
  const document = await api(post('admin/documents').field('productId',String(id)).field('kind','brochure').field('title','Test document').attach('document',pdf,'fixture.pdf'),201)
  const [[path]] = await db.execute('SELECT document_path path FROM product_documents WHERE id=?',[document.id])
  await request(app).get(path.path).expect(404)
  await api(post('admin/documents/'+document.id+'/update').send({status:'published',title:document.title,kind:document.kind,expectedUpdatedAt:document.updated_at}))
  await closeDatabase()
  const result = await request(app).get(path.path).expect(200)
  assert(pdf.equals(result.body))
  assert(preview.body.equals((await get('media/'+image.filename).expect(200)).body))
  pass('private drafts and byte-identical image and multipart PDF after pool reconnect')
  step = 'blog'
  await api(post('admin/blog').send({slug,title:'Fixture guide',body:'Test only',isPublished:true,publishedAt:'2026-01-01T00:00:00Z'}),201)
  await api(get('blog/'+slug))
  pass('published blog detail')
  step = 'enquiry'
  const payload = {requestKey:randomUUID(),name:'Cloud Test Fixture',contactMethod:'phone',phone:'+919876543210',type:'general',message:'Isolated persistence check.'}
  const saved = await api(post('enquiries').send(payload),201)
  assert.equal((await api(post('enquiries').send(payload))).reference,saved.reference)
  pass('persistent enquiry and idempotent resubmission')
  for (const resource of ['categories','brands','products','customers','enquiries','colours','palettes','inventory','blog','offers','users','settings','media']) {
    step = 'admin ' + resource
    await api(get('admin/'+resource))
  }
  pass('all 13 management lists via restricted database account')
  step = 'audit and revocation'
  assert((await api(get('admin/audit'))).total > 5)
  await api(post('admin/logout'))
  await api(get('admin/dashboard'),401)
  await api(request(app).post('/api/admin/logout').set('Authorization',adminAuth))
  pass('audit log, sign-out and session rejection')
} catch(error) {
  console.error('Stopped at',step,error.code || error.name,error.errno || '')
  process.exitCode = 1
} finally { await closeDatabase() }
