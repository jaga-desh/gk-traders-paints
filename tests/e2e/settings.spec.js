import { expect, test } from '@playwright/test'
import { categories, brands } from '../../frontend/src/utils/catalogue.js'

// Isolated browser fixtures. No contact value is installed, published or contacted.
test('configured information, social links and directory API fit phone and desktop', async ({ page }) => {
  const requested = new Set()
  const digits = '1' + '0'.repeat(10)
  const business = { phone: '+' + digits, whatsapp: digits, hours: 'Test hours', location: 'Test location',
    instagram: 'https://www.instagram.com/example' }
  const responses = { settings: { business, directory: 'database' }, categories, brands: brands.map(name => ({ name })) }
  await page.route('**/api/*', route => {
    const path = new URL(route.request().url()).pathname.split('/').pop()
    if (!(path in responses)) return route.continue()
    requested.add(path)
    return route.fulfill({ json: { ok: true, data: responses[path] } })
  })
  await page.goto('/')
  await expect(page.locator('.info-bar')).toContainText(business.hours)
  await expect(page.locator('.info-bar')).toContainText(digits)
  await expect(page.locator('.info-bar')).not.toContainText(business.location)
  await expect(page.locator('.info-bar svg.lucide-map-pin')).toHaveCount(0)
  await expect(page.locator('footer')).toContainText(business.location)
  await expect(page.locator('.social-links a')).toHaveCount(1)
  await expect(page.locator('.floating .whatsapp')).toHaveAttribute('href',new RegExp('wa.me/' + digits))
  for (const width of [320,390,768,1061,1281,1440]) {
    await page.setViewportSize({width,height:844})
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if (width >= 1061) {
      const nav = page.getByRole('navigation',{name:'Main'})
      await expect(nav.getByRole('link',{name:'Contact Us'})).toBeVisible()
      const layoutOK = await page.evaluate(() => {
        const bounds = selector => document.querySelector(selector).getBoundingClientRect()
        return bounds('.header-bar .logo').right < bounds('.main-nav').left &&
          bounds('.main-nav').right < bounds('.header-actions').left
      })
      expect(layoutOK).toBe(true)
    }
  }
  await page.locator('.site-header').getByRole('button',{name:'Search'}).click()
  await expect(page.getByRole('dialog').getByRole('link',{ name:'Berger Paints' })).toBeVisible()
  expect([...requested].sort()).toEqual(['brands','categories','settings'])
})

test('header hides unavailable opening hours while keeping phone and footer address', async ({ page }) => {
  const digits = '7010499526'
  await page.route('**/api/settings', route => route.fulfill({ json: {
    ok: true, data: { business: { phone: digits, hours: 'null', location: 'Srivilliputhur address' }, directory: 'database' }
  } }))
  await page.goto('/')
  await expect(page.locator('.info-bar')).toContainText(digits)
  await expect(page.locator('.info-bar')).not.toContainText('null')
  await expect(page.locator('.info-bar svg.lucide-clock3')).toHaveCount(0)
  await expect(page.locator('.info-bar')).not.toContainText('Srivilliputhur address')
  await expect(page.locator('footer')).toContainText('Srivilliputhur address')
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(page.locator('.info-bar')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

test('drawer and search remain usable with motion enabled', async ({ page }) => {
  await page.setViewportSize({width:390,height:844})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/contact')
  const opener = page.getByRole('button',{ name:'Menu', exact:true })
  await opener.click()
  const drawer = page.getByRole('dialog',{ name:'Navigation' })
  await drawer.getByRole('button',{ name:'More' }).click()
  await drawer.getByRole('link',{ name:'Painter Booking' }).click()
  await expect(page).toHaveURL('/booking')
  await expect(drawer).not.toBeVisible()
  await opener.click()
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
  await expect(drawer).not.toBeVisible()
  await page.getByRole('button',{ name:'Search',exact:true }).click()
  await page.getByRole('searchbox').fill('paint')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
})
