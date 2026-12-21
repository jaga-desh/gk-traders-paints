import { beforeAll,afterAll,describe,it,expect } from 'vitest'
import { randomUUID,randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import request from 'supertest'
import { createApp } from '../../backend/src/app.js'
import { createMemorySessions } from '../../backend/src/services/session-store.js'
import { database,closeDatabase } from '../../backend/src/config/database.js'
import { env } from '../../backend/src/config/env.js'
import { store } from '../../backend/src/models/store.js'
import { createManagedResource,updateManagedResource } from '../../backend/src/models/admin-management.js'
import { importTemplate,previewProductImport,commitProductImport } from '../../backend/src/services/product-import.js'
import { readCatalogue,saveCatalogue,publicCatalogue } from '../../backend/src/services/digital-catalogue.js'
import { defaultCatalogue,catalogueProductQuery } from '../../shared/digitalCatalogue.js'

const tag='catalogue-test-'+randomUUID().slice(0,8)
let db,actor,brand,category,product,previous,mutexExisted
const username='ct_'+randomUUID().replaceAll('-','').slice(0,20)
const password=randomBytes(32).toString('base64url')
const query={q:'',categories:[],brands:[],finishes:[],surfaces:[],applications:[],sizes:[],ids:[],sort:'name-asc',page:1,pageSize:24}
const csv = suffix=>importTemplate+`Isolated ${tag}-${suffix},${tag}-${suffix},${tag}-${suffix},${brand.slug},${category.slug},Isolated test record only,1L|4L,,,,,`
beforeAll(async()=>{
  const localIsolated=['127.0.0.1','localhost','::1'].includes(env.DB_HOST)&&env.DB_NAME.startsWith('gk_test_')
  const tidbIsolated=process.env.GK_VERIFIED_TIDB_TEST==='true'&&process.env.GK_VERIFIED_TIDB_SCHEMA==='gk_test_tidb_20261220'&&
    env.DB_HOST===process.env.DB_INTEGRATION_HOST&&env.DB_PORT===4000&&env.DB_TLS==='true'&&env.DB_USER.endsWith('.gk_test_20261220')
  if((!localIsolated&&!tidbIsolated)||env.DB_NAME!==process.env.DB_INTEGRATION_NAME)throw new Error('Exact isolated integration schema required')
  db=database()
  const [[identity]]=await db.query('SELECT DATABASE() AS name')
  if(identity.name!==env.DB_NAME)throw new Error('Unexpected database identity')
  const [[b]]=await db.query("SELECT id,slug FROM brands WHERE status='active' ORDER BY id LIMIT 1");brand=b
  const [[c]]=await db.query("SELECT id,slug FROM categories WHERE status='active' ORDER BY id LIMIT 1");category=c
  const [old]=await db.query("SELECT setting_key,setting_value,updated_by FROM business_settings WHERE setting_key IN ('digitalCatalogue','productImportMutex')")
  previous=old.find(row=>row.setting_key==='digitalCatalogue');mutexExisted=old.some(row=>row.setting_key==='productImportMutex')
  const [user]=await db.execute("INSERT INTO users(username,password_hash,role_id,status) SELECT ?,?,id,'active' FROM roles WHERE code='admin'",[username,await bcrypt.hash(password,12)]);actor={id:user.insertId,role:'admin'}
})
afterAll(async()=>{
  if(actor){
    // Delete only fixtures owned by this run on the explicitly guarded test schema.
    await db.execute('DELETE FROM audit_logs WHERE actor_id=?',[actor.id])
    await db.execute('DELETE cp FROM colour_products cp JOIN colours c ON c.id=cp.colour_id WHERE c.slug=?',[tag])
    await db.execute('DELETE FROM colours WHERE slug=?',[tag])
    await db.execute('DELETE ps FROM product_packaging_sizes ps JOIN products p ON p.id=ps.product_id WHERE p.slug LIKE ?',[tag+'%'])
    await db.execute('DELETE FROM products WHERE slug LIKE ?',[tag+'%'])
    if(previous)await db.execute("UPDATE business_settings SET setting_value=?,updated_by=? WHERE setting_key='digitalCatalogue'",[typeof previous.setting_value==='string'?previous.setting_value:JSON.stringify(previous.setting_value),previous.updated_by])
    else await db.execute("DELETE FROM business_settings WHERE setting_key='digitalCatalogue'")
    if(!mutexExisted)await db.execute("DELETE FROM business_settings WHERE setting_key='productImportMutex'")
    await db.execute('DELETE FROM users WHERE id=?',[actor.id])
  }
  await closeDatabase()
})
describe('isolated product and catalogue persistence',()=>{
  it('creates a real draft, rejects public visibility, then explicitly publishes it',async()=>{
    product=await createManagedResource('products',{name:`Isolated ${tag}`,slug:tag,brandId:Number(brand.id),categoryId:Number(category.id),status:'draft',packaging:['1L','4L']},actor)
    expect(await store.product(tag)).toBeUndefined()
    await updateManagedResource('products',product.id,{status:'published',expectedUpdatedAt:new Date(product.updated_at).toISOString()},actor)
    expect(await store.product(tag)).toMatchObject({name:`Isolated ${tag}`,priceInr:null,sizes:['1L','4L']})
    expect((await store.homeproducts()).find(row=>row.slug===tag)).toMatchObject({sizes:['1L','4L']})
    expect((await store.products({...query,brands:[brand.slug],categories:[category.slug]})).items.some(row=>row.slug===tag)).toBe(true)
  })
  it('shows a shade relationship only after publication and only for published products',async()=>{
    const shade=await createManagedResource('colours',{slug:tag,name:'Isolated test swatch',brandId:Number(brand.id),code:tag,hexValue:'#AABBCC',family:'Blue',status:'draft',productIds:[Number(product.id)]},actor)
    expect((await store.colourProducts(tag,query)).total).toBe(0)
    await updateManagedResource('colours',shade.id,{status:'published',expectedUpdatedAt:new Date(shade.updated_at).toISOString()},actor)
    const response=await request(createApp()).get('/api/colours/'+tag+'/products').expect(200)
    expect(response.body.data.items.map(item=>item.slug)).toEqual([tag])
  })
  it('authenticates an isolated admin and previews CSV and ordered products using the real read APIs',async()=>{
    const app=createApp(undefined,undefined,createMemorySessions())
    const session=await request(app).post('/api/auth/login').send({username,password}).expect(200)
    const auth='Bearer '+session.body.data.token
    const options=await request(app).get('/api/admin/products/options').set('Authorization',auth).expect(200)
    expect(options.body.data.brands.map(row=>row.slug)).toContain(brand.slug)
    expect(options.body.data.categories.map(row=>row.slug)).toContain(category.slug)
    const preview=await request(app).post('/api/admin/products/import/preview').set('Authorization',auth).send({csv:csv('preview')}).expect(200)
    expect(preview.body.data.valid).toBe(true)
    const [[count]]=await db.execute('SELECT COUNT(*) total FROM products WHERE slug=?',[tag+'-preview'])
    expect(Number(count.total)).toBe(0)
    const listing=await request(app).post('/api/admin/catalogue/preview').set('Authorization',auth).send({config:{...defaultCatalogue,mode:'selected',productIds:[product.id]},page:1}).expect(200)
    expect(listing.body.data.items.map(item=>item.slug)).toEqual([tag])
    await request(app).post('/api/admin/logout').set('Authorization',auth).expect(200)
    await request(app).get('/api/admin/products/options').set('Authorization',auth).expect(401)
  })
  it('imports verified CSV into persisted drafts and rejects repeated import',async()=>{
    const source=csv('import'),preview=await previewProductImport(source)
    expect(preview.valid).toBe(true)
    const result=await commitProductImport(source,preview.digest,actor)
    expect(result.imported).toBe(1)
    const [[saved]]=await db.execute('SELECT status,price_inr FROM products WHERE id=?',[result.ids[0]])
    expect(saved).toMatchObject({status:'draft',price_inr:null})
    expect(await store.product(tag+'-import')).toBeUndefined()
    await expect(commitProductImport(source,preview.digest,actor)).rejects.toMatchObject({code:'IMPORT_REVIEW_REQUIRED'})
  })
  it('serializes concurrent imports and creates exactly one draft',async()=>{
    const source=csv('concurrent'),preview=await previewProductImport(source)
    const results=await Promise.allSettled([commitProductImport(source,preview.digest,actor),commitProductImport(source,preview.digest,actor)])
    expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1)
    const [[count]]=await db.execute('SELECT COUNT(*) count FROM products WHERE slug=?',[tag+'-concurrent'])
    expect(Number(count.count)).toBe(1)
  })
  it('rolls back all imported products if audit persistence fails',async()=>{
    const source=csv('rollback'),preview=await previewProductImport(source)
    await expect(commitProductImport(source,preview.digest,{id:999999999})).rejects.toMatchObject({code:'IMPORT_ACTOR_UNAVAILABLE',status:403})
    const [[count]]=await db.execute('SELECT COUNT(*) count FROM products WHERE slug=?',[tag+'-rollback'])
    expect(Number(count.count)).toBe(0)
  })
  it('keeps catalogue drafts private and applies selection and ordering only on publication',async()=>{
    const [[imported]]=await db.execute('SELECT id,updated_at FROM products WHERE slug=?',[tag+'-import'])
    const before=await readCatalogue(),config={...defaultCatalogue,title:'Isolated test catalogue',mode:'selected',productIds:[String(imported.id),product.id],sections:[{title:'Isolated section',brandSlug:brand.slug}]}
    const saved=await saveCatalogue({config,expectedVersion:before.version,action:'draft'},actor)
    expect((await publicCatalogue()).title).not.toBe(config.title)
    await expect(saveCatalogue({config,expectedVersion:saved.version,action:'publish'},actor)).rejects.toMatchObject({code:'CATALOGUE_PRODUCT_UNAVAILABLE'})
    await updateManagedResource('products',imported.id,{status:'published',expectedUpdatedAt:new Date(imported.updated_at).toISOString()},actor)
    const published=await saveCatalogue({config,expectedVersion:saved.version,action:'publish'},actor)
    expect((await publicCatalogue()).title).toBe(config.title)
    const result=await store.products(catalogueProductQuery(published.published,query))
    expect(result.items.map(item=>item.id)).toEqual(config.productIds)
    const app=createApp()
    const getIds=async path=>(await request(app).get('/api/'+path).expect(200)).body.data.items.map(item=>item.id)
    expect(await getIds('catalogue/products')).toEqual(config.productIds)
    expect(await getIds('catalogue/products?sort=name-asc')).toEqual([...config.productIds].reverse())
    const excluded=await saveCatalogue({config:{...config,mode:'all',productIds:[product.id],excludedIds:[String(imported.id)]},expectedVersion:published.version,action:'publish'},actor)
    expect(await getIds('catalogue/products?ids='+config.productIds.join(','))).toEqual([product.id])
    expect(await getIds('products?ids='+config.productIds.join(','))).toHaveLength(2)
    await expect(saveCatalogue({config,expectedVersion:0,action:'draft'},actor)).rejects.toMatchObject({code:'UPDATE_CONFLICT'})
    await saveCatalogue({config,expectedVersion:excluded.version,action:'unpublish'},actor)
    expect((await publicCatalogue()).enabled).toBe(false)
    expect(await getIds('catalogue/products')).toEqual([])
  })
  it('records imports and publication through the existing audit system',async()=>{
    const [rows]=await db.execute('SELECT action_name FROM audit_logs WHERE actor_id=?',[actor.id])
    expect(rows.map(row=>row.action_name)).toEqual(expect.arrayContaining(['products_csv_imported','catalogue_publish','catalogue_unpublish','products_created','products_updated']))
  })
})
