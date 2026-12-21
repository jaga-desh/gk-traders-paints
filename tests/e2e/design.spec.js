import { expect, test } from '@playwright/test'
import { categories } from '../../frontend/src/utils/catalogue.js'
import { waitForApiWindow } from './shared-api.js'

test.beforeEach(waitForApiWindow)
import { services } from '../../frontend/src/utils/navigation.js'
import { installEmptyCatalogue } from './catalogue-fixture.js'

test.beforeEach(async ({ page }) => installEmptyCatalogue(page))

const captures = new Set([390, 768, 1440])
// Keep the archived Phase 2 captures intact as the public scenes evolve.
const folder = 'test-results/design/'
async function snapshot(page, name, fullPage = false) {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: folder + name + '.png', fullPage, animations: 'disabled' })
}
function collectErrors(page) {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', r => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('requestfailed', req => {
    if (['image', 'stylesheet', 'font'].includes(req.resourceType())) errors.push(req.url() + ' ' + req.failure()?.errorText)
  })
  return errors
}

for (const [width, height] of [[320,680],[360,800],[390,844],[430,900],[768,1024],[1024,768],[1440,940],[1920,1080]]) {
  test('store layout, navigation and search at ' + width, async ({ page }) => {
    const errors = collectErrors(page)
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const header = page.locator('.site-header')
    const menu = header.getByRole('button', { name: 'Menu' })
    const search = header.getByRole('button', { name: 'Search' })
    await page.locator('.paint-scene img').evaluate(el => el.decode())
    await page.evaluate(() => document.fonts.ready)
    const businessInfo = page.locator('.info-bar')
    await expect(businessInfo).toBeVisible()
    await expect(businessInfo.getByRole('link', { name: '7010499526' })).toHaveAttribute('href', 'tel:+7010499526')
    await expect(businessInfo).not.toContainText('Srivilliputhur')
    await expect(page.locator('footer')).toContainText('Srivilliputhur')
    await expect(page.locator('.floating .whatsapp')).toHaveCount(0)
    const issues = await page.evaluate(() => {
      const failed = []
      if (document.documentElement.scrollWidth > innerWidth) failed.push('Horizontal overflow')
      const rect = selector => document.querySelector(selector).getBoundingClientRect()
      const overlap = (a,b) => a.right > b.left && a.bottom > b.top && b.right > a.left && b.bottom > a.top
      if (overlap(rect('.header-bar .logo'),rect('.header-actions'))) failed.push('Header')
      if (overlap(rect('.second-line'),rect('.paint-scene'))) failed.push('Hero')
      for (const item of document.querySelectorAll('.site-header a, .site-header button, footer nav a, .hero a')) {
        const box = item.getBoundingClientRect()
        if (box.width && (box.left < -1 || box.right > innerWidth + 1 || box.height < 24)) failed.push(item.outerHTML.slice(0,100))
      }
      return failed
    })
    expect(issues).toEqual([])
    if (captures.has(width)) await snapshot(page, 'home-' + width, true)
    if (width <= 1060) {
      await menu.click()
      const drawer = page.getByRole('dialog', { name: 'Navigation' })
      await expect(drawer.getByRole('button',{name:'Close menu'})).toBeFocused()
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden')
      await drawer.getByRole('button', { name: 'Products' }).click()
      await expect(drawer.locator('a[href^="/categories/"]')).toHaveCount(8)
      if (width === 390) await snapshot(page, 'drawer-390')
      await drawer.getByRole('link', { name: 'Wood Coatings' }).click()
      await expect(drawer).not.toBeVisible()
      await expect(page).toHaveURL('/categories/wood-coatings')
      await menu.click()
      await page.keyboard.press('Escape')
      await expect(menu).toBeFocused()
    } else {
      const product = header.getByRole('button', { name: 'Products' })
      await product.focus()
      await page.keyboard.press('ArrowDown')
      await expect(header.getByRole('link', {name: 'All Products'})).toBeFocused()
      if (width === 1440) await snapshot(page, 'mega-menu-1440')
      await page.keyboard.press('End')
      await expect(header.getByRole('link',{ name: 'Brushes and Tools' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(product).toBeFocused()
      await header.getByRole('button',{ name:'More' }).click()
      await page.locator('.hero h1').click()
      await expect(header.getByRole('button',{name:'More'})).toHaveAttribute('aria-expanded','false')
      await header.getByRole('link',{name:'About Us'}).click()
      await expect(page).toHaveURL('/about')
    }
    await header.locator('.logo').click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading',{name:'Bring Every Colour to Life.'})).toBeVisible()
    await search.click()
    const dialog = page.getByRole('dialog',{ name: 'Store search' })
    const input = dialog.getByRole('searchbox')
    await expect(input).toBeFocused()
    const box = await dialog.boundingBox()
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1).toBe(true)
    await input.fill('no matches for this text')
    await expect(dialog.getByText(/No categories or brands/)).toBeVisible()
    await input.fill('paints')
    await expect(dialog.getByRole('link', {name:'Asian Paints'})).toBeVisible()
    await expect(dialog.getByText(/use Products to search the published catalogue/)).toBeVisible()
    if (width === 768) await snapshot(page, 'search-768')
    await page.keyboard.press('Escape')
    await expect(search).toBeFocused()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(header).toHaveClass(/scrolled/)
    await page.getByRole('button',{name:'Back to top'}).click()
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    expect(errors).toEqual([])
  })
}

test('all eight category links and the five More links resolve', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const header = page.locator('.site-header')
  for (const {slug,name} of categories) {
    await header.getByRole('button',{name:'Products'}).click()
    await header.getByRole('link',{name,exact:true}).click()
    await expect(page).toHaveURL('/categories/' + slug)
    await expect(page.locator('h1')).toHaveText(name)
    await expect(page.getByRole('navigation',{name:'Breadcrumbs'})).toContainText(name)
    const catalogue = page.locator('.catalogue-results')
    await expect(catalogue).toHaveAttribute('data-status', /^(ready|error)$/)
  }
  for (const [path,name] of services) {
    await header.getByRole('button',{name:'More'}).click()
    await header.getByRole('link',{name,exact:true}).click()
    await expect(page).toHaveURL(path)
  }
  await header.getByRole('link',{name:'Colour Gallery'}).click()
  await expect(page.locator('[data-theme="colours"]')).toBeVisible()
  await snapshot(page, 'gallery-1440')
  await header.getByRole('link',{name:'Home',exact:true}).click()
  await expect(page).toHaveURL('/')
  await page.locator('header .logo img').evaluate(img => img.decode())
  await page.locator('.paint-scene img').evaluate(img => img.decode())
  await page.goto('/admin')
  await expect(page.locator('.admin-layout')).toBeVisible()
  await expect(page.locator('.site-header, .site-footer')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('drawer search, brand catalogue filter, category result and skip link work by keyboard', async ({ page }) => {
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  await expect(page.locator('.skip')).toBeAttached()
  await page.keyboard.press('Tab')
  await expect(page.locator('.skip')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
  await page.getByRole('button',{name:'Menu'}).click()
  await page.getByRole('button',{name:'Search the store'}).click()
  const input = page.getByRole('searchbox')
  await input.fill('Berger')
  await input.press('Enter')
  await expect(page).toHaveURL('/products?brand=Berger%20Paints')
  await expect(page.locator('.catalogue-active-filters')).toContainText('Brand: Berger Paints')
  await page.locator('.site-header').getByRole('button',{name:'Search'}).click()
  const reopenedSearch = page.getByRole('dialog', { name: 'Store search' }).getByRole('searchbox', { name: 'Search categories and brands' })
  await reopenedSearch.fill('primer')
  await reopenedSearch.press('Enter')
  await expect(page).toHaveURL('/categories/primer')
})

test('pending settings and connection failure preserve reference search with retry', async ({ page }) => {
  let release
  const hold = new Promise(resolve => { release = resolve })
  await page.route('**/api/settings', async route => {
    await hold
    await route.abort()
  })
  await page.goto('/')
  await page.getByRole('button',{ name:'Search', exact:true }).click()
  await expect(page.locator('.skeleton')).toBeVisible()
  release()
  await expect(page.getByRole('alert')).toContainText('Live search is unavailable')
  await page.unroute('**/api/settings')
  await page.getByRole('button',{name:'Retry'}).click()
  await expect(page.getByRole('dialog').getByRole('link',{name:'Primer'})).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})
