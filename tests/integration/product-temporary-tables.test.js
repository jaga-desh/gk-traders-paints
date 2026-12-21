import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import mysql from 'mysql2/promise'
import * as config from '../../backend/src/config/database.js'
import { closeDatabase } from '../../backend/src/config/database.js'
import { env } from '../../backend/src/config/env.js'
import { createVariant, updateVariant, adjustInventory, listInventoryHistory } from '../../backend/src/models/admin-management.js'
import { publicCatalogue, saveCatalogue } from '../../backend/src/services/digital-catalogue.js'
import { defaultCatalogue } from '../../shared/digitalCatalogue.js'

// The canonical test schema predates 008. Only this connection sees these
// reduced fixtures. There is no migration marker and no DDL on persistent tables.
let connection
const tidbIsolated=process.env.GK_VERIFIED_TIDB_TEST==='true'&&process.env.GK_VERIFIED_TIDB_SCHEMA==='gk_test_tidb_20261220'
const actor={id:1,role:'admin'}
beforeAll(async()=>{
  const localIsolated=env.DB_HOST==='127.0.0.1'&&env.DB_NAME.startsWith('gk_test_')
  const verifiedTidb=tidbIsolated&&
    env.DB_HOST===process.env.DB_INTEGRATION_HOST&&env.DB_PORT===4000&&env.DB_TLS==='true'&&env.DB_USER.endsWith('.gk_test_20261220')
  if((!localIsolated&&!verifiedTidb)||env.DB_NAME!==process.env.DB_INTEGRATION_NAME||env.DB_NAME===process.env.DB_INTEGRATION_CLIENT_NAME)
    throw new Error('An exact isolated MariaDB or TiDB test schema is required')
  connection=await mysql.createConnection(config.dbOptions())
  const [[identity]]=await connection.query('SELECT DATABASE() AS db')
  if(identity.db!==env.DB_NAME)throw new Error('Unexpected test connection')
  const tables={
    products:'id BIGINT PRIMARY KEY,status VARCHAR(20),stock_tracking_enabled BOOLEAN,stock_quantity DECIMAL(12,3),low_stock_threshold DECIMAL(12,3),updated_at DATETIME(3)',
    product_variants:`id BIGINT PRIMARY KEY AUTO_INCREMENT,product_id BIGINT,variant_code VARCHAR(140),sku VARCHAR(100) UNIQUE,
      size_label VARCHAR(80),colour_name VARCHAR(140),shade_code VARCHAR(80),colour_hex CHAR(7),price_inr DECIMAL(12,2),
      availability VARCHAR(100),status VARCHAR(20),sort_order INT,stock_tracking_enabled BOOLEAN,stock_quantity DECIMAL(12,3),
      low_stock_threshold DECIMAL(12,3),finish VARCHAR(100),packaging_quantity DECIMAL(10,3),packaging_unit VARCHAR(24),
      updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),UNIQUE(product_id,variant_code)`,
    inventory_adjustments:`id BIGINT PRIMARY KEY AUTO_INCREMENT, product_id BIGINT,variant_id BIGINT,changed_by BIGINT,
      previous_quantity DECIMAL(12,3),adjustment_quantity DECIMAL(12,3),new_quantity DECIMAL(12,3),reason VARCHAR(240),
      created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),CHECK(new_quantity>=0)`,
    users:'id BIGINT PRIMARY KEY,display_name VARCHAR(160),email VARCHAR(254)',
    media_assets:'id BIGINT PRIMARY KEY,filename CHAR(36),mime_type VARCHAR(100)',
    business_settings:'setting_key VARCHAR(140) PRIMARY KEY,setting_value JSON,updated_by BIGINT,updated_at DATETIME(3)',
    audit_logs:`actor_id BIGINT,action_name VARCHAR(100),resource_type VARCHAR(100),resource_id BIGINT,details JSON,
      action VARCHAR(100),entity_type VARCHAR(100),entity_id VARCHAR(100)`
  }
  for(const [name,columns] of Object.entries(tables)){
    await connection.query(`CREATE TEMPORARY TABLE ${name} (${columns}) ENGINE=InnoDB`)
  }
  await connection.query("INSERT INTO products(id,status,stock_tracking_enabled,updated_at) VALUES (1,'published',1,UTC_TIMESTAMP(3))")
  // Pin pool consumers to this session. Every SQL query and transaction is real.
  const session={
    execute:connection.execute.bind(connection),beginTransaction:connection.beginTransaction.bind(connection),
    commit:connection.commit.bind(connection),rollback:connection.rollback.bind(connection),release:()=>{}
  }
  vi.spyOn(config,'database').mockReturnValue({...session,getConnection:async()=>session})
})
afterAll(async()=>{
  vi.restoreAllMocks()
  if(connection)await connection.end()
  await closeDatabase()
})

