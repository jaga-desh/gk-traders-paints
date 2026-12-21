import { expect,test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { databaseTimestampToIstInput } from '../../frontend/src/utils/dateTime.js'

const permissions=['dashboard:read','catalog:read','products:write','categories:write','brands:write','colours:write','palettes:write','offers:write','blog:write','enquiries:read','enquiries:write','enquiries:export','customers:read','customers:write','inventory:read','inventory:write','media:write','settings:write','users:write','audit:read','bookings:read','bookings:write','loyalty:read','loyalty:write','banners:write']
const scheduledAt=new Date(Date.now()+24*60*60*1000).toISOString()
const appointment={id:'1',booking_reference:'GKFIXTURE001',customer_name:'Fixture Customer',customer_phone:'+917010499526',customer_email:null,service_type:'Paint consultation',scheduled_at:scheduledAt,duration_minutes:60,status:'pending',created_at:scheduledAt,updated_at:scheduledAt,version:1}
const bookingFixtures=[appointment,{...appointment,id:'6',booking_reference:'GKFIXTURE002',customer_name:'Fixture Delete One'},{...appointment,id:'7',booking_reference:'GKFIXTURE003',customer_name:'Fixture Delete Two'}]
const enquiryFixtures=[
  {id:'5',reference:'FIXTURE-ENQ-001',name:'Fixture Customer',phone:'+917010499526',email:'fixture@example.invalid',enquiry_type:'general',interested_product:null,status:'new',created_at:scheduledAt,updated_at:scheduledAt},
  {id:'8',reference:'FIXTURE-ENQ-002',name:'Fixture Customer Two',phone:'+917010499527',email:null,enquiry_type:'product',interested_product:'Verified fixture product',status:'new',created_at:scheduledAt,updated_at:scheduledAt},
  {id:'9',reference:'FIXTURE-ENQ-003',name:'Fixture Customer Three',phone:'+917010499528',email:null,enquiry_type:'general',interested_product:null,status:'new',created_at:scheduledAt,updated_at:scheduledAt}
]
const member={id:'2',membership_code:'FIXTUREMEMBER00001',full_name:'Fixture Member',phone:'+917010499526',email:null,points_balance:'250',status:'active',created_at:scheduledAt}
const reward={id:'3',name:'Fixture brush set',description:'Synthetic test reward.',points_cost:100,status:'active',created_at:scheduledAt}
const redemption={id:'4',member_id:'2',membership_code:member.membership_code,full_name:member.full_name,phone:member.phone,reward_id:'3',reward_name:reward.name,points_spent:'100',status:'pending',created_at:scheduledAt}

test('admin booking, loyalty and enquiry export workflows honor API responses and filters',async({page})=>{
  let bookingUpdate,pointsAdjustment,redemptionUpdate,exportUrl,enquiryUpdate
  let activeBookings=[...bookingFixtures],activeEnquiries=[...enquiryFixtures]
  const deleteCalls=[]
  await page.route('**/api/**',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname.replace(/^\/api/,'')
    const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify({ok:true,data})})
    if(path==='/auth/login')return json({token:'fixture-admin-token'})
    if(path==='/admin')return json({user:{id:'8',username:'fixture.owner',role:'owner'},permissions})
    if(path==='/admin/logout')return json({signedOut:true})
    if(path==='/admin/dashboard')return json({database:{connected:true},products:{total:0,published:0,draft:0,archived:0},categories:{total:0},brands:{total:0},colours:{published:0},offers:{active:0,upcoming:0,expired:0},enquiries:{total:0,new:0,inProgress:0,resolved:0},inventory:{configured:false,trackedProducts:null,available:null,lowStock:null,unknownQuantity:null},bookings:{configured:true,pending:1,confirmed:0},loyalty:{configured:true,members:1},charts:{},recentActivities:[]})
    if(path==='/admin/bookings/calendar')return json(activeBookings)
    if(path==='/admin/bookings/1/history')return json([{id:'1',action_name:'requested',actor:'System',created_at:scheduledAt,note:null}])
    if(path==='/admin/bookings/1'&&request.method()==='GET')return json(appointment)
    if(path==='/admin/bookings/6'&&request.method()==='GET')return json({...bookingFixtures[1],scheduled_at:scheduledAt.replace('T',' ').slice(0,19)})
    if(path==='/admin/bookings/1/update'){bookingUpdate=request.postDataJSON();return json({...appointment,status:bookingUpdate.status})}
    if(path.startsWith('/admin/bookings/')&&request.method()==='DELETE'){
      if(path==='/admin/bookings/bulk'){
        const ids=request.postDataJSON().ids
        deleteCalls.push({resource:'bookings',ids})
        activeBookings=activeBookings.filter(row=>!ids.includes(row.id))
        return json({deleted:ids.length})
      }
      const id=path.split('/').at(-1)
      deleteCalls.push({resource:'bookings',ids:[id]})
      activeBookings=activeBookings.filter(row=>row.id!==id)
      return json({deleted:1})
    }
    if(path==='/admin/loyalty')return json({items:[member],total:1,page:1,pageSize:100})
    if(path==='/admin/rewards')return json({items:[reward],total:1,page:1,pageSize:100})
    if(path==='/admin/loyalty_redemptions')return json({items:[redemption],total:1,page:1,pageSize:100})
    if(path==='/admin/loyalty/rules')return json({pointsPer1000Inr:'0.00',minimumPurchaseInr:'0.00',enabled:false,requiresVerifiedPurchase:true,accrualAvailable:false,accrualReason:'Verified purchase source required.'})
    if(path==='/admin/loyalty/points/adjust'){pointsAdjustment=request.postDataJSON();return json({id:'8',memberId:'2',pointsDelta:25,balance:'275'})}
    if(path==='/admin/loyalty/redemptions/4/update'){redemptionUpdate=request.postDataJSON();return json({id:'4',status:redemptionUpdate.status})}
    if(path==='/admin/enquiries/export.csv'){exportUrl=url;return route.fulfill({status:200,contentType:'text/csv; charset=utf-8',headers:{'Content-Disposition':'attachment; filename="fixture.csv"'},body:'Reference,Name\r\nFIXTURE,Fixture Customer\r\n'})}
    if(path==='/admin/enquiries'&&request.method()==='GET')return json({items:activeEnquiries,total:activeEnquiries.length,page:1,pageSize:20})
    if(path==='/admin/enquiries/5'&&request.method()==='GET')return json({...enquiryFixtures[0],internalNotes:[]})
    if(path==='/admin/enquiries/5/update'){
      enquiryUpdate=request.postDataJSON()
      activeEnquiries=activeEnquiries.map(row=>row.id==='5'?{...row,status:enquiryUpdate.status}:row)
      return json({id:'5',status:enquiryUpdate.status})
    }
    if(path==='/admin/enquiries/bulk'&&request.method()==='DELETE'){
      const ids=request.postDataJSON().ids
      deleteCalls.push({resource:'enquiries',ids})
      activeEnquiries=activeEnquiries.filter(row=>!ids.includes(row.id))
      return json({deleted:ids.length})
    }
    if(path.startsWith('/admin/enquiries/')&&request.method()==='DELETE'){
      const id=path.split('/').at(-1)
      deleteCalls.push({resource:'enquiries',ids:[id]})
      activeEnquiries=activeEnquiries.filter(row=>row.id!==id)
      return json({deleted:1})
    }
    if(path.startsWith('/admin/')){
      const resource=path.slice('/admin/'.length).split('/')[0]
      const items=resource==='bookings'?activeBookings:resource==='loyalty'?[member]:resource==='rewards'?[reward]:resource==='enquiries'?activeEnquiries:[]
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
  const bookingTable=page.locator('.admin-table-panel')
  await expect(bookingTable.getByLabel('Select all bookings in records table')).toBeVisible()
  await expect(bookingTable.getByRole('row').filter({hasText:'GKFIXTURE001'}).getByRole('button',{name:'Delete'})).toBeVisible()
  await bookingTable.getByRole('row').filter({hasText:'GKFIXTURE001'}).getByRole('button',{name:'Delete'}).click()
  await expect(page.getByRole('dialog',{name:'Delete 1 booking?'})).toBeVisible()
  await page.getByRole('dialog').getByRole('button',{name:'Cancel'}).click()
  await bookingTable.getByRole('row').filter({hasText:'GKFIXTURE001'}).getByRole('button',{name:'Edit'}).click()
  const bookingEditor=page.locator('.admin-editor-panel')
  await expect(bookingEditor.getByLabel('Appointment date and time (IST)')).toHaveValue(databaseTimestampToIstInput(scheduledAt))
  await bookingEditor.getByLabel('Appointment status').selectOption('confirmed')
  await bookingEditor.getByRole('button',{name:'Save changes'}).click()
  await expect(page.getByRole('status').filter({hasText:'Changes saved to the store database'})).toBeVisible()
  expect(bookingUpdate).toMatchObject({status:'confirmed',expectedUpdatedAt:scheduledAt})
  expect(bookingUpdate).not.toHaveProperty('scheduledAt')
  await bookingTable.getByRole('row').filter({hasText:'GKFIXTURE002'}).getByRole('button',{name:'Edit'}).click()
  await expect(page.locator('.admin-editor-panel').getByLabel('Appointment date and time (IST)')).toHaveValue(databaseTimestampToIstInput(scheduledAt))
  await page.locator('.admin-editor-panel').getByRole('button',{name:'Cancel'}).first().click()
  await page.screenshot({path:'docs/screenshots/admin-modules/admin-bookings-desktop-fixture.png',fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'docs/screenshots/admin-modules/admin-bookings-mobile-fixture.png',fullPage:true})
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  await page.setViewportSize({width:1280,height:800})
  await page.locator('.booking-admin-row').first().getByRole('button',{name:'Edit'}).click()
  await expect(page.getByLabel('Appointment date and time (IST)')).toHaveValue(databaseTimestampToIstInput(scheduledAt))
  await page.getByRole('dialog').getByLabel('Status').selectOption('confirmed')
  await page.getByRole('dialog').getByRole('button',{name:'Save changes'}).click()
  await expect(page.getByRole('status').filter({hasText:'Appointment updated and history recorded'})).toBeVisible()
  expect(bookingUpdate.status).toBe('confirmed')
  expect(bookingUpdate.expectedUpdatedAt).toBe(scheduledAt)
  await page.locator('.booking-admin-row').filter({hasText:'GKFIXTURE002'}).getByRole('button',{name:'Delete'}).click()
  await page.getByRole('dialog').getByRole('button',{name:'Delete 1 booking'}).click()
  await expect(page.getByText('Deleted 1 booking.')).toBeVisible()
  await page.getByLabel('Select all bookings on this page').check()
  await page.locator('.booking-admin-panel').getByRole('button',{name:'Delete selected'}).click()
  await page.getByRole('dialog').getByRole('button',{name:'Delete 2 bookings'}).click()
  await expect(page.getByText('No bookings are recorded for this month.')).toBeVisible()
  expect(deleteCalls.filter(item=>item.resource==='bookings')).toHaveLength(2)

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
  await expect(page.getByLabel('Select all enquiries on this page')).toBeVisible()
  await expect(page.getByRole('row').filter({hasText:'FIXTURE-ENQ-001'}).getByRole('button',{name:'Delete'})).toBeVisible()
  await page.getByRole('row').filter({hasText:'FIXTURE-ENQ-001'}).getByRole('button',{name:'Edit'}).click()
  await page.getByLabel('Enquiry status').selectOption('in_progress')
  await page.getByLabel('Add internal note (staff only)').fill('Fixture follow-up saved.')
  await page.getByRole('button',{name:'Save changes'}).click()
  await expect(page.getByRole('status').filter({hasText:'Changes saved to the store database'})).toBeVisible()
  expect(enquiryUpdate).toMatchObject({status:'in_progress',internalNote:'Fixture follow-up saved.',expectedUpdatedAt:scheduledAt})
  await page.getByLabel('From',{exact:true}).fill('2026-12-01')
  await page.getByLabel('To',{exact:true}).fill('2026-12-31')
  await page.getByLabel('Enquiry type').selectOption('general')
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Export CSV'}).click()
  await download
  expect(exportUrl.searchParams.get('from')).toBe('2026-12-01')
  expect(exportUrl.searchParams.get('to')).toBe('2026-12-31')
  expect(exportUrl.searchParams.get('type')).toBe('general')
  await page.locator('tr').filter({hasText:'FIXTURE-ENQ-001'}).getByRole('button',{name:'Delete'}).click()
  await page.getByRole('dialog').getByRole('button',{name:'Delete 1 enquiry'}).click()
  await expect(page.getByText('Deleted 1 enquiry.')).toBeVisible()
  await page.getByLabel('Select all enquiries on this page').check()
  await page.getByRole('button',{name:'Delete selected'}).click()
  await page.getByRole('dialog').getByRole('button',{name:'Delete 2 enquiries'}).click()
  await expect(page.getByText('No enquiries records match this view.')).toBeVisible()
  expect(deleteCalls.filter(item=>item.resource==='enquiries')).toHaveLength(2)
})
