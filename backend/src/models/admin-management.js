import { database, withTransaction } from '../config/database.js'
import { ApiError } from '../utils/http.js'
import { audit } from './admin-store.js'
import bcrypt from 'bcrypt'
import { validateBusinessSettings } from '../services/business.js'
import { can } from '../services/admin-permissions.js'
import { stockChange } from '../utils/inventory.js'
import { tidb } from '../config/env.js'
import { sameUtcInstant } from '../utils/utc-time.js'

const definitions = Object.freeze({
  products: { table:'products', fields:{
    name:'name',slug:'slug',sku:'sku',categoryId:'category_id',brandId:'brand_id',description:'description',
    shortDescription:'short_description',paintType:'paint_type',surfaceType:'surface_type',finish:'finish',
    coverage:'coverage',recommendedCoats:'recommended_coats',dryingTime:'drying_time',
    applicationMethod:'application_method',priceInr:'price_inr',featured:'featured',
    stockTrackingEnabled:'stock_tracking_enabled',lowStockThreshold:'low_stock_threshold',status:'status',specifications:'specifications'
  }, relations:['packaging'] },
  categories: { table:'categories', fields:{name:'name',slug:'slug',description:'description',imagePath:'image_path',sortOrder:'sort_order',status:'status'} },
  brands: { table:'brands', fields:{name:'name',slug:'slug',publicDescription:'public_description',websiteUrl:'website_url',logoPath:'logo_path',sortOrder:'sort_order',status:'status'} },
  colours: { table:'colours', fields:{name:'name',slug:'slug',code:'code',hexValue:'hex_value',family:'family',finish:'finish',description:'description',brandId:'brand_id',status:'status'}, relations:['productIds'] },
  palettes: { table:'colour_palettes', fields:{name:'name',slug:'slug',description:'description',status:'status'}, relations:['colourIds'] },
  offers: { table:'offers', fields:{title:'title',slug:'slug',details:'details',offerType:'offer_type',discountType:'discount_type',discountValue:'discount_value',couponCode:'coupon_code',minimumPurchaseInr:'minimum_purchase_inr',maximumDiscountInr:'maximum_discount_inr',termsConditions:'terms_conditions',startsAt:'starts_at',endsAt:'ends_at',featured:'featured',status:'status'}, relations:['eligibleProductIds','eligibleCategoryIds','eligibleBrandIds'] },
  blog: { table:'blog_posts', fields:{title:'title',slug:'slug',excerpt:'excerpt',body:'body',coverImage:'cover_image',seoTitle:'seo_title',seoDescription:'seo_description',isPublished:'is_published',publishedAt:'published_at'} },
  customers: { table:'customers', fields:{name:'name',phone:'phone',email:'email',status:'status'} },
  loyalty: { table:'loyalty_members', fields:{status:'status'} },
  rewards: { table:'loyalty_rewards', fields:{name:'name',description:'description',pointsCost:'points_cost',status:'status'} },
  banners: { table:'homepage_banners', fields:{heading:'heading',description:'description',ctaLabel:'cta_label',ctaPath:'cta_path',mediaAssetId:'media_asset_id',isEnabled:'is_enabled',sortOrder:'sort_order',startsAt:'starts_at',endsAt:'ends_at'} }
})

const relationSpecs = Object.freeze({
  products: { packaging:{table:'product_packaging_sizes',owner:'product_id',value:'size_label',extra:'sort_order'} },
  colours: { productIds:{table:'colour_products',owner:'colour_id',value:'product_id'} },
  palettes: { colourIds:{table:'palette_colours',owner:'palette_id',value:'colour_id',extra:'position_index'} },
  offers: {
    eligibleProductIds:{table:'offer_products',owner:'offer_id',value:'product_id'},
    eligibleBrandIds:{table:'offer_brands',owner:'offer_id',value:'brand_id'},
    eligibleCategoryIds:{table:'offer_categories',owner:'offer_id',value:'category_id'}
  }
})

const idValue = value => String(value)
const databaseError = error => {
  if (error instanceof ApiError) return error
  if (error.code === 'ER_DUP_ENTRY') return new ApiError(409,'DUPLICATE_VALUE','A record with one of these values already exists.')
  if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_ROW_IS_REFERENCED_2') return new ApiError(409,'RELATED_RECORD','A selected record is unavailable or is still referenced.')
  return new ApiError(503,'ADMIN_WRITE_UNAVAILABLE','The requested change could not be saved. Check database readiness and permissions.')
}
async function hasUsernameColumn(connection) {
  try { await connection.execute('SELECT username FROM users LIMIT 0'); return true }
  catch (error) { if (error.code === 'ER_BAD_FIELD_ERROR') return false; throw error }
}

function toSqlValue(key,value) {
  if (value === undefined) return undefined
  if (value === null) return null
  if (key === 'specifications') return value == null ? null : JSON.stringify(value)
  if (key === 'startsAt' || key === 'endsAt' || key === 'publishedAt') return new Date(value).toISOString().slice(0,19).replace('T',' ')
  return value
}

