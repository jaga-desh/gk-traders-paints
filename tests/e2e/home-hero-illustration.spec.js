import { expect, test } from '@playwright/test'
import { mkdir, readFile, rename } from 'node:fs/promises'
import path from 'node:path'

const viewports = [[320,680],[360,800],[390,844],[430,900],[768,1024],[1024,768],[1440,940],[1920,1080]]

for (const [width, height] of viewports) {
  test('branded hero illustration stays clear and responsive at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const hero = page.locator('.hero')
    const image = hero.locator('.paint-scene img')
    await image.evaluate(element => element.decode())
    await expect(hero.getByRole('heading', { name: 'Bring Every Colour to Life.' })).toBeVisible()
    await expect(hero.getByRole('link', { name: /Explore Paints/ })).toBeVisible()
    await expect(hero.getByRole('link', { name: /Discover Colours/ })).toBeVisible()
    await expect(image).toHaveAttribute('src', '/images/colour-carnival.webp')
    // Chromium exposes density-corrected intrinsic width for a srcset candidate;
    // this can be smaller than the 960w file's encoded width. Check successful
    // decoding and non-zero dimensions instead of assuming naturalWidth is the
    // candidate's physical pixel width.
    expect(await image.evaluate(element => element.naturalWidth)).toBeGreaterThan(0)
    expect(await image.evaluate(element => element.naturalHeight)).toBeGreaterThan(0)
    expect(await hero.locator('canvas')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
}

test('hero illustration tilts gently to pointer input and returns to rest', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 940 })
  await page.goto('/')
  const art = page.locator('.hero-illustration-tilt')
  const bounds = await page.locator('.paint-scene').boundingBox()
  expect(bounds).not.toBeNull()
  await page.mouse.move(bounds.x + bounds.width * 0.8, bounds.y + bounds.height * 0.4)
  await expect.poll(() => art.evaluate(element => element.style.getPropertyValue('--hero-tilt-y'))).not.toBe('0.00deg')
  const angle = await art.evaluate(element => parseFloat(element.style.getPropertyValue('--hero-tilt-y')))
  expect(Math.abs(angle)).toBeLessThanOrEqual(5)
  await page.mouse.move(20, 20)
  await expect.poll(() => art.evaluate(element => element.style.getPropertyValue('--hero-tilt-y'))).toBe('0deg')
})

test('reduced motion keeps a static hero illustration', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const art = page.locator('.hero-illustration-tilt')
  await page.mouse.move(900, 400)
  expect(await art.evaluate(element => getComputedStyle(element).animationName)).toBe('none')
  expect(await art.evaluate(element => element.style.getPropertyValue('--hero-tilt-y'))).toBe('')
  await expect(page.locator('.paint-scene img')).toBeVisible()
})

test('captures local desktop and mobile hero review plus a short motion demo', async ({ browser }) => {
  const output = path.resolve('docs/screenshots/homepage-hero-review')
  await mkdir(output, { recursive: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 940 },
    reducedMotion: 'no-preference',
    recordVideo: { dir: output, size: { width: 1440, height: 940 } },
  })
  const page = await context.newPage()
  await page.goto('/')
  await page.locator('.hero .paint-scene img').evaluate(element => element.decode())
  await page.waitForTimeout(1100)
  await page.locator('.hero').screenshot({ path: path.join(output, 'hero-desktop-after-local.png') })

  const scene = await page.locator('.paint-scene').boundingBox()
  await page.mouse.move(scene.x + scene.width * 0.15, scene.y + scene.height * 0.5)
  await page.waitForTimeout(500)
  await page.mouse.move(scene.x + scene.width * 0.82, scene.y + scene.height * 0.38, { steps: 12 })
  await page.waitForTimeout(900)
  await page.locator('.hero').screenshot({ path: path.join(output, 'hero-3d-demo-tilt-local.png') })
  const videoPath = await page.video().path()
  await context.close()
  const motionDemo = path.join(output, 'hero-3d-motion-demo-local.webm')
  await rename(videoPath, motionDemo)
  const media = await browser.newPage()
  const encodedDemo = (await readFile(motionDemo)).toString('base64')
  await media.setContent(`<video id="motion-demo" controls src="data:video/webm;base64,${encodedDemo}"></video>`)
  await media.waitForFunction(() => {
    const video = document.querySelector('#motion-demo')
    return video?.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0
  })
  await media.close()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' })
  await mobile.goto('/')
  await mobile.locator('.hero .paint-scene img').evaluate(element => element.decode())
  await mobile.waitForTimeout(1100)
  await mobile.locator('.hero').screenshot({ path: path.join(output, 'hero-mobile-after-local.png') })
  await mobile.close()
})
