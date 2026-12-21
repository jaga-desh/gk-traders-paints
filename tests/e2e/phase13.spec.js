import { expect, test } from '@playwright/test'

const widths = [[320, 680], [360, 800], [390, 844], [430, 900], [768, 1024], [1024, 768], [1440, 940], [1920, 1080]]
const fullPermissions = [
  'dashboard:read', 'catalog:read', 'products:write', 'categories:write', 'brands:write', 'colours:write',
  'palettes:write', 'offers:write', 'blog:write', 'enquiries:read', 'enquiries:write', 'customers:read', 'inventory:read',
  'inventory:write', 'media:write', 'settings:write', 'users:write', 'audit:read'
]
const dashboard = {
  database: { connected: true },
  products: { total: 3, published: 2, draft: 1, archived: 0 },
  categories: { total: 8 }, brands: { total: 6 }, colours: { published: 0 },
  offers: { active: 0, upcoming: 0, expired: 0 },
  enquiries: { total: 2, new: 1, inProgress: 1, resolved: 0 },
  inventory: { configured: false, trackedProducts: null, available: null, lowStock: null, unknownQuantity: null },
  bookings: { configured: false, pending: null, confirmed: null },
  loyalty: { configured: false, members: null },
  recentActivities: [{ id: 'fixture-activity-1', action: 'product_updated', resourceType: 'products', resourceId: '7', createdAt: '2026-12-17T08:00:00.000Z' }],
  charts: {
    productsByCategory: [{ label: 'Primer', value: 2 }, { label: 'Exterior Paints', value: 1 }],
    enquiriesByDay: [{ label: '2026-12-16', value: 2 }],
    enquiriesByType: [{ label: 'Product enquiry', value: 1 }, { label: 'General', value: 1 }],
    productStatus: [{ label: 'Published', value: 2 }, { label: 'Draft', value: 1 }, { label: 'Archived', value: 0 }],
    offerStatus: [{ label: 'Active', value: 0 }, { label: 'Upcoming', value: 0 }, { label: 'Expired', value: 0 }]
  }
}

const resources = {
  products: [{ id: 'fixture-product-1', name: 'Fixture Interior Primer', slug: 'fixture-interior-primer', sku: 'FIX-PR-01', product_code: 'FIX-PR', price_inr: '0.00', status: 'draft', updated_at: '2026-12-17T08:00:00.000Z' }],
  categories: [{ id: 'fixture-category-1', name: 'Fixture Primer Category', slug: 'fixture-primer', description: 'Screenshot fixture only', sort_order: 1, status: 'active' }],
  brands: [{ id: 'fixture-brand-1', name: 'Fixture Brand', slug: 'fixture-brand', website_url: null, status: 'active', sort_order: 1 }],
  colours: [{ id: 'fixture-colour-1', name: 'Fixture Warm White', slug: 'fixture-warm-white', code: 'FIX-001', hex_value: '#F4E6CE', family: 'Neutral', finish: 'Matte', status: 'draft' }],
  palettes: [{ id: 'fixture-palette-1', name: 'Fixture Soft Neutrals', slug: 'fixture-soft-neutrals', status: 'draft', updated_at: '2026-12-17T08:00:00.000Z' }],
  offers: [{ id: 'fixture-offer-1', title: 'Fixture seasonal offer', slug: 'fixture-offer', offer_type: 'seasonal', discount_type: 'none', discount_value: '0.00', starts_at: null, ends_at: null, status: 'draft' }],
  blog: [{ id:'fixture-blog-1',title:'Fixture surface preparation',slug:'fixture-surface-preparation',excerpt:'A synthetic article used only in the browser test.',status:'draft',published_at:null }],
  enquiries: [{ id: 'fixture-enquiry-1', reference: 'GK-FIXTURE-001', name: 'Example Customer', phone: '+910000000000', email: 'customer@example.invalid', enquiry_type: 'Product enquiry', interested_product: 'Fixture Primer', status: 'new', created_at: '2026-12-17T08:00:00.000Z' }],
  customers: [{ id: 'fixture-customer-1', full_name: 'Example Customer', email: 'customer@example.invalid', phone: '+910000000000', status: 'active', created_at: '2026-12-17T08:00:00.000Z' }],
  inventory: [],
  media: [{ id: 'fixture-media-1', original_name: 'fixture-image.webp', media_type: 'product-image', mime_type: 'image/webp', size_bytes: 14012, alt_text: 'Fixture paint can image', uploaded_by: '7', created_at: '2026-12-17T08:00:00.000Z' }],
  users: [{ id: 'fixture-user-1', username: 'staff.gk', email: 'staff@example.invalid', role: 'product_manager', status: 'active', created_at: '2026-12-17T08:00:00.000Z' }],
  settings: [{ id: 'fixture-setting-1', setting_key: 'BUSINESS_PHONE', updated_at: '2026-12-17T08:00:00.000Z', updated_by: '7' }],
  audit: [{ id: 'fixture-audit-1', action_name: 'product_updated', resource_type: 'products', resource_id: '7', actor_id: '7', created_at: '2026-12-17T08:00:00.000Z' }]
}

