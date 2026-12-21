import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { categories } from '../../frontend/src/utils/catalogue.js'

// These browser-only fixtures exercise rendering and filters; no products are seeded or sent to the app.
const products = [
  { id: '9001', slug: 'interior-finish-a', name: 'Interior Finish A', description: 'Interior test fixture for wall projects.',
    productCode: 'IA-001', sku: 'SKU-IA-001', brand: { name: 'Asian Paints', slug: 'asian-paints' },
    category: { name: 'Interior Paints', slug: 'interior-paints' }, finish: 'Matte', surface: 'Wall', application: 'Interior walls',
    sizes: ['1L', '4L'], coverage: null, priceInr: '1200.00', availability: null, image: null, createdAt: '2026-12-01' },
  { id: '9002', slug: 'exterior-coating-b', name: 'Exterior Coating B', description: 'Exterior test fixture.',
    productCode: 'EB-002', sku: 'SKU-EB-002', brand: { name: 'Berger Paints', slug: 'berger' },
    category: { name: 'Exterior Paints', slug: 'exterior-paints' }, finish: 'Satin', surface: 'Masonry', application: 'Exterior wall',
    sizes: ['1L'], coverage: 'Verified fixture coverage', priceInr: '1800.00', availability: null, image: null, createdAt: '2026-12-03' },
  { id: '9003', slug: 'moisture-guard-c', name: 'Moisture Guard C', description: 'Waterproofing test fixture.',
    productCode: 'MG-003', sku: 'SKU-MG-003', brand: { name: 'Berger Paints', slug: 'berger' },
    category: { name: 'Waterproofing', slug: 'waterproofing' }, finish: 'Gloss', surface: 'Cement', application: 'Waterproofing',
    sizes: ['5L'], coverage: null, priceInr: null, availability: null, image: null, createdAt: '2026-12-05' },
  { id: '9004', slug: 'metal-primer-d', name: 'Metal Primer D', description: 'Metal preparation test fixture.',
    productCode: 'MP-004', sku: 'SKU-MP-004', brand: { name: 'Indigo Paints', slug: 'indigo' },
    category: { name: 'Metal Paints', slug: 'metal-paints' }, finish: 'Matte', surface: 'Metal', application: 'Metal surface',
    sizes: ['1L'], coverage: null, priceInr: '900.00', availability: null, image: null, createdAt: '2026-12-02' }
]

const facets = {
  finish: ['Gloss', 'Matte', 'Satin'], surface: ['Cement', 'Masonry', 'Metal', 'Wall'],
  application: ['Exterior wall', 'Interior walls', 'Metal surface', 'Waterproofing'], size: ['1L', '4L', '5L'],
  price: { available: true, min: '900.00', max: '1800.00' }
}

function response(data, status = 200) {
  return { status, contentType: 'application/json', body: JSON.stringify(status >= 400 ?
    { ok: false, error: { code: status === 404 ? 'NOT_FOUND' : 'DATABASE_UNAVAILABLE',
      message: status === 404 ? 'This published product could not be found.' : 'Database is not ready.' } } : { ok: true, data }) }
}

