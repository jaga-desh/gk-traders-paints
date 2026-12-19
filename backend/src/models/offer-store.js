const base = `FROM offers o
  LEFT JOIN products p ON p.id=o.product_id AND p.status='published'
  LEFT JOIN brands pb ON pb.id=p.brand_id AND pb.status='active'
  LEFT JOIN categories pc ON pc.id=p.category_id AND pc.status='active'
  WHERE o.status='published'`

const fields = `o.id,o.slug,o.title,o.details,o.offer_type,o.discount_type,o.discount_value,
  o.coupon_code,o.minimum_purchase_inr,o.maximum_discount_inr,o.terms,
  o.redemption_instructions,o.exclusions,o.eligibility,o.availability_conditions,
  o.image_path,o.featured,o.preview_upcoming,o.starts_at,o.ends_at,o.created_at,
  COALESCE(p.slug,(SELECT ap.slug FROM offer_products op JOIN products ap ON ap.id=op.product_id AND ap.status='published' WHERE op.offer_id=o.id ORDER BY ap.name LIMIT 1)) AS product_slug,
  COALESCE(p.name,(SELECT ap.name FROM offer_products op JOIN products ap ON ap.id=op.product_id AND ap.status='published' WHERE op.offer_id=o.id ORDER BY ap.name LIMIT 1)) AS product_name,
  COALESCE(pb.slug,(SELECT b.slug FROM offer_brands ob JOIN brands b ON b.id=ob.brand_id AND b.status='active' WHERE ob.offer_id=o.id ORDER BY b.name LIMIT 1)) AS product_brand_slug,
  COALESCE(pb.name,(SELECT b.name FROM offer_brands ob JOIN brands b ON b.id=ob.brand_id AND b.status='active' WHERE ob.offer_id=o.id ORDER BY b.name LIMIT 1)) AS product_brand_name,
  COALESCE(pc.slug,(SELECT c.slug FROM offer_categories oc JOIN categories c ON c.id=oc.category_id AND c.status='active' WHERE oc.offer_id=o.id ORDER BY c.name LIMIT 1)) AS product_category_slug,
  COALESCE(pc.name,(SELECT c.name FROM offer_categories oc JOIN categories c ON c.id=oc.category_id AND c.status='active' WHERE oc.offer_id=o.id ORDER BY c.name LIMIT 1)) AS product_category_name`

const sorts = {
  newest: 'o.created_at DESC,o.id DESC',
  ending: 'o.ends_at ASC,o.id DESC',
  percentage: "CASE WHEN o.discount_type='percentage' THEN 0 ELSE 1 END,o.discount_value DESC,o.id DESC",
  fixed: "CASE WHEN o.discount_type='fixed' THEN 0 ELSE 1 END,o.discount_value DESC,o.id DESC",
  title: 'o.title ASC,o.id ASC'
}

function publicStatus(row, now = Date.now()) {
  if (new Date(row.ends_at).getTime() <= now) return 'expired'
  if (new Date(row.starts_at).getTime() > now) return 'upcoming'
  return 'active'
}

function iso(value) {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : null
}

function money(value) { return value === null || value === undefined ? null : String(value) }

export function publicOffer(row, now) {
  const image = /^[a-f0-9-]{36}\.webp$/i.test(row.image_path || '') ? '/api/media/' + row.image_path : null
  return {
    id: String(row.id), slug: row.slug, title: row.title, description: row.details,
    type: row.offer_type, discountType: row.discount_type,
    discountValue: money(row.discount_value), couponCode: publicStatus(row, now) === 'active' ? row.coupon_code || null : null,
    minimumPurchaseInr: money(row.minimum_purchase_inr), maximumDiscountInr: money(row.maximum_discount_inr),
    terms: row.terms || null, redemptionInstructions: row.redemption_instructions || null,
    exclusions: row.exclusions || null, eligibility: row.eligibility || null,
    availabilityConditions: row.availability_conditions || null,
    image, featured: Boolean(row.featured), status: publicStatus(row, now),
    startsAt: iso(row.starts_at), endsAt: iso(row.ends_at), createdAt: iso(row.created_at),
    product: row.product_slug ? { slug: row.product_slug, name: row.product_name } : null,
    brand: row.product_brand_slug ? { slug: row.product_brand_slug, name: row.product_brand_name } : null,
    category: row.product_category_slug ? { slug: row.product_category_slug, name: row.product_category_name } : null
  }
}

