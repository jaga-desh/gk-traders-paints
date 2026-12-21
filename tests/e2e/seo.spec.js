import { expect, test } from '@playwright/test'

test('public metadata is descriptive and domain-neutral until an origin is configured', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('G.K Traders Paints')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Discover paints/)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'G.K Traders Paints')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow')
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0)
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(0)
})

test('admin routes request exclusion from search indexing', async ({ page }) => {
  await page.goto('/admin/login')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow, noarchive')
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
})