async function installCatalogueApi(page, { records = products, failProducts = false, whatsapp = null } = {}) {
  const categoriesWithCounts = categories.map(category => ({ ...category,
    product_count: records.filter(product => product.category.slug === category.slug).length }))
  await page.route('**/api/settings', route => route.fulfill(response({ business: whatsapp ? { whatsapp } : {}, directory: 'reference' })))
  await page.route('**/api/categories', route => route.fulfill(response(categoriesWithCounts)))
  await page.route('**/api/categories/**', route => {
    const slug = new URL(route.request().url()).pathname.split('/').pop()
    const legacySlug = slug === 'putty-primers' ? 'putty' : slug === 'brushes-tools' ? 'brushes-and-tools' : slug
    const item = categoriesWithCounts.find(category => category.slug === slug) || categoriesWithCounts.find(category => category.slug === legacySlug)
    return route.fulfill(item ? response(item) : response({ code: 'CATEGORY_NOT_FOUND' }, 404))
  })
  await page.route('**/api/products**', route => {
    const url = new URL(route.request().url())
    if (failProducts) return route.fulfill(response({}, 503))
    if (url.pathname !== '/api/products') {
      const item = records.find(product => product.slug === url.pathname.split('/').pop())
      return route.fulfill(item ? response(item) : response({}, 404))
    }
    const q = (url.searchParams.get('q') || '').toLocaleLowerCase()
    const ids = url.searchParams.get('ids')?.split(',') || []
    let result = records.filter(product => {
      const text = [product.name, product.brand.name, product.category.name, product.description, product.productCode, product.sku].join(' ').toLocaleLowerCase()
      return (!q || text.includes(q)) && (!ids.length || ids.includes(product.id))
    })
    const selectedBrands = url.searchParams.getAll('brand')
    const selectedCategories = url.searchParams.getAll('category')
    const checks = [['finish', product => product.finish], ['surface', product => product.surface],
      ['application', product => product.application], ['size', product => product.sizes]]
    result = result.filter(product => (!selectedBrands.length || selectedBrands.some(value => value === product.brand.name || value === product.brand.slug)) &&
      (!selectedCategories.length || selectedCategories.includes(product.category.slug)) &&
      checks.every(([key, value]) => !url.searchParams.getAll(key).length || url.searchParams.getAll(key).some(option =>
        (Array.isArray(value(product)) ? value(product) : [value(product)]).includes(option))) &&
      (!url.searchParams.has('minPrice') || (product.priceInr !== null && Number(product.priceInr) >= Number(url.searchParams.get('minPrice')))) &&
      (!url.searchParams.has('maxPrice') || (product.priceInr !== null && Number(product.priceInr) <= Number(url.searchParams.get('maxPrice')))))
    const sort = url.searchParams.get('sort')
    if (sort === 'name-desc') result.sort((a, b) => b.name.localeCompare(a.name))
    else if (sort === 'newest') result.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    else if (sort === 'price-asc') result.sort((a, b) => Number(a.priceInr || Infinity) - Number(b.priceInr || Infinity))
    else if (sort === 'price-desc') result.sort((a, b) => Number(b.priceInr || -Infinity) - Number(a.priceInr || -Infinity))
    else result.sort((a, b) => a.name.localeCompare(b.name))
    const total = result.length
    const pageSize = Number(url.searchParams.get('pageSize') || 24)
    const pageNumber = Number(url.searchParams.get('page') || 1)
    result = result.slice((pageNumber - 1) * pageSize, pageNumber * pageSize)
    return route.fulfill(response({ items: result, total, page: pageNumber, pageSize, facets }))
  })
}

test('catalogue hero, verified category counts, published product cards and 3D fallback render', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await installCatalogueApi(page)
  await page.goto('/products')
  await expect(page.locator('.products-hero h1')).toContainText('Every Surface.')
  await expect(page.locator('.products-hero h1')).toContainText('Every Possibility.')
  await expect(page.locator('.products-hero-actions a')).toHaveCount(2)
  await expect(page.locator('.products-hero-scene svg')).toBeVisible()
  await expect(page.locator('.products-category-card')).toHaveCount(8)
  await expect(page.locator('.products-category-card[href="/categories/waterproofing"]')).toContainText('1 published product')
  await expect(page.locator('.catalogue-product-card')).toHaveCount(4)
  await expect(page.locator('.illustration-note').first()).toContainText('Product photo not provided')
  await expect(page.locator('.catalogue-sort option[value="price-asc"]')).toHaveCount(1)
  await expect(page.locator('.catalogue-sort')).not.toContainText('Featured')
})