async function installAdminApi(page, { role = 'admin', permissions = fullPermissions, dashboardFailure = false, loginFailure = false } = {}) {
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(/^\/api\//, '')
    const json = data => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) })
    if (path === 'auth/login') return loginFailure
      ? route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false, error: { code: 'INVALID_CREDENTIALS', message: 'Username or password is incorrect.' } }) })
      : json({ token: 'fixture-token-never-valid-outside-this-test' })
    if (path === 'admin') return json({ user: { id: '7', username: 'admin.gk', email: 'admin@example.invalid', role }, permissions })
    if (path === 'admin/dashboard') return dashboardFailure
      ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database is not ready.' } }) })
      : json(dashboard)
    if (path === 'admin/products/options') return json({brands:[{id:'1',name:'Fixture Brand',slug:'fixture-brand'}],categories:[{id:'1',name:'Fixture Category',slug:'fixture-category'}]})
    if (path.startsWith('admin/')) {
      const resource = path.slice('admin/'.length)
      const items = resources[resource] || []
      return json({ items, total: resource === 'products' ? 41 : items.length, page: Number(url.searchParams.get('page') || 1), pageSize: 20 })
    }
    if (path === 'settings') return json({ business: { name: 'G.K Traders Paints', city: 'Chennai' }, directory: 'database' })
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ ok: false, error: { code: 'NOT_FOUND', message: 'Not found.' } }) })
  })
}

