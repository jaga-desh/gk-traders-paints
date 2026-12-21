import { expect,test } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const permissions=['dashboard:read','catalog:read','products:write','categories:write','brands:write','colours:write','palettes:write','offers:write','blog:write','enquiries:read','enquiries:write','enquiries:export','customers:read','customers:write','inventory:read','inventory:write','media:write','settings:write','users:write','audit:read','bookings:read','bookings:write','loyalty:read','loyalty:write','banners:write']
const scheduledAt=new Date(Date.now()+24*60*60*1000).toISOString()
const appointment={id:'1',booking_reference:'GKFIXTURE001',customer_name:'Fixture Customer',customer_phone:'+917010499526',customer_email:null,service_type:'Paint consultation',scheduled_at:scheduledAt,duration_minutes:60,status:'pending',created_at:scheduledAt,updated_at:scheduledAt,version:1}
const member={id:'2',membership_code:'FIXTUREMEMBER00001',full_name:'Fixture Member',phone:'+917010499526',email:null,points_balance:'250',status:'active',created_at:scheduledAt}
const reward={id:'3',name:'Fixture brush set',description:'Synthetic test reward.',points_cost:100,status:'active',created_at:scheduledAt}
const redemption={id:'4',member_id:'2',membership_code:member.membership_code,full_name:member.full_name,phone:member.phone,reward_id:'3',reward_name:reward.name,points_spent:'100',status:'pending',created_at:scheduledAt}

test('admin booking, loyalty and enquiry export workflows honor API responses and filters',async({page})=>{
  let bookingUpdate,pointsAdjustment,redemptionUpdate,exportUrl
  await page.route('**/api/**',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname.replace(/^\/api/,'')
    const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify({ok:true,data})})
    if(path==='/auth/login')return json({token:'fixture-admin-token'})
    if(path==='/admin')return json({user:{id:'8',username:'fixture.owner',role:'owner'},permissions})
    if(path==='/admin/logout')return json({signedOut:true})
    if(path==='/admin/dashboard')return json({database:{connected:true},products:{total:0,published:0,draft:0,archived:0},categories:{total:0},brands:{total:0},colours:{published:0},offers:{active:0,upcoming:0,expired:0},enquiries:{total:0,new:0,inProgress:0,resolved:0},inventory:{configured:false,trackedProducts:null,available:null,lowStock:null,unknownQuantity:null},bookings:{configured:true,pending:1,confirmed:0},loyalty:{configured:true,members:1},charts:{},recentActivities:[]})
    if(path==='/admin/bookings/calendar')return json([appointment])
    if(path==='/admin/bookings/1/history')return json([{id:'1',action_name:'requested',actor:'System',created_at:scheduledAt,note:null}])
    if(path==='/admin/bookings/1'&&request.method()==='GET')return json(appointment)
    if(path==='/admin/bookings/1/update'){bookingUpdate=request.postDataJSON();return json({...appointment,status:bookingUpdate.status})}
    if(path==='/admin/loyalty')return json({items:[member],total:1,page:1,pageSize:100})
    if(path==='/admin/rewards')return json({items:[reward],total:1,page:1,pageSize:100})
    if(path==='/admin/loyalty_redemptions')return json({items:[redemption],total:1,page:1,pageSize:100})
    if(path==='/admin/loyalty/rules')return json({pointsPer1000Inr:'0.00',minimumPurchaseInr:'0.00',enabled:false,requiresVerifiedPurchase:true,accrualAvailable:false,accrualReason:'Verified purchase source required.'})
    if(path==='/admin/loyalty/points/adjust'){pointsAdjustment=request.postDataJSON();return json({id:'8',memberId:'2',pointsDelta:25,balance:'275'})}
    if(path==='/admin/loyalty/redemptions/4/update'){redemptionUpdate=request.postDataJSON();return json({id:'4',status:redemptionUpdate.status})}
    if(path==='/admin/enquiries/export.csv'){exportUrl=url;return route.fulfill({status:200,contentType:'text/csv; charset=utf-8',headers:{'Content-Disposition':'attachment; filename="fixture.csv"'},body:'Reference,Name\r\nFIXTURE,Fixture Customer\r\n'})}
    if(path.startsWith('/admin/')){
      const resource=path.slice('/admin/'.length).split('/')[0]
      const items=resource==='bookings'?[appointment]:resource==='loyalty'?[member]:resource==='rewards'?[reward]:resource==='enquiries'?[{id:'5',reference:'FIXTURE-ENQ-001',name:'Fixture Customer',phone:'+917010499526',email:'fixture@example.invalid',enquiry_type:'general',interested_product:null,status:'new',created_at:scheduledAt}]:[]
      return json({items,total:items.length,page:1,pageSize:20})
    }
    if(path==='/settings')return json({business:{name:'G.K. Traders Paints'}})
    return json([])
  })
  await page.goto('/admin/login')
  await page.getByLabel('Username').fill('fixture.owner')
  await page.getByRole('textbox',{name:'Password'}).fill('fixture-only-password')
  await page.getByRole('button',{name:'Sign in securely'}).click()
  await expect(page.getByRole('heading',{name:'Good day'})).toBeVisible()
  mkdirSync('docs/screenshots/admin-modules',{recursive:true})
  await page.getByRole('link',{name:'Bookings',exact:true}).click()
  await expect(page.getByText('GKFIXTURE001',{exact:true})).toBeVisible()
  await page.screenshot({path:'docs/screenshots/admin-modules/admin-bookings-desktop-fixture.png',fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'docs/screenshots/admin-modules/admin-bookings-mobile-fixture.png',fullPage:true})
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  await page.setViewportSize({width:1280,height:800})
  await page.getByRole('button',{name:'Manage'}).click()
  await page.getByRole('dialog').getByLabel('Status').selectOption('confirmed')
  await page.getByRole('button',{name:'Save appointment'}).click()
  await expect(page.getByRole('status').filter({hasText:'Appointment updated'})).toBeVisible()
  expect(bookingUpdate.status).toBe('confirmed')

  await page.getByRole('link',{name:'Loyalty members',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Loyalty operations'})).toBeVisible()
  await page.screenshot({path:'docs/screenshots/admin-modules/admin-loyalty-desktop-fixture.png',fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'docs/screenshots/admin-modules/admin-loyalty-mobile-fixture.png',fullPage:true})
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  await page.setViewportSize({width:1280,height:800})
  await page.getByLabel('Member').first().selectOption('2')
  await page.getByLabel('Points change').fill('25')
  await page.getByLabel('Reason').fill('Verified fixture adjustment')
  await page.getByRole('button',{name:'Record adjustment'}).click()
  await expect(page.getByRole('status').filter({hasText:'Points adjustment recorded'})).toBeVisible()
  expect(pointsAdjustment.pointsDelta).toBe(25)
  await page.getByRole('button',{name:'Mark fulfilled'}).click()
  expect(redemptionUpdate.status).toBe('fulfilled')

  await page.getByRole('link',{name:'Enquiries',exact:true}).click()
  await expect(page.getByText('FIXTURE-ENQ-001')).toBeVisible()
  await page.getByLabel('From date').fill('2026-12-01')
  await page.getByLabel('To date').fill('2026-12-31')
  await page.getByLabel('Enquiry type',{exact:true}).selectOption('general')
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Export CSV'}).click()
  await download
  expect(exportUrl.searchParams.get('from')).toBe('2026-12-01')
  expect(exportUrl.searchParams.get('to')).toBe('2026-12-31')
  expect(exportUrl.searchParams.get('type')).toBe('general')
})