test('every approved category route has its own heading, palette and filtered catalogue', async ({ page }) => {
  await installCatalogueApi(page)
  const themes = new Set()
  for (const category of categories) {
    await page.goto('/categories/' + category.slug)
    await expect(page.locator('.category-hero h1')).toHaveText(category.name)
    await expect(page.locator('.category-hero-art')).toBeVisible()
    await expect(page.locator('.category-product-count')).toContainText('published')
    const accent = await page.locator('.category-page').evaluate(node => getComputedStyle(node).getPropertyValue('--category-accent'))
    expect(accent.trim()).not.toBe('')
    themes.add(accent.trim())
    await expect(page.locator('.catalogue-results')).toHaveAttribute('data-status', 'ready')
  }
  expect(themes.size).toBe(8)
  await page.goto('/categories/unlisted-category')
  await expect(page.getByRole('heading', { name: 'This product category is not available.' })).toBeVisible()
})

test('product search, multi-filters, price range, sort and URL state remain synchronized', async ({ page }) => {
  await installCatalogueApi(page)
  await page.goto('/products?brand=Berger%20Paints')
  await expect(page.locator('.catalogue-results')).toHaveAttribute('data-status', 'ready')
  await expect(page.locator('.catalogue-product-card')).toHaveCount(2)
  await expect(page.locator('.catalogue-active-filters')).toContainText('Brand: Berger Paints')
  await expect(page.locator('.catalogue-desktop-filters').getByRole('checkbox', { name: 'Berger Paints' })).toBeChecked()

  const search = page.getByRole('searchbox', { name: 'Search products' })
  await search.fill('MG-003')
  await expect(page).toHaveURL(/q=MG-003/)
  await expect(page.locator('.catalogue-product-card')).toHaveCount(1)
  await expect(page.locator('.catalogue-product-card h3')).toContainText('Moisture Guard C')

  await page.locator('.catalogue-active-filters .clear-all-inline').click()
  const waterproofing = page.locator('.catalogue-desktop-filters').getByRole('group', { name: 'Category' }).getByLabel('Waterproofing')
  await waterproofing.click()
  await expect(waterproofing).toBeChecked()
  const matte = page.locator('.catalogue-desktop-filters').getByRole('group', { name: 'Finish' }).getByLabel('Matte')
  await matte.click()
  await expect(matte).toBeChecked()
  const packSize = page.locator('.catalogue-desktop-filters').getByRole('group', { name: 'Packaging size' }).getByLabel('1L')
  await packSize.click()
  await expect(packSize).toBeChecked()
  await expect(page).toHaveURL(/category=waterproofing/)
  await expect(page).toHaveURL(/finish=Matte/)
  await expect(page).toHaveURL(/size=1L/)
  await expect(page.locator('.catalogue-results')).toHaveAttribute('data-status', 'ready')
  await expect(page.locator('.catalogue-result-summary')).toContainText('0 published products')
  await page.locator('.catalogue-active-filters .clear-all-inline').click()
  await page.getByLabel('Sort products').selectOption('price-desc')
  await expect(page).toHaveURL(/sort=price-desc/)
  await expect(page.locator('.catalogue-results')).toHaveAttribute('data-status', 'ready')

  await page.locator('.catalogue-desktop-filters').getByLabel('Minimum').fill('1000')
  await page.locator('.catalogue-desktop-filters').getByLabel('Maximum').fill('1500')
  await page.getByRole('button', { name: 'Apply price' }).click()
  await expect(page).toHaveURL(/minPrice=1000/)
  await expect(page).toHaveURL(/maxPrice=1500/)
  await expect(page.locator('.catalogue-active-filters')).toContainText('From ₹1000')
})

