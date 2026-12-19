import { expect, test } from '@playwright/test'
import { brands, categories } from '../../frontend/src/utils/catalogue.js'

const journeyRoutes = ['/colours', '/products', '/calculator', '/contact', '/contact']

function captureErrors(page) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  return errors
}

test('About Us renders its identity, SEO, shared navigation, hero and enquiry links', async ({ page }) => {
  const errors = captureErrors(page)
  await page.goto('/about')
  await expect(page.locator('.about-hero h1')).toContainText('More Than Paint.')
  await expect(page.locator('.about-hero h1')).toContainText('A World of Colour.')
  await expect(page).toHaveTitle('About Us | G.K Traders Paints')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Explore G.K Traders Paints/)
  const mainNav = page.getByRole('navigation', { name: 'Main' })
  await expect(mainNav.getByRole('link', { name: 'About Us' })).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.about-hero-scene')).toHaveAttribute('aria-label', /paint bucket, brush, roller/)
  await expect(page.locator('.about-hero-actions').getByRole('link', { name: /Explore Our Products/ })).toHaveAttribute('href', '/products')
  await expect(page.locator('.about-hero-actions').getByRole('link', { name: /Get in Touch/ })).toHaveAttribute('href', '/contact')
  await expect(page.locator('.about-category-card')).toHaveCount(8)
  await expect(page.locator('.about-brand-grid li')).toHaveCount(6)
  for (const name of brands) {
    await expect(page.getByRole('link', { name: 'Explore ' + name + ' products' }))
      .toHaveAttribute('href', '/products?brand=' + encodeURIComponent(name))
  }
  await expect(page.locator('.about-journey-card')).toHaveCount(5)
  for (const [index, path] of journeyRoutes.entries()) {
    await expect(page.locator('.about-journey-card').nth(index)).toHaveAttribute('href', path)
  }
  await page.locator('.about-hero-actions').getByRole('link', { name: /Explore Our Products/ }).click()
  await expect(page).toHaveURL('/products')
  expect(errors).toEqual([])
})

test('each About product category link opens its matching category page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 })
  await page.goto('/about')
  for (const { name, slug } of categories) {
    const link = page.locator('.about-category-card[href="/categories/' + slug + '"]')
    await expect(link).toBeVisible()
    await link.click()
    await expect(page.locator('h1')).toHaveText(name)
    await page.goBack()
    await expect(page.locator('.about-hero h1')).toBeVisible()
  }
})

test('the colour studio supports keyboard selection, finishes and pointer rotation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/about')
  const scene = page.locator('.about-colour-scene')
  await scene.scrollIntoViewIfNeeded()
  const canvas = scene.locator('canvas')
  await expect(canvas).toBeVisible({ timeout: 20000 })

  const sky = page.getByRole('button', { name: /Sky #62c9f5/i })
  await sky.focus()
  await page.keyboard.press('Enter')
  await expect(sky).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.about-colour-copy .studio-controls output')).toContainText('Sky · #62C9F5')
  await page.getByLabel('Finish', { exact: true }).selectOption('matte')
  await expect(scene).toHaveAttribute('aria-label', /Sky matte illustrative/)

  await expect.poll(() => canvas.getAttribute('data-yaw')).not.toBeNull()
  const initialYaw = await canvas.getAttribute('data-yaw')
  const box = await canvas.boundingBox()
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.5, { steps: 4 })
  await page.mouse.up()
  await expect.poll(() => canvas.getAttribute('data-yaw')).not.toBe(initialYaw)
  await page.getByRole('link', { name: /Explore the Colour Gallery/ }).click()
  await expect(page).toHaveURL('/colours')
})

