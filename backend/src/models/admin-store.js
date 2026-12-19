import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { database, withTransaction } from '../config/database.js'
import { readRows } from '../config/read-rows.js'
import { root } from '../config/env.js'
import { ApiError, unavailable } from '../utils/http.js'

const resources = Object.freeze({
  products: {
    table: 'products', columns: 'id,name,slug,sku,product_code,brand_id,category_id,price_inr,status,created_at,updated_at',
    search: ['name','slug','sku','product_code'], status: 'status', order: 'updated_at DESC,id DESC',
    sortable: { name: 'name', status: 'status', updated_at: 'updated_at', price_inr: 'price_inr' }
  },
  categories: {
    table: 'categories', columns: 'id,name,slug,description,sort_order,status,created_at,updated_at',
    search: ['name','slug'], status: 'status', order: 'sort_order,id',
    sortable: { name: 'name', sort_order: 'sort_order', status: 'status' }
  },
  brands: {
    table: 'brands', columns: 'id,name,slug,website_url,public_description,status,sort_order,created_at,updated_at',
    search: ['name','slug'], status: 'status', order: 'sort_order,id',
    sortable: { name: 'name', sort_order: 'sort_order', status: 'status' }
  },
  colours: {
    table: 'colours', columns: 'id,name,slug,code,hex_value,family,finish,brand_id,status,created_at,updated_at',
    search: ['name','slug','code','hex_value'], status: 'status', order: 'updated_at DESC,id DESC',
    sortable: { name: 'name', family: 'family', status: 'status', updated_at: 'updated_at' }
  },
  palettes: {
    table: 'colour_palettes', columns: 'id,name,slug,status,created_at,updated_at',
    search: ['name','slug'], status: 'status', order: 'updated_at DESC,id DESC',
    sortable: { name: 'name', status: 'status', updated_at: 'updated_at' }
  },
  offers: {
    table: 'offers', columns: 'id,title,slug,offer_type,discount_type,discount_value,starts_at,ends_at,featured,status,created_at,updated_at',
    search: ['title','slug','coupon_code'], status: 'status', order: 'updated_at DESC,id DESC',
    sortable: { title: 'title', starts_at: 'starts_at', ends_at: 'ends_at', status: 'status' }
  },
  blog: {
    table:'blog_posts', columns:`id,title,slug,excerpt,CASE WHEN is_published=1 THEN 'published' ELSE 'draft' END AS status,published_at,created_at,updated_at`,
    search:['title','slug','excerpt'], status:'is_published', order:'updated_at DESC,id DESC',
    sortable:{title:'title',published_at:'published_at',status:'is_published',updated_at:'updated_at'}
  },
  enquiries: {
    table: 'enquiries', columns: 'id,reference,name,phone,email,enquiry_type,interested_product,product_id,offer_id,status,created_at,updated_at',
    search: ['reference','name','email','phone','message'], status: 'status', order: 'created_at DESC,id DESC',
    sortable: { created_at: 'created_at', status: 'status', name: 'name' }, optional: ['interested_product']
  },
  customers: {
    table: 'customers', columns: '',
    search: [], status: null, order: 'created_at DESC,id DESC', sortable: {}
  },
  users: {
    table: 'users u JOIN roles r ON r.id=u.role_id', columns: '',
    search: [], status: 'u.status', order: 'u.created_at DESC,u.id DESC', sortable: { created_at: 'u.created_at', status: 'u.status' }, idColumn: 'u.id'
  },
  settings: {
    table: 'business_settings', columns: 'id,setting_key,updated_at,updated_by',
    search: ['setting_key'], status: null, order: 'setting_key', sortable: { setting_key: 'setting_key' }
  },
  audit: {
    table: 'audit_logs', columns: 'id,actor_id,action_name,resource_type,resource_id,created_at',
    search: ['action_name','resource_type','resource_id'], status: null, order: 'created_at DESC,id DESC',
    sortable: { created_at: 'created_at', action_name: 'action_name', resource_type: 'resource_type' }
  },
  media: {
    table: 'media_assets', columns: 'id,filename,media_type,original_name,mime_type,size_bytes,sha256,alt_text,uploaded_by,created_at',
    search: ['original_name','media_type','mime_type'], status: null, order: 'created_at DESC,id DESC',
    sortable: { original_name: 'original_name', media_type: 'media_type', created_at: 'created_at' }
  }
})

