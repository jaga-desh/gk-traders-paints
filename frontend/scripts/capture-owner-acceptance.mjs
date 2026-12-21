import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const output = join(root, 'docs/screenshots/owner-acceptance')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const captures = [
  ['/', 'home-mobile-390', 390, 844],
  ['/', 'home-desktop-1440', 1440, 980],
  ['/products', 'products-mobile-390', 390, 844],
  ['/catalogue', 'catalogue-mobile-390', 390, 844],
  ['/catalogue', 'catalogue-desktop-1440', 1440, 980],
  ['/visualizer', 'visualizer-mobile-390', 390, 844],
  ['/admin/login', 'admin-login-mobile-390', 390, 844],
  ['/admin/login', 'admin-login-desktop-1440', 1440, 980],
]
const results = []
try {
  for (const [route, name, width, height] of captures) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`http://localhost:5173${route}`, { waitUntil: 'networkidle', timeout: 30000 })
    await page.screenshot({ path: join(output, `${name}.png`), fullPage: true, animations: 'disabled' })
    const layout = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }))
    results.push({ route, name, ...layout, pageErrors: errors })
    await context.close()
  }
} finally {
  await browser.close()
}
await writeFile(join(output, 'capture-results.json'), JSON.stringify(results, null, 2) + '\n')
console.log(JSON.stringify(results))