test('local favourites, grid/list preference, three-product comparison and removal work', async ({ page }) => {
  await installCatalogueApi(page)
  await page.goto('/products')
  const first = page.locator('.catalogue-product-card').first()
  await first.getByRole('button', { name: 'Add to Favourites' }).click()
  await expect(first.getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'List view' }).click()
  await expect(page.locator('.catalogue-product-grid')).toHaveClass(/is-list/)
  await page.getByRole('link', { name: /Saved products/ }).click()
  await expect(page).toHaveURL('/products?saved=1')
  await expect(page.locator('.catalogue-product-card')).toHaveCount(1)
  await expect(page.locator('.catalogue-saved-note')).toContainText('stored on this browser')
  await page.reload()
  await expect(page.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.catalogue-product-card')).toHaveCount(1)

  await page.goto('/products')
  for (let index = 0; index < 3; index++) {
    await page.locator('.catalogue-product-card').nth(index).getByRole('button', { name: 'Add to Compare' }).click()
  }
  await expect(page.getByRole('region', { name: 'Product comparison controls' })).toContainText('3 of 3')
  await expect(page.locator('.catalogue-product-card').nth(3).getByRole('button', { name: 'Compare limit reached' })).toBeDisabled()
  await page.getByRole('button', { name: 'Compare products' }).click()
  const dialog = page.getByRole('dialog', { name: 'Compare products' })
  await expect(dialog.getByRole('table')).toBeVisible()
  await expect(dialog.locator('.compare-table')).toContainText('Not Provided')
  await dialog.getByRole('button', { name: 'Remove Metal Primer D from comparison' }).click()
  await expect(page.getByRole('region', { name: 'Product comparison controls' })).toContainText('2 of 3')
  await dialog.getByRole('button', { name: 'Clear comparison' }).click()
  await expect(page.locator('.catalogue-compare-tray')).toHaveCount(0)
})

test('product enquiry preserves encoded context and an editable draft', async ({ page }) => {
  await installCatalogueApi(page, { whatsapp: '919000000000' })
  await page.goto('/products')
  await page.locator('.catalogue-product-card[data-product-id="9002"]').getByRole('link', { name: 'Enquire Now' }).click()
  await expect(page).toHaveURL(/productId=9002/)
  await expect(page).toHaveURL(/productSlug=exterior-coating-b/)
  await expect(page.getByRole('heading', { name: 'You are asking about Exterior Coating B' })).toBeVisible()
  const draft = page.getByRole('textbox', { name: 'Edit your enquiry draft' })
  await expect(draft).toHaveValue('I would like to ask about Exterior Coating B.')
  await draft.fill('Please share the published details for Exterior Coating B.')
  const whatsapp = new URL(await page.getByRole('link', { name: 'Continue in WhatsApp' }).getAttribute('href'))
  expect(whatsapp.hostname).toBe('wa.me')
  expect(new URLSearchParams(whatsapp.search).get('text')).toBe('Please share the published details for Exterior Coating B.')
  await expect(page.getByRole('button', { name: 'Send an Enquiry' })).toBeVisible()
})

test('verified product routes show published fields and unknown slugs stay understandable', async ({ page }) => {
  await installCatalogueApi(page)
  await page.goto('/products/exterior-coating-b')
  await expect(page.getByRole('heading', { name: 'Exterior Coating B', level: 1 })).toBeVisible()
  await expect(page.locator('.details-copy')).toContainText('Berger Paints')
  await expect(page.locator('.details-options')).toContainText('1L')
  await expect(page.locator('.details-page')).toContainText('Technical specifications')
  await page.goto('/products/unknown-slug')
  await expect(page.getByRole('heading', { name: 'Product Not Found' })).toBeVisible()
  await expect(page.getByText('This product is not available in the published catalogue.')).toBeVisible()
})

