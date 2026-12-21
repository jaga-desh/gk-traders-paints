import { database } from '../config/database.js'
import { readRows } from '../config/read-rows.js'
import { unavailable } from '../utils/http.js'
import { publicKeys } from '../services/business.js'
import { colourStore } from './colour-store.js'
import { offerStore } from './offer-store.js'
import { createStoredEnquiry } from './enquiry-store.js'
import { requireFeatureSchema } from './admin-store.js'
import { tidb } from '../config/env.js'

const publicProducts = `FROM products p
  JOIN brands b ON b.id = p.brand_id AND b.status = 'active'
  JOIN categories c ON c.id = p.category_id AND c.status = 'active'
  WHERE p.status = 'published'`

const productFields = `p.id, p.slug, p.name, p.description, p.product_code, p.sku,
  p.finish, p.surface_type, p.application, p.coverage, p.price_inr, p.created_at,
  b.name AS brand_name, b.slug AS brand_slug, c.name AS category_name, c.slug AS category_slug,
  (SELECT image_path FROM product_images WHERE product_id=p.id ORDER BY sort_order,id LIMIT 1) AS image_path,
  (SELECT alt_text FROM product_images WHERE product_id=p.id ORDER BY sort_order,id LIMIT 1) AS image_alt,
  p.specifications`

const sortSql = {
  'name-asc': 'p.name ASC, p.id ASC',
  'name-desc': 'p.name DESC, p.id DESC',
  newest: 'p.created_at DESC, p.id DESC',
  'price-asc': 'p.price_inr IS NULL, p.price_inr ASC, p.name ASC, p.id ASC',
  'price-desc': 'p.price_inr IS NULL, p.price_inr DESC, p.name ASC, p.id ASC'
}

function inClause(column, values, params, expression = column) {
  if (!values?.length) return ''
  params.push(...values)
  return ` AND ${expression} IN (${values.map(() => '?').join(',')})`
}

function productWhere(query) {
  const params = []
  let sql = publicProducts
  const terms = query.q?.trim()
  if (terms) {
    const match = '%' + terms + '%'
    sql += ` AND (p.name LIKE ? OR p.description LIKE ? OR b.name LIKE ? OR c.name LIKE ?
      OR COALESCE(p.product_code, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.code'))) LIKE ?
      OR COALESCE(p.sku, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.sku'))) LIKE ?)`
    params.push(match, match, match, match, match, match)
  }
  sql += inClause('category', query.categories, params, 'c.slug')
  if (query.brands?.length) {
    const placeholders = query.brands.map(() => '?').join(',')
    sql += ` AND (b.slug IN (${placeholders}) OR b.name IN (${placeholders}))`
    params.push(...query.brands, ...query.brands)
  }
  sql += inClause('finish', query.finishes, params, "COALESCE(p.finish, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.finish')))")
  sql += inClause('surface', query.surfaces, params, "COALESCE(p.surface_type, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.surface')))")
  sql += inClause('application', query.applications, params, "COALESCE(p.application, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.application')))")
  if (query.sizes?.length) {
    sql += ` AND EXISTS (SELECT 1 FROM product_packaging_sizes ps WHERE ps.product_id=p.id
      AND ps.size_label IN (${query.sizes.map(() => '?').join(',')}))`
    params.push(...query.sizes)
  }
  if (query.minPrice !== undefined) { sql += ' AND p.price_inr >= ?'; params.push(query.minPrice) }
  if (query.maxPrice !== undefined) { sql += ' AND p.price_inr <= ?'; params.push(query.maxPrice) }
  if (query.ids?.length) sql += inClause('id', query.ids, params, 'p.id')
  if (query.excludedIds?.length) { sql += ` AND p.id NOT IN (${query.excludedIds.map(() => '?').join(',')})`; params.push(...query.excludedIds) }
  return { sql, params }
}

function parseJson(value) {
  if (typeof value !== 'string') return value
  try { return JSON.parse(value) } catch { return null }
}

const publicSpecKeys = ['productType', 'baseType', 'surfacePreparation', 'applicationInstructions',
  'recommendedCoats', 'dryingTime', 'recoatInterval', 'dilution', 'storage', 'shelfLife',
  'safety', 'features', 'indoorOutdoor']
