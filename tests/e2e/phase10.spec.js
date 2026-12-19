import { mkdirSync } from 'node:fs'
import { test, expect } from '@playwright/test'

const screenshots = 'docs/screenshots/phase-10'
mkdirSync(screenshots, { recursive: true })
const now = Date.now()
const start = new Date(now - 86400000).toISOString()
const end = new Date(now + 86400000 * 5).toISOString()
const fixture = (id, slug, title, patch = {}) => ({ id: String(id), slug, title, description: 'Isolated test fixture for visual and interaction checks.',
  type: 'coupon', discountType: 'percentage', discountValue: '12.00', couponCode: 'FIXTURE12',
  featured: false, status: 'active', startsAt: start, endsAt: end, createdAt: start,
  product: { slug: 'fixture-primer', name: 'Fixture Primer' }, brand: { slug: 'fixture-brand', name: 'Fixture Brand' },
  category: { slug: 'primer', name: 'Primer' }, eligibility: 'Fixture only; not a store promotion.',
  terms: 'Isolated browser fixture only.', redemptionInstructions: 'Ask the store to verify a real promotion.',
  products: [{ slug: 'fixture-primer', name: 'Fixture Primer' }],
  brands: [{ slug: 'fixture-brand', name: 'Fixture Brand' }],
  categories: [{ slug: 'primer', name: 'Primer' }], ...patch })
const offers = [
  fixture(91, 'fixture-colour-week', 'Fixture Colour Week', { featured: true }),
  fixture(92, 'fixture-fixed-saving', 'Fixture Fixed Saving', { type: 'fixed-discount', discountType: 'fixed', discountValue: '250.00', couponCode: null,
    brand: { slug: 'second-fixture-brand', name: 'Second Fixture Brand' }, createdAt: new Date(now - 40000000).toISOString() }),
  fixture(93, 'fixture-coming-soon', 'Fixture Coming Soon', { startsAt: new Date(now + 86400000).toISOString(), endsAt: new Date(now + 86400000 * 8).toISOString(), status: 'upcoming', couponCode: null }),
  fixture(94, 'fixture-expired', 'Fixture Expired Offer', { startsAt: '2020-01-01T00:00:00Z', endsAt: '2020-01-02T00:00:00Z', status: 'expired', couponCode: 'OLD-FIXTURE' })
]
const facets = { types: ['coupon','fixed-discount'], brands: [{ slug: 'fixture-brand', name: 'Fixture Brand' }, { slug: 'second-fixture-brand', name: 'Second Fixture Brand' }],
  categories: [{ slug: 'primer', name: 'Primer' }], featured: true, coupon: true, discountUnits: ['percentage','fixed'] }

