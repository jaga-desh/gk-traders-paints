import { test, expect } from '@playwright/test'

const folder = 'docs/screenshots/phase-9/'

test('interactive paint estimate uses entered coverage and price values', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/calculator')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plan every surface, coat and container.')
  await expect(page.locator('.calc-result-quantity').first()).toContainText('Enter coverage')
  await page.getByLabel('Include ceiling area').check()
  await expect(page.locator('.calculator-breakdown')).toContainText('74 m')
  const coverage = page.locator('input[aria-label^="Coverage per litre in"]')
  await coverage.fill('10')
  await page.getByLabel('Price per litre in rupees').fill('200')
  await expect(page.locator('.calculator-result-number strong')).toHaveText('74')
  await expect(page.locator('.calculator-breakdown')).toContainText('Paint consumption cost')
  await expect(page.locator('.calc-result-quantity').first()).toContainText('16.28 L')
  await expect(page.locator('.calculator-live-quantity strong')).toHaveText('16.28 L')
  await page.getByLabel('Measurement units').selectOption('ft')
  await expect(coverage).toHaveValue('107.639')
  await expect(page.locator('.calculator-breakdown')).toContainText('ft')
  await expect(page.locator('.calc-result-quantity').first()).toContainText('16.28 L')
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(coverage).toHaveValue('')
  await expect(page.getByLabel('Include ceiling area')).not.toBeChecked()
  expect(errors).toEqual([])
})

for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
  test('calculator fits and captures at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: width < 760 ? 844 : 1000 })
    await page.goto('/calculator')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByLabel('Room length')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({ path: folder + 'calculator-' + width + '.png', fullPage: true })
  })
}

test('calculator remains usable with reduced motion and without WebGL', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/calculator')
  await expect(page.getByLabel('Room length')).toBeVisible()
  await expect(page.locator('.calculator-artwork canvas')).toHaveCount(0)
  await page.locator('input[aria-label^="Coverage per litre in"]').fill('10')
  await expect(page.locator('.calculator-result-number strong')).not.toHaveText('?')
  await page.screenshot({ path: folder + 'calculator-static-preview.png', fullPage: true })
})

test('calculator renders its live 3D fill while keeping the estimate in HTML', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto('/calculator')
  const canvas = page.locator('.calculator-artwork .scene-container[data-state="ready"] canvas')
  await expect(canvas).toBeVisible({ timeout: 20000 })
  await page.locator('input[aria-label^="Coverage per litre in"]').fill('30')
  await expect(page.locator('.calculator-live-quantity strong')).toHaveText('3.96 L')
  await page.locator('.calculator-artwork').screenshot({ path: folder + 'calculator-live-3d.png' })
  await expect(page.getByLabel('Room length')).toBeVisible()
})