test('About layouts and section screenshots cover the eight requested widths', async ({ page }) => {
  test.setTimeout(240000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const widths = [320, 360, 390, 430, 768, 1024, 1440, 1920]
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 760 ? 844 : 980 })
    await page.goto('/about')
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('.about-hero h1')).toBeVisible()
    await expect(page.locator('.about-hero-actions a')).toHaveCount(2)
    await expect(page.locator('.about-hero-actions a').first()).toBeVisible()
    await expect(page.locator('.about-hero-actions a').last()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

    for (const section of ['.about-who', '.about-purpose', '.about-beliefs', '.about-expertise', '.about-brands', '.about-journey', '.about-values', '.about-colour', '.about-solutions', '.about-business', '.about-final']) {
      await page.locator(section).scrollIntoViewIfNeeded()
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await page.screenshot({ path: 'docs/screenshots/phase-5/about-' + width + '.png', fullPage: true, animations: 'disabled' })

    if (width === 1440) {
      const captures = [
        ['hero', '.about-hero'], ['who-we-are', '.about-who'], ['vision-mission', '.about-beliefs'],
        ['product-expertise', '.about-expertise'], ['brand-showcase', '.about-brands'],
        ['customer-journey', '.about-journey'], ['interactive-colours', '.about-colour'], ['final-enquiry', '.about-final']
      ]
      for (const [name, selector] of captures) {
        const section = page.locator(selector)
        await section.scrollIntoViewIfNeeded()
        await section.screenshot({ path: 'docs/screenshots/phase-5/about-' + name + '.png', animations: 'disabled' })
      }
    }
  }
})

test('reduced motion and missing WebGL keep About copy, actions and colour controls available', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/about')
  await expect(page.locator('.about-hero h1')).toBeVisible()
  await expect(page.locator('.about-hero-actions')).toBeVisible()
  await expect(page.locator('.about-hero-scene svg')).toBeVisible()
  await expect(page.locator('.about-hero-scene canvas, .about-colour-scene canvas')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Tangerine/ })).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/phase-5/about-webgl-fallback.png', fullPage: true, animations: 'disabled' })

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/about')
  const liveCanvas = page.locator('.about-hero-scene canvas')
  await expect(liveCanvas).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.about-hero-scene')).toHaveAttribute('data-state', 'ready')
  await liveCanvas.evaluate(element => {
    window.__aboutLostCanvas = element
    element.dispatchEvent(new Event('webglcontextlost', { bubbles: true, cancelable: true }))
  })
  await expect(page.locator('.about-hero-scene')).toHaveAttribute('data-state', 'error')
  await expect(page.locator('.about-hero-scene svg')).toBeVisible()
  await page.evaluate(() => window.__aboutLostCanvas.dispatchEvent(new Event('webglcontextrestored', { bubbles: true })))
  await expect(page.locator('.about-hero-scene[data-state="ready"] canvas')).toBeVisible({ timeout: 20000 })

  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...options) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...options)
    }
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/about')
  await expect(page.locator('.about-hero h1')).toBeVisible()
  await expect(page.locator('.about-hero-scene svg')).toBeVisible()
  await expect(page.locator('.about-hero-scene canvas')).toHaveCount(0)
  await expect(page.locator('.about-hero-actions a')).toHaveCount(2)
})

test('database and settings failures hide contact values without blocking About content', async ({ page }) => {
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.route('**/api/settings', route => route.abort())
  await page.goto('/about')
  await expect(page.locator('.about-business-empty')).toBeVisible()
  await expect(page.locator('.about-hero h1')).toBeVisible()
  await expect(page.locator('.about-final-actions a')).toHaveCount(2)
  await expect(page.locator('.about-business-detail, .about-business-whatsapp, .about-final-whatsapp')).toHaveCount(0)
  expect(pageErrors).toEqual([])
})

test('empty public business settings show no invented address, contacts or social links', async ({ page }) => {
  await page.route('**/api/settings', route => route.fulfill({
    json: { ok: true, data: { business: {}, directory: 'reference' } }
  }))
  await page.goto('/about')
  await expect(page.locator('.about-business-empty')).toBeVisible()
  await expect(page.locator('.about-business-details a[href^="tel:"], .about-business-details a[href^="mailto:"], .about-business-socials a, .about-business-whatsapp')).toHaveCount(0)
  await expect(page.locator('.about-final-actions a')).toHaveCount(2)
})