async function query(sql, params = []) {
  try { return (await readRows(sql, params, 5000))[0] }
  catch (error) {
    if (error.code) console.error('Admin database request failed', error.code)
    throw unavailable()
  }
}

export async function requireAdminSchema() {
  try {
    const source = (await readFile(join(root, 'database/migrations/008_admin_management.sql'), 'utf8')).replaceAll('\r\n','\n')
    const checksum = createHash('sha256').update(source).digest('hex')
    const rows = await query(`SELECT version_name FROM phase13_admin_migrations WHERE version_name=? AND checksum=? LIMIT 1`,
      ['008_admin_management.sql', checksum])
    if (rows.length !== 1) throw new ApiError(503,'ADMIN_SCHEMA_UNAVAILABLE','Admin changes require the reviewed management schema and scoped database permissions.')
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(503,'ADMIN_SCHEMA_UNAVAILABLE','Admin changes require the reviewed management schema and scoped database permissions.')
  }
}

async function counts(sql) {
  const rows = await query(sql)
  return Number(rows[0]?.count || 0)
}

export async function dashboard() {
  try {
    const [productCounts, categoryCount, brandCount, colourCount, offerCounts, enquiryCounts,
      categoryDistribution, enquiryByDate, enquiryByType] = await Promise.all([
      query(`SELECT COUNT(*) AS total,
        SUM(status='published') AS published,SUM(status='draft') AS draft,SUM(status='archived') AS archived
        FROM products`),
      counts(`SELECT COUNT(*) AS count FROM categories`),
      counts(`SELECT COUNT(*) AS count FROM brands`),
      counts(`SELECT COUNT(*) AS count FROM colours WHERE status='published'`),
      query(`SELECT SUM(status='published' AND starts_at<=UTC_TIMESTAMP() AND (ends_at IS NULL OR ends_at>=UTC_TIMESTAMP())) AS active,
        SUM(status='published' AND starts_at>UTC_TIMESTAMP()) AS upcoming,
        SUM(status<>'archived' AND ends_at IS NOT NULL AND ends_at<UTC_TIMESTAMP()) AS expired FROM offers`),
      query(`SELECT COUNT(*) AS total,SUM(status='new') AS new,SUM(status='in_progress') AS in_progress,
        SUM(status='resolved') AS resolved FROM enquiries`),
      query(`SELECT c.name AS label,COUNT(p.id) AS value FROM categories c
        LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id,c.name ORDER BY value DESC,c.name LIMIT 8`),
      query(`SELECT DATE(created_at) AS day,COUNT(*) AS value FROM enquiries
        WHERE created_at>=UTC_DATE()-INTERVAL 6 DAY GROUP BY DATE(created_at) ORDER BY day`),
      query(`SELECT enquiry_type AS label,COUNT(*) AS value FROM enquiries GROUP BY enquiry_type ORDER BY value DESC,enquiry_type LIMIT 8`)
    ])
    const products = productCounts[0] || {}
    const offers = offerCounts[0] || {}
    const enquiries = enquiryCounts[0] || {}
    let inventory={configured:false,trackedProducts:null,lowStock:null}
    const available=await query("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='products' AND COLUMN_NAME='stock_tracking_enabled'")
    if(available.length){
      const [stock]=await query(`SELECT COUNT(*) AS tracked,SUM(stock_quantity IS NULL) AS unknown_quantity,
        SUM(stock_quantity IS NOT NULL AND low_stock_threshold IS NOT NULL AND stock_quantity<=low_stock_threshold) AS low_stock
        FROM (SELECT stock_quantity,low_stock_threshold FROM products WHERE stock_tracking_enabled=1
          UNION ALL SELECT stock_quantity,low_stock_threshold FROM product_variants WHERE stock_tracking_enabled=1) tracked_items`)
      if(Number(stock.tracked))inventory={configured:true,trackedProducts:Number(stock.tracked),lowStock:Number(stock.low_stock||0),unknownQuantity:Number(stock.unknown_quantity||0)}
    }
    return {
      database: { connected: true },
      products: { total:Number(products.total||0),published:Number(products.published||0),draft:Number(products.draft||0),archived:Number(products.archived||0) },
      categories: { total:categoryCount }, brands: { total:brandCount }, colours: { published:colourCount },
      offers: { active:Number(offers.active||0),upcoming:Number(offers.upcoming||0),expired:Number(offers.expired||0) },
      enquiries: { total:Number(enquiries.total||0),new:Number(enquiries.new||0),inProgress:Number(enquiries.in_progress||0),resolved:Number(enquiries.resolved||0) },
      inventory,
      charts: {
        productsByCategory:categoryDistribution.map(row=>({label:row.label,value:Number(row.value)})),
        enquiriesByDay:enquiryByDate.map(row=>({label:row.day,value:Number(row.value)})),
        enquiriesByType:enquiryByType.map(row=>({label:row.label,value:Number(row.value)})),
        productStatus:[{label:'Published',value:Number(products.published||0)},{label:'Draft',value:Number(products.draft||0)},{label:'Archived',value:Number(products.archived||0)}],
        offerStatus:[{label:'Active',value:Number(offers.active||0)},{label:'Upcoming',value:Number(offers.upcoming||0)},{label:'Expired',value:Number(offers.expired||0)}]
      }
    }
  } catch {
    throw unavailable()
  }
}

