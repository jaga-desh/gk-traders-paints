import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const screenshots = 'docs/screenshots/colour-studio/'
mkdirSync(screenshots, { recursive:true })

test('photo colour analysis runs locally and offers colours to the palette and visualizer', async ({ page }) => {
  await page.goto('/colours')
  const recommendations = page.locator('#colour-recommendations')
  await expect(recommendations.getByRole('heading', { name:'Find a palette for your space' })).toBeVisible()
  await expect(recommendations.getByText(/These are colour rules, not AI inference/)).toBeVisible()
  await expect(recommendations.getByLabel('Existing wall colour')).toBeVisible()
  await expect(recommendations.getByLabel('Furniture colour')).toBeVisible()
  await recommendations.locator('input[type=file]').setInputFiles('frontend/public/images/visualizer/living.jpg')
  await expect(recommendations.getByRole('status')).toContainText('Photo analysed locally')
  await expect(recommendations.getByRole('heading', { name:'Dominant photo colours' })).toBeVisible()
  await page.screenshot({ path:screenshots+'recommendations-desktop.png', fullPage:true })
  await page.setViewportSize({ width:390, height:844 })
  await page.screenshot({ path:screenshots+'recommendations-mobile.png', fullPage:true })
  const swatch = recommendations.getByRole('button', { name:/^#[0-9A-F]{6}$/ }).first()
  const hex = await swatch.textContent()
  await swatch.click()
  await expect(page.getByLabel('HEX', { exact:true })).toHaveValue(hex)
  await recommendations.getByRole('link', { name:/Try in Room Visualizer/ }).first().click()
  await expect(page).toHaveURL(/\/visualizer\?hex=%23[0-9A-F]{6}/)
})

test('custom palette can be shared through the configured WhatsApp number', async ({ page }) => {
  await page.route('**/api/settings', route => route.fulfill({
    json:{ ok:true, data:{ business:{ whatsapp:'+91 7010499526', whatsappEnabled:true }, directory:'isolated fixture' } }
  }))
  await page.goto('/colours?hex=%23FF0000')
  const builder = page.locator('#palette-builder')
  await builder.getByLabel('Palette name').fill('Test palette & trim')
  await builder.getByRole('button', { name:'Add selected colour', exact:true }).click()
  const share = builder.getByRole('link', { name:'Share palette through WhatsApp' })
  await expect(share).toBeVisible()
  const url = new URL(await share.getAttribute('href'))
  expect(url.hostname).toBe('wa.me')
  expect(url.pathname).toBe('/917010499526')
  expect(url.searchParams.get('text')).toContain('Test palette & trim')
  expect(url.searchParams.get('text')).toContain('#FF0000')
})