async function mockOffers(page, { unavailable = false, empty = false, expiring = false } = {}) {
  await page.route('**/api/homepage/offers', route => route.fulfill({ json: { ok: true, data: { status: unavailable ? 'unavailable' : 'ready', items: unavailable || empty ? [] : [offers[0]] } } }))
  await page.route('**/api/offers**', route => {
    if (unavailable) return route.fulfill({ status: 503, json: { ok: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database is not ready.' } } })
    const url = new URL(route.request().url())
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length >= 3) {
      const offer = offers.find(item => item.slug === parts[2])
      if (!offer) return route.fulfill({ status: 404, json: { ok: false, error: { code: 'OFFER_NOT_FOUND', message: 'Not found.' } } })
      if (parts[3] === 'products') return route.fulfill({ json: { ok: true, data: [{ slug: 'fixture-primer', name: 'Fixture Primer', brand: 'Fixture Brand', category: 'Primer' }] } })
      return route.fulfill({ json: { ok: true, data: expiring ? { ...offer, endsAt: new Date(Date.now() + 1800).toISOString() } : offer } })
    }
    let items = empty ? [] : offers.filter(item => item.status === (url.searchParams.get('status') || 'active') || url.searchParams.get('status') === 'all')
    if (url.searchParams.get('q')) items = items.filter(item => (item.title + item.description + item.brand.name).toLowerCase().includes(url.searchParams.get('q').toLowerCase()))
    if (url.searchParams.get('type')) items = items.filter(item => item.type === url.searchParams.get('type'))
    if (url.searchParams.get('brand')) items = items.filter(item => item.brand.slug === url.searchParams.get('brand'))
    if (url.searchParams.get('category')) items = items.filter(item => item.category.slug === url.searchParams.get('category'))
    if (url.searchParams.get('product')) items = items.filter(item => item.product.slug === url.searchParams.get('product'))
    if (url.searchParams.get('featured')) items = items.filter(item => item.featured)
    if (url.searchParams.get('coupon')) items = items.filter(item => item.couponCode)
    if (url.searchParams.get('sort') === 'title') items.sort((a, b) => a.title.localeCompare(b.title))
    return route.fulfill({ json: { ok: true, data: { items, total: items.length, page: 1, pageSize: 12, facets } } })
  })
}

async function markFixture(page) {
  await page.evaluate(() => {
    const banner = document.createElement('div')
    banner.textContent = 'ISOLATED TEST FIXTURE - NOT A LIVE STORE PROMOTION'
    Object.assign(banner.style, { position: 'relative', left: '0', right: '0', zIndex: '10000',
      padding: '5px', background: '#252525', color: 'white', textAlign: 'center', font: '700 11px sans-serif' })
    document.body.prepend(banner)
  })
}

test('hero, featured card, search, filters, sorting and saved offers use isolated fixtures', async ({ page }) => {
  await mockOffers(page)
  await page.goto('/offers')
  await expect(page).toHaveTitle('Offers & Promotions | G.K Traders Paints')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /verified G.K Traders Paints promotions/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('More Possibilities.')
  await expect(page.getByText('COLOUR MORE. SPEND SMARTER.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Featured offers.' })).toBeVisible()
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(2)
  await page.getByRole('searchbox').fill('fixed')
  await expect(page).toHaveURL(/q=fixed/)
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(1)
  await page.getByRole('searchbox').fill('')
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(2)
  await page.getByLabel('Offer type').selectOption('coupon')
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(1)
  await page.getByLabel('Offer type').selectOption('')
  await page.getByLabel('Brand').selectOption('second-fixture-brand')
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(1)
  await page.getByLabel('Brand').selectOption('')
  await page.getByLabel('Sort').selectOption('title')
  await expect(page).toHaveURL(/sort=title/)
  await page.locator('.offers-grid .offer-card').first().getByRole('button', { name: 'Save offer' }).click()
  await page.getByRole('button', { name: /Saved offers/ }).click()
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear saved offers' }).click()
  await expect(page.getByText('Clear all saved offers?')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
})

test('direct details, coupon, sharing, catalogue and contact context', async ({ page }) => {
  await mockOffers(page)
  await page.goto('/offers/fixture-colour-week')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture Colour Week')
  await expect(page.getByText('FIXTURE12')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Fixture Primer' })).toBeVisible()
  await page.getByRole('button', { name: 'Share Offer' }).click()
  await expect(page.getByRole('status').last()).toContainText('Public sharing is unavailable')
  await page.getByRole('link', { name: 'Enquire About This Offer' }).click()
  await expect(page.getByLabel('Edit your offer enquiry draft')).toContainText('Fixture Colour Week')
  await page.goto('/offers/unknown-fixture')
  await expect(page.getByRole('heading', { name: 'Offer Not Found' })).toBeVisible()
})

test('expiry disables coupon and keeps accurate published status', async ({ page }) => {
  await mockOffers(page, { expiring: true })
  await page.goto('/offers/fixture-colour-week')
  await expect(page.getByText('FIXTURE12')).toBeVisible()
  await expect(page.getByText('Coupon copying is unavailable for expired offers.')).toBeVisible({ timeout: 6000 })
  await page.goto('/offers?status=expired')
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(1)
  await expect(page.locator('.offers-grid .offer-card .offer-status')).toHaveText('expired')
})

test('empty, outage and fallback states remain honest', async ({ page }) => {
  await mockOffers(page, { empty: true })
  await page.goto('/offers')
  await expect(page.getByText('No offers match these filters.')).toBeVisible()
  await page.screenshot({ path: screenshots + '/empty-offers.png', fullPage: true })
  await page.unrouteAll()
  await mockOffers(page, { unavailable: true })
  await page.goto('/offers')
  await expect(page.getByText('Current offers are temporarily unavailable.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Contact Us' }).last()).toBeVisible()
  await expect(page.locator('.offers-hero-stage canvas')).toHaveCount(0)
  await page.screenshot({ path: screenshots + '/database-unavailable.png', fullPage: true })
})

for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
  test('Offers responsive fixture at ' + width + 'px', async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.setViewportSize({ width, height: width < 500 ? 800 : 1000 })
    await mockOffers(page)
    await page.goto('/offers')
    await expect(page.locator('.offers-grid .offer-card')).toHaveCount(2)
    await markFixture(page)
    await page.screenshot({ path: screenshots + '/offers-' + width + '.png', fullPage: true })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if (width <= 960) {
      await page.getByRole('button', { name: 'Filters' }).click()
      await expect(page.getByLabel('Offer type')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByLabel('Offer type')).toBeHidden()
    }
    expect(errors).toEqual([])
  })
}