function publicSpecs(value) {
  const source = parseJson(value)
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {}
  return Object.fromEntries(publicSpecKeys.filter(key => typeof source[key] === 'string' && source[key].trim())
    .map(key => [key, source[key].trim().slice(0, 2000)]))
}
function approvedUrl(value, extension) {
  if (typeof value !== 'string' || value.length > 500) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      extension.test(url.pathname) ? url.href : null
  } catch { return null }
}
function imageUrl(path) {
  return /^[a-f0-9-]{36}\.webp$/i.test(path || '') ? '/api/media/' + path : null
}

function publicProduct(row, sizes = []) {
  const image = imageUrl(row.image_path)
  const specs = parseJson(row.specifications) || {}
  return {
    id: String(row.id), slug: row.slug, name: row.name, description: row.description || '',
    productCode: row.product_code || specs.code || null, sku: row.sku || specs.sku || null,
    brand: { name: row.brand_name, slug: row.brand_slug },
    category: { name: row.category_name, slug: row.category_slug },
    finish: row.finish || specs.finish || null, surface: row.surface_type || specs.surface || null,
    application: row.application || specs.application || null,
    sizes: sizes.length ? sizes : (Array.isArray(specs.sizes) ? specs.sizes.filter(value => typeof value === 'string') : []),
    coverage: row.coverage || specs.coverage || null,
    priceInr: row.price_inr === null ? null : String(row.price_inr),
    availability: null, image, imageAlt: image ? row.image_alt || row.name : null,
    specifications: publicSpecs(row.specifications), createdAt: row.created_at
  }
}

async function rows(sql, params = []) {
  try {
    const [result] = await readRows(sql, params, 4000)
    return result
  } catch (error) {
    if (error.code) console.error('Database request failed', error.code)
    throw unavailable()
  }
}

async function packagingByProduct(items) {
  const sizes = new Map()
  if (!items.length) return sizes
  const packs = await rows(`SELECT product_id,size_label FROM product_packaging_sizes
    WHERE product_id IN (${items.map(() => '?').join(',')}) ORDER BY sort_order,size_label`,items.map(item=>String(item.id)))
  for (const pack of packs) {
    const id = String(pack.product_id)
    if (!sizes.has(id)) sizes.set(id,[])
    sizes.get(id).push(pack.size_label)
  }
  return sizes
}

