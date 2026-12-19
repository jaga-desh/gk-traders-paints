import { test, expect } from '@playwright/test'
import { BoxGeometry } from 'three'
import { installEmptyCatalogue } from './catalogue-fixture.js'
import { waitForApiWindow } from './shared-api.js'

test.beforeEach(waitForApiWindow)

const folder = 'docs/screenshots/phase-3/'
const live = '.scene-container[data-state=ready] canvas[data-frames]'
test.use({ reducedMotion:'no-preference', viewport:{ width:1220, height:870 }, actionTimeout:15000 })
test.setTimeout(150000)

function trackErrors(page) {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text().slice(0,400))
  })
  return errors
}

// Original unbranded geometry for the loader only. No catalogue data or external URLs.
function fixture(binary) {
  const shape = new BoxGeometry(1,1,.6).toNonIndexed()
  shape.computeBoundingBox()
  const positions = Buffer.from(shape.attributes.position.array.buffer)
  const buffer = { byteLength:positions.length }
  if (!binary) buffer.uri = 'data:application/octet-stream;base64,' + positions.toString('base64')
  const json = JSON.stringify({
    asset:{version:'2.0'}, scenes:[{nodes:[0]}], scene:0, nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}],
    accessors:[{bufferView:0, componentType:5126, count:shape.attributes.position.count, type:'VEC3',
      min:shape.boundingBox.min.toArray(), max:shape.boundingBox.max.toArray()}],
    bufferViews:[{buffer:0, byteLength:positions.length}], buffers:[buffer]
  })
  if (!binary) return Buffer.from(json)
  const padded = Buffer.from(json.padEnd(Math.ceil(json.length/4)*4))
  const header = Buffer.alloc(20)
  header.write('glTF')
  header.writeUInt32LE(2,4)
  header.writeUInt32LE(28 + padded.length + positions.length,8)
  header.writeUInt32LE(padded.length,12)
  header.write('JSON',16)
  const bin = Buffer.alloc(8)
  bin.writeUInt32LE(positions.length)
  bin.write('BIN',4)
  return Buffer.concat([header,padded,bin,positions])
}

test('product viewer handles image, GLB, glTF, controls and malformed files', async ({page}) => {
  const errors = trackErrors(page)
  await page.goto('/dev/3d?model=ProductViewer3D')
  const file = page.locator('input[type=file]')
  const image = page.locator('.viewer-cover img')
  await expect(image).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
  for (const type of ['glb','gltf']) {
    await file.setInputFiles({ name:'fixture.'+type, mimeType:type==='glb'?'model/gltf-binary':'model/gltf+json', buffer:fixture(type==='glb') })
    const canvas = page.locator(live)
    await expect(canvas).toBeVisible({timeout:20000})
    await page.getByRole('button',{name:'Zoom in'}).click()
    await expect(canvas).toHaveAttribute('data-zoom','1.2')
    await page.getByRole('button',{name:'Turn right'}).click()
    await expect(canvas).toHaveAttribute('data-yaw','0.349')
    await page.getByRole('button',{name:'Reset camera'}).click()
    await expect(canvas).toHaveAttribute('data-yaw','0.000')
    await expect(canvas).toHaveAttribute('data-zoom','1')
  }
  await file.setInputFiles({name:'invalid.glb', mimeType:'model/gltf-binary', buffer:Buffer.from('broken model')})
  await expect(page.getByText('3D view unavailable.')).toBeVisible()
  await expect(image).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(errors).toEqual([])
})

const components = ['PaintBucket3D','PaintBrush3D','PaintRoller3D','LiquidPaint3D','PaintSplash3D',
  'PaintDroplets3D','ColourSphere3D','ColourSwatch3D','PaintFill3D','HomepageHeroScene',
  'CategoryScene','ColourStudioScene','OfferScene','CalculatorScene','ContactScene']

async function show(page, name) {
  await page.getByLabel('Model',{exact:true}).selectOption(name)
  await expect(page.locator('h1')).toHaveText(name)
  await expect(page.locator(live)).toBeVisible({ timeout:20000 })
  await expect.poll(() => page.locator(live).evaluate(c => Number(c.dataset.triangles)),{timeout:10000}).toBeGreaterThan(0)
}

async function adjust(page, label, value) {
  await page.getByLabel(label,{exact:true}).evaluate((el, next) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, next)
    el.dispatchEvent(new Event('input',{bubbles:true}))
  },value)
}

test('every procedural model and composition draws real triangles in the studio', async ({page}) => {
  const errors = trackErrors(page)
  await page.goto('/dev/3d')
  for (const name of components) {
    await show(page,name)
    await page.waitForTimeout(name.includes('Splash') || name.includes('Hero') ? 1400 : 500)
    await page.locator('.lab-preview').screenshot({ path: folder+name+'.png' })
    expect(errors).toEqual([])
  }
})