export async function listResource(resource, { query: search = '', status = '', page = 1, pageSize = 20, sort = '', direction = 'asc' }) {
  const spec = resources[resource]
  if (!spec) throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource is unavailable.')
  if (resource === 'inventory' || resource === 'media') await requireAdminSchema()
  let columns = spec.columns
  let searchColumns = spec.search
  let statusColumn = spec.status
  let statusValue = status
  if (resource === 'blog' && status) {
    if (!['published','draft'].includes(status)) throw new ApiError(400,'INVALID_FILTER','Choose published or draft guides.')
    statusValue = status === 'published' ? 1 : 0
  }
  let sortableColumns = spec.sortable
  if (resource === 'users') {
    let hasUsername = true
    try { await database().execute('SELECT username FROM users LIMIT 0') }
    catch (error) { if (error.code === 'ER_BAD_FIELD_ERROR') hasUsername = false; else throw unavailable() }
    const username = hasUsername ? 'u.username' : 'NULL AS username'
    columns = `u.id,${username},u.email,r.code AS role,u.status,u.created_at`
    searchColumns = [...(hasUsername ? ['u.username'] : []), 'u.email', 'r.code']
    sortableColumns = { ...(hasUsername ? { username: 'u.username' } : {}), email: 'u.email', created_at: 'u.created_at', status: 'u.status' }
  }
  if (resource === 'customers') {
    if (status && !['active','disabled'].includes(status)) throw new ApiError(400,'INVALID_FILTER','Choose an active or disabled customer state.')
    const metadata = await query(`SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='customers'`)
    const available = new Set(metadata.map(row => row.name))
    const nameColumn = available.has('full_name') ? 'full_name' : available.has('name') ? 'name' : null
    const activeColumn = available.has('is_active') ? 'is_active' : available.has('status') ? 'status' : null
    if (!nameColumn || !activeColumn || !available.has('email') || !available.has('phone')) {
      throw new ApiError(503,'ADMIN_RESOURCE_UNAVAILABLE','The customer directory is not available to this account or database schema.')
    }
    const statusSelection = activeColumn === 'is_active'
      ? `CASE WHEN is_active=1 THEN 'active' ELSE 'disabled' END AS status` : 'status'
    columns = `id,${nameColumn} AS full_name,email,phone,${statusSelection},created_at,updated_at`
    searchColumns = [nameColumn,'email','phone']
    statusColumn = activeColumn
    if (activeColumn === 'is_active' && status) statusValue = status === 'active' ? '1' : status === 'disabled' ? '0' : status
    sortableColumns = { full_name: nameColumn, created_at: 'created_at', status: activeColumn }
  }
  const sortColumn = sort ? sortableColumns?.[sort] : null
  if (sort && !sortColumn) throw new ApiError(400,'INVALID_SORT','Choose a supported sort field.')
  if (!['asc','desc'].includes(direction)) throw new ApiError(400,'INVALID_SORT','Choose ascending or descending order.')
  const where = []
  const params = []
  if (search) {
    where.push('(' + searchColumns.map(column=>`${column} LIKE ?`).join(' OR ') + ')')
    for (let index=0;index<searchColumns.length;index++) params.push(`%${search}%`)
  }
  if (status && statusColumn) { where.push(`${statusColumn}=?`); params.push(statusValue) }
  const clause = where.length ? ' WHERE ' + where.join(' AND ') : ''
  const offset = (page-1)*pageSize
  const order = sortColumn ? `${sortColumn} ${direction.toUpperCase()},${spec.idColumn || 'id'}` : spec.order
  const optionalColumns = new Set(spec.optional || [])
  if (optionalColumns.size) {
    const existing = await query(`SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME IN (${[...optionalColumns].map(() => '?').join(',')})`,
    [resource, ...optionalColumns])
    const available = new Set(existing.map(row => row.name))
    columns = columns.split(',').map(column => optionalColumns.has(column.trim()) && !available.has(column.trim())
      ? `NULL AS ${column.trim()}` : column).join(',')
  }
  const [items,totalRows] = await Promise.all([
    query(`SELECT ${columns} FROM ${spec.table}${clause} ORDER BY ${order} LIMIT ? OFFSET ?`,[...params,pageSize,offset]),
    query(`SELECT COUNT(*) AS total FROM ${spec.table}${clause}`,params)
  ])
  return { items,total:Number(totalRows[0]?.total||0),page,pageSize }
}