function where(query) {
  const params = []
  let sql = base + ' AND o.ends_at>o.starts_at'
  if (query.status === 'active') sql += ' AND o.starts_at<=UTC_TIMESTAMP() AND o.ends_at>UTC_TIMESTAMP()'
  else if (query.status === 'upcoming') sql += ' AND o.preview_upcoming=1 AND o.starts_at>UTC_TIMESTAMP()'
  else if (query.status === 'expired') sql += ' AND o.ends_at<=UTC_TIMESTAMP()'
  else sql += ' AND (o.starts_at<=UTC_TIMESTAMP() OR o.preview_upcoming=1)'
  if (query.featured) sql += ' AND o.featured=1'
  if (query.coupon) sql += " AND o.coupon_code IS NOT NULL AND o.coupon_code<>''"
  if (query.discountUnit) { sql += ' AND o.discount_type=?'; params.push(query.discountUnit) }
  if (query.type) { sql += ' AND o.offer_type=?'; params.push(query.type) }
  if (query.brand) {
    sql += ` AND (pb.slug=? OR EXISTS (SELECT 1 FROM offer_brands ob JOIN brands b ON b.id=ob.brand_id AND b.status='active' WHERE ob.offer_id=o.id AND b.slug=?))`
    params.push(query.brand, query.brand)
  }
  if (query.category) {
    sql += ` AND (pc.slug=? OR EXISTS (SELECT 1 FROM offer_categories oc JOIN categories c ON c.id=oc.category_id AND c.status='active' WHERE oc.offer_id=o.id AND c.slug=?))`
    params.push(query.category, query.category)
  }
  if (query.product) {
    sql += ` AND (p.slug=? OR EXISTS (SELECT 1 FROM offer_products op JOIN products ap ON ap.id=op.product_id AND ap.status='published' WHERE op.offer_id=o.id AND ap.slug=?)
      OR EXISTS (SELECT 1 FROM products ap JOIN offer_brands ob ON ob.brand_id=ap.brand_id AND ob.offer_id=o.id WHERE ap.slug=? AND ap.status='published')
      OR EXISTS (SELECT 1 FROM products ap JOIN offer_categories oc ON oc.category_id=ap.category_id AND oc.offer_id=o.id WHERE ap.slug=? AND ap.status='published'))`
    params.push(query.product, query.product, query.product, query.product)
  }
  if (query.minDiscount !== undefined) { sql += ' AND o.discount_value>=?'; params.push(query.minDiscount) }
  if (query.maxDiscount !== undefined) { sql += ' AND o.discount_value<=?'; params.push(query.maxDiscount) }
  if (query.q) {
    const term = '%' + query.q + '%'
    sql += ` AND (o.title LIKE ? OR o.details LIKE ? OR (o.starts_at<=UTC_TIMESTAMP() AND o.ends_at>UTC_TIMESTAMP() AND o.coupon_code LIKE ?) OR p.name LIKE ?
      OR pb.name LIKE ? OR pc.name LIKE ? OR EXISTS (SELECT 1 FROM offer_brands ob JOIN brands b ON b.id=ob.brand_id WHERE ob.offer_id=o.id AND b.name LIKE ?)
      OR EXISTS (SELECT 1 FROM offer_categories oc JOIN categories c ON c.id=oc.category_id WHERE oc.offer_id=o.id AND c.name LIKE ?)
      OR EXISTS (SELECT 1 FROM offer_products op JOIN products ap ON ap.id=op.product_id WHERE op.offer_id=o.id AND ap.name LIKE ?))`
    params.push(...Array(9).fill(term))
  }
  return { sql, params }
}