describe('product services with session-only MariaDB fixtures',()=>{
  it('keeps variant attributes unknown until entered, then requires size, SKU and price to publish',async()=>{
    const variant=await createVariant('1',{variantCode:'isolated-option',stockTrackingEnabled:true},actor)
    expect(variant).toMatchObject({price_inr:null,stock_quantity:null,shade_code:null,status:'draft'})
    const expectedUpdatedAt=new Date(variant.updated_at).toISOString()
    await expect(updateVariant('1',variant.id,{expectedUpdatedAt,status:'published'},actor)).rejects.toMatchObject({code:'VARIANT_INCOMPLETE'})
    const saved=await updateVariant('1',variant.id,{expectedUpdatedAt,status:'published',sizeLabel:'1L',sku:'test-only',priceInr:'11.00',colourName:'Isolated swatch'},actor)
    expect(saved).toMatchObject({price_inr:'11.00',status:'published',sku:'test-only',size_label:'1L',colour_name:'Isolated swatch'})
  })
  it('requires verified opening stock, saves history and rolls back an invalid reduction',async()=>{
    const adjust=(mode,quantity)=>adjustInventory({itemType:'product',itemId:1,mode,quantity,reason:'Isolated quantity test'},actor)
    await expect(adjust('increase','1')).rejects.toMatchObject({code:'STOCK_NOT_CONFIGURED'})
    expect(await adjust('set','2')).toMatchObject({previousQuantity:null,newQuantity:'2.000'})
    expect(await adjust('decrease','0.5')).toMatchObject({newQuantity:'1.500'})
    await expect(adjust('decrease','2')).rejects.toMatchObject({code:'STOCK_QUANTITY_INVALID'})
    const history=await listInventoryHistory('product','1')
    expect(history.map(row=>row.new_quantity)).toEqual(['1.500','2.000'])
    const [[record]]=await connection.query('SELECT stock_quantity FROM products WHERE id=1')
    expect(record.stock_quantity).toBe('1.500')
  })
  it('checks cover metadata and reveals an approved WebP URL only while published',async()=>{
    if(tidbIsolated){
      // TiDB local temporary table transactions can fail with an assertion at
      // commit. Exercise this workflow against real isolated TiDB tables.
      vi.restoreAllMocks()
      const db=config.database(),filename=randomUUID(),username='cover_'+randomUUID().replaceAll('-','').slice(0,18)
      const [[old]]=await db.query("SELECT setting_value,updated_by FROM business_settings WHERE setting_key='digitalCatalogue'")
      const [user]=await db.execute("INSERT INTO users(username,password_hash,role_id,status) SELECT ?,?,id,'active' FROM roles WHERE code='admin'",
        [username,await bcrypt.hash(randomBytes(32).toString('hex'),12)])
      const realActor={id:user.insertId,role:'admin'}
      let webpId,pdfId
      try{
        const add=async(mime,name)=>{
          const [row]=await db.execute(`INSERT INTO media_assets (filename,media_type,storage_path,original_name,mime_type,size_bytes,sha256,uploaded_by)
            VALUES (?,'offer-artwork',?,?,?,?,?,?)`,[name,'isolated/'+name,name,mime,1,'0'.repeat(64),realActor.id])
          return String(row.insertId)
        }
        webpId=await add('image/webp',filename);pdfId=await add('application/pdf',randomUUID())
        const draft={...defaultCatalogue,coverAssetId:webpId}
        const save=(settings,action,expectedVersion)=>saveCatalogue({config:settings,action,expectedVersion},realActor)
        const version=old?.setting_value ? (typeof old.setting_value==='string'?JSON.parse(old.setting_value):old.setting_value).version : 0
        await expect(save({...draft,coverAssetId:pdfId},'draft',version)).rejects.toMatchObject({code:'CATALOGUE_COVER_UNAVAILABLE'})
        await save(draft,'draft',version)
        expect((await publicCatalogue()).coverImage).toBeNull()
        await save(draft,'publish',version+1)
        expect((await publicCatalogue()).coverImage).toBe('/api/media/'+filename+'.webp')
        await save(draft,'unpublish',version+2)
        expect((await publicCatalogue()).coverImage).toBeNull()
      }finally{
        await db.execute('DELETE FROM audit_logs WHERE actor_id=?',[realActor.id])
        if(old)await db.execute("UPDATE business_settings SET setting_value=?,updated_by=? WHERE setting_key='digitalCatalogue'",
          [typeof old.setting_value==='string'?old.setting_value:JSON.stringify(old.setting_value),old.updated_by])
        else await db.execute("DELETE FROM business_settings WHERE setting_key='digitalCatalogue'")
        if(webpId)await db.execute('DELETE FROM media_assets WHERE id=?',[webpId])
        if(pdfId)await db.execute('DELETE FROM media_assets WHERE id=?',[pdfId])
        await db.execute('DELETE FROM users WHERE id=?',[realActor.id])
      }
      return
    }
    const filename=randomUUID()
    await connection.execute("INSERT INTO media_assets VALUES (1,?,'image/webp'),(2,?,'application/pdf')",[filename,randomUUID()])
    const draft={...defaultCatalogue,coverAssetId:'1'}
    const save=(config,action,expectedVersion)=>saveCatalogue({config,action,expectedVersion},actor)
    await expect(save({...draft,coverAssetId:'2'},'draft',0)).rejects.toMatchObject({code:'CATALOGUE_COVER_UNAVAILABLE'})
    await save(draft,'draft',0)
    expect((await publicCatalogue()).coverImage).toBeNull()
    await save(draft,'publish',1)
    expect((await publicCatalogue()).coverImage).toBe('/api/media/'+filename+'.webp')
    await save(draft,'unpublish',2)
    expect((await publicCatalogue()).coverImage).toBeNull()
  })
})
