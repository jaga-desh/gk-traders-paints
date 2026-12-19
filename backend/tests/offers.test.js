import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { offerStore, publicOffer } from '../src/models/offer-store.js'
import { unavailable } from '../src/utils/http.js'

const row = {
  id: 7, slug: 'isolated-primer-offer', title: 'Isolated fixture primer offer', details: 'Only a test fixture',
  offer_type: 'coupon', discount_type: 'percentage', discount_value: '12.00', coupon_code: 'FIXTURE12',
  minimum_purchase_inr: null, maximum_discount_inr: null, terms: 'Fixture terms', starts_at: '2026-12-17T00:00:00.000Z',
  ends_at: '2026-12-18T00:00:00.000Z', created_at: '2026-12-16T00:00:00.000Z',
  featured: 1, preview_upcoming: 0, product_slug: 'fixture-primer', product_name: 'Fixture Primer',
  product_brand_slug: 'fixture-brand', product_brand_name: 'Fixture Brand',
  product_category_slug: 'primer', product_category_name: 'Primer'
}

describe('published offer rules', () => {
  it('uses controlled UTC boundaries for upcoming, active, and expired states', () => {
    expect(publicOffer(row, Date.parse('2026-12-16T23:59:59.999Z')).status).toBe('upcoming')
    expect(publicOffer(row, Date.parse(row.starts_at)).status).toBe('active')
    expect(publicOffer(row, Date.parse(row.ends_at)).status).toBe('expired')
    expect(publicOffer(row, Date.parse('2026-12-16T23:59:59.999Z')).couponCode).toBeNull()
    expect(publicOffer(row, Date.parse(row.starts_at)).couponCode).toBe('FIXTURE12')
    expect(publicOffer(row, Date.parse(row.ends_at)).couponCode).toBeNull()
  })
  it('exposes only validated image paths and decimal values', () => {
    expect(publicOffer({ ...row, image_path: 'https://untrusted.invalid/pic.png' })).toMatchObject({ image: null, discountValue: '12.00' })
    expect(publicOffer({ ...row, image_path: '123e4567-e89b-12d3-a456-426614174000.webp' }).image).toBe('/api/media/123e4567-e89b-12d3-a456-426614174000.webp')
  })
  it('binds search, type, category, brand, product, discount and pagination values', async () => {
    const calls = []
    const model = offerStore(async (sql, params = []) => {
      calls.push({ sql, params })
      return sql.includes('COUNT(*) AS total') ? [{ total: 1 }] : sql.includes('AS type,') ? [] : [row]
    })
    const query = { q: "' OR 1=1 --", status: 'active', type: 'coupon', category: 'primer', brand: 'fixture-brand',
      product: 'fixture-primer', minDiscount: 1, maxDiscount: 30, featured: true, coupon: true,
      sort: 'percentage', page: 2, pageSize: 12 }
    const result = await model.offers(query)
    expect(result).toMatchObject({ total: 1, page: 2, items: [{ slug: row.slug }] })
    expect(calls[0].sql).toContain("o.status='published'")
    expect(calls[0].sql).toContain('o.ends_at>o.starts_at')
    expect(calls[0].sql).toContain("o.discount_type='percentage'")
    expect(calls[0].sql).not.toContain(query.q)
    expect(calls[0].params).toContain('%' + query.q + '%')
    expect(calls[0].params.slice(-2)).toEqual([12, 12])
  })
  it('uses publication and explicit preview checks for details and related products', async () => {
    const calls = []
    const model = offerStore(async (sql, params = []) => {
      calls.push({ sql, params })
      if (sql.startsWith('SELECT p.slug,p.name FROM offer_products')) return []
      if (sql.startsWith('SELECT b.slug,b.name FROM offer_brands')) return []
      if (sql.startsWith('SELECT c.slug,c.name FROM offer_categories')) return []
      return [row]
    })
    expect(await model.offer(row.slug)).toMatchObject({ slug: row.slug, products: [{ slug: row.product_slug }] })
    expect(calls[0].sql).toContain('o.preview_upcoming=1')
    expect(calls[0].params).toEqual([row.slug])
    await model.offerProducts(row.slug)
    expect(calls.at(-1).sql).toContain("p.status='published'")
  })
  it('returns no unpublished or missing offer without fallback data', async () => {
    const model = offerStore(async () => [])
    expect(await model.offer('missing')).toBeUndefined()
    expect(await model.offerProducts('missing')).toBeUndefined()
  })
  it('includes explicit brand and category links in available filters', async () => {
    const model = offerStore(async sql => {
      if (sql.includes('COUNT(*) AS total')) return [{ total: 0 }]
      if (sql.includes('SELECT DISTINCT b.slug,b.name FROM offers')) return [{ slug: 'linked-brand', name: 'Linked Brand' }]
      if (sql.includes('SELECT DISTINCT c.slug,c.name FROM offers')) return [{ slug: 'linked-category', name: 'Linked Category' }]
      return []
    })
    const result = await model.offers({ status: 'active', sort: 'newest', page: 1, pageSize: 12 })
    expect(result.facets.brands).toEqual([{ slug: 'linked-brand', name: 'Linked Brand' }])
    expect(result.facets.categories).toEqual([{ slug: 'linked-category', name: 'Linked Category' }])
  })
})

describe('offer API input and publication boundaries', () => {
  const repository = {
    offers: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 12 }),
    offer: vi.fn().mockResolvedValue(undefined), offerProducts: vi.fn().mockResolvedValue(undefined),
    homeoffers: vi.fn().mockResolvedValue([])
  }
  const app = createApp(repository)
  it('rejects invalid type, status, range, sort, page and unknown parameters', async () => {
    for (const query of ['type=unverified','status=draft','minDiscount=100&maxDiscount=1',
      'sort=title%3BDROP%20TABLE%20offers','page=0','pageSize=100','unknown=true',
      'minDiscount=5','discountUnit=percentage&maxDiscount=120']) {
      const response = await request(app).get('/api/offers?' + query).expect(400)
      expect(response.body.error.code).toBe('INVALID_INPUT')
    }
  })
  it('forwards bounded, typed filters to the repository', async () => {
    await request(app).get('/api/offers?q=primer&type=coupon&brand=fixture-brand&category=primer&status=active&featured=true&coupon=true&sort=ending&page=2&pageSize=6').expect(200)
    expect(repository.offers).toHaveBeenCalledWith(expect.objectContaining({ q: 'primer', type: 'coupon',
      brand: 'fixture-brand', category: 'primer', status: 'active', featured: true, coupon: true,
      sort: 'ending', page: 2, pageSize: 6 }))
  })
  it('returns 404 for unpublished and unknown detail paths', async () => {
    await request(app).get('/api/offers/unpublished').expect(404)
    await request(app).get('/api/offers/unpublished/products').expect(404)
    await request(app).get('/api/offers/%27%20OR%201%3D1').expect(400)
  })
  it('returns 503 when the offer store is unavailable', async () => {
    const offline = createApp({ offers: () => { throw unavailable() } })
    const response = await request(offline).get('/api/offers').expect(503)
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE')
  })
})