test('colour and finish change the rendered surface, with adjustable quality and rotation', async ({page}) => {
  const errors = trackErrors(page)
  await page.goto('/dev/3d?model=ColourSphere3D')
  await show(page,'ColourSphere3D')
  await adjust(page,'Animation speed',0)
  const canvas = page.locator(live)
  await page.waitForTimeout(700)
  const before = await canvas.screenshot()
  await adjust(page,'Paint colour','#3388dd')
  await expect(page.locator('.lab-meta')).toContainText('#3388DD')
  await expect.poll(async () => before.equals(await canvas.screenshot())).toBe(false)
  const blue = await canvas.screenshot()
  await page.getByLabel('Finish',{exact:true}).selectOption('metallic')
  await expect.poll(async () => blue.equals(await canvas.screenshot())).toBe(false)
  for (const finish of ['matte','satin','glossy']) {
    await page.getByLabel('Finish',{exact:true}).selectOption(finish)
    await expect(page.getByLabel('Finish',{exact:true})).toHaveValue(finish)
  }
  await adjust(page,'Rotation',90)
  await expect(canvas).toHaveAttribute('data-yaw','1.571')
  await adjust(page,'Animation speed',1)
  for (const name of ['warm','pastel','glossy','bright']) {
    await page.getByLabel('Lighting',{exact:true}).selectOption(name)
    await expect(page.locator('.lab-preview')).toHaveAttribute('data-preset',name)
  }
  await page.getByLabel('Rendering quality').selectOption('low')
  await expect.poll(() => canvas.evaluate(c => Number(c.dataset.triangles))).toBeLessThan(2000)
  await page.getByLabel('Rendering quality').selectOption('high')
  await expect.poll(() => canvas.evaluate(c => Number(c.dataset.triangles))).toBeGreaterThan(5000)
  await page.getByLabel('Mobile preview').check()
  await expect.poll(async () => (await canvas.boundingBox()).width).toBeLessThan(360)
  await page.getByLabel('Static fallback').check()
  await expect(page.locator('.ball-fallback')).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.getByLabel('Static fallback').uncheck()
  await expect(canvas).toBeVisible({timeout:15000})
  expect(errors).toEqual([])
})

test('swatch layouts, splash variants, single and multiple liquid levels', async ({page}) => {
  const errors = trackErrors(page)
  await page.goto('/dev/3d?model=ColourSwatch3D')
  await show(page,'ColourSwatch3D')
  const canvas = page.locator(live)
  for (const mode of ['grid','spectrum','stack','fan']) {
    await page.getByLabel('Arrangement').selectOption(mode)
    await expect(canvas).toBeVisible()
  }
  await page.getByRole('button',{name:/Mint/}).click()
  await expect(page.locator('.studio-controls output')).toContainText('#78DFC0')
  await show(page,'PaintSplash3D')
  for (const variant of ['upward','side','curved','multicolour','circular']) {
    await page.getByLabel('Splash',{exact:true}).selectOption(variant)
    await expect(canvas).toBeVisible()
  }
  await show(page,'PaintFill3D')
  await expect(canvas).toHaveAttribute('data-fill','0.58')
  await adjust(page,'Fill',0)
  await expect.poll(async () => {
    const value = Number(await canvas.getAttribute('data-fill'))
    return value > 0 && value < .58
  },{intervals:[20,40,60]}).toBe(true)
  await expect(canvas).toHaveAttribute('data-fill','0',{timeout:12000})
  await page.getByLabel('Two buckets').check()
  await adjust(page,'Fill',37)
  await expect(canvas).toHaveAttribute('data-fill','0.37',{timeout:12000})
  await expect(page.getByLabel('Fill levels')).toHaveText('100% \u00b7 37%')
  await page.locator('.lab-workspace').screenshot({path:folder+'multiple-buckets.png'})
  expect(errors).toEqual([])
})

async function sample(canvas, width) {
  const result = await canvas.evaluate(async el => {
    const gl = el.getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const frame = Number(el.dataset.frames)
    const start = performance.now()
    await new Promise(resolve => setTimeout(resolve,2500))
    const elapsed = performance.now()-start
    return { renderer, fps:((Number(el.dataset.frames)-frame)*1000/elapsed).toFixed(1), ms:Math.round(elapsed),
      calls:el.dataset.calls, triangles:el.dataset.triangles, dpr:el.dataset.dpr, buffer:[el.width,el.height] }
  })
  console.log('Hero sample', width, JSON.stringify(result))
  expect(Number(result.fps)).toBeGreaterThan(0)
}