test('database errors and empty catalogue responses stay distinct without hiding categories', async ({ page }) => {
  await installCatalogueApi(page, { failProducts: true })
  await page.goto('/products')
  await expect(page.locator('.catalogue-results[data-status="error"]')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable')
  await expect(page.locator('.products-category-card')).toHaveCount(8)
  await expect(page.locator('.products-hero-actions a')).toHaveCount(2)

  await page.unroute('**/api/products**')
  await page.route('**/api/products**', route => route.fulfill(response({ items: [], total: 0, page: 1, pageSize: 24, facets: { price: { available: false } } })))
  await page.reload()
  await expect(page.locator('.catalogue-results[data-status="ready"]')).toBeVisible()
  await expect(page.getByText('No products have been published yet.')).toBeVisible()
  await expect(page.locator('.catalogue-sort option[value="price-asc"]')).toHaveCount(0)
  await expect(page.locator('.catalogue-filter-inner')).not.toContainText('Availability')
})

test('catalogue fits the requested viewport widths and keeps search and filter controls visible', async ({ page }) => {
  test.setTimeout(180000)
  mkdirSync('docs/screenshots/phase-6', { recursive: true })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await installCatalogueApi(page)
  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 760 ? 844 : 980 })
    await page.goto('/products')
    await expect(page.locator('.products-hero h1')).toBeVisible()
    await expect(page.locator('.catalogue-search')).toBeVisible()
    await expect(page.locator('.catalogue-results[data-status="ready"]')).toBeVisible()
    await expect(page.locator('.products-hero-actions a').first()).toBeVisible()
    await expect(page.locator('.products-hero-actions a').last()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if (width <= 1120) await expect(page.getByRole('button', { name: /Filters/ })).toBeVisible()
    await page.screenshot({ path: 'docs/screenshots/phase-6/catalogue-' + width + '.png', fullPage: true, animations: 'disabled' })

    await page.goto('/categories/wood-coatings')
    await expect(page.locator('.category-hero h1')).toHaveText('Wood Coatings')
    await expect(page.locator('.category-hero-art')).toBeVisible()
    await expect(page.locator('.category-hero-actions a')).toHaveCount(2)
    await expect(page.locator('.category-hero-actions a').first()).toBeVisible()
    await expect(page.locator('.category-hero-actions a').last()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(page.locator('.catalogue-results')).toHaveAttribute('data-status', 'ready')
    await page.screenshot({ path: 'docs/screenshots/phase-6/category-wood-coatings-' + width + '.png', fullPage: true, animations: 'disabled' })
  }
})

test('pagination advances beyond 24 records and search updates keep keyboard focus', async ({ page }) => {
  const records = Array.from({ length: 25 }, (_, index) => ({ ...products[0], id: String(9100 + index),
    slug: 'pagination-fixture-' + index, name: 'Pagination fixture ' + String(index).padStart(2, '0') }))
  await installCatalogueApi(page, { records })
  await page.goto('/products')
  await expect(page.locator('.catalogue-product-card')).toHaveCount(24)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.locator('.catalogue-product-card')).toHaveCount(1)
  await expect(page.locator('.catalogue-product-card')).toContainText('Pagination fixture 24')
  const search = page.getByRole('searchbox', { name: 'Search products' })
  await search.fill('Pagination')
  await expect(page).toHaveURL(/q=Pagination/)
  await expect(page).toHaveURL(/page=1/)
  await expect(search).toBeFocused()
  await expect(page.locator('.catalogue-product-card')).toHaveCount(24)
})

test('mobile filters preserve keyboard focus, apply multiple brands and close with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await installCatalogueApi(page)
  await page.goto('/products')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Product filters' })
  const berger = dialog.getByRole('checkbox', { name: 'Berger Paints', exact: true })
  await berger.focus()
  await page.keyboard.press('Space')
  await expect(berger).toBeChecked()
  await expect(berger).toBeFocused()
  await expect(page).toHaveURL(/brand=Berger(?:\+|%20)Paints/)
  const indigo = dialog.getByRole('checkbox', { name: 'Indigo Paints', exact: true })
  await indigo.click()
  await expect(indigo).toBeChecked()
  await expect(page).toHaveURL(/brand=Indigo(?:\+|%20)Paints/)
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(page.getByRole('button', { name: 'Filters (2)', exact: true })).toBeFocused()
  await expect(page.locator('.catalogue-product-card')).toHaveCount(3)
})
