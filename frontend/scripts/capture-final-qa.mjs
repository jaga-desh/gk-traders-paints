import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const output = join(root, 'docs/screenshots/final-qa')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const widths = [320, 360, 390, 430, 768, 1024, 1440, 1920]
const findings = []
for (const width of widths) {
  const context = await browser.newContext({ viewport: { width, height: width < 760 ? 844 : 980 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
  await page.locator('.paint-scene img').waitFor()
  await page.screenshot({ path: join(output, 'home-' + width + '.png'), animations: 'disabled' })
  const layout = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }))
  findings.push({ route: '/', width, ...layout, pageErrors })
  await context.close()
}
for (const [route, name, width, height] of [
  ['/products', 'products-mobile-390', 390, 844],
  ['/calculator', 'calculator-desktop-1440', 1440, 980],
  ['/visualizer', 'visualizer-mobile-390', 390, 844],
  ['/admin/login', 'admin-login-desktop-1440', 1440, 980]
]) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('http://127.0.0.1:4173' + route, { waitUntil: 'networkidle' })
  await page.screenshot({ path: join(output, name + '.png'), fullPage: true, animations: 'disabled' })
  const layout = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }))
  findings.push({ route, width, ...layout, pageErrors })
  await context.close()
}
await browser.close()
await writeFile(join(output, 'responsive-metrics.json'), JSON.stringify(findings, null, 2) + '\n')
console.log(JSON.stringify(findings))