export async function listInventory({ page = 1,pageSize = 20 }) {
  await requireAdminSchema()
  const offset=(page-1)*pageSize
  const [items,totalRows]=await Promise.all([
    query(`SELECT p.id,p.name,p.sku,p.stock_tracking_enabled,p.stock_quantity,p.low_stock_threshold,
      'product' AS item_type FROM products p WHERE p.stock_tracking_enabled=1
      UNION ALL SELECT v.id,p.name,v.sku,v.stock_tracking_enabled,v.stock_quantity,v.low_stock_threshold,
      'variant' AS item_type FROM product_variants v JOIN products p ON p.id=v.product_id
      WHERE v.stock_tracking_enabled=1 ORDER BY name,item_type,id LIMIT ? OFFSET ?`,[pageSize,offset]),
    query(`SELECT (SELECT COUNT(*) FROM products WHERE stock_tracking_enabled=1)+
      (SELECT COUNT(*) FROM product_variants WHERE stock_tracking_enabled=1) AS total`)
  ])
  return {items,total:Number(totalRows[0]?.total||0),page,pageSize}
}

export async function audit(connection, actorId, action, resource, resourceId, details = null) {
  const [columns]=await connection.execute(`SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='audit_logs' AND COLUMN_NAME='action'`)
  if(columns.length){
    await connection.execute(`INSERT INTO audit_logs (actor_id,action_name,resource_type,resource_id,action,entity_type,entity_id,details)
      VALUES (?,?,?,?,?,?,?,?)`,[actorId,action,resource,resourceId,action,resource,resourceId===null?null:String(resourceId),details?JSON.stringify(details):null])
    return
  }
  await connection.execute(`INSERT INTO audit_logs (actor_id,action_name,resource_type,resource_id,details)
    VALUES (?,?,?,?,?)`,[actorId,action,resource,resourceId,details ? JSON.stringify(details) : null])
}

export const adminStore = Object.freeze({ dashboard, listInventory, listResource })
export { database, query, resources, withTransaction }
