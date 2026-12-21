import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const screens = 'docs/screenshots/whatsapp'
mkdirSync(screens, { recursive: true })
const response = data => ({ status:200, contentType:'application/json', body:JSON.stringify({ ok:true, data }) })
const business = {
  whatsapp:'917010499526', whatsappEnabled:true,
  whatsappGeneralMessage:'Hello G.K. Traders Paints! I would like to know more about your paint products and services.',
  whatsappProductMessage:'Hello G.K. Traders Paints! I am interested in {product}, {brand}, {size} and {colour}. Please provide pricing and availability.'
}
const product = {
  id:'fixture-wa-1', slug:'whatsapp-fixture', name:'Interior Emulsion', description:'Isolated product fixture.',
  brand:{ name:'Berger Paints', slug:'berger' }, category:{ name:'Interior Paints', slug:'interior-paints' },
  sizes:['1 L','4 L'], variants:[{ code:'WA-4-IVORY', size:'4 L', colour:'Ivory', hex:'#FFF8DC' }],
  specifications:{}, images:[], documents:[]
}

async function install(page, configuredBusiness = business) {
  await page.route('**/api/settings', route => route.fulfill(response({ business:configuredBusiness, directory:'reference' })))
  await page.route('**/api/products**', route => route.fulfill(response({ items:[product], total:1, page:1, pageSize:24, facets:{} })))
  await page.route('**/api/products/whatsapp-fixture/related', route => route.fulfill(response([])))
  await page.route('**/api/products/whatsapp-fixture', route => route.fulfill(response(product)))
  await page.route('**/api/categories', route => route.fulfill(response([])))
  await page.route('**/api/brands', route => route.fulfill(response([])))
  await page.route('**/api/colours**', route => route.fulfill(response({ items:[], total:0 })))
  await page.route('**/api/offers**', route => route.fulfill(response({ items:[], total:0, facets:{ types:[], brands:[], categories:[], discountUnits:[] } })))
  await page.route('**/api/homepage/**', route => route.fulfill(response({ status:'ready', items:[] })))
}

test('floating WhatsApp action is available and usable across public pages and responsive widths', async ({ page }) => {
  await install(page)
  for (const path of ['/', '/products', '/products/whatsapp-fixture', '/contact', '/calculator', '/offers', '/booking']) {
    await page.goto(path)
    const action = page.locator('.floating .whatsapp')
    await expect(action, `floating WhatsApp action should be present on ${path}`).toBeVisible()
    await expect(action).toHaveAttribute('href', /https:\/\/wa\.me\/917010499526\?text=/)
    await expect(action.locator('svg')).toBeVisible()
    await expect(action).toHaveCSS('background-color', 'rgb(37, 211, 102)')
    const bounds = await action.boundingBox()
    expect(bounds?.width).toBe(60)
    expect(bounds?.height).toBe(60)
    if (path === '/') {
      await expect(action).toHaveAttribute('aria-label', 'WhatsApp enquiry')
      await expect(action).toHaveAttribute('title', 'Chat with us on WhatsApp')
      await action.hover()
      await expect.poll(() => action.evaluate(element => getComputedStyle(element, '::after').opacity)).toBe('1')
    }
  }
  await page.goto('/')
  for (const [width, height, label] of [[1440,900,'desktop'],[768,1024,'tablet'],[390,844,'mobile']]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('.floating .whatsapp')).toBeVisible()
    const bounds = await page.locator('.floating .whatsapp').boundingBox()
    expect(bounds?.width).toBe(60)
    expect(bounds?.height).toBe(60)
    expect(bounds).not.toBeNull()
    if (bounds) {
      expect(Math.round(width - bounds.x - bounds.width)).toBe(24)
      expect(Math.round(height - bounds.y - bounds.height)).toBe(24)
    }
    await page.screenshot({ path:`${screens}/home-${label}.png`, fullPage:false })
  }
})

