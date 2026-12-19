import assert from 'node:assert/strict'
import console from 'node:console'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const frontend = resolve(root, 'frontend')
const apiPort = 4401
const previewPort = 4173
const base = 'http://127.0.0.1:' + previewPort
const evidenceRoot = process.env.GK_SMOKE_OUTPUT_DIR || resolve(root, 'docs/screenshots')
const assetFolder = resolve(evidenceRoot, 'phase-4')
const phase6Folder = resolve(evidenceRoot, 'phase-6')
const fetch = globalThis.fetch.bind(globalThis)
const api = spawn(process.execPath, [resolve(root, 'backend/src/server.js')], {
  cwd: root,
  env: { ...process.env, NODE_ENV: 'development', PORT: String(apiPort) },
  stdio: 'ignore'
})
let server
let browser

async function waitForApi() {
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    if (api.exitCode !== null) throw new Error('API exited before health check.')
    try {
      const response = await fetch('http://127.0.0.1:' + apiPort + '/api/health')
      if (response.ok) return response.json()
    } catch {
      // The local API may need another short interval to start listening.
    }
    await new Promise(resolveWait => globalThis.setTimeout(resolveWait, 200))
  }
  throw new Error('API health check timed out.')
}

try {
  await waitForApi()
  process.env.PORT = String(apiPort)
  server = await preview({ root: frontend, preview: { host: '127.0.0.1', port: previewPort, strictPort: true } })
  const health = await fetch(base + '/api/health')
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), { ok: true, data: { status: 'alive' } })
  const ready = await fetch(base + '/api/health/ready')
  assert.equal(ready.status, 200, 'the live reconciled database must pass readiness')
  console.log('Production API health:', health.status, 'readiness:', ready.status)

  const chrome = process.env.PROGRAMFILES && resolve(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe')
  browser = await chromium.launch(chrome && existsSync(chrome) ? { channel: 'chrome' } : {})
  const reduced = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 940 } })
  const errors = []
  reduced.on('pageerror', error => errors.push(error.message))
  await reduced.goto(base + '/dev/3d')
  assert.match(await reduced.locator('h1').innerText(), /404/)
  await reduced.goto(base)
  await reduced.getByRole('heading', { name: 'Bring Every Colour to Life.' }).waitFor()
  await reduced.locator('.paint-scene img').waitFor()
  assert.equal(await reduced.locator('canvas').count(), 0)
  await reduced.getByRole('link', { name: 'Explore Paints' }).waitFor()
  for (const resource of ['products', 'offers', 'blog']) {
    const feed = reduced.locator('.feed-' + resource)
    await feed.scrollIntoViewIfNeeded()
    await feed.waitFor({ state: 'visible' })
    const deadline = Date.now() + 12000
    while (Date.now() < deadline && await feed.getAttribute('data-status') === 'loading') {
      await reduced.waitForTimeout(100)
    }
    const expected = 'ready'
    assert.equal(await feed.getAttribute('data-status'), expected, resource + ' feed should reflect its actual database availability')
  }
  await reduced.goto(base + '/about')
  const aboutHeading = await reduced.locator('h1').innerText()
  assert.match(aboutHeading, /More Than Paint\./)
  assert.match(aboutHeading, /A World of Colour/)
  assert.equal(await reduced.locator('.about-category-card').count(), 8)
  await reduced.getByRole('link', { name: /Explore Our Products/ }).waitFor()
  assert.equal(await reduced.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About Us' }).getAttribute('aria-current'), 'page')

  await reduced.goto(base + '/products')
  assert.match(await reduced.locator('.products-hero h1').innerText(), /Every Surface\./)
  assert.equal(await reduced.locator('.products-category-card').count(), 8)
  await reduced.locator('.products-hero-scene svg').waitFor()
  await reduced.locator('.catalogue-results[data-status="ready"], .catalogue-results[data-status="error"]').waitFor()
  assert.equal(await reduced.locator('.products-category-card[href="/categories/interior-paints"]').getAttribute('href'), '/categories/interior-paints')
  await reduced.goto(base + '/categories/interior-paints')
  assert.equal(await reduced.locator('.category-hero h1').innerText(), 'Interior Paints')
  await reduced.locator('.catalogue-results[data-status="ready"], .catalogue-results[data-status="error"]').waitFor()
  assert.deepEqual(errors, [])

  const live = await browser.newPage({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 940 } })
  live.on('pageerror', error => errors.push(error.message))
  await live.goto(base)
  await live.locator('.paint-scene[data-state="ready"] canvas').waitFor({ timeout: 20000 })
  await live.getByRole('link', { name: 'Explore Paints' }).click()
  assert.match(new URL(live.url()).pathname, /^\/products$/)
  await live.goto(base)
  await live.locator('body').evaluate(body => body.ownerDocument.fonts.ready)
  await live.screenshot({ path: resolve(assetFolder, 'production-home-1440.png'), fullPage: true, animations: 'disabled' })
  await live.goto(base + '/products')
  await live.locator('.catalogue-results[data-status="ready"], .catalogue-results[data-status="error"]').waitFor()
  mkdirSync(phase6Folder, { recursive: true })
  await live.screenshot({ path: resolve(phase6Folder, 'production-products-1440.png'), fullPage: true, animations: 'disabled' })
  assert.deepEqual(errors, [])
  console.log('Production preview: home and About, catalogue hero, eight categories, category route, reduced-motion fallback, database-backed product/offer/blog feeds, /dev/3d 404; browser errors: 0')
} finally {
  if (browser) await browser.close()
  if (server) await new Promise(resolveClose => server.httpServer.close(resolveClose))
  if (api.exitCode === null) {
    api.kill('SIGTERM')
    await new Promise(resolveClose => api.once('exit', resolveClose))
  }
}