async function applyRelations(connection, resource, id, input) {
  const relations = relationSpecs[resource] || {}
  for (const [key,spec] of Object.entries(relations)) {
    if (!Object.hasOwn(input,key)) continue
    const values = input[key] || []
    await connection.execute(`DELETE FROM ${spec.table} WHERE ${spec.owner}=?`,[id])
    for (const [index,value] of values.entries()) {
      if (spec.extra) await connection.execute(`INSERT INTO ${spec.table} (${spec.owner},${spec.value},${spec.extra}) VALUES (?,?,?)`,[id,value,index])
      else await connection.execute(`INSERT INTO ${spec.table} (${spec.owner},${spec.value}) VALUES (?,?)`,[id,value])
    }
  }
}

async function verifyPublished(connection, resource, input, current = {}) {
  const values = { ...current, ...Object.fromEntries(writeFields(resource,input)), ...input }
  if (resource === 'blog') {
    if (values.is_published && (!values.title?.trim() || !values.slug?.trim() || !values.body?.trim() || !values.published_at)) {
      throw new ApiError(422,'PUBLICATION_INCOMPLETE','A published guide requires a title, stable slug, body and publication date.')
    }
    return
  }
  if (values.status !== 'published' && !(resource === 'brands' && values.status === 'active') && !(resource === 'categories' && values.status === 'active')) return
  if (resource === 'products') {
    if (!values.name || !values.slug || !values.brand_id && !values.brandId || !values.category_id && !values.categoryId) {
      throw new ApiError(422,'PUBLICATION_INCOMPLETE','Choose a name, stable slug, active brand and active category before publishing.')
    }
    const [rows] = await connection.execute(`SELECT c.status AS category_status,b.status AS brand_status
      FROM categories c JOIN brands b ON b.id=? WHERE c.id=?`,[values.brand_id || values.brandId,values.category_id || values.categoryId])
    if (rows[0]?.category_status !== 'active' || rows[0]?.brand_status !== 'active') {
      throw new ApiError(422,'PUBLICATION_REFERENCE_UNAVAILABLE','Published products require an active category and brand.')
    }
  }
  if (resource === 'colours') {
    const brandId = values.brand_id || values.brandId
    if (!values.code || !/^#[\da-f]{6}$/i.test(values.hex_value || values.hexValue || '') || !brandId) {
      throw new ApiError(422,'SHADE_INCOMPLETE','A verified shade needs a manufacturer code, valid HEX value and brand.')
    }
    const [rows] = await connection.execute('SELECT status FROM brands WHERE id=?',[brandId])
    if (rows[0]?.status !== 'active') throw new ApiError(422,'SHADE_BRAND_UNAVAILABLE','A verified shade needs an active manufacturer brand.')
  }
  if (resource === 'palettes') {
    const [rows] = await connection.execute(`SELECT COUNT(*) AS total FROM palette_colours pc JOIN colours c ON c.id=pc.colour_id
      WHERE pc.palette_id=? AND c.status='published'`,[values.id || current.id || 0])
    if (Object.hasOwn(input,'colourIds') ? !input.colourIds.length : Number(rows[0]?.total) < 1) {
      throw new ApiError(422,'PALETTE_EMPTY','A published palette needs at least one verified published colour.')
    }
    if (input.colourIds?.length) {
      const [eligible] = await connection.execute(`SELECT COUNT(*) AS total FROM colours WHERE id IN (${input.colourIds.map(()=>'?').join(',')}) AND status='published'`,input.colourIds)
      if (Number(eligible[0]?.total) !== input.colourIds.length) throw new ApiError(422,'PALETTE_COLOURS_UNVERIFIED','Only verified published colours can be added to a public palette.')
    }
  }
  if (resource === 'offers') {
    const starts = new Date(values.starts_at || values.startsAt).getTime()
    const ends = new Date(values.ends_at || values.endsAt).getTime()
    if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) throw new ApiError(422,'OFFER_DATES_INVALID','Offer end time must be after its start time.')
    if (values.discount_type === 'percentage' && (!(Number(values.discount_value) > 0) || Number(values.discount_value) > 100)) {
      throw new ApiError(422,'OFFER_DISCOUNT_INVALID','Percentage discounts must be greater than zero and no more than 100.')
    }
    if (values.discount_type === 'fixed' && !(Number(values.discount_value) > 0)) throw new ApiError(422,'OFFER_DISCOUNT_INVALID','Fixed discounts must be greater than zero.')
  }
  if (resource === 'banners' && values.is_enabled) {
    const assetId=values.media_asset_id||values.mediaAssetId
    if (!assetId) throw new ApiError(422,'BANNER_IMAGE_REQUIRED','Upload and select a banner image before enabling publication.')
    const bannerAssetType=tidb?"media_purpose='homepage-banner'":"media_type='homepage-banner'"
    const [[asset]]=await connection.execute(`SELECT id FROM media_assets WHERE id=? AND ${bannerAssetType} AND mime_type='image/webp'`,[assetId])
    if (!asset) throw new ApiError(422,'BANNER_IMAGE_UNAVAILABLE','Choose an uploaded homepage banner image.')
    const start=values.starts_at||values.startsAt
    const end=values.ends_at||values.endsAt
    if (start&&end&&new Date(end)<=new Date(start)) throw new ApiError(422,'BANNER_DATE_RANGE','The end date must be later than the start date.')
  }
}

async function getRecord(connection, resource, id, lock = false) {
  const spec = definitions[resource]
  const selection=resource==='customers'?await customerSelection(connection):'*'
  const [rows] = await connection.execute(`SELECT ${selection} FROM ${spec.table} WHERE id=?${lock ? ' FOR UPDATE' : ''}`,[id])
  return rows[0]
}