export const store = {
  ...colourStore(rows),
  ...offerStore(rows),
  createEnquiry: createStoredEnquiry,
  async homeproducts() {
    const items = await rows(`SELECT p.id,p.slug,p.name,p.specifications,b.name AS brand,c.name AS category,
      (SELECT image_path FROM product_images WHERE product_id=p.id ORDER BY sort_order,id LIMIT 1) AS image_path
      FROM products p JOIN brands b ON p.brand_id=b.id JOIN categories c ON p.category_id=c.id
      WHERE p.status='published' AND b.status='active' AND c.status='active'
      ORDER BY p.updated_at DESC,p.id DESC LIMIT 4`)
    const packs = await packagingByProduct(items)
    return items.map(({ id,specifications, ...item }) => {
      const spec = parseJson(specifications)
      return { ...item, sizes: packs.get(String(id)) || (Array.isArray(spec?.sizes) ? spec.sizes.filter(value => typeof value === 'string') : []) }
    })
  },
  homeblog: () => rows("SELECT slug,title,published_at FROM blog_posts WHERE is_published=1 AND published_at IS NOT NULL AND published_at<=UTC_TIMESTAMP() ORDER BY published_at DESC,id DESC LIMIT 3"),
  async homebanners() {
    // The optional banner table is only defined by the verified 010 migration.
    await requireFeatureSchema()
    const bannerAssetType=tidb?"m.media_purpose='homepage-banner'":"m.media_type='homepage-banner'"
    const items=await rows(`SELECT b.id,b.heading,b.description,b.cta_label,b.cta_path,b.sort_order,m.filename,m.alt_text
      FROM homepage_banners b JOIN media_assets m ON m.id=b.media_asset_id AND ${bannerAssetType} AND m.mime_type='image/webp'
      WHERE b.is_enabled=1 AND (b.starts_at IS NULL OR b.starts_at<=UTC_TIMESTAMP(3))
        AND (b.ends_at IS NULL OR b.ends_at>=UTC_TIMESTAMP(3))
      ORDER BY b.sort_order,b.id LIMIT 6`)
    return items.map(item=>({id:String(item.id),heading:item.heading,description:item.description||'',ctaLabel:item.cta_label||'',
      ctaPath:item.cta_path||'',image:'/api/media/'+item.filename+'.webp',imageAlt:item.alt_text||item.heading}))
  },
  blogs: () => rows("SELECT slug,title,excerpt,cover_image,published_at FROM blog_posts WHERE is_published=1 AND published_at IS NOT NULL AND published_at<=UTC_TIMESTAMP() ORDER BY published_at DESC,id DESC LIMIT 100"),
  async blog(slug) {
    const [article] = await rows("SELECT slug,title,excerpt,body,cover_image,seo_title,seo_description,published_at FROM blog_posts WHERE is_published=1 AND published_at IS NOT NULL AND published_at<=UTC_TIMESTAMP() AND slug=? LIMIT 1", [slug])
    return article
  },
  async settings() {
    const fields = publicKeys.map(() => '?').join(', ')
    const values = await rows(
      'SELECT setting_key, JSON_UNQUOTE(setting_value) AS value FROM business_settings WHERE setting_key IN (' + fields + ')',
      publicKeys)
    return Object.fromEntries(values.map(row => [row.setting_key, row.value]))
  },
  async ready() {
    const required = ['002_product_catalogue_fields.sql', '003_product_details.sql', '004_colour_gallery.sql', '005_offers.sql', '006_enquiries.sql']
    const result = await rows('SELECT version_name FROM schema_migrations WHERE version_name IN (?,?,?,?,?)', required)
    if (result.length === required.length) return
    const reconciled = await rows(`SELECT version_name FROM phase12_schema_reconciliations
      WHERE version_name=? LIMIT 1`, ['007_legacy_schema_reconciliation.sql'])
    if (reconciled.length !== 1) throw unavailable()
  },
  categories: () => rows(`SELECT c.slug, c.name, COUNT(DISTINCT CASE WHEN b.id IS NOT NULL THEN p.id END) AS product_count
    FROM categories c LEFT JOIN products p ON p.category_id=c.id AND p.status='published'
    LEFT JOIN brands b ON b.id=p.brand_id AND b.status='active'
    WHERE c.status=? GROUP BY c.id, c.slug, c.name ORDER BY c.sort_order, c.name`, ['active']),
  async category(slug) {
    const [category] = await rows(`SELECT c.slug, c.name, COUNT(DISTINCT CASE WHEN b.id IS NOT NULL THEN p.id END) AS product_count
      FROM categories c LEFT JOIN products p ON p.category_id=c.id AND p.status='published'
      LEFT JOIN brands b ON b.id=p.brand_id AND b.status='active'
      WHERE c.status=? AND c.slug=? GROUP BY c.id, c.slug, c.name`, ['active', slug])
    return category
  },
  async brands() {
    const [items, categories] = await Promise.all([rows(`SELECT b.slug, b.name, b.public_description, b.approved_logo_path,
      COUNT(DISTINCT CASE WHEN c.id IS NOT NULL THEN p.id END) AS product_count
    FROM brands b LEFT JOIN products p ON p.brand_id=b.id AND p.status='published'
    LEFT JOIN categories c ON c.id=p.category_id AND c.status='active'
    WHERE b.status=? GROUP BY b.id, b.slug, b.name, b.public_description, b.approved_logo_path ORDER BY b.name`, ['active']),
    rows(`SELECT b.slug AS brand_slug,c.slug,c.name FROM brands b JOIN products p ON p.brand_id=b.id AND p.status='published'
      JOIN categories c ON c.id=p.category_id AND c.status='active' WHERE b.status='active'
      GROUP BY b.slug,c.slug,c.name ORDER BY c.name LIMIT 200`)])
    return items.map(item => ({ slug: item.slug, name: item.name, description: item.public_description,
      logo: imageUrl(item.approved_logo_path), product_count: item.product_count,
      categories: categories.filter(category => category.brand_slug === item.slug).map(category => ({ slug: category.slug, name: category.name })) }))
  },
  async brand(slug) {
    const [item] = await rows(`SELECT b.slug, b.name, b.public_description, b.approved_logo_path,
      COUNT(DISTINCT CASE WHEN c.id IS NOT NULL THEN p.id END) AS product_count
      FROM brands b LEFT JOIN products p ON p.brand_id=b.id AND p.status='published'
      LEFT JOIN categories c ON c.id=p.category_id AND c.status='active'
      WHERE b.status=? AND b.slug=? GROUP BY b.id,b.slug,b.name,b.public_description,b.approved_logo_path`, ['active', slug])
    return item ? { slug: item.slug, name: item.name, description: item.public_description,
      logo: imageUrl(item.approved_logo_path), product_count: item.product_count } : undefined
  },
  async products(query) {
    const { sql, params } = productWhere(query)
    const offset = (query.page - 1) * query.pageSize
    const preferred = query.catalogueOrder?.length && query.sort === 'name-asc' ? query.catalogueOrder : []
    const field = `FIELD(p.id,${preferred.map(() => '?').join(',')})`
    const order = preferred.length ? `${field}=0,${field},` : ''
    const [items, countRows, priceRows, finishes, surfaces, applications, sizes] = await Promise.all([
      rows(`SELECT ${productFields} ${sql} ORDER BY ${order}${sortSql[query.sort] || sortSql['name-asc']} LIMIT ? OFFSET ?`, [...params,...preferred,...preferred,query.pageSize,offset]),
      rows(`SELECT COUNT(*) AS total ${sql}`, params),
      rows(`SELECT COUNT(p.price_inr) AS count, MIN(p.price_inr) AS min_price, MAX(p.price_inr) AS max_price ${publicProducts}`),
      rows(`SELECT DISTINCT COALESCE(p.finish, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.finish'))) AS value ${publicProducts}
        AND COALESCE(p.finish, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.finish'))) IS NOT NULL
        AND COALESCE(p.finish, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.finish')))<>'' ORDER BY value`),
      rows(`SELECT DISTINCT COALESCE(p.surface_type, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.surface'))) AS value ${publicProducts}
        AND COALESCE(p.surface_type, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.surface'))) IS NOT NULL
        AND COALESCE(p.surface_type, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.surface')))<>'' ORDER BY value`),
      rows(`SELECT DISTINCT COALESCE(p.application, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.application'))) AS value ${publicProducts}
        AND COALESCE(p.application, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.application'))) IS NOT NULL
        AND COALESCE(p.application, JSON_UNQUOTE(JSON_EXTRACT(p.specifications,'$.application')))<>'' ORDER BY value`),
      rows(`SELECT DISTINCT ps.size_label AS value FROM product_packaging_sizes ps JOIN products p ON p.id=ps.product_id
        JOIN brands b ON b.id=p.brand_id AND b.status='active' JOIN categories c ON c.id=p.category_id AND c.status='active'
        WHERE p.status='published' ORDER BY value`)
    ])
    const sizesByProduct = await packagingByProduct(items)
    const price = priceRows[0] || { count: 0 }
    return {
      items: items.map(item => publicProduct(item, sizesByProduct.get(String(item.id)) || [])),
      total: Number(countRows[0]?.total || 0), page: query.page, pageSize: query.pageSize,
      facets: {
        finish: finishes.map(row => row.value), surface: surfaces.map(row => row.value),
        application: applications.map(row => row.value), size: sizes.map(row => row.value),
        price: { available: Number(price.count) > 0, min: price.min_price === null ? null : String(price.min_price),
          max: price.max_price === null ? null : String(price.max_price) }
      }
    }
  },
  async product(slug) {
    const [item] = await rows(`SELECT ${productFields}, p.approved_model_path, p.model_alt_text
      ${publicProducts} AND p.slug=? LIMIT 1`, [slug])
    if (!item) return undefined
    const [sizes, images, variants, documents] = await Promise.all([
      rows('SELECT size_label FROM product_packaging_sizes WHERE product_id=? ORDER BY sort_order,size_label', [item.id]),
      rows('SELECT image_path,alt_text FROM product_images WHERE product_id=? ORDER BY sort_order,id LIMIT 12', [item.id]),
      rows(`SELECT variant_code,size_label,colour_name,shade_code,colour_hex,image_path,price_inr,availability
        FROM product_variants WHERE product_id=? AND status='published' ORDER BY sort_order,id LIMIT 100`, [item.id]),
      rows(`SELECT title,kind,document_path FROM product_documents WHERE product_id=? AND status='published'
        ORDER BY sort_order,id LIMIT 20`, [item.id])
    ])
    return {
      ...publicProduct(item, sizes.map(row => row.size_label)),
      images: images.map(row => ({ url: imageUrl(row.image_path), alt: row.alt_text })).filter(row => row.url),
      modelUrl: approvedUrl(item.approved_model_path, /\.(glb|gltf)$/i),
      modelAlt: item.model_alt_text || null,
      variants: variants.map(row => ({ code: row.variant_code, size: row.size_label, colour: row.colour_name,
        shadeCode: row.shade_code, hex: /^#[0-9a-f]{6}$/i.test(row.colour_hex || '') ? row.colour_hex : null,
        image: imageUrl(row.image_path), priceInr: row.price_inr === null ? null : String(row.price_inr),
        availability: row.availability })),
      documents: documents.map(row => ({ title: row.title, kind: row.kind,
        url: /^\/api\/documents\/[a-f0-9-]{36}\.pdf$/i.test(row.document_path||'')?row.document_path:approvedUrl(row.document_path, /\.pdf$/i) })).filter(row => row.url)
    }
  },
  async relatedProducts(slug) {
    const items = await rows(`SELECT ${productFields} ${publicProducts}
      AND p.slug<>? AND (p.category_id=(SELECT category_id FROM products WHERE slug=? LIMIT 1)
      OR p.brand_id=(SELECT brand_id FROM products WHERE slug=? LIMIT 1))
      ORDER BY (p.category_id=(SELECT category_id FROM products WHERE slug=? LIMIT 1)) DESC,p.name,p.id LIMIT 6`,
    [slug, slug, slug, slug])
    return items.map(item => publicProduct(item))
  },
  async findByLoginIdentifier(identifier) {
    try {
      try {
        const [namedUsers] = await database().execute(`SELECT u.id,u.username,u.email,u.password_hash,r.code AS role
        FROM users u JOIN roles r ON u.role_id=r.id
        WHERE u.status='active' AND u.username=? LIMIT 1`, [identifier])
        if (namedUsers[0]) return namedUsers[0]
      } catch (error) {
        if (error.code !== 'ER_BAD_FIELD_ERROR') throw error
        const [legacyUsers] = await database().execute(`SELECT u.id,NULL AS username,u.email,u.password_hash,r.code AS role
          FROM users u JOIN roles r ON u.role_id=r.id
          WHERE u.status='active' AND LOWER(u.email)=? LIMIT 1`, [identifier])
        return legacyUsers[0]
      }
      const [legacyUsers] = await database().execute(`SELECT u.id,NULL AS username,u.email,u.password_hash,r.code AS role
        FROM users u JOIN roles r ON u.role_id=r.id
        WHERE u.status='active' AND u.username IS NULL AND LOWER(u.email)=? LIMIT 1`, [identifier])
      return legacyUsers[0]
    } catch {
      throw unavailable()
    }
  },
  async findById(id) {
    try {
      const [users] = await database().execute(`SELECT u.id,u.username,u.email,r.code AS role
        FROM users u JOIN roles r ON u.role_id=r.id WHERE u.status='active' AND u.id=?`, [id])
      return users[0]
    } catch (error) {
      if (error.code !== 'ER_BAD_FIELD_ERROR') throw unavailable()
      const [users] = await rows(`SELECT u.id,NULL AS username,u.email,r.code AS role
        FROM users u JOIN roles r ON u.role_id=r.id WHERE u.status='active' AND u.id=?`, [id])
      return users[0]
    }
  }
}