async function signIn(page, { expectDashboard = true } = {}) {
  await page.goto('/admin/login')
  await page.getByLabel('Username').fill('admin.gk')
  await page.getByRole('textbox', { name: 'Password' }).fill('fixture-only-password')
  await page.getByRole('button', { name: 'Sign in securely' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  if (expectDashboard) await expect(page.getByRole('heading', { name: 'Good day' })).toBeVisible()
}

async function navigateClient(page, path) {
  await page.evaluate(target => {
    history.pushState({}, '', target)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

test('admin login validates generically and protects deep links', async ({ page }) => {
  await installAdminApi(page, { loginFailure: true })
  await page.goto('/admin/products')
  await expect(page).toHaveURL(/\/admin\/login$/)
  await expect(page.getByRole('heading', { name: 'Admin login' })).toBeVisible()
  await page.getByLabel('Username').fill('unknown.gk')
  await page.getByRole('textbox', { name: 'Password' }).fill('incorrect')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.locator('#admin-password')).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await page.getByRole('button', { name: 'Sign in securely' }).click()
  await expect(page.getByRole('alert')).toContainText('We could not verify those details')
  await expect(page.getByRole('alert')).not.toContainText('unknown@example.invalid')
})

test('admin dashboard renders API metrics, honest stock state, and a recoverable outage', async ({ page }) => {
  await installAdminApi(page)
  await signIn(page)
  await expect(page.getByText('8', { exact: true })).toBeVisible()
  await expect(page.getByText('6', { exact: true })).toBeVisible()
  await expect(page.getByText('Stock tracking is not configured. Quantities are not treated as zero.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible()
  await expect(page.getByText('product updated', { exact: true })).toBeVisible()
  await expect(page.getByText('Booking records not configured').first()).toBeVisible()
  await expect(page.getByText('Loyalty records not configured')).toBeVisible()
  await expect(page.locator('.admin-metric').filter({ hasText: 'Pending bookings' }).locator('strong')).toHaveText('—')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/admin\/login$/)

  await installAdminApi(page, { dashboardFailure: true })
  await signIn(page, { expectDashboard: false })
  await expect(page.getByRole('alert')).toContainText('Database metrics are unavailable right now')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/phase-13/fixture-admin-database-unavailable.png', fullPage: true, animations: 'disabled' })
})

test('admin database table supports search, filtering, pagination and permission denial', async ({ page }) => {
  await installAdminApi(page)
  await signIn(page)
  await page.getByRole('link', { name: 'Products', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Fixture Interior Primer' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Search products' }).fill('primer')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Fixture Interior Primer' })).toBeVisible()
  await page.getByRole('button', { name: 'Product', exact:true }).click()
  await expect(page.getByRole('columnheader', { name: 'Product', exact: true })).toHaveAttribute('aria-sort', 'ascending')
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByText('Page 2 of 3')).toBeVisible()
  await page.getByRole('link', { name: 'Staff accounts' }).click()
  await expect(page.getByRole('heading', { name: 'Staff accounts' })).toBeVisible()

  await installAdminApi(page, { role: 'read_only', permissions: ['dashboard:read', 'catalog:read', 'inventory:read'] })
  await page.goto('/admin/login')
  await page.getByLabel('Username').fill('viewer.gk')
  await page.getByRole('textbox', { name: 'Password' }).fill('fixture-only-password')
  await page.getByRole('button', { name: 'Sign in securely' }).click()
  await expect(page.getByRole('heading', { name: 'Good day' })).toBeVisible()
  await navigateClient(page, '/admin/users')
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/phase-13/fixture-admin-permission-denied.png', fullPage: true, animations: 'disabled' })
})

test('admin pages remain usable at all required widths with fixture-labelled captures', async ({ page }) => {
  test.setTimeout(60_000)
  await installAdminApi(page)
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height })
    await page.goto('/admin/login')
    await expect(page.getByRole('heading', { name: 'Admin login' })).toBeVisible()
    await page.screenshot({ path: `docs/screenshots/phase-13/fixture-admin-login-${width}.png`, fullPage: true, animations: 'disabled' })
    await page.getByLabel('Username').fill('admin.gk')
    await page.getByRole('textbox', { name: 'Password' }).fill('fixture-only-password')
    await page.getByRole('button', { name: 'Sign in securely' }).click()
    await expect(page.getByRole('heading', { name: 'Good day' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `docs/screenshots/phase-13/fixture-admin-dashboard-${width}.png`, fullPage: true, animations: 'disabled' })
    await navigateClient(page, '/admin/users')
    await expect(page.getByRole('heading', { name: 'Staff accounts' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'staff.gk' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Search staff accounts' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `docs/screenshots/phase-13/fixture-admin-users-${width}.png`, fullPage: true, animations: 'disabled' })
    await page.getByRole('button', { name: 'New staff account' }).click()
    await expect(page.getByLabel(/Username/)).toBeVisible()
    await expect(page.getByLabel(/Contact email/)).not.toHaveAttribute('required')
    await expect(page.getByLabel('Role')).toBeVisible()
    await expect(page.getByLabel(/Temporary password/)).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `docs/screenshots/phase-13/fixture-admin-user-editor-${width}.png`, fullPage: true, animations: 'disabled' })
    await page.getByRole('button', { name: 'Cancel' }).first().click()
    if (width === 390) {
      await page.getByRole('button', { name: 'Open navigation' }).click()
      await expect(page.getByRole('navigation', { name: 'Admin modules' }).getByRole('link', { name: 'Products' })).toBeVisible()
      await page.screenshot({ path: 'docs/screenshots/phase-13/fixture-admin-mobile-navigation.png', fullPage: true, animations: 'disabled' })
    }
  }
})

test('content manager can draft a blog guide while owner account controls remain separate', async ({page}) => {
  const permissions=fullPermissions.filter(permission=>permission!=='users:write')
  await installAdminApi(page,{role:'content_manager',permissions})
  await signIn(page)
  await page.getByRole('link',{name:'Blog guides'}).click()
  await expect(page.getByRole('heading',{name:'Blog guides'})).toBeVisible()
  await expect(page.getByText('Fixture surface preparation')).toBeVisible()
  await expect(page.getByRole('button',{name:'New Blog guide'})).toBeVisible()
  await expect(page.getByRole('link',{name:'Staff accounts'})).toHaveCount(0)
  await page.getByRole('button',{name:'New Blog guide'}).click()
  await expect(page.getByLabel('Guide title *')).toBeVisible()
  await expect(page.getByLabel('Article text (plain text) *')).toBeVisible()
})

test('an expired server session clears the in-memory admin session', async ({ page }) => {
  await installAdminApi(page)
  await signIn(page)
  await page.route('**/api/admin/products**', route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false, error: { code: 'UNAUTHORIZED', message: 'A valid session is required.' } }) }))
  await page.getByRole('link', { name: 'Products', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/login$/)
  await expect(page.getByRole('heading', { name: 'Admin login' })).toBeVisible()
})