async function customerSelection(connection){
  const [columns]=await connection.execute("SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='customers'")
  const legacy=columns.some(column=>column.name==='full_name')
  return legacy?"id,full_name AS name,phone,email,CASE WHEN is_active=1 THEN 'active' ELSE 'disabled' END AS status,created_at,updated_at":'id,name,phone,email,status,created_at,updated_at'
}

async function compatibleFields(connection,resource,fields){
  if(!['customers','offers','colours','brands'].includes(resource))return fields
  const [columns]=await connection.execute('SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[definitions[resource].table])
  const available=new Set(columns.map(column=>column.name))
  return fields.flatMap(([column,value])=>{
    if(resource==='customers'&&available.has('full_name')){
      if(column==='name')return [['full_name',value]]
      if(column==='status')return [['is_active',value==='active'?1:0]]
    }
    if(resource==='offers'&&column==='details'&&available.has('description'))return [[column,value],['description',value]]
    if(resource==='colours'&&column==='hex_value'&&available.has('hex_code'))return [[column,value],['hex_code',value]]
    if(resource==='brands'&&column==='logo_path'&&available.has('approved_logo_path'))return [[column,value],['approved_logo_path',value]]
    return [[column,value]]
  })
}

function writeFields(resource, input) {
  const spec = definitions[resource]
  const pairs = []
  for (const [key,column] of Object.entries(spec.fields)) {
    if (!Object.hasOwn(input,key)) continue
    pairs.push([column,toSqlValue(key,input[key])])
  }
  return pairs
}

export async function createManagedResource(resource,input,actor) {
  const spec=definitions[resource]
  if (!spec) throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource cannot be created here.')
  try {
    return await withTransaction(database(),async connection=>{
      await verifyPublished(connection,resource,input)
      const fields=await compatibleFields(connection,resource,writeFields(resource,input))
      if(resource==='banners')fields.push(['created_by',actor.id],['updated_by',actor.id])
      if (!fields.length) throw new ApiError(400,'EMPTY_CHANGE','Enter at least one field.')
      const columns=fields.map(([column])=>column)
      const [result]=await connection.execute(`INSERT INTO ${spec.table} (${columns.join(',')}) VALUES (${columns.map(()=>'?').join(',')})`,fields.map(([,value])=>value))
      await applyRelations(connection,resource,result.insertId,input)
      await audit(connection,actor.id,`${resource}_created`,resource,result.insertId,{fields:Object.keys(input).filter(key=>!['packaging','productIds','colourIds','eligibleProductIds','eligibleCategoryIds','eligibleBrandIds'].includes(key))})
      const row=await getRecord(connection,resource,result.insertId)
      return { ...row,id:idValue(row.id) }
    })
  } catch(error) { throw databaseError(error) }
}

export async function updateManagedResource(resource,id,input,actor) {
  const spec=definitions[resource]
  if (!spec) throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource cannot be updated here.')
  const numericId=Number(id)
  if (!Number.isSafeInteger(numericId)||numericId<1) throw new ApiError(400,'INVALID_ID','Choose a valid record.')
  const { expectedUpdatedAt, ...changes }=input
  if (!expectedUpdatedAt) throw new ApiError(428,'UPDATE_VERSION_REQUIRED','Reload this record before saving your changes.')
  try {
    return await withTransaction(database(),async connection=>{
      const current=await getRecord(connection,resource,numericId,true)
      if (!current) throw new ApiError(404,'RECORD_NOT_FOUND','This record is no longer available.')
      if (changes.slug && changes.slug!==current.slug) throw new ApiError(409,'STABLE_SLUG','Existing URL slugs must be preserved.')
      if (resource==='brands' && ['berger','indigo'].includes(current.slug) && changes.name && changes.name!==({berger:'Berger Paints',indigo:'Indigo Paints'})[current.slug]) throw new ApiError(422,'APPROVED_BRAND_NAME','Preserve the approved manufacturer display name.')
      if (!sameUtcInstant(current.updated_at,expectedUpdatedAt)) throw new ApiError(409,'UPDATE_CONFLICT','This record changed elsewhere. Reload it and review the latest values.')
      const fields=await compatibleFields(connection,resource,writeFields(resource,changes))
      if(resource==='banners')fields.push(['updated_by',actor.id])
      await verifyPublished(connection,resource,changes,current)
      if (fields.length || Object.keys(changes).some(key=>spec.relations?.includes(key))) {
        const assignments=fields.map(([column])=>`${column}=?`).join(',')
        const [updated]=await connection.execute(`UPDATE ${spec.table} SET ${assignments ? assignments+',' : ''}updated_at=GREATEST(UTC_TIMESTAMP(3),updated_at+INTERVAL 1 SECOND) WHERE id=? AND updated_at=?`,
          [...fields.map(([,value])=>value),numericId,current.updated_at])
        if (!updated.affectedRows) throw new ApiError(409,'UPDATE_CONFLICT','This record changed elsewhere. Reload it and review the latest values.')
      }
      await applyRelations(connection,resource,numericId,changes)
      const changedKeys=Object.keys(changes).filter(key=>key!=='expectedUpdatedAt')
      await audit(connection,actor.id,`${resource}_updated`,resource,numericId,{fields:changedKeys.filter(key=>!['packaging','productIds','colourIds','eligibleProductIds','eligibleCategoryIds','eligibleBrandIds'].includes(key))})
      const row=await getRecord(connection,resource,numericId)
      return { ...row,id:idValue(row.id) }
    })
  } catch(error) { throw databaseError(error) }
}

export async function updateEnquiry(id,input,actor) {
  const numericId=Number(id)
  if (!Number.isSafeInteger(numericId)||numericId<1) throw new ApiError(400,'INVALID_ID','Choose a valid enquiry.')
  try {
    return await withTransaction(database(),async connection=>{
      const [rows]=await connection.execute('SELECT id,status,assigned_to,updated_at FROM enquiries WHERE id=? FOR UPDATE',[numericId])
      const enquiry=rows[0]
      if (!enquiry) throw new ApiError(404,'RECORD_NOT_FOUND','This enquiry is no longer available.')
      if (!input.expectedUpdatedAt || !sameUtcInstant(enquiry.updated_at,input.expectedUpdatedAt)) {
        throw new ApiError(409,'UPDATE_CONFLICT','This enquiry changed elsewhere. Reload it and review the latest values.')
      }
      const changes={}
      if (input.status && input.status!==enquiry.status) {
        const allowed={new:['in_progress','closed'],in_progress:['resolved','closed','new'],resolved:['in_progress','closed'],closed:['in_progress']}
        if (!allowed[enquiry.status]?.includes(input.status)) throw new ApiError(422,'STATUS_TRANSITION_INVALID','That enquiry status transition is not allowed.')
        changes.status=input.status
      }
      if (Object.hasOwn(input,'assignedTo')) {
        if(input.assignedTo!==null){
          const [[assigned]]=await connection.execute(`SELECT u.status,r.code AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`,[input.assignedTo])
          if(assigned?.status!=='active'||!can(assigned.role,'enquiries:read'))throw new ApiError(422,'ASSIGNEE_UNAVAILABLE','Choose an active staff account with enquiry access.')
        }
        changes.assigned_to=input.assignedTo
      }
      if (Object.keys(changes).length || input.internalNote) {
        const fields=Object.entries(changes)
        await connection.execute(`UPDATE enquiries SET ${fields.length?fields.map(([key])=>`${key}=?`).join(',')+',':''}updated_at=GREATEST(UTC_TIMESTAMP(3),updated_at+INTERVAL 1 SECOND) WHERE id=?`,[...fields.map(([,value])=>value),numericId])
      }
      if (input.internalNote) await connection.execute('INSERT INTO enquiry_internal_notes (enquiry_id,author_id,note) VALUES (?,?,?)',[numericId,actor.id,input.internalNote])
      if (Object.keys(changes).length || input.internalNote) await audit(connection,actor.id,'enquiry_updated','enquiries',numericId,{fields:[...Object.keys(changes),...(input.internalNote?['internalNote']:[])]})
      const [saved]=await connection.execute('SELECT id,status,assigned_to,created_at,updated_at FROM enquiries WHERE id=?',[numericId])
      return saved[0]
    })
  } catch(error) { throw databaseError(error) }
}

export async function deleteEnquiries(ids,actor) {
  const selected=Array.isArray(ids)?ids.map(String):[]
  if(!selected.length||selected.length>100||selected.some(id=>!/^[1-9]\d{0,19}$/.test(id))||new Set(selected).size!==selected.length) {
    throw new ApiError(400,'INVALID_DELETE_SELECTION','Choose one or more valid enquiries to delete.')
  }
  const marks=selected.map(()=>'?').join(',')
  try {
    return await withTransaction(database(),async connection=>{
      const [rows]=await connection.execute(`SELECT id,status FROM enquiries WHERE id IN (${marks}) ORDER BY id FOR UPDATE`,selected)
      if(rows.length!==selected.length)throw new ApiError(409,'DELETE_TARGET_CHANGED','One or more enquiries changed or were removed. Refresh the list and try again.')
      await connection.execute(`DELETE FROM enquiry_internal_notes WHERE enquiry_id IN (${marks})`,selected)
      const [deleted]=await connection.execute(`DELETE FROM enquiries WHERE id IN (${marks})`,selected)
      if(Number(deleted.affectedRows)!==selected.length)throw new ApiError(409,'DELETE_TARGET_CHANGED','The selected enquiries changed before deletion. Refresh the list and try again.')
      for(const row of rows)await audit(connection,actor.id,'enquiry_deleted','enquiries',row.id,{previousStatus:row.status})
      return {deleted:Number(deleted.affectedRows)}
    })
  } catch(error) { throw databaseError(error) }
}

export async function adjustInventory(input,actor) {
  const table=input.itemType==='product'?'products':'product_variants'
  const relation=input.itemType==='product'?'product_id':'variant_id'
  try {
    return await withTransaction(database(),async connection=>{
      const [rows]=await connection.execute(`SELECT id,stock_tracking_enabled,stock_quantity,low_stock_threshold FROM ${table} WHERE id=? FOR UPDATE`,[input.itemId])
      const item=rows[0]
      if (!item) throw new ApiError(404,'RECORD_NOT_FOUND','This inventory item is unavailable.')
      if (!item.stock_tracking_enabled) throw new ApiError(409,'STOCK_NOT_CONFIGURED','Enable stock tracking before adjusting this item.')
      const old=item.stock_quantity
      if(old===null&&input.mode!=='set')throw new ApiError(409,'STOCK_NOT_CONFIGURED','Set a verified opening quantity before making an increase or decrease.')
      let change
      try { change=stockChange(old,input.quantity,input.mode) }
      catch { throw new ApiError(422,'STOCK_QUANTITY_INVALID','Stock cannot be negative or exceed the supported quantity.') }
      const threshold=Object.hasOwn(input,'lowStockThreshold')?input.lowStockThreshold:item.low_stock_threshold
      await connection.execute(`UPDATE ${table} SET stock_quantity=?,low_stock_threshold=?,updated_at=GREATEST(UTC_TIMESTAMP(3),updated_at+INTERVAL 1 SECOND) WHERE id=?`,[change.next,threshold,input.itemId])
      await connection.execute(`INSERT INTO inventory_adjustments (${relation},changed_by,previous_quantity,adjustment_quantity,new_quantity,reason)
        VALUES (?,?,?,?,?,?)`,[input.itemId,actor.id,change.previous,change.adjustment,change.next,input.reason])
      await audit(connection,actor.id,'inventory_adjusted',input.itemType,input.itemId,{mode:input.mode,reason:input.reason})
      return {itemId:String(input.itemId),itemType:input.itemType,previousQuantity:change.previous,newQuantity:change.next,lowStockThreshold:threshold}
    })
  } catch(error) { throw databaseError(error) }
}

export async function listInventoryHistory(itemType,itemId) {
  if(!['product','variant'].includes(itemType)||!/^\d+$/.test(String(itemId)))throw new ApiError(400,'INVALID_ID','Choose a valid inventory item.')
  try{
    const relation=itemType==='product'?'product_id':'variant_id'
    const [rows]=await database().execute(`SELECT a.id,a.previous_quantity,a.adjustment_quantity,a.new_quantity,a.reason,a.created_at,
      COALESCE(u.display_name,u.email) AS changed_by FROM inventory_adjustments a LEFT JOIN users u ON u.id=a.changed_by
      WHERE a.${relation}=? ORDER BY a.created_at DESC,a.id DESC LIMIT 100`,[itemId])
    return rows.map(row=>({...row,id:String(row.id)}))
  }catch(error){throw databaseError(error)}
}

export async function updateSettings(input,actor) {
  const values=validateBusinessSettings(input.values)
  if (!values) throw new ApiError(400,'INVALID_SETTINGS','One or more public business settings are invalid.')
  try {
    return await withTransaction(database(),async connection=>{
      for (const [key,value] of Object.entries(values)) {
        await connection.execute(`INSERT INTO business_settings (setting_key,setting_value,updated_by) VALUES (?,?,?)
          ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value),updated_by=VALUES(updated_by),updated_at=UTC_TIMESTAMP(3)`,
        [key,JSON.stringify(value),actor.id])
      }
      await audit(connection,actor.id,'business_settings_updated','settings',null,{fields:Object.keys(values)})
      return { savedKeys:Object.keys(values) }
    })
  } catch(error) { throw databaseError(error) }
}

const privilegedRoles=new Set(['admin','owner','super_admin'])
function assertRoleAssignment(role,actor) {
  if (privilegedRoles.has(role) && !['owner','super_admin'].includes(actor.role)) {
    throw new ApiError(403,'ROLE_ASSIGNMENT_DENIED','Only an owner or super administrator can assign a top-level role.')
  }
}

async function ensureAnotherAdministrator(connection,userId) {
  const [[target]]=await connection.execute(`SELECT r.code AS role,u.status FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? FOR UPDATE`,[userId])
  if (!target || target.status!=='active' || !privilegedRoles.has(target.role)) return
  const [activeAdmins]=await connection.execute(`SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id
    WHERE u.status='active' AND r.code IN ('admin','owner','super_admin') FOR UPDATE`)
  if (activeAdmins.every(row=>Number(row.id)===Number(userId))) throw new ApiError(409,'LAST_SUPER_ADMIN','The last active top-level administrator cannot be disabled or demoted.')
}

export async function createStaff(input,actor) {
  if (!input.password || !input.username || !input.role) throw new ApiError(400,'STAFF_FIELDS_REQUIRED','Username, role and a temporary password are required.')
  assertRoleAssignment(input.role,actor)
  const hash=await bcrypt.hash(input.password,12)
  try {
    return await withTransaction(database(),async connection=>{
      if (!await hasUsernameColumn(connection)) throw new ApiError(503,'USERNAME_MIGRATION_REQUIRED','Username-based account management requires Migration 009.')
      const [result]=await connection.execute(`INSERT INTO users (username,email,password_hash,role_id,status,display_name,created_by)
        SELECT ?,?,?,id,?,?,? FROM roles WHERE code=?`,[input.username,input.email||null,hash,input.status||'active',input.displayName||null,actor.id,input.role])
      if (result.affectedRows!==1) throw new ApiError(422,'ROLE_UNAVAILABLE','Choose an available staff role.')
      await audit(connection,actor.id,'staff_account_created','users',result.insertId,{fields:['username','email','displayName','role','status']})
      return { id:String(result.insertId),username:input.username,email:input.email||null,display_name:input.displayName||null,role:input.role,status:input.status||'active' }
    })
  } catch(error) { throw databaseError(error) }
}

export async function updateStaff(id,input,actor) {
  const userId=Number(id)
  if (!Number.isSafeInteger(userId)||userId<1) throw new ApiError(400,'INVALID_ID','Choose a valid staff account.')
  if (input.role) assertRoleAssignment(input.role,actor)
  if (userId===Number(actor.id) && (input.role || input.status==='disabled')) throw new ApiError(409,'SELF_ADMIN_CHANGE','Use another authorized administrator to change your own role or active status.')
  try {
    return await withTransaction(database(),async connection=>{
      const hasUsername=await hasUsernameColumn(connection)
      if (input.username && !hasUsername) throw new ApiError(503,'USERNAME_MIGRATION_REQUIRED','Username-based account management requires Migration 009.')
      const usernameField=hasUsername?'u.username':'NULL AS username'
      const [[current]]=await connection.execute(`SELECT u.id,${usernameField},u.email,u.display_name,u.status,u.updated_at,r.code AS role
        FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? FOR UPDATE`,[userId])
      if (!current) throw new ApiError(404,'RECORD_NOT_FOUND','This staff account is unavailable.')
      if (privilegedRoles.has(current.role) && !['owner','super_admin'].includes(actor.role)) throw new ApiError(403,'PRIVILEGED_ACCOUNT','Only an owner or super administrator can change a top-level account.')
      if (!input.expectedUpdatedAt || !sameUtcInstant(current.updated_at,input.expectedUpdatedAt)) {
        throw new ApiError(409,'UPDATE_CONFLICT','This account changed elsewhere. Reload it and review the latest values.')
      }
      const roleChanges=input.role && input.role!==current.role
      const statusChanges=input.status && input.status!==current.status
      if ((roleChanges && privilegedRoles.has(current.role)) || (statusChanges && input.status==='disabled' && privilegedRoles.has(current.role))) {
        await ensureAnotherAdministrator(connection,userId)
      }
      const sets=[],params=[]
      if (input.username && input.username!==current.username) { sets.push('username=?');params.push(input.username) }
      if (input.email && input.email!==current.email) { sets.push('email=?');params.push(input.email) }
      if (Object.hasOwn(input,'email') && !input.email && current.email) { sets.push('email=NULL') }
      if (Object.hasOwn(input,'displayName')) { sets.push('display_name=?');params.push(input.displayName) }
      if (input.status) { sets.push('status=?');params.push(input.status) }
      if (input.role) { sets.push('role_id=(SELECT id FROM roles WHERE code=?)');params.push(input.role) }
      if (input.password) { sets.push('password_hash=?');params.push(await bcrypt.hash(input.password,12)) }
      if (sets.length) {
        sets.push('updated_at=UTC_TIMESTAMP(3)')
        await connection.execute(`UPDATE users SET ${sets.join(',')} WHERE id=?`,[...params,userId])
      }
      if (roleChanges || statusChanges || input.password) {
        await connection.execute('UPDATE admin_sessions SET revoked_at=UTC_TIMESTAMP(3) WHERE user_id=? AND revoked_at IS NULL',[userId])
      }
      await audit(connection,actor.id,'staff_account_updated','users',userId,{fields:Object.keys(input).filter(key=>key!=='expectedUpdatedAt'&&key!=='password')})
      const [[saved]]=await connection.execute(`SELECT u.id,${usernameField},u.email,u.display_name,u.status,u.updated_at,r.code AS role
        FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`,[userId])
      return { ...saved,id:String(saved.id) }
    })
  } catch(error) { throw databaseError(error) }
}

export async function changeOwnPassword(input,actor) {
  const hash=await bcrypt.hash(input.newPassword,12)
  try {
    await withTransaction(database(),async connection=>{
      const [[user]]=await connection.execute('SELECT password_hash FROM users WHERE id=? AND status=\'active\' FOR UPDATE', [actor.id])
      if (!user || !(await bcrypt.compare(input.currentPassword,user.password_hash))) throw new ApiError(400,'PASSWORD_NOT_VERIFIED','The current password could not be verified.')
      await connection.execute('UPDATE users SET password_hash=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[hash,actor.id])
      await connection.execute('UPDATE admin_sessions SET revoked_at=UTC_TIMESTAMP(3) WHERE user_id=? AND revoked_at IS NULL',[actor.id])
      await audit(connection,actor.id,'password_changed','users',actor.id,{fields:['password']})
    })
    return { changed:true }
  } catch(error) { throw databaseError(error) }
}

export async function getManagedResource(resource,id) {
  const numericId=Number(id)
  if (!Number.isSafeInteger(numericId)||numericId<1) throw new ApiError(400,'INVALID_ID','Choose a valid record.')
  try {
    const connection=database()
    if (resource==='products') {
      const [[record]]=await connection.execute(`SELECT p.id,p.name,p.slug,p.sku,p.product_code,p.brand_id,p.category_id,p.description,
        p.short_description,p.paint_type,p.surface_type,p.finish,p.coverage,p.recommended_coats,p.drying_time,p.application_method,
        p.price_inr,p.featured,p.stock_tracking_enabled,p.stock_quantity,p.low_stock_threshold,p.specifications,p.status,p.updated_at
        FROM products p WHERE p.id=?`,[numericId])
      if (!record) throw new ApiError(404,'RECORD_NOT_FOUND','This product is unavailable.')
      const [packaging]=await connection.execute('SELECT size_label,sort_order FROM product_packaging_sizes WHERE product_id=? ORDER BY sort_order,id',[numericId])
      const [variants]=await connection.execute(`SELECT id,variant_code,sku,size_label,colour_name,shade_code,colour_hex,price_inr,
        availability,status,finish,packaging_quantity,packaging_unit,stock_tracking_enabled,stock_quantity,low_stock_threshold,updated_at FROM product_variants WHERE product_id=? ORDER BY sort_order,id`,[numericId])
      const [documents]=await connection.execute('SELECT id,title,kind,status,sort_order,updated_at FROM product_documents WHERE product_id=? ORDER BY sort_order,id',[numericId])
      return { ...record,id:String(record.id),brandId:Number(record.brand_id),categoryId:Number(record.category_id),packaging:packaging.map(item=>item.size_label),variants:variants.map(row=>({...row,id:String(row.id)})),documents:documents.map(row=>({...row,id:String(row.id)})) }
    }
    if (resource==='enquiries') {
      const [[record]]=await connection.execute(`SELECT id,reference,name,phone,email,enquiry_type,interested_product,product_id,offer_id,
        preferred_contact_method,preferred_contact_time,project_details,message,context_json,status,assigned_to,created_at,updated_at
        FROM enquiries WHERE id=?`,[numericId])
      if (!record) throw new ApiError(404,'RECORD_NOT_FOUND','This enquiry is unavailable.')
      const [notes]=await connection.execute(`SELECT n.id,n.note,n.created_at,u.email AS author FROM enquiry_internal_notes n
        JOIN users u ON u.id=n.author_id WHERE n.enquiry_id=? ORDER BY n.created_at`,[numericId])
      return { ...record,id:String(record.id),internalNotes:notes }
    }
    if (resource==='customers') {
      const [[record]]=await connection.execute(`SELECT ${await customerSelection(connection)} FROM customers WHERE id=?`,[numericId])
      if (!record) throw new ApiError(404,'RECORD_NOT_FOUND','This customer is unavailable.')
      const [enquiries]=await connection.execute(`SELECT id,reference,enquiry_type,status,created_at FROM enquiries WHERE customer_id=? ORDER BY created_at DESC LIMIT 50`,[numericId])
      return { ...record,id:String(record.id),enquiries }
    }
    if (resource==='users') {
      let record
      try {
        const [records]=await connection.execute(`SELECT u.id,u.username,u.email,u.display_name,u.status,u.created_at,u.updated_at,r.code AS role
          FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`,[numericId])
        record=records[0]
      } catch(error) {
        if(error.code!=='ER_BAD_FIELD_ERROR') throw error
        const [records]=await connection.execute(`SELECT u.id,NULL AS username,u.email,u.display_name,u.status,u.created_at,u.updated_at,r.code AS role
          FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`,[numericId])
        record=records[0]
      }
      if (!record) throw new ApiError(404,'RECORD_NOT_FOUND','This staff account is unavailable.')
      return { ...record,id:String(record.id) }
    }
    if(resource==='bookings'){
      const [[record]]=await connection.execute(`SELECT id,booking_reference,customer_name,customer_phone,customer_email,service_type,
        scheduled_at,duration_minutes,status,customer_note,created_at,updated_at,version FROM bookings WHERE id=?`,[numericId])
      if(!record)throw new ApiError(404,'RECORD_NOT_FOUND','This appointment is unavailable.')
      return {...record,id:String(record.id)}
    }
    const spec=definitions[resource]
    if (!spec || !['categories','brands','colours','palettes','offers','blog','loyalty','rewards','banners'].includes(resource)) throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin record is unavailable.')
    const record=await getRecord(connection,resource,numericId)
    if (!record) throw new ApiError(404,'RECORD_NOT_FOUND','This record is unavailable.')
    let related={}
    if(resource==='colours'){
      const [items]=await connection.execute('SELECT product_id FROM colour_products WHERE colour_id=? ORDER BY product_id',[numericId])
      related.productIds=items.map(item=>Number(item.product_id))
    }
    if(resource==='palettes'){
      const [items]=await connection.execute('SELECT colour_id FROM palette_colours WHERE palette_id=? ORDER BY position_index',[numericId])
      related.colourIds=items.map(item=>Number(item.colour_id))
    }
    if(resource==='offers'){
      const [[products],[categories],[brands]]=await Promise.all([
        connection.execute('SELECT product_id FROM offer_products WHERE offer_id=? ORDER BY product_id',[numericId]),
        connection.execute('SELECT category_id FROM offer_categories WHERE offer_id=? ORDER BY category_id',[numericId]),
        connection.execute('SELECT brand_id FROM offer_brands WHERE offer_id=? ORDER BY brand_id',[numericId])
      ])
      related={eligibleProductIds:products.map(item=>Number(item.product_id)),eligibleCategoryIds:categories.map(item=>Number(item.category_id)),eligibleBrandIds:brands.map(item=>Number(item.brand_id))}
    }
    return { ...record,...related,id:String(record.id) }
  } catch(error) { throw databaseError(error) }
}

export async function createVariant(productId,input,actor) {
  const parentId=Number(productId)
  if(!Number.isSafeInteger(parentId)||parentId<1)throw new ApiError(400,'INVALID_ID','Choose a valid product.')
  try{
    return await withTransaction(database(),async connection=>{
      const [[parent]]=await connection.execute('SELECT id,status FROM products WHERE id=? FOR UPDATE',[parentId])
      if(!parent)throw new ApiError(404,'RECORD_NOT_FOUND','This product is unavailable.')
      if(input.status==='published'){
        if(parent.status!=='published'||!input.sku||!input.sizeLabel||input.priceInr==null)throw new ApiError(422,'VARIANT_INCOMPLETE','Publishing a variant requires a published product, SKU, package size and price.')
      }
      const [result]=await connection.execute(`INSERT INTO product_variants
        (product_id,variant_code,sku,size_label,colour_name,shade_code,colour_hex,price_inr,availability,status,sort_order,stock_tracking_enabled,stock_quantity,low_stock_threshold,finish,packaging_quantity,packaging_unit)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NULL,?,?,?,?)`,[parentId,input.variantCode,input.sku||null,input.sizeLabel||null,input.colourName||null,
        input.shadeCode||null,input.colourHex||null,input.priceInr??null,input.availability||null,input.status||'draft',input.sortOrder||0,input.stockTrackingEnabled?1:0,input.lowStockThreshold??null,input.finish||null,input.packagingQuantity??null,input.packagingUnit||null])
      await audit(connection,actor.id,'variant_created','product_variants',result.insertId,{productId:parentId,fields:Object.keys(input).filter(key=>!['expectedUpdatedAt'].includes(key))})
      const [[saved]]=await connection.execute(`SELECT id,product_id,variant_code,sku,size_label,colour_name,shade_code,colour_hex,price_inr,availability,status,sort_order,finish,packaging_quantity,packaging_unit,stock_tracking_enabled,stock_quantity,low_stock_threshold,updated_at FROM product_variants WHERE id=?`,[result.insertId])
      return {...saved,id:String(saved.id),product_id:String(saved.product_id)}
    })
  }catch(error){throw databaseError(error)}
}

export async function updateVariant(productId,variantId,input,actor) {
  const parentId=Number(productId),id=Number(variantId)
  if(!Number.isSafeInteger(parentId)||parentId<1||!Number.isSafeInteger(id)||id<1)throw new ApiError(400,'INVALID_ID','Choose a valid product variant.')
  if(!input.expectedUpdatedAt)throw new ApiError(428,'UPDATE_VERSION_REQUIRED','Reload this variant before saving your changes.')
  try{
    return await withTransaction(database(),async connection=>{
      const [[current]]=await connection.execute(`SELECT v.*,p.status AS product_status FROM product_variants v JOIN products p ON p.id=v.product_id
        WHERE v.id=? AND v.product_id=? FOR UPDATE`,[id,parentId])
      if(!current)throw new ApiError(404,'RECORD_NOT_FOUND','This variant is unavailable.')
      if(!sameUtcInstant(current.updated_at,input.expectedUpdatedAt))throw new ApiError(409,'UPDATE_CONFLICT','This variant changed elsewhere. Reload and review the latest values.')
      const merged={
        variantCode:input.variantCode??current.variant_code,sku:input.sku??current.sku,sizeLabel:input.sizeLabel??current.size_label,
        priceInr:input.priceInr??current.price_inr,status:input.status??current.status
      }
      if(merged.status==='published'&&(current.product_status!=='published'||!merged.sku||!merged.sizeLabel||merged.priceInr==null))throw new ApiError(422,'VARIANT_INCOMPLETE','Publishing a variant requires a published product, SKU, package size and price.')
      const fields={finish:'finish',packagingQuantity:'packaging_quantity',packagingUnit:'packaging_unit',variantCode:'variant_code',sku:'sku',sizeLabel:'size_label',colourName:'colour_name',shadeCode:'shade_code',colourHex:'colour_hex',priceInr:'price_inr',availability:'availability',status:'status',sortOrder:'sort_order',stockTrackingEnabled:'stock_tracking_enabled',lowStockThreshold:'low_stock_threshold'}
      const updates=Object.entries(fields).filter(([key])=>Object.hasOwn(input,key))
      if(updates.length){await connection.execute(`UPDATE product_variants SET ${updates.map(([,column])=>`${column}=?`).join(',')},updated_at=UTC_TIMESTAMP(3) WHERE id=?`,[...updates.map(([key])=>key==='sku'||key==='sizeLabel'||key==='colourName'||key==='shadeCode'||key==='colourHex'||key==='availability'||key==='lowStockThreshold'?input[key]||null:key==='stockTrackingEnabled'?Number(input[key]):input[key]),id])}
      await audit(connection,actor.id,'variant_updated','product_variants',id,{productId:parentId,fields:updates.map(([key])=>key)})
      const [[saved]]=await connection.execute(`SELECT id,product_id,variant_code,sku,size_label,colour_name,shade_code,colour_hex,price_inr,availability,status,sort_order,finish,packaging_quantity,packaging_unit,stock_tracking_enabled,stock_quantity,low_stock_threshold,updated_at FROM product_variants WHERE id=?`,[id])
      return {...saved,id:String(saved.id),product_id:String(saved.product_id)}
    })
  }catch(error){throw databaseError(error)}
}

export const managedResources = Object.freeze(Object.keys(definitions))
