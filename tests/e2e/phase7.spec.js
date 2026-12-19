import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const dir = 'docs/screenshots/phase-7/'
mkdirSync(dir, { recursive: true })
const fixtureImage = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="30" fill="#ffd43b"/><circle cx="100" cy="100" r="55" fill="#ff7295"/></svg>')
const product = {
  id: 'fixture-7001', slug: 'phase-seven-fixture', name: 'Phase 7 Fixture Finish',
  description: 'Isolated browser fixture for testing the published product detail experience.',
  productCode: 'FIXTURE-ONLY', brand: { name: 'Berger Paints', slug: 'berger' },
  category: { name: 'Interior Paints', slug: 'interior-paints' }, finish: 'Matte',
  surface: 'Wall', application: 'Interior walls', sizes: ['1L', '4L'], coverage: 'Fixture value only',
  priceInr: null, image: fixtureImage, imageAlt: 'Isolated product package artwork fixture',
  images: [{ url: fixtureImage, alt: 'Isolated product package artwork fixture' }], modelUrl: null, variants: [
    { code: 'FIXTURE-1L-CORAL', size: '1L', colour: 'Fixture Coral', shadeCode: 'FIXTURE-C1', hex: '#FF7295', priceInr: null },
    { code: 'FIXTURE-4L-SKY', size: '4L', colour: 'Fixture Sky', shadeCode: 'FIXTURE-S1', hex: '#62C9F5', priceInr: null }
  ],
  specifications: { productType: 'Fixture paint', features: 'Browser fixture feature.' },
  documents: [{ title: 'Fixture data sheet', url: 'https://assets.example.invalid/fixture.pdf' }]
}
const reply = (data, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(status === 404
  ? { ok: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'This published product could not be found.' } }
  : { ok: true, data }) })

async function install(page) {
  await page.route('**/api/settings', route => route.fulfill(reply({ business: {}, directory: 'reference' })))
  await page.route('**/api/brands', route => route.fulfill(reply([
    { name: 'Berger Paints', slug: 'berger', product_count: 1, categories: [{ slug: 'interior-paints', name: 'Interior Paints' }] }
  ])))
  await page.route('**/api/products/phase-seven-fixture/related', route => route.fulfill(reply([{
    ...product, id: 'fixture-7002', slug: 'phase-seven-related', name: 'Related Fixture'
  }])))
  await page.route('**/api/products/unknown-fixture', route => route.fulfill(reply(null, 404)))
  await page.route('**/api/products/phase-seven-fixture', route => route.fulfill(reply(product)))
  await page.route('**/api/products?**', route => route.fulfill(reply({
    items: [product], total: 1, page: 1, pageSize: 24, facets: { price: { available: false } }
  })))
}

test('Phase 7 fixture product supports variants, enquiry, favourite, compare, docs and share', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }) })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await install(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/products/phase-seven-fixture')
  await expect(page.getByRole('heading', { name: 'Phase 7 Fixture Finish' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Product images' }).getByRole('img', { name: 'Isolated product package artwork fixture' })).toBeVisible()
  await page.getByRole('button', { name: /4L/ }).click()
  await page.getByRole('button', { name: /Fixture Sky/ }).click()
  await expect(page.getByText('Price on enquiry')).toBeVisible()
  await page.screenshot({ path: dir + 'product-variants.png', fullPage: true })
  await page.screenshot({ path: dir + 'product-colours.png', fullPage: true })
  await page.getByRole('button', { name: 'Fullscreen image' }).click()
  await expect(page.getByRole('dialog', { name: /image preview/ })).toBeVisible()
  await page.screenshot({ path: dir + 'product-gallery.png' })
  await page.keyboard.press('Escape')
  await page.screenshot({ path: dir + 'product-static-fallback.png', fullPage: true })
  await page.locator('.details-copy').getByRole('link', { name: 'Enquire Now' }).click()
  await expect(page).toHaveURL(/size=4L/)
  await expect(page).toHaveURL(/colour=Fixture\+Sky/)
  await page.goBack()
  await page.locator('.details-tools').getByRole('button', { name: 'Add to Favourites' }).click()
  await expect(page.locator('.details-tools').getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.details-tools').getByRole('button', { name: 'Add to Compare' }).click()
  await expect(page.getByRole('button', { name: /Compare selected products/ })).toBeVisible()
  await page.getByRole('button', { name: /Compare selected products/ }).click()
  await expect(page.getByRole('dialog', { name: 'Compare products' })).toBeVisible()
  await page.screenshot({ path: dir + 'product-comparison.png' })
  await page.keyboard.press('Escape')
  await page.getByText('Product documents').click()
  await expect(page.getByText('Fixture data sheet (PDF)')).toBeVisible()
  await page.getByText('Features').click()
  await page.screenshot({ path: dir + 'product-specifications.png', fullPage: true })
  await page.getByRole('button', { name: 'Share Product' }).click()
  await expect(page.getByRole('status')).toContainText('Product link copied.')
  await page.locator('.details-related').screenshot({ path: dir + 'related-products.png' })
})

test('Phase 7 product and six-brand showcase fit eight fixture viewports', async ({ page }) => {
  await install(page)
  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/products/phase-seven-fixture')
    await expect(page.getByRole('heading', { name: 'Phase 7 Fixture Finish' })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    expect(overflow, 'product horizontal overflow at ' + width).toBe(false)
    await expect(page.locator('.details-copy').getByRole('link', { name: 'Enquire Now' })).toBeVisible()
    await page.screenshot({ path: dir + 'product-' + width + '.png', fullPage: true })
  }
  await page.goto('/products/unknown-fixture')
  await expect(page.getByRole('heading', { name: 'Product Not Found' })).toBeVisible()
  await page.screenshot({ path: dir + 'product-not-found.png', fullPage: true })
  await page.goto('/products')
  await expect(page.getByRole('heading', { name: 'Explore by brand.' })).toBeVisible()
  await expect(page.locator('.brands-showcase-card')).toHaveCount(6)
  await page.screenshot({ path: dir + 'brand-showcase-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.brands-showcase-card').first()).toBeVisible()
  await page.screenshot({ path: dir + 'brand-showcase-mobile.png', fullPage: true })
})

