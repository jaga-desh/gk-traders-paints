import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const screenshots = 'docs/screenshots/phase-11'
mkdirSync(screenshots, { recursive:true })
const days = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday']
const hours = Object.fromEntries(days.map(day => [day,{open:'09:00',close:'18:00'}]))
const business = {
  name:'G.K Traders Paints', phone:'+91 98765 43210', secondaryPhone:'+91 98765 43211',
  whatsapp:'919876543210', email:'fixture@example.test', location:'Isolated Test Fixture Address',
  addressLine:'Fixture Street', city:'Fixture City', state:'Fixture State', country:'India',
  hours:'Fixture hours only', openingHours:hours, timezone:'Asia/Kolkata',
  mapsUrl:'https://www.google.com/maps/place/Isolated+Test+Fixture',
  mapsEmbedUrl:'https://www.google.com/maps/embed?pb=isolated-fixture'
}

async function fixtureSettings(page, data = business) {
  await page.route('**/api/settings', route => route.fulfill({ json:{ ok:true, data:{ business:data, directory:'reference' } } }))
  await page.route('https://www.google.com/maps/embed?**', route => route.fulfill({ contentType:'text/html', body:'<!doctype html><html><body style="font:700 24px sans-serif;background:#e5f7ff;text-align:center;padding:70px 10px;color:#252525">ISOLATED MAP FIXTURE<br><small>No real store location</small></body></html>' }))
}
async function markFixture(page) {
  await page.evaluate(() => {
    const banner = document.createElement('div')
    banner.textContent = 'ISOLATED TEST FIXTURE - NOT LIVE BUSINESS INFORMATION OR A CUSTOMER ENQUIRY'
    Object.assign(banner.style,{position:'relative',zIndex:'10000',padding:'6px',background:'#252525',color:'white',textAlign:'center',font:'700 11px sans-serif'})
    document.body.prepend(banner)
  })
}
async function fillGeneral(page) {
  await page.getByLabel(/Customer name/).fill('Fixture Customer')
  await page.getByLabel(/Phone number/).fill('+91 98765 43210')
  await page.getByLabel('Enquiry message').fill('Please help with a fixture paint project.')
}

test('premium Contact route, enquiry form, FAQ and neutral missing-information state', async ({ page }) => {
  await fixtureSettings(page, {})
  await page.goto('/contact')
  await expect(page).toHaveTitle('Contact Us | G.K Traders Paints')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /product information/)
  await expect(page.getByRole('heading',{level:1})).toHaveText("Let's Bring Your Ideas to Life.")
  await expect(page.getByText('Verified store phone, email, WhatsApp and address details will appear here')).toBeVisible()
  await expect(page.getByText('The verified store location has not been published yet.')).toBeVisible()
  await expect(page.locator('.floating .whatsapp')).toHaveCount(0)
  await page.getByText('Are digital colour previews exact?').click()
  await expect(page.getByText('Screen colour is an approximation.')).toBeVisible()
  await page.screenshot({path:screenshots+'/missing-business-information.png',fullPage:true})
})

test('verified fixture contact actions, business hours and safe Maps embed', async ({ page }) => {
  await fixtureSettings(page)
  await page.goto('/contact')
  await expect(page.getByRole('link',{name:/Call the store/})).toHaveAttribute('href','tel:+919876543210')
  await expect(page.getByRole('link',{name:/Email the store/})).toHaveAttribute('href',/mailto:fixture@example.test/)
  await expect(page.getByRole('link',{name:/WhatsApp Review a message/})).toHaveAttribute('href',/wa.me\/919876543210/)
  await expect(page.locator('.floating .whatsapp')).toBeVisible()
  await expect(page.locator('.floating .whatsapp')).toHaveAttribute('aria-label','WhatsApp enquiry')
  await expect(page.locator('iframe[title="Verified G.K Traders Paints store location on Google Maps"]')).toHaveAttribute('src',business.mapsEmbedUrl)
  await expect(page.getByRole('link',{name:/Get Directions/})).toHaveAttribute('href',business.mapsUrl)
  await expect(page.locator('.contact-hours dl>div')).toHaveCount(7)
  await page.locator('.contact-map-frame').scrollIntoViewIfNeeded()
  await expect(page.frameLocator('iframe').locator('body')).toContainText('ISOLATED MAP FIXTURE')
  await markFixture(page)
  await page.locator('.contact-info').screenshot({path:screenshots+'/fixture-contact-information-cards.png'})
  await page.locator('.contact-hours').screenshot({path:screenshots+'/fixture-business-hours.png'})
  await page.locator('.contact-location').screenshot({path:screenshots+'/fixture-google-maps-section.png'})
  await page.locator('.floating .whatsapp').screenshot({path:screenshots+'/fixture-floating-whatsapp.png'})
})

test('client validation focuses the first invalid field and preserves draft', async ({ page }) => {
  await page.goto('/contact')
  await page.getByRole('button',{name:'Send an Enquiry'}).click()
  await expect(page.getByText('Enter your name (2–120 characters).')).toBeVisible()
  await expect(page.getByLabel(/Customer name/)).toBeFocused()
  await page.getByLabel(/Customer name/).fill('Fixture Customer')
  await page.getByLabel(/Phone number/).fill('bad')
  await page.getByLabel('Enquiry message').fill('Keep this draft intact.')
  await page.getByRole('button',{name:'Send an Enquiry'}).click()
  await expect(page.getByText(/Enter a valid phone number/)).toBeVisible()
  await expect(page.getByLabel('Enquiry message')).toHaveValue('Keep this draft intact.')
  await markFixture(page)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-form-validation-errors.png'})
})