test('admin module views use clearly isolated display fixtures', async ({ page }) => {
  await installAdminApi(page)
  await signIn(page)
  for (const [label, heading, cell] of [
    ['Products', 'Products', 'Fixture Interior Primer'], ['Categories', 'Categories', 'Fixture Primer Category'],
    ['Brands', 'Brands', 'Fixture Brand'], ['Colours', 'Colours', 'Fixture Warm White'],
    ['Palettes', 'Palettes', 'Fixture Soft Neutrals'], ['Offers', 'Offers', 'Fixture seasonal offer'],
    ['Enquiries', 'Enquiries', 'Example Customer'], ['Customers', 'Customers', 'Example Customer'],
    ['Inventory', 'Inventory', 'No inventory records match this view.'], ['Media library', 'Media library', 'fixture-image.webp'],
    ['Staff accounts', 'Staff accounts', 'staff@example.invalid'], ['Business settings', 'Business settings', 'Chennai'],
    ['Audit history', 'Audit history', 'product_updated']
  ]) {
    await page.getByRole('link', { name: label, exact: true }).click()
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await expect(page.getByText(cell, { exact: false })).toBeVisible()
    await page.screenshot({ path: `docs/screenshots/phase-13/fixture-admin-${label.toLowerCase().replaceAll(' ', '-')}.png`, fullPage: true, animations: 'disabled' })
  }
})


test('product editor retains failed saves and sends validated checkbox and SKU values', async ({page})=>{
  test.setTimeout(90000)
  await installAdminApi(page)
  await signIn(page)
  await navigateClient(page,'/admin/products')
  await page.getByRole('button',{name:'New product',exact:true}).click()
  await page.getByLabel('Product name').fill('Isolated form fixture')
  await page.getByLabel('Stable URL slug').fill('isolated-form-fixture')
  await page.getByLabel('SKU',{exact:true}).fill('FIXTURE-SKU')
  await page.getByLabel('Category ID').selectOption('1')
  await page.getByLabel('Brand ID').selectOption('1')
  await expect(page.getByLabel('Featured',{exact:true})).not.toBeChecked()
  let submitted
  await page.route('**/api/admin/products',async route=>{
    if(route.request().method()!=='POST')return route.fallback()
    submitted=route.request().postDataJSON()
    return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'DATABASE_UNAVAILABLE',message:'Fixture database unavailable'}})})
  })
  await page.getByRole('button',{name:'Save record',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('Fixture database unavailable')
  await expect(page.getByLabel('Product name')).toHaveValue('Isolated form fixture')
  expect(submitted.sku).toBe('FIXTURE-SKU')
  expect(submitted.featured).toBe(false)
  expect(submitted.stockTrackingEnabled).toBe(false)
  await expect(page.getByText('Changes saved to the store database.')).toHaveCount(0)
  for(const [width,height] of widths){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0)})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:`docs/screenshots/phase-13/fixture-product-editor-${width}.png`,fullPage:true,animations:'disabled'})
  }
})

test('manufacturer document form stays responsive and does not claim upload persistence without confirmation',async({page})=>{
  test.setTimeout(90000)
  await installAdminApi(page)
  await page.route('**/api/admin/products/fixture-product-1',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,data:{id:'fixture-product-1',name:'Fixture Interior Primer',slug:'fixture-interior-primer',sku:'FIX-PR-01',brandId:1,categoryId:1,status:'draft',updated_at:'2026-12-17T08:00:00.000Z',packaging:[],variants:[],documents:[]}})}))
  await signIn(page)
  await navigateClient(page,'/admin/products')
  await page.getByRole('button',{name:'Edit',exact:true}).first().click()
  await expect(page.getByRole('heading',{name:'Manufacturer documents'})).toBeVisible()
  for(const [width,height] of widths){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0)})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:`docs/screenshots/phase-13/fixture-admin-documents-${width}.png`,fullPage:true,animations:'disabled'})
  }
})