export function offerStore(rows) {
  return {
    async offers(query) {
      const { sql, params } = where(query)
      const [items, counts, facetRows, linkedBrands, linkedCategories] = await Promise.all([
        rows(`SELECT ${fields} ${sql} ORDER BY ${sorts[query.sort]} LIMIT ? OFFSET ?`, [...params, query.pageSize, (query.page - 1) * query.pageSize]),
        rows(`SELECT COUNT(*) AS total ${sql}`, params),
        rows(`SELECT DISTINCT o.offer_type AS type,o.discount_type AS discount_unit,o.featured AS has_featured,
          o.coupon_code IS NOT NULL AS has_coupon,o.discount_value IS NOT NULL AS has_discount,
          COALESCE(pb.slug,obrand.slug) AS brand_slug,
          COALESCE(pb.name,obrand.name) AS brand_name,COALESCE(pc.slug,ocat.slug) AS category_slug,
          COALESCE(pc.name,ocat.name) AS category_name FROM offers o
          LEFT JOIN products p ON p.id=o.product_id AND p.status='published'
          LEFT JOIN brands pb ON pb.id=p.brand_id AND pb.status='active'
          LEFT JOIN categories pc ON pc.id=p.category_id AND pc.status='active'
          LEFT JOIN offer_brands ob ON ob.offer_id=o.id LEFT JOIN brands obrand ON obrand.id=ob.brand_id AND obrand.status='active'
          LEFT JOIN offer_categories oc ON oc.offer_id=o.id LEFT JOIN categories ocat ON ocat.id=oc.category_id AND ocat.status='active'
          WHERE o.status='published' AND o.ends_at>o.starts_at AND o.starts_at<=UTC_TIMESTAMP()
          AND o.ends_at>UTC_TIMESTAMP() LIMIT 500`),
        rows(`SELECT DISTINCT b.slug,b.name FROM offers o JOIN offer_brands ob ON ob.offer_id=o.id
          JOIN brands b ON b.id=ob.brand_id AND b.status='active'
          WHERE o.status='published' AND o.ends_at>o.starts_at AND o.starts_at<=UTC_TIMESTAMP()
          AND o.ends_at>UTC_TIMESTAMP() ORDER BY b.name LIMIT 500`),
        rows(`SELECT DISTINCT c.slug,c.name FROM offers o JOIN offer_categories oc ON oc.offer_id=o.id
          JOIN categories c ON c.id=oc.category_id AND c.status='active'
          WHERE o.status='published' AND o.ends_at>o.starts_at AND o.starts_at<=UTC_TIMESTAMP()
          AND o.ends_at>UTC_TIMESTAMP() ORDER BY c.name LIMIT 500`)
      ])
      return { items: items.map(item => publicOffer(item)), total: Number(counts[0]?.total || 0), page: query.page, pageSize: query.pageSize,
        facets: { types: [...new Set(facetRows.map(row => row.type).filter(Boolean))],
          brands: [...new Map([...facetRows.filter(row => row.brand_slug).map(row => ({ slug: row.brand_slug, name: row.brand_name })),
            ...linkedBrands.filter(row => row.slug)].map(row => [row.slug, row])).values()],
          categories: [...new Map([...facetRows.filter(row => row.category_slug).map(row => ({ slug: row.category_slug, name: row.category_name })),
            ...linkedCategories.filter(row => row.slug)].map(row => [row.slug, row])).values()],
          featured: facetRows.some(row => row.has_featured), coupon: facetRows.some(row => row.has_coupon),
          discountUnits: [...new Set(facetRows.filter(row => row.has_discount).map(row => row.discount_unit).filter(unit => unit === 'percentage' || unit === 'fixed'))] } }
    },
    async offer(slug) {
      const [row] = await rows(`SELECT ${fields} ${base} AND o.slug=? AND o.ends_at>o.starts_at
        AND (o.starts_at<=UTC_TIMESTAMP() OR o.preview_upcoming=1) LIMIT 1`, [slug])
      if (!row) return undefined
      const offer = publicOffer(row)
      const [products, brands, categories] = await Promise.all([
        rows(`SELECT p.slug,p.name FROM offer_products op JOIN products p ON p.id=op.product_id AND p.status='published'
          JOIN brands b ON b.id=p.brand_id AND b.status='active' JOIN categories c ON c.id=p.category_id AND c.status='active'
          WHERE op.offer_id=? ORDER BY p.name LIMIT 100`, [row.id]),
        rows(`SELECT b.slug,b.name FROM offer_brands ob JOIN brands b ON b.id=ob.brand_id AND b.status='active'
          WHERE ob.offer_id=? ORDER BY b.name LIMIT 100`, [row.id]),
        rows(`SELECT c.slug,c.name FROM offer_categories oc JOIN categories c ON c.id=oc.category_id AND c.status='active'
          WHERE oc.offer_id=? ORDER BY c.name LIMIT 100`, [row.id])
      ])
      return { ...offer, products: [...new Map([...(offer.product ? [offer.product] : []), ...products].map(item => [item.slug, item])).values()],
        brands: [...new Map([...(offer.brand ? [offer.brand] : []), ...brands].map(item => [item.slug, item])).values()],
        categories: [...new Map([...(offer.category ? [offer.category] : []), ...categories].map(item => [item.slug, item])).values()] }
    },
    async offerProducts(slug) {
      const offer = await this.offer(slug)
      if (!offer) return undefined
      const products = await rows(`SELECT DISTINCT p.slug,p.name,b.name AS brand,c.name AS category FROM offers o
        JOIN products p ON p.status='published'
        JOIN brands b ON b.id=p.brand_id AND b.status='active'
        JOIN categories c ON c.id=p.category_id AND c.status='active'
        WHERE o.slug=? AND o.status='published' AND (o.starts_at<=UTC_TIMESTAMP() OR o.preview_upcoming=1)
        AND (p.id=o.product_id OR EXISTS (SELECT 1 FROM offer_products op WHERE op.offer_id=o.id AND op.product_id=p.id)
        OR EXISTS (SELECT 1 FROM offer_brands ob WHERE ob.offer_id=o.id AND ob.brand_id=p.brand_id)
        OR EXISTS (SELECT 1 FROM offer_categories oc WHERE oc.offer_id=o.id AND oc.category_id=p.category_id))
        ORDER BY p.name LIMIT 100`, [slug])
      return products
    },
    async homeoffers() {
      const items = await rows(`SELECT ${fields} ${base} AND o.featured=1 AND o.starts_at<=UTC_TIMESTAMP()
        AND o.ends_at>UTC_TIMESTAMP() ORDER BY o.created_at DESC,o.id DESC LIMIT 3`)
      return items.map(item => publicOffer(item))
    }
  }
}