test('product WhatsApp enquiry uses selected product, brand, size and colour with URL encoding', async ({ page }) => {
  await install(page)
  await page.goto('/products/whatsapp-fixture')
  await page.getByRole('button', { name:'4 L' }).click()
  await page.getByRole('button', { name:/Ivory/ }).click()
  const href = await page.getByRole('link', { name:'WhatsApp Enquiry', exact:true }).getAttribute('href')
  const link = new URL(href)
  expect(link.hostname).toBe('wa.me')
  expect(link.pathname).toBe('/917010499526')
  expect(link.searchParams.get('text')).toBe('Hello G.K. Traders Paints! I am interested in Interior Emulsion, Berger Paints, 4 L and Ivory. Please provide pricing and availability.')
})

test('disabling WhatsApp removes public WhatsApp actions', async ({ page }) => {
  await install(page, { ...business, whatsappEnabled:false })
  await page.goto('/')
  await expect(page.locator('.floating .whatsapp')).toHaveCount(0)
  await expect(page.locator('.info-bar .whatsapp')).toHaveCount(0)
})

test('authorized admin can update validated WhatsApp settings and preview both message types', async ({ page }) => {
  const permissions = ['dashboard:read','settings:write']
  let saved
  const settings = { name:'G.K Traders Paints', whatsapp:'917010499526', whatsappEnabled:true,
    whatsappGeneralMessage:business.whatsappGeneralMessage, whatsappProductMessage:business.whatsappProductMessage }
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(/^\/api\//, '')
    const json = data => route.fulfill({ json:{ ok:true, data } })
    if (path === 'auth/login') return json({ token:'isolated-browser-fixture-token' })
    if (path === 'admin') return json({ user:{ id:'fixture-admin', username:'fixture.admin', role:'admin' }, permissions })
    if (path === 'admin/dashboard') return json({ database:{ connected:true }, products:{ total:0 }, categories:{ total:0 }, brands:{ total:0 }, colours:{ published:0 }, offers:{ active:0, upcoming:0, expired:0 }, enquiries:{ total:0, new:0, inProgress:0, resolved:0 }, inventory:{ configured:false }, charts:{ productsByCategory:[], enquiriesByDay:[], enquiriesByType:[], productStatus:[], offerStatus:[] } })
    if (path === 'admin/settings' && route.request().method() === 'POST') { saved=route.request().postDataJSON(); return json({ savedKeys:Object.keys(saved.values) }) }
    if (path === 'admin/settings') return json({ items:[], total:0, page:1, pageSize:20 })
    if (path === 'settings') return json({ business:settings, directory:'database' })
    return route.fulfill({ status:404, json:{ ok:false, error:{ code:'NOT_FOUND', message:'Not found' } } })
  })
  await page.goto('/admin/login')
  await page.getByLabel('Username').fill('fixture.admin')
  await page.getByRole('textbox', { name:'Password' }).fill('fixture-password')
  await page.getByRole('button', { name:'Sign in securely' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await page.getByRole('link', { name:'Business settings' }).click()
  await page.getByRole('button', { name:'Edit public details' }).click()
  await page.getByLabel('WhatsApp number').fill('+91 7010499526')
  await page.getByLabel('General enquiry message').fill('A custom general message')
  await page.getByLabel('Product enquiry message ({product}, {brand}, {size}, {colour})').fill('Product {product}, {brand}, {size}, {colour}')
  await expect(page.getByRole('link', { name:'Test WhatsApp link' })).toHaveAttribute('href', /wa\.me\/917010499526\?text=A%20custom%20general%20message/)
  await expect(page.getByRole('link', { name:'Test product link' })).toHaveAttribute('href', /text=Product%20Example%20paint/)
  await page.getByRole('button', { name:'Save changes' }).click()
  await expect(page.getByText('Changes saved to the store database.')).toBeVisible()
  expect(saved.values).toMatchObject({ whatsapp:'+91 7010499526', whatsappEnabled:true,
    whatsappGeneralMessage:'A custom general message', whatsappProductMessage:'Product {product}, {brand}, {size}, {colour}' })
})
