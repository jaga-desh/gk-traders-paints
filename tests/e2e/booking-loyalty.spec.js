import { expect,test } from '@playwright/test'
import { mkdirSync } from 'node:fs'

async function mockPublicApi(page,extra={}){
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname.replace(/^\/api/,'')
    const json=data=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,data})})
    if(path==='/settings')return json({business:{name:'G.K. Traders Paints',phone:'7010499526',whatsapp:'917010499526',whatsappEnabled:true}})
    if(path==='/bookings/availability')return json([])
    if(path==='/bookings')return json({id:'fixture-booking-8',reference:'GKFIXTURE001',status:'pending',duplicate:false})
    if(path==='/loyalty')return json({rewards:[{id:'fixture-reward-1',name:'Sample paint accessory reward',description:'Synthetic test fixture.',pointsCost:250}],enrollmentAvailable:true})
    if(path==='/loyalty/members')return json({membershipCode:'FIXTUREMEMBER00001',pointsBalance:0,status:'active'})
    if(extra[path])return json(extra[path])
    return json([])
  })
}

test('public booking checks availability and confirms only the API response',async({page})=>{
  let submitted
  await mockPublicApi(page)
  await page.route('**/api/bookings',async route=>{
    submitted=route.request().postDataJSON()
    await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({ok:true,data:{id:'fixture-booking-8',reference:'GKFIXTURE001',status:'pending',duplicate:false}})})
  })
  await page.goto('/booking')
  await page.getByLabel('Full name').fill('Fixture Visitor')
  await page.getByLabel('Phone number').fill('+91 70104 99526')
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);tomorrow.setHours(12,0,0,0)
  const local=`${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,'0')}-${String(tomorrow.getDate()).padStart(2,'0')}T12:00`
  await page.getByLabel('Preferred date and time').fill(local)
  await expect(page.getByRole('status').filter({hasText:'No appointment overlap'})).toBeVisible()
  await page.getByRole('button',{name:'Request appointment'}).click()
  await expect(page.getByText('GKFIXTURE001')).toBeVisible()
  expect(submitted.requestKey).toMatch(/^[\da-f-]{36}$/i)
  expect(submitted.scheduledAt).toContain('T')
  mkdirSync('docs/screenshots/admin-modules',{recursive:true})
  await page.screenshot({path:'docs/screenshots/admin-modules/booking-request-desktop-fixture.png',fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'docs/screenshots/admin-modules/booking-request-mobile-fixture.png',fullPage:true})
})

test('public loyalty enrollment starts at zero and does not award purchase points',async({page})=>{
  await mockPublicApi(page)
  await page.goto('/loyalty')
  await expect(page.getByText('Sample paint accessory reward')).toBeVisible()
  await page.getByLabel('Full name').fill('Fixture Member')
  await page.getByLabel('Phone number').fill('+91 70104 99526')
  await page.getByRole('button',{name:'Join rewards'}).click()
  await expect(page.getByText('Starting balance: 0 points.')).toBeVisible()
  await expect(page.getByText(/verified purchases/).first()).toBeVisible()
  mkdirSync('docs/screenshots/admin-modules',{recursive:true})
  await page.screenshot({path:'docs/screenshots/admin-modules/loyalty-enrollment-desktop-fixture.png',fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'docs/screenshots/admin-modules/loyalty-enrollment-mobile-fixture.png',fullPage:true})
})