test('fixture-backed submission confirms only after persistence response and blocks duplicate click', async ({ page }) => {
  await fixtureSettings(page)
  let submissions = 0
  await page.route('**/api/enquiries', async route => {
    submissions += 1
    await new Promise(resolve => setTimeout(resolve,150))
    await route.fulfill({status:201,json:{ok:true,data:{reference:'GK-FIXTURE-ONLY',type:'general',duplicate:false}}})
  })
  await page.goto('/contact')
  await fillGeneral(page)
  await markFixture(page)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-general-enquiry-form.png'})
  const button = page.getByRole('button',{name:'Send an Enquiry'})
  await button.click()
  await expect(page.getByRole('button',{name:'Submitting…'})).toBeDisabled()
  await expect(page.getByText('Thank you for contacting G.K Traders Paints.')).toBeVisible()
  await expect(page.getByText('GK-FIXTURE-ONLY')).toBeVisible()
  expect(submissions).toBe(1)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-successful-submission.png'})
})

test('database outage preserves entered fields and offers a manual retry', async ({ page }) => {
  await fixtureSettings(page)
  await page.route('**/api/enquiries', route => route.fulfill({status:503,json:{ok:false,error:{code:'DATABASE_UNAVAILABLE',message:'Database is not ready.'}}}))
  await page.goto('/contact')
  await fillGeneral(page)
  await page.getByRole('button',{name:'Send an Enquiry'}).click()
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable')
  await expect(page.getByLabel(/Customer name/)).toHaveValue('Fixture Customer')
  await expect(page.getByLabel('Enquiry message')).toHaveValue('Please help with a fixture paint project.')
  await expect(page.getByRole('button',{name:'Retry submission'})).toBeVisible()
  await markFixture(page)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-database-unavailable.png'})
})

test('product, colour, estimate and offer handoffs remain editable and removable', async ({ page }) => {
  await fixtureSettings(page)
  await page.goto('/contact?productId=9002&productName=Fixture+Paint&brand=Fixture+Brand&size=1L')
  await expect(page.getByRole('heading',{name:'You are asking about Fixture Paint'})).toBeVisible()
  await expect(page.getByLabel('Edit your enquiry draft')).toContainText('Fixture Paint')
  await markFixture(page)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-product-enquiry-context.png'})
  await page.getByRole('button',{name:'Remove product enquiry context'}).click()
  await expect(page.getByRole('heading',{name:'You are asking about Fixture Paint'})).toHaveCount(0)
  await page.goto('/contact?colour=Digital+Blue&colourHex=%23ABCDEF&shadeCode=FIXTURE')
  await expect(page.getByLabel('Edit your colour enquiry draft')).toContainText('#ABCDEF')
  await markFixture(page)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-colour-enquiry-context.png'})
  await page.goto('/contact?estimateName=Fixture+Room&rooms=2&area=42&paint=7')
  await expect(page.getByRole('heading',{name:'Get a Paint Quote for Fixture Room'})).toBeVisible()
  await markFixture(page)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-calculator-enquiry-context.png'})
  await page.goto('/contact?offerId=91&offerTitle=Fixture+Offer&offerValidity=Fixture+date')
  await expect(page.getByLabel('Edit your offer enquiry draft')).toContainText('Fixture Offer')
  await markFixture(page)
  await page.locator('.contact-form-card').screenshot({path:screenshots+'/fixture-offer-enquiry-context.png'})
})

test('reviewed WhatsApp message changes with the form and never submits', async ({ page }) => {
  await fixtureSettings(page)
  await page.goto('/contact')
  await page.getByLabel('Enquiry message').fill('Can you advise on primer & paint?')
  await expect(page.getByRole('link',{name:'Continue in WhatsApp'})).toHaveAttribute('href',/Can%20you%20advise%20on%20primer%20%26%20paint%3F/)
  await expect(page.getByText('Opening WhatsApp does not submit this form')).toBeVisible()
})

test('WebGL absence and reduced motion preserve the Contact hero', async ({ page }) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type,...args) { return type.startsWith('webgl') ? null : original.call(this,type,...args) }
  })
  await page.goto('/contact')
  await expect(page.locator('.contact-hero .scene-container')).toHaveAttribute('data-state','static')
  await expect(page.getByRole('link',{name:/Explore Paint Products/})).toBeVisible()
  await page.screenshot({path:screenshots+'/webgl-fallback.png',fullPage:true})
})

test('interactive Contact 3D scene renders when motion and WebGL are available', async ({ page }) => {
  test.setTimeout(45000)
  await fixtureSettings(page)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/contact')
  await expect(page.locator('.contact-hero .scene-container[data-state="ready"] canvas')).toBeVisible({timeout:25000})
  await markFixture(page)
  await page.locator('.contact-hero').screenshot({path:screenshots+'/fixture-premium-3d-contact-hero.png'})
})

test('fixture FAQ and form snapshots', async ({ page }) => {
  await fixtureSettings(page)
  await page.goto('/contact')
  await markFixture(page)
  await page.locator('.contact-faq').screenshot({path:screenshots+'/fixture-faq-section.png'})
})

for (const width of [320,360,390,430,768,1024,1440,1920]) {
  test(`Contact at ${width}px fits without page errors`, async ({page}) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await fixtureSettings(page)
    await page.setViewportSize({width,height:850})
    await page.goto('/contact')
    await page.evaluate(() => document.fonts.ready)
    await expect(page.getByRole('heading',{level:1})).toBeVisible()
    await expect(page.getByRole('button',{name:'Send an Enquiry'})).toBeVisible()
    await page.locator('.contact-map-frame').scrollIntoViewIfNeeded()
    await expect(page.frameLocator('iframe').locator('body')).toContainText('ISOLATED MAP FIXTURE')
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await markFixture(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(errors).toEqual([])
    await page.screenshot({path:`${screenshots}/contact-${width}.png`,fullPage:true})
  })
}