test('fixture screenshots capture detail, coupon, countdown, saved and mobile filters', async ({ page }) => {
  await mockOffers(page)
  await page.goto('/offers/fixture-colour-week')
  await markFixture(page)
  await page.screenshot({ path: screenshots + '/fixture-offer-details.png', fullPage: true })
  await page.locator('.offer-coupon').screenshot({ path: screenshots + '/fixture-coupon.png' })
  await page.locator('.offer-countdown').screenshot({ path: screenshots + '/fixture-countdown.png' })
  await page.goto('/offers')
  await page.locator('.offers-hero').screenshot({ path: screenshots + '/fixture-offers-hero.png' })
  await page.locator('.offers-featured').screenshot({ path: screenshots + '/fixture-featured-cards.png' })
  await page.locator('.offers-browser').screenshot({ path: screenshots + '/fixture-search-filters.png' })
  await page.locator('.offers-grid .offer-card').first().getByRole('button', { name: 'Save offer' }).click()
  await page.getByRole('button', { name: /Saved offers/ }).click()
  await expect(page.locator('.offers-grid .offer-card')).toHaveCount(1)
  await page.screenshot({ path: screenshots + '/fixture-saved-offers.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.locator('#offers-filters').screenshot({ path: screenshots + '/fixture-mobile-filter-drawer.png' })
  await page.goto('/offers?status=expired')
  await page.screenshot({ path: screenshots + '/fixture-expired-offer.png', fullPage: true })
  await page.goto('/contact?offerId=91&offerTitle=Fixture%20Colour%20Week&offerProduct=Fixture%20Primer&offerBrand=Fixture%20Brand&offerCoupon=FIXTURE12&offerValidity=22%20Dec%202026')
  await expect(page.getByLabel('Edit your offer enquiry draft')).toContainText('Fixture Colour Week')
  await page.screenshot({ path: screenshots + '/fixture-contact-enquiry.png', fullPage: true })
})

test('published product and calculator link to applicable offers without changing prices', async ({ page }) => {
  await mockOffers(page)
  const product = { id: '501', slug: 'fixture-primer', name: 'Fixture Primer', description: 'Isolated product fixture.',
    brand: { name: 'Fixture Brand', slug: 'fixture-brand' }, category: { name: 'Primer', slug: 'primer' },
    finish: 'Matte', surface: 'Wall', application: 'Primer', coverage: '10 m2/L', priceInr: '500.00',
    sizes: ['1L'], variants: [], images: [], documents: [], specifications: {}, image: null }
  await page.route('**/api/products/fixture-primer/related', route => route.fulfill({ json: { ok: true, data: [] } }))
  await page.route('**/api/products/fixture-primer', route => route.fulfill({ json: { ok: true, data: product } }))
  await page.route('**/api/products?**', route => route.fulfill({ json: { ok: true, data: { items: [product], total: 1, page: 1, pageSize: 48, facets: {} } } }))
  await page.goto('/products/fixture-primer')
  await expect(page.getByRole('heading', { name: 'Offers linked to this product.' })).toBeVisible()
  await expect(page.getByText('₹500')).toBeVisible()
  await markFixture(page)
  await page.screenshot({ path: screenshots + '/fixture-product-integration.png', fullPage: true })
  await page.goto('/calculator?offer=fixture-colour-week')
  await expect(page.getByText('This indicative estimate does not deduct promotional discounts.')).toBeVisible()
  await page.screenshot({ path: screenshots + '/fixture-calculator-offer-reference.png', fullPage: true })
})

test('WebGL absence keeps the Offers hero and actions readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null
      return original.call(this, type, ...args)
    }
  })
  await mockOffers(page)
  await page.goto('/offers')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('More Possibilities.')
  await expect(page.getByRole('link', { name: 'Browse Paint Products' })).toBeVisible()
  await expect(page.locator('.offers-hero-stage .scene-container')).toHaveAttribute('data-state', 'static')
  await page.screenshot({ path: screenshots + '/webgl-fallback.png', fullPage: true })
})

test('premium Offers hero renders the live adaptive scene when WebGL is available', async ({ page }) => {
  test.setTimeout(45000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await mockOffers(page)
  await page.goto('/offers')
  await expect(page.locator('.offers-hero-stage .scene-container[data-state="ready"] canvas')).toBeVisible({ timeout: 25000 })
  await markFixture(page)
  await page.locator('.offers-hero').screenshot({ path: screenshots + '/fixture-live-3d-offers-hero.png' })
  await expect(page.getByRole('link', { name: 'Explore Offers' })).toBeVisible()
})

test('active coupon copies the verified code and public sharing uses configured HTTPS', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }))
  await page.route('**/api/settings', route => route.fulfill({ json: { ok: true, data: { business: { siteUrl: 'https://store.example', whatsapp: '919876543210' }, directory: 'reference' } } }))
  await mockOffers(page)
  await page.goto('/offers/fixture-colour-week')
  await page.getByRole('button', { name: 'Copy code' }).click()
  await expect(page.getByRole('status').last()).toContainText('Coupon code copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('FIXTURE12')
  await expect(page.getByRole('link', { name: 'Share via WhatsApp' })).toHaveAttribute('href', /https:\/\/wa.me\/919876543210/)
  await page.getByRole('button', { name: 'Share Offer' }).click()
  await expect(page.getByRole('status').last()).toContainText('Offer link copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://store.example/offers/fixture-colour-week')
})

test('homepage featured preview uses the same active published offer fixture', async ({ page }) => {
  await mockOffers(page)
  await page.goto('/')
  await page.locator('.offer-section').scrollIntoViewIfNeeded()
  await expect(page.locator('.offer-section').getByRole('heading', { name: 'Fixture Colour Week' })).toBeVisible()
  await expect(page.locator('.offer-section').getByRole('link', { name: 'View Offer' })).toHaveAttribute('href', '/offers/fixture-colour-week')
  await expect(page.locator('.offer-section').getByRole('link', { name: /Explore offers/i })).toHaveAttribute('href', '/offers')
})
