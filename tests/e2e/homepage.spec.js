import { test, expect } from '@playwright/test'

test('home introduces the store, links all categories and shows every listed brand', async ({ page }) => {
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto('/')
  await expect(page.getByRole('heading',{name:'Bring Every Colour to Life.'})).toBeVisible()
  await expect(page.getByRole('link',{name:/Explore Paints/})).toHaveAttribute('href','/products')
  await expect(page.getByRole('link',{name:/Discover Colours/})).toHaveAttribute('href','/colours')
  await expect(page.getByRole('link',{name:/Calculate Paint/})).toHaveAttribute('href','/calculator')
  await expect(page.locator('.category-tile')).toHaveCount(8)
  await expect(page.locator('.category-tile[href="/categories/interior-paints"]')).toContainText('Interior Paints')
  await expect(page.locator('.category-tile[href="/categories/brushes-and-tools"]')).toContainText('Brushes and Tools')
  await expect(page.locator('.brand-grid li')).toHaveCount(6)
  for(const name of ['Asian Paints','Berger Paints','Nerolac','Indigo Paints','Birla White','Dr. Fixit'])
    await expect(page.getByRole('link',{name:'Explore '+name+' products'})).toHaveAttribute('href',/\/products\?brand=/)
  await page.getByRole('link',{name:/Explore Paints/}).click()
  await expect(page).toHaveURL('/products')
  expect(errors).toEqual([])
})

test('home colour collection and material controls update the 3D artwork', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/')
  const stage=page.locator('.colour-stage .scene-container')
  await stage.scrollIntoViewIfNeeded()
  await expect(stage.locator('canvas')).toBeVisible({timeout:20000})
  await page.getByLabel('Collection').selectOption('Ocean')
  await expect(page.locator('.colour-buttons button')).toHaveCount(6)
  await page.locator('.colour-buttons').getByRole('button',{name:/Sky #62C9F5/i}).click()
  await expect(page.locator('.studio-controls output').first()).toContainText('Sky · #62C9F5')
  await page.getByLabel('Finish',{exact:true}).selectOption('matte')
  await expect(stage).toHaveAttribute('aria-label',/matte/)
  await page.getByRole('link',{name:/Discover more colours/}).first().click()
  await expect(page).toHaveURL('/colours')
})

test('homepage feeds degrade independently when published data is unavailable', async ({page}) => {
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/api/homepage/products',route=>route.abort())
  await page.route('**/api/homepage/offers',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,data:{status:'ready',items:[]}})}))
  await page.route('**/api/homepage/blog',route=>route.fulfill({status:503,contentType:'application/json',body:'{}'}))
  await page.goto('/')
  for (const [resource,text] of [['products','Products are temporarily unavailable.'],['offers','No current offers to show.'],['blog','Guides are temporarily unavailable.']]) {
    await page.locator('.feed-'+resource).scrollIntoViewIfNeeded()
    await expect(page.getByRole('heading',{name:text})).toBeVisible({timeout:15000})
  }
  await expect(page.getByRole('link',{name:/Explore products/}).first()).toHaveAttribute('href','/products')
  await expect(page.getByRole('link',{name:/Explore offers/})).toHaveAttribute('href','/offers')
  await expect(page.getByRole('link',{name:/Explore the blog/})).toHaveAttribute('href','/blog')
  expect(errors).toEqual([])
})

test('published blog routes match the legacy database schema and show an honest empty state', async ({page}) => {
  const reply = data => ({contentType:'application/json',body:JSON.stringify({ok:true,data})})
  await page.route('**/api/homepage/blog', route => route.fulfill(reply({status:'ready',items:[]})))
  await page.route('**/api/blog', route => route.fulfill(reply({items:[],total:0,page:1,pageSize:12})))
  await page.route('**/api/blog/not-a-published-guide', route => route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'BLOG_NOT_FOUND',message:'Guide not found.'}})}))
  await page.goto('/')
  const feed = page.locator('.feed-blog')
  await feed.scrollIntoViewIfNeeded()
  await expect(feed).toHaveAttribute('data-status','ready')
  await expect(feed).toContainText('No published painting guides yet.')
  await page.getByRole('link',{name:'Explore the blog'}).click()
  await expect(page.getByRole('heading',{name:'Painting guides'})).toBeVisible()
  await expect(page.getByRole('heading',{name:'No published painting guides yet.'})).toBeVisible()
  await page.goto('/blog/not-a-published-guide')
  await expect(page.getByRole('heading',{name:'Guide not found'})).toBeVisible()
})

test('home captures responsive compositions without clipping or horizontal overflow', async ({page}) => {
  test.setTimeout(300000)
  await page.emulateMedia({reducedMotion:'no-preference'})
  for (const width of [320,360,390,430,768,1024,1440,1920]) {
    await page.setViewportSize({width,height:width<760?844:980})
    await page.goto('/')
    await page.evaluate(()=>document.fonts.ready)
    await expect(page.getByRole('heading',{name:'Bring Every Colour to Life.'})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    for(const resource of ['products','offers','blog']) {
      await page.locator('.feed-'+resource).scrollIntoViewIfNeeded()
      await expect(page.locator('.feed-'+resource)).not.toHaveAttribute('data-status','loading',{timeout:12000})
    }
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
    await expect(page.locator('.paint-scene canvas')).toBeVisible({timeout:20000})
    await page.screenshot({path:'docs/screenshots/phase-4/home-'+width+'.png',fullPage:true,animations:'disabled'})
    if(width===1440) {
      await page.locator('.hero').screenshot({path:'docs/screenshots/phase-4/hero-1440.png',animations:'disabled'})
      for(const section of ['.category-section','.brand-band','.colour-section','.product-section','.calculator-home','.offer-section','.feature-section','.service-section','.consult-section','.blog-section','.catalogue-section','.site-footer']) {
        const element=page.locator(section)
        if(await element.count()) { await element.scrollIntoViewIfNeeded(); await element.screenshot({path:'docs/screenshots/phase-4/'+section.slice(1)+'.png',animations:'disabled'}) }
      }
    }
  }
})

test('homepage retains its static hero when WebGL is unavailable', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:original.call(this,type,...args)}
  })
  await page.setViewportSize({width:1440,height:980})
  await page.goto('/')
  await page.locator('.paint-scene img').evaluate(image=>image.decode())
  await expect(page.locator('.paint-scene img')).toBeVisible()
  await expect(page.getByRole('link',{name:/Explore Paints/})).toBeVisible()
  await page.screenshot({path:'docs/screenshots/phase-4/webgl-fallback.png',fullPage:true,animations:'disabled'})
})

test('native reveals keep scroll animation and reduced-motion accessibility', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/')
  const lowerSection = page.locator('.consult-section').locator('..')
  await expect(lowerSection).not.toHaveClass(/is-visible/)
  await lowerSection.scrollIntoViewIfNeeded()
  await expect(lowerSection).toHaveClass(/is-visible/)
  await expect.poll(() => lowerSection.evaluate(node => getComputedStyle(node).opacity)).toBe('1')

  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:390,height:844})
  await page.reload()
  await expect(page.locator('.hero-copy')).toHaveCSS('transform','none')
  await expect(page.locator('.hero-copy')).toHaveCSS('opacity','1')
  const fallback = page.locator('.paint-scene img')
  await fallback.evaluate(image => image.decode())
  expect(await fallback.evaluate(image => new URL(image.currentSrc).pathname)).toBe('/images/colour-carnival-960.webp')
})
