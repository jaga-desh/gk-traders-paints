import { categories, brands } from '../../frontend/src/utils/catalogue.js'
import { defaultCatalogue } from '../../shared/digitalCatalogue.js'

// Read-only browser fixture for navigation/rendering tests. No database writes.
// Service failures and populated product interactions have separate catalogue coverage.
export async function installEmptyCatalogue(page) {
  const reply = data => ({ contentType: 'application/json', body: JSON.stringify({ ok: true, data }) })
  await page.route('**/api/settings', route => route.fulfill(reply({
    business: { phone:'7010499526', location:'Srivilliputhur' }, directory:'reference'
  })))
  await page.route('**/api/categories', route => route.fulfill(reply(categories.map(item => ({ ...item, product_count: 0 })))))
  await page.route('**/api/brands', route => route.fulfill(reply(brands.map(name => ({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), product_count: 0, categories: [] })))))
  await page.route('**/api/categories/**', route => {
    const slug = new URL(route.request().url()).pathname.split('/').pop()
    return route.fulfill(reply({ ...categories.find(item => item.slug === slug), product_count: 0 }))
  })
  // Read-only empty verified gallery responses for normal navigation and live preview tests.
  // Explicit outage tests independently exercise 503 handling.
  await page.route('**/api/colours?**', route => route.fulfill(reply({ items: [], total: 0, page: 1, pageSize: 12 })))
  await page.route('**/api/palettes', route => route.fulfill(reply({ items: [], total: 0, page: 1, pageSize: 24 })))
  await page.route('**/api/products?**', route => route.fulfill(reply({
    items: [], total: 0, page: 1, pageSize: 24, facets: { price: { available: false } }
  })))
  // The published Offers route now reads its own API during route coverage.
  await page.route('**/api/offers**', route => route.fulfill(reply({
    items: [], total: 0, page: 1, pageSize: 12,
    facets: { types: [], brands: [], categories: [], discountUnits: [], featured: false, coupon: false }
  })))
  await page.route('**/api/homepage/offers', route => route.fulfill(reply({ status: 'ready', items: [] })))
  await page.route('**/api/homepage/products', route => route.fulfill(reply({ status:'ready', items:[] })))
  await page.route('**/api/homepage/blog', route => route.fulfill(reply({ status:'ready', items:[] })))
  await page.route('**/api/blog*', route => route.fulfill(reply({ items:[],total:0,page:1,pageSize:12 })))
  await page.route('**/api/catalogue/config', route => route.fulfill(reply(defaultCatalogue)))
  await page.route('**/api/catalogue/products*', route => route.fulfill(reply({ items:[],total:0,page:1,pageSize:24,facets:{price:{available:false}} })))
}