test('home renders at eight widths, accepts touch and pauses offscreen', async ({page}) => {
  const errors = trackErrors(page)
  await page.goto('/')
  const canvas = page.locator(live)
  await expect(canvas).toBeVisible({timeout:20000})
  await page.evaluate(() => document.fonts.ready)
  console.log('Browser', page.context().browser().version())
  for (const width of [320,360,390,430,768,1024,1440,1920]) {
    await page.setViewportSize({width,height:width < 760 ? 844 : 950})
    await expect(page.locator('.paint-scene')).toHaveAttribute('data-active','true')
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect.poll(() => canvas.evaluate(el => Math.abs(el.width / el.height - 1.5))).toBeLessThan(.03)
    await expect(page.locator('.hero').getByRole('link',{name:'Explore Paints'})).toBeVisible()
    const bounds = await canvas.boundingBox()
    expect(bounds.width).toBeGreaterThan(230)
    expect(bounds.x).toBeGreaterThanOrEqual(-1)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width+1)
    if (width === 390 || width === 1440) {
      await page.waitForTimeout(1200)
      await sample(canvas,width)
      await page.screenshot({ path:folder+(width===390?'mobile-3d':'desktop-3d')+'.png' })
    }
  }
  await page.setViewportSize({ width:390,height:780 })
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const {x,y,width,height} = await canvas.boundingBox()
  const point = { x:x+width*.3, y:y+height*.5 }
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})
  await session.send('Input.dispatchTouchEvent',{ type:'touchStart',touchPoints:[point] })
  await session.send('Input.dispatchTouchEvent',{ type:'touchMove',touchPoints:[{...point,x:point.x+74}] })
  await session.send('Input.dispatchTouchEvent',{ type:'touchEnd',touchPoints:[] })
  await expect.poll(async () => Number(await canvas.getAttribute('data-yaw'))).toBeGreaterThan(.4)
  await page.evaluate(() => window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
  await expect(page.locator('.paint-scene')).toHaveAttribute('data-active','false')
  await page.waitForTimeout(300)
  const frame = await canvas.getAttribute('data-frames')
  await page.waitForTimeout(500)
  await expect(canvas).toHaveAttribute('data-frames',frame)
  await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}))
  await expect(canvas).not.toHaveAttribute('data-frames',frame)
  expect(errors).toEqual([])
})

test('live public previews use accessible HTML alongside the canvas', async ({page}) => {
  const errors = trackErrors(page)
  await installEmptyCatalogue(page)
  for (const path of ['/products','/categories/brushes-and-tools','/categories/wood-coatings','/offers','/contact','/calculator','/colours']) {
    await page.goto(path)
    await expect(page.locator(live)).toBeVisible({timeout:20000})
    if (path==='/calculator') {
      await adjust(page,'Preview fill level',64)
      await expect(page.locator(live)).toHaveAttribute('data-fill','0.64',{timeout:12000})
      await expect(page.locator('.fill-preview output')).toHaveText('64%')
    }
  }
  // Colour Gallery exposes labelled HTML controls alongside the live canvas.
  await page.getByRole('button',{name:/Select Blues/}).first().click()
  await expect(page.getByLabel('HEX')).toHaveValue(/^#[0-9A-F]{6}$/)
  const studioFinish = page.locator('.colour-workbench').getByRole('combobox', { name:'Finish', exact:true })
  await studioFinish.selectOption('satin')
  await expect(studioFinish).toHaveValue('satin')
  await expect(page.getByLabel('HEX')).toHaveValue(/^#[0-9A-F]{6}$/)
  await page.screenshot({path:folder+'colour-gallery.png'})
  expect(errors).toEqual([])
})

test('disabled WebGL and reduced motion keep artwork and HTML controls', async ({page}) => {
  const errors = trackErrors(page)
  await installEmptyCatalogue(page)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/calculator')
  await adjust(page,'Preview fill level',72)
  await expect(page.locator('.level-fallback i')).toHaveAttribute('style',/72%/)
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.addInitScript(() => {
    const normal = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      return type.startsWith('webgl') ? null : normal.call(this,type,...args)
    }
  })
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/')
  await page.locator('.paint-scene img').evaluate(el => el.decode())
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(850)
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.screenshot({ path:folder+'webgl-fallback.png' })
  const studio = page.locator('.colour-section')
  await studio.scrollIntoViewIfNeeded()
  await studio.getByRole('button',{name:/Coral #FF7295/i}).click()
  await expect(studio.locator('.studio-controls output')).toContainText('#FF7295')
  await expect(studio.locator('.ball-fallback')).toBeVisible()
  expect(errors).toEqual([])
})

