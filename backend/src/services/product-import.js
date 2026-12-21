import { createHash } from 'node:crypto'
import { ApiError } from '../utils/http.js'
import { database, withTransaction } from '../config/database.js'
import { audit } from '../models/admin-store.js'
import { managementSchemas } from '../validators/admin-management.js'

export const importHeaders = ['name','slug','sku','brand_slug','category_slug','description','pack_sizes','price_inr','coverage','coverage_source','finish','surface_type']
export const importTemplate = importHeaders.join(',') + '\r\n'

export function parseProductCsv(csv) {
  if (typeof csv !== 'string' || Buffer.byteLength(csv, 'utf8') > 24000 || !csv.trim()) throw new ApiError(400,'INVALID_CSV','Choose a UTF-8 CSV file up to 24 KB and 100 products.')
  const rows = []; let row = [], cell = '', quoted = false, closed = false
  const source = csv.replace(/^\uFEFF/, '')
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i+1] === '"') { cell += '"'; i++ }
      else if (char === '"') { quoted = false; closed = true }
      else cell += char
    } else if (char === '"' && !cell && !closed) quoted = true
    else if (char === ',' || char === '\n' || char === '\r') {
      row.push(cell); cell = ''; closed = false
      if (char !== ',') { if (row.some(value => value.trim())) rows.push(row); row = []; if (char === '\r' && source[i+1] === '\n') i++ }
    } else {
      if (closed || char === '"') throw new ApiError(400,'INVALID_CSV','Malformed CSV quoting. Use the downloadable template.')
      cell += char
    }
  }
  if (quoted) throw new ApiError(400,'INVALID_CSV','An open quoted field was not closed.')
  row.push(cell); if (row.some(value => value.trim())) rows.push(row)
  const headers = rows.shift()
  if (!headers || headers.length !== importHeaders.length || headers.some((name,i)=>name!==importHeaders[i]) || rows.length < 1 || rows.length > 100) throw new ApiError(400,'INVALID_CSV','Keep the template header and include 1 to 100 product rows.')
  return rows.map((values,index) => ({ row:index+2, values:Object.fromEntries(headers.map((key,i) => [key,(values[i] || '').trim()])), invalidColumns:values.length !== headers.length }))
}

export async function previewProductImport(csv, connection = database()) {
  const entries = parseProductCsv(csv)
  const placeholders=entries.map(()=>'?').join(',')
  const [[brands],[categories],[existing]] = await Promise.all([
    connection.execute('SELECT id,slug,status FROM brands'), connection.execute('SELECT id,slug,status FROM categories'),
    connection.execute(`SELECT name,slug,sku,brand_id FROM products
      WHERE slug IN (${placeholders}) OR sku IN (${placeholders}) OR name IN (${placeholders})`,
      ['slug','sku','name'].flatMap(key=>entries.map(row=>row.values[key]||null)))
  ])
  const seen = { slug:new Set(), sku:new Set(), name:new Set() }
  const rows = entries.map(({ row,values:v,invalidColumns }) => {
    const errors = []
    if (invalidColumns) errors.push('Column count does not match the template.')
    if (Object.values(v).some(value => /^[=+@\-\t]/.test(value))) errors.push('Spreadsheet formula prefixes are not allowed.')
    if (Object.values(v).some(value => value.includes('\0') || value.includes('\uFFFD'))) errors.push('Use valid UTF-8 text without binary characters.')
    const brand = brands.find(item => item.slug === v.brand_slug && item.status === 'active')
    const category = categories.find(item => item.slug === v.category_slug && item.status === 'active')
    if (!brand) errors.push('Choose an active brand slug.')
    if (!category) errors.push('Choose an active category slug.')
    if (v.coverage) {
      let validSource
      try {const source=new URL(v.coverage_source);validSource=source.protocol==='https:'&&!source.username&&!source.password&&source.hostname.includes('.')&&v.coverage_source.length<=500}catch{validSource=false}
      if(!validSource)errors.push('Coverage requires a verified manufacturer HTTPS source.')
    }
    const product = { name:v.name,slug:v.slug,sku:v.sku || null,brandId:Number(brand?.id || 1),categoryId:Number(category?.id || 1),
      description:v.description || null,packaging:v.pack_sizes ? v.pack_sizes.split('|').map(size => size.trim()) : [],
      priceInr:v.price_inr || null,coverage:v.coverage || null,finish:v.finish || null,surfaceType:v.surface_type || null,status:'draft',
      specifications:v.coverage ? { coverageSource:v.coverage_source } : {} }
    const result = managementSchemas.products.safeParse(product)
    if (!result.success) errors.push(...result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`))
    for (const key of ['slug','sku','name']) {
      const value = String(v[key] || '').toLowerCase()
      const token = key === 'name' ? `${brand?.id}:${value}` : value
      if (value && (seen[key].has(token) || existing.some(item => String(item[key] || '').toLowerCase() === value && (key !== 'name' || String(item.brand_id) === String(brand?.id))))) errors.push(`Duplicate ${key}; existing records will not be overwritten.`)
      if (value) seen[key].add(token)
    }
    return { row,name:v.name,slug:v.slug,brand:v.brand_slug,category:v.category_slug,status:'draft',errors,product:result.success ? result.data : null }
  })
  return { digest:createHash('sha256').update(csv).digest('hex'),valid:rows.every(row => !row.errors.length),rows }
}

export async function commitProductImport(csv, digest, actor) {
  return withTransaction(database(), async connection => {
    // A schema-scoped row lock serializes imports on MariaDB and TiDB without global locks.
    await connection.execute("INSERT INTO business_settings(setting_key,setting_value) VALUES ('productImportMutex','{}') ON DUPLICATE KEY UPDATE setting_key=VALUES(setting_key)")
    const preview = await previewProductImport(csv, connection)
    if (!preview.valid || preview.digest !== digest) throw new ApiError(409,'IMPORT_REVIEW_REQUIRED','Validation changed. Preview the CSV again; no products were imported.')
    const ids = []
    for (const {product:p} of preview.rows) {
      const [saved] = await connection.execute(`INSERT INTO products(name,slug,sku,brand_id,category_id,description,price_inr,coverage,finish,surface_type,specifications,status)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,'draft')`, [p.name,p.slug,p.sku,p.brandId,p.categoryId,p.description,p.priceInr,p.coverage,p.finish,p.surfaceType,JSON.stringify(p.specifications)])
      ids.push(String(saved.insertId))
      for (const [index,size] of p.packaging.entries()) await connection.execute('INSERT INTO product_packaging_sizes(product_id,size_label,sort_order) VALUES (?,?,?)',[saved.insertId,size,index])
    }
    // Legacy audit_logs can lack the actor foreign key. Keep the actor valid
    // until this transaction commits, including during a concurrent revocation.
    const [[operator]] = await connection.execute("SELECT id FROM users WHERE id=? AND status='active' FOR UPDATE",[actor.id])
    if (!operator) throw new ApiError(403,'IMPORT_ACTOR_UNAVAILABLE','An active administrator is required to record this import.')
    await audit(connection,actor.id,'products_csv_imported','products',null,{count:ids.length,productIds:ids,digest:preview.digest,status:'draft'})
    return { imported:ids.length,ids,status:'draft' }
  })
}
