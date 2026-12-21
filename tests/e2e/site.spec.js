import { test, expect } from '@playwright/test'
import { waitForApiWindow } from './shared-api.js'

test.beforeEach(waitForApiWindow)

const publicPages = [
  [
    "/visualizer",
    "AI Room Colour Visualizer"
  ],
  [
    "/booking",
    "Painter Booking"
  ],
  [
    "/loyalty",
    "Loyalty Rewards"
  ],
  [
    "/catalogue",
    "Digital Catalogue"
  ],
  [
    "/privacy",
    "Privacy Policy"
  ],
  [
    "/terms",
    "Terms and Conditions"
  ]
]

test('every public route renders directly and the admin area is guarded', async ({ page }) => {
  // This single check loads the entire route list with a fresh document per URL.
  test.setTimeout(120000)
  for (const [url, title] of publicPages) {
    await page.goto(url)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    if (url === '/visualizer') {
      await expect(page.getByRole('button', { name: /Upload room photo/ })).toBeVisible()
      await expect(page.getByRole('slider', { name: 'Before and after' })).toBeVisible()
    } else if (url === '/booking') {
      await expect(page.getByLabel('Full name')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Request appointment' })).toBeVisible()
    } else if (url === '/loyalty') {
      await expect(page.getByText('Customer rewards')).toBeVisible()
      await expect(page.getByText(/Membership starts with zero points/)).toBeVisible()
    } else if (url === '/catalogue') {
      await expect(page.getByRole('heading', { name:'Shop by category', exact:true })).toBeVisible()
      await expect(page.getByRole('button', { name: /Interior Paints/ })).toBeVisible()
      await expect(page.getByRole('button', { name: /Asian Paints/ })).toBeVisible()
      await expect(page.getByRole('searchbox', { name: 'Search products' })).toBeVisible()
    } else {
      await expect(page.getByText('Development placeholder')).toBeVisible()
    }
  }
  await page.goto('/contact')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("Let's Bring Your Ideas to Life.")
  await expect(page.getByRole('button', { name: 'Send an Enquiry' })).toBeVisible()
  await page.goto('/calculator')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plan every surface, coat and container.')
  await expect(page.getByLabel('Room length')).toBeVisible()
  await page.goto('/offers')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('More Colour.More Possibilities.')
  await page.goto('/colours')
  await expect(page.getByRole('heading', { name: /A World of Colour/ })).toBeVisible()
  await page.goto('/admin/login')
  await expect(page.getByRole('textbox', { name: 'Password' })).toHaveAttribute('type', 'password')
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/login$/)
  await expect(page.getByRole('heading', { name: 'Admin login' })).toBeVisible()
  await page.goto('/missing-page')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('404')
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.locator('h1')).toHaveText('Bring Every Colour to Life.')
})

test('Blog shows empty content and database outage states distinctly', async ({page}) => {
  await page.route('**/api/blog*', route => route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,data:{items:[],total:0,page:1,pageSize:12}})}))
  await page.goto('/blog')
  await expect(page.getByRole('heading',{name:'No published painting guides yet.'})).toBeVisible()
  await page.unroute('**/api/blog*')
  await page.route('**/api/blog*', route => route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'DATABASE_UNAVAILABLE',message:'Guides are temporarily unavailable.'}})}))
  await page.goto('/blog')
  await expect(page.getByRole('heading',{name:'Guides are temporarily unavailable.'})).toBeVisible()
  await expect(page.getByRole('button',{name:/Try again/})).toBeVisible()
})

for (const [width, height] of [[1440, 950], [820, 1024], [390, 844], [320, 680]]) {
  test('home at ' + width + 'px respects reduced motion and fits', async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.locator('h1')).toHaveText('Bring Every Colour to Life.')
    await page.locator('.paint-scene img').evaluate(img => img.decode())
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(page.locator('canvas')).toHaveCount(0)
    await page.screenshot({ path: 'test-results/home-' + width + '.png', fullPage: true })
    await expect(page.locator('.category-grid a')).toHaveCount(8)
    await page.locator('.category-tile[href="/categories/interior-paints"]').click()
    await expect(page.locator('h1')).toHaveText('Interior Paints')
    if (width < 961) await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('button', { name: 'Products' }).click()
    await page.getByRole('link', { name: 'All Products' }).click()
    await expect(page.locator('h1')).toContainText('Every Surface.')
    expect(errors).toEqual([])
  })
}

test('WebGL absence preserves the hero and both actions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(kind, ...options) {
      return kind.startsWith('webgl') ? null : get.call(this, kind, ...options)
    }
  })
  await page.goto('/')
  await expect(page.locator('.paint-scene img')).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.locator('.hero').getByRole('link', { name: 'Explore Paints' }).click()
  await expect(page).toHaveURL('/products')
  await page.goBack()
  await page.locator('.hero').getByRole('link', { name: 'Discover Colours' }).click()
  await expect(page).toHaveURL('/colours')
})

test('Vite proxies API liveness', async ({ request }) => {
  const response = await request.get('/api/health')
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ ok: true, data: { status: 'alive' } })
})

test('a WebGL context loss shows the fallback and restores the 3D hero', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // Allow Chromium's software WebGL in CI for this rendering check only.
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(kind, options) {
      if (kind === 'webgl2') return get.call(this, kind, { ...options, failIfMajorPerformanceCaveat: false })
      return get.call(this, kind, options)
    }
  })
  await page.goto('/')
  const available = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')))
  test.skip(!available, 'WebGL2 unavailable on this runner')
  const canvas = page.locator('.droplets canvas')
  await expect(canvas).toBeVisible({ timeout: 15000 })
  await canvas.evaluate(element => {
    window.__gkLostCanvas = element
    window.__gkLossExtension = element.getContext('webgl2').getExtension('WEBGL_lose_context')
    if (window.__gkLossExtension) window.__gkLossExtension.loseContext()
    else element.dispatchEvent(new Event('webglcontextlost', { bubbles: true, cancelable: true }))
  })
  await expect(canvas).toBeHidden()
  await expect(page.locator('.paint-scene')).toHaveAttribute('data-state', 'error')
  await expect(page.locator('.paint-scene img')).toBeVisible()
  await page.evaluate(() => {
    if (window.__gkLossExtension) window.__gkLossExtension.restoreContext()
    else window.__gkLostCanvas.dispatchEvent(new Event('webglcontextrestored', { bubbles: true }))
  })
  await expect(page.locator('.paint-scene[data-state="ready"] canvas')).toBeVisible({ timeout: 20000 })
  await expect.poll(() => canvas.evaluate(element => !element.getContext('webgl2').isContextLost())).toBe(true)
  await page.locator('.hero').getByRole('link', { name: 'Explore Paints' }).click()
  await expect(page).toHaveURL('/products')
})
