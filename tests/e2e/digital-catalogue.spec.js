import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const reply = data => ({ contentType:'application/json', body:JSON.stringify({ ok:true, data }) })
const categoryRows = [
  ['interior-paints','Interior paints'],['exterior-paints','Exterior paints'],['waterproofing','Waterproofing'],
  ['wood-coatings','Wood coatings'],['metal-paints','Metal paints'],['putty-primers','Putty & primers'],
  ['brushes-tools','Brushes & tools'],['speciality-finishes','Speciality finishes']
].map(([slug,name]) => ({ slug,name,product_count:0 }))
const brandRows = [
  ['asian-paints','Asian Paints'],['berger','Berger Paints'],['nerolac','Nerolac'],
  ['indigo','Indigo Paints'],['birla-white','Birla White'],['dr-fixit','Dr. Fixit']
].map(([slug,name]) => ({ slug,name,product_count:0,logo:null,categories:[] }))

test('actual local catalogue reports its live API state and fits responsive widths', async ({ page }) => {
  const errors = []
  const productResponses = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.url().includes('/api/catalogue/products?')) productResponses.push({ status:response.status(), url:response.url() })
  })
  await page.goto('/catalogue')
  await expect(page.getByRole('heading', { name:'Digital Catalogue' })).toBeVisible()
  await expect(page.locator('.catalogue-category-link')).toHaveCount(8)
  await expect(page.locator('.catalogue-brand-link')).toHaveCount(6)
  await expect.poll(() => productResponses.length > 0).toBe(true)
  const results = page.locator('.catalogue-results')
  await expect(results).toHaveAttribute('data-status', /^(ready|error)$/)
  const resultStatus = await results.getAttribute('data-status')
  if (resultStatus === 'ready') {
    await expect(page.locator('.catalogue-result-summary [role="status"]')).toHaveText('0 published products')
    await expect(page.getByText('No products have been published yet. Browse a category or check back when verified product information is available.')).toBeVisible()
  } else {
    await expect(page.getByText('Published product information is temporarily unavailable. Approved categories and brand names remain available to browse.')).toBeVisible()
  }
  await expect(page.locator('.catalogue-category-link').nth(5)).toContainText('Wall Putty')
  await expect(page.locator('.catalogue-category-link').nth(6)).toContainText('Primers')
  await expect(page.locator('.catalogue-category-link').nth(7)).toContainText('Brushes and Tools')
  await expect(page.locator('.catalogue-whatsapp')).toHaveAttribute('href', /^https:\/\/wa\.me\//)
  await mkdir('docs/screenshots/digital-catalogue', { recursive:true })
  for (const width of [320,390,768,1440,1920]) {
    await page.setViewportSize({ width, height:width < 500 ? 850 : 1000 })
    await page.evaluate(() => document.fonts.ready)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({ path:`docs/screenshots/digital-catalogue/actual-local-${width}.png`, fullPage:true, animations:'disabled' })
  }
  expect(errors).toEqual([])
})

test('catalogue displays isolated published product fixture and URL-driven brand/category filters', async ({ page }) => {
  const product = { id:'fixture-501',slug:'verified-fixture-coating',name:'Verified Fixture Coating',description:'Isolated catalogue fixture. Not a store record.',
    productCode:'FIX-501',sku:'FIX-501',brand:{ name:'Berger Paints',slug:'berger' },category:{ name:'Metal paints',slug:'metal-paints' },
    finish:'Satin',surface:'Metal',application:'Metal surface',sizes:['1L','4L'],coverage:null,priceInr:null,availability:null,image:null,createdAt:'2026-12-01' }
  await page.route('**/api/settings', route => route.fulfill(reply({ business:{ whatsapp:'917010499526',whatsappEnabled:true },directory:'reference' })))
  await page.route('**/api/brands', route => route.fulfill(reply(brandRows.map(row => ({ ...row,product_count:row.slug==='berger'?'1':'0' })))) )
  await page.route('**/api/categories', route => route.fulfill(reply(categoryRows.map(row => ({ ...row,product_count:row.slug==='metal-paints'?'1':'0' })))) )
  await page.route('**/api/{catalogue/products,products}*', route => {
    const url = new URL(route.request().url())
    const category = url.searchParams.getAll('category')
    const brands = url.searchParams.getAll('brand')
    const matched = (!category.length || category.includes(product.category.slug)) && (!brands.length || brands.some(value => [product.brand.slug,product.brand.name].includes(value)))
    return route.fulfill(reply({ items:matched ? [product] : [],total:matched?1:0,page:Number(url.searchParams.get('page')||1),pageSize:24,
      facets:{finish:['Satin'],surface:['Metal'],application:['Metal surface'],size:['1L','4L'],price:{available:false}} }))
  })
  await page.goto('/catalogue')
  await expect(page.getByRole('heading', { name:'Verified Fixture Coating' })).toBeVisible()
  await expect(page.getByText('1L, 4L')).toBeVisible()
  await expect(page.getByText('Product photo not provided')).toBeVisible()
  await page.getByRole('searchbox', { name:'Search products' }).fill('Verified')
  await page.getByRole('searchbox', { name:'Search products' }).press('Enter')
  await expect(page).toHaveURL(/q=Verified/)
  await page.getByRole('button', { name:/Metal Paints/ }).click()
  await expect(page).toHaveURL(/category=metal-paints/)
  await expect(page.getByRole('heading', { name:'Metal Paints' })).toBeVisible()
  await page.getByRole('button', { name:/Berger Paints/ }).click()
  await expect(page).toHaveURL(/brand=berger/)
  await expect(page.getByRole('heading', { name:'Berger Paints', exact:true })).toBeVisible()
  await expect(page.getByRole('link', { name:'View Details' })).toHaveAttribute('href','/products/verified-fixture-coating')
})

test('catalogue API failure keeps approved directory visible and print controls invoke browser print', async ({ page }) => {
  await page.addInitScript(() => { window.__cataloguePrintCalls = 0; window.print = () => { window.__cataloguePrintCalls += 1 } })
  await page.route('**/api/brands', route => route.fulfill({ status:503,contentType:'application/json',body:JSON.stringify({ ok:false,error:{ message:'Unavailable' } }) }))
  await page.route('**/api/categories', route => route.fulfill(reply(categoryRows)))
  await page.route('**/api/{catalogue/products,products}*', route => route.fulfill({ status:503,contentType:'application/json',body:JSON.stringify({ ok:false,error:{ message:'Unavailable' } }) }))
  await page.goto('/catalogue')
  await expect(page.locator('.catalogue-directory-status[role="alert"]')).toContainText('Brand directory is temporarily unavailable')
  await expect(page.locator('.catalogue-category-link')).toHaveCount(8)
  await expect(page.locator('.catalogue-brand-link')).toHaveCount(6)
  await expect(page.getByText('Published product information is temporarily unavailable.')).toBeVisible()
  await page.getByRole('button', { name:'Print catalogue or save PDF' }).click()
  expect(await page.evaluate(() => window.__cataloguePrintCalls)).toBe(1)
})
