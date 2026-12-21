import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import sharp from 'sharp'
import request from 'supertest'
import { databaseTimestampToIso, databaseTimestampToIstInput, istInputToIso } from '../../frontend/src/utils/dateTime.js'
import { createApp } from '../../backend/src/app.js'
import { database, closeDatabase } from '../../backend/src/config/database.js'
import { env } from '../../backend/src/config/env.js'

const enabled=process.env.GK_VERIFIED_TIDB_TEST==='true'&&process.env.GK_VERIFIED_TIDB_SCHEMA==='gk_test_tidb_20261220'&&
  env.DB_NAME==='gk_test_tidb_20261220'&&env.DB_USER.endsWith('.gk_test_20261220')&&env.DB_TLS==='true'
const tag=randomUUID().replaceAll('-','').slice(0,16)
const username='flow_'+tag,password='A'+randomBytes(24).toString('hex')+'a1!'
const phone='+91000'+tag.replace(/[^0-9]/g,'').padEnd(7,'0').slice(0,7)
const app=createApp()
let db,actorId,auth,bookingId,memberId,rewardId,redemptionId,bannerId,mediaId,mediaFilename
const bookingIds = new Set()
const enquiryIds = new Set()

beforeAll(async()=>{
  if(!enabled) return
  db=database()
  const [[identity]]=await db.query('SELECT DATABASE() db,CURRENT_USER() account')
  if(identity.db!==env.DB_NAME||!String(identity.account).startsWith(env.DB_USER+'@'))throw new Error('TiDB feature tests require the exact isolated account.')
  const [user]=await db.execute("INSERT INTO users(username,password_hash,role_id,status) SELECT ?,?,id,'active' FROM roles WHERE code='admin'",
    [username,await bcrypt.hash(password,12)])
  actorId=String(user.insertId)
  const login=await request(app).post('/api/auth/login').send({username,password}).expect(200)
  auth='Bearer '+login.body.data.token
})

afterAll(async()=>{
  if(!enabled||!db)return
  try{
    if(bannerId)await db.execute('DELETE FROM homepage_banners WHERE id=?',[bannerId])
    if(mediaId){await db.execute('DELETE FROM media_chunks WHERE asset_id=?',[mediaId]);await db.execute('DELETE FROM media_assets WHERE id=?',[mediaId])}
    if(redemptionId){await db.execute('DELETE FROM loyalty_transactions WHERE redemption_id=?',[redemptionId]);await db.execute('DELETE FROM loyalty_redemptions WHERE id=?',[redemptionId])}
    if(memberId){await db.execute('DELETE FROM loyalty_transactions WHERE member_id=?',[memberId]);await db.execute('DELETE FROM loyalty_members WHERE id=?',[memberId])}
    if(rewardId)await db.execute('DELETE FROM loyalty_rewards WHERE id=?',[rewardId])
    for(const id of bookingIds){await db.execute('DELETE FROM booking_events WHERE booking_id=?',[id]);await db.execute('DELETE FROM bookings WHERE id=?',[id])}
    for(const id of enquiryIds){await db.execute('DELETE FROM enquiry_internal_notes WHERE enquiry_id=?',[id]);await db.execute('DELETE FROM enquiries WHERE id=?',[id])}
    if(actorId){await db.execute('DELETE FROM admin_sessions WHERE user_id=?',[actorId]);await db.execute('DELETE FROM audit_logs WHERE actor_id=? OR resource_id IN (?,?,?,?)',[actorId,bookingId||'0',memberId||'0',bannerId||'0',mediaId||'0']);await db.execute('DELETE FROM users WHERE id=?',[actorId])}
  }finally{await closeDatabase()}
})

describe.skipIf(!enabled)('isolated TiDB Migration 010 API persistence',()=>{
  it('persists a booking, rejects a conflicting slot, and records confirmation history',async()=>{
    const scheduledAt=new Date(Date.now()+3*86400000).toISOString()
    const key=randomUUID(),body={requestKey:key,name:'Isolated Booking',phone,serviceType:'Paint consultation',scheduledAt,durationMinutes:60,note:null}
    const created=await request(app).post('/api/bookings').send(body).expect(201)
    bookingId=created.body.data.id
    bookingIds.add(String(bookingId))
    await request(app).post('/api/bookings').send(body).expect(200)
    await request(app).post('/api/bookings').send({...body,requestKey:randomUUID()}).expect(409)
    const [[saved]]=await db.execute('SELECT id,status,updated_at FROM bookings WHERE id=?',[bookingId])
    expect(saved.status).toBe('pending')
    const confirmed=await request(app).post('/api/admin/bookings/'+bookingId+'/update').set('Authorization',auth)
      .send({status:'confirmed',expectedUpdatedAt:new Date(saved.updated_at).toISOString()}).expect(200)
    expect(confirmed.body.data.status).toBe('confirmed')
    const history=await request(app).get('/api/admin/bookings/'+bookingId+'/history').set('Authorization',auth).expect(200)
    expect(history.body.data.map(row=>row.action_name)).toContain('confirmed')
  })

  it('edits bookings using IST form values, preserves optimistic concurrency, and saves valid status transitions',async()=>{
    const workflowApp=createApp()
    const scheduledAt=new Date(Math.ceil((Date.now()+5*86400000)/1800000)*1800000).toISOString()
    const created=await request(workflowApp).post('/api/bookings').send({requestKey:randomUUID(),name:'Isolated Edit',phone,serviceType:'Paint consultation',scheduledAt,durationMinutes:60}).expect(201)
    const id=String(created.body.data.id);bookingIds.add(id)
    const detail=await request(workflowApp).get('/api/admin/bookings/'+id).set('Authorization',auth).expect(200)
    const initialLocal=databaseTimestampToIstInput(detail.body.data.scheduled_at)
    expect(istInputToIso(initialLocal)).toBe(databaseTimestampToIso(detail.body.data.scheduled_at))
    const nextLocal=databaseTimestampToIstInput(new Date(Date.parse(scheduledAt)+2*60*60*1000))
    const confirmed=await request(workflowApp).post('/api/admin/bookings/'+id+'/update').set('Authorization',auth)
      .send({status:'confirmed',scheduledAt:istInputToIso(nextLocal),expectedUpdatedAt:databaseTimestampToIso(detail.body.data.updated_at)}).expect(200)
    expect(confirmed.body.data.status).toBe('confirmed')
    expect(databaseTimestampToIso(confirmed.body.data.scheduled_at)).toBe(istInputToIso(nextLocal))
    await request(workflowApp).post('/api/admin/bookings/'+id+'/update').set('Authorization',auth)
      .send({status:'cancelled',expectedUpdatedAt:databaseTimestampToIso(detail.body.data.updated_at)}).expect(409)
    const completed=await request(workflowApp).post('/api/admin/bookings/'+id+'/update').set('Authorization',auth)
      .send({status:'completed',expectedUpdatedAt:databaseTimestampToIso(confirmed.body.data.updated_at)}).expect(200)
    expect(completed.body.data.status).toBe('completed')

    const cancelBooking=await request(workflowApp).post('/api/bookings').send({requestKey:randomUUID(),name:'Isolated Cancel',phone,serviceType:'Paint consultation',scheduledAt:new Date(Math.ceil((Date.now()+6*86400000)/1800000)*1800000).toISOString(),durationMinutes:60}).expect(201)
    bookingIds.add(String(cancelBooking.body.data.id))
    const cancelDetail=await request(workflowApp).get('/api/admin/bookings/'+cancelBooking.body.data.id).set('Authorization',auth).expect(200)
    const cancelled=await request(workflowApp).post('/api/admin/bookings/'+cancelBooking.body.data.id+'/update').set('Authorization',auth)
      .send({status:'cancelled',expectedUpdatedAt:databaseTimestampToIso(cancelDetail.body.data.updated_at)}).expect(200)
    expect(cancelled.body.data.status).toBe('cancelled')
    const persisted=await request(workflowApp).get('/api/admin/bookings/'+cancelBooking.body.data.id).set('Authorization',auth).expect(200)
    expect(persisted.body.data.status).toBe('cancelled')
  })

  it('updates enquiries with staff-only note history and deletes individual and bulk records transactionally',async()=>{
    const makeEnquiry=async name=>{
      const response=await request(app).post('/api/enquiries').send({requestKey:randomUUID(),name,contactMethod:'phone',phone,type:'general',message:'Isolated integration fixture.'}).expect(201)
      const [[row]]=await db.execute('SELECT id FROM enquiries WHERE reference=?',[response.body.data.reference])
      if(!row)throw new Error('The isolated enquiry fixture was not persisted.')
      enquiryIds.add(String(row.id))
      return String(row.id)
    }
    const first=await makeEnquiry('Isolated Enquiry One')
    await request(app).delete('/api/admin/enquiries/'+first).expect(401)
    const detail=await request(app).get('/api/admin/enquiries/'+first).set('Authorization',auth).expect(200)
    const updated=await request(app).post('/api/admin/enquiries/'+first+'/update').set('Authorization',auth)
      .send({status:'in_progress',internalNote:'Isolated staff-only note.',expectedUpdatedAt:databaseTimestampToIso(detail.body.data.updated_at)}).expect(200)
    expect(updated.body.data.status).toBe('in_progress')
    const persisted=await request(app).get('/api/admin/enquiries/'+first).set('Authorization',auth).expect(200)
    expect(persisted.body.data.internalNotes.map(item=>item.note)).toContain('Isolated staff-only note.')
    const deleted=await request(app).delete('/api/admin/enquiries/'+first).set('Authorization',auth).expect(200)
    expect(deleted.body.data.deleted).toBe(1)
    await request(app).get('/api/admin/enquiries/'+first).set('Authorization',auth).expect(404)
    const [[notes]]=await db.execute('SELECT COUNT(*) total FROM enquiry_internal_notes WHERE enquiry_id=?',[first])
    expect(Number(notes.total)).toBe(0)

    const many=[await makeEnquiry('Isolated Enquiry Two'),await makeEnquiry('Isolated Enquiry Three')]
    await request(app).delete('/api/admin/enquiries/bulk').set('Authorization',auth).send({ids:[many[0],many[1],'99999999999999999999']}).expect(409)
    for(const id of many)await request(app).get('/api/admin/enquiries/'+id).set('Authorization',auth).expect(200)
    const bulk=await request(app).delete('/api/admin/enquiries/bulk').set('Authorization',auth).send({ids:many}).expect(200)
    expect(bulk.body.data.deleted).toBe(2)
    for(const id of many)await request(app).get('/api/admin/enquiries/'+id).set('Authorization',auth).expect(404)
  })

  it('deletes bookings individually and in bulk and frees cancelled appointment availability',async()=>{
    const workflowApp=createApp()
    const start=new Date(Date.now()+8*86400000)
    const scheduledAt=new Date(Math.ceil(start.getTime()/1800000)*1800000).toISOString()
    const body={requestKey:randomUUID(),name:'Isolated Delete',phone,serviceType:'Paint consultation',scheduledAt,durationMinutes:60}
    const created=await request(workflowApp).post('/api/bookings').send(body).expect(201)
    const id=String(created.body.data.id);bookingIds.add(id)
    const window={from:new Date(Date.parse(scheduledAt)-3600000).toISOString(),to:new Date(Date.parse(scheduledAt)+7200000).toISOString()}
    const availabilityPath='/api/bookings/availability?'+new URLSearchParams(window)
    expect((await request(workflowApp).get(availabilityPath).expect(200)).body.data.some(row=>databaseTimestampToIso(row.scheduled_at)===scheduledAt)).toBe(true)
    const removed=await request(workflowApp).delete('/api/admin/bookings/'+id).set('Authorization',auth).expect(200)
    expect(removed.body.data.deleted).toBe(1)
    expect((await request(workflowApp).get(availabilityPath).expect(200)).body.data.some(row=>databaseTimestampToIso(row.scheduled_at)===scheduledAt)).toBe(false)

    const secondTime=new Date(Date.parse(scheduledAt)+2*60*60*1000).toISOString()
    const bulkIds=[]
    for(const time of [secondTime,new Date(Date.parse(secondTime)+2*60*60*1000).toISOString()]){
      const response=await request(workflowApp).post('/api/bookings').send({...body,requestKey:randomUUID(),scheduledAt:time}).expect(201)
      bulkIds.push(String(response.body.data.id));bookingIds.add(String(response.body.data.id))
    }
    const bulk=await request(workflowApp).delete('/api/admin/bookings/bulk').set('Authorization',auth).send({ids:bulkIds}).expect(200)
    expect(bulk.body.data.deleted).toBe(2)
    for(const bulkId of bulkIds)await request(workflowApp).get('/api/admin/bookings/'+bulkId).set('Authorization',auth).expect(404)
  })

  it('persists loyalty registration, points, redemption, and transaction history',async()=>{
    const registered=await request(app).post('/api/loyalty/members').send({name:'Isolated Member',phone}).expect(201)
    expect(registered.body.data.pointsBalance).toBe(0)
    const [[member]]=await db.execute('SELECT id,points_balance FROM loyalty_members WHERE phone=?',[phone])
    memberId=String(member.id)
    expect(Number(member.points_balance)).toBe(0)
    const reward=await request(app).post('/api/admin/rewards').set('Authorization',auth)
      .send({name:'Isolated reward',description:'Test only',pointsCost:10,status:'active'}).expect(201)
    rewardId=reward.body.data.id
    const key=randomUUID()
    const adjusted=await request(app).post('/api/admin/loyalty/points/adjust').set('Authorization',auth)
      .send({memberId:Number(memberId),pointsDelta:20,requestKey:key,reason:'Isolated authorized test'}).expect(200)
    expect(adjusted.body.data.balance).toBe('20')
    const replay=await request(app).post('/api/admin/loyalty/points/adjust').set('Authorization',auth)
      .send({memberId:Number(memberId),pointsDelta:20,requestKey:key,reason:'Isolated authorized test'}).expect(200)
    expect(replay.body.data.duplicate).toBe(true)
    const redeemed=await request(app).post('/api/admin/loyalty/redemptions').set('Authorization',auth)
      .send({memberId:Number(memberId),rewardId:Number(rewardId),requestKey:randomUUID()}).expect(201)
    redemptionId=redeemed.body.data.id
    const [[balance]]=await db.execute('SELECT points_balance FROM loyalty_members WHERE id=?',[memberId])
    expect(Number(balance.points_balance)).toBe(10)
    const [[history]]=await db.execute('SELECT COUNT(*) total FROM loyalty_transactions WHERE member_id=?',[memberId])
    expect(Number(history.total)).toBe(2)
  })

  it('stores banner media chunks, serves the published image, and rejects unauthenticated upload',async()=>{
    const image=await sharp({create:{width:8,height:8,channels:3,background:'#25d366'}}).png().toBuffer()
    await request(app).post('/api/uploads').attach('image',image,'isolated.png').field('mediaType','homepage-banner').field('altText','Isolated banner').expect(401)
    const uploaded=await request(app).post('/api/uploads').set('Authorization',auth)
      .attach('image',image,'isolated.png').field('mediaType','homepage-banner').field('altText','Isolated banner').expect(201)
    mediaId=uploaded.body.data.id;mediaFilename=uploaded.body.data.filename
    const [[asset]]=await db.execute('SELECT media_type,media_purpose FROM media_assets WHERE id=?',[mediaId])
    expect(asset).toMatchObject({media_type:'offer-artwork',media_purpose:'homepage-banner'})
    const [[chunks]]=await db.execute('SELECT COUNT(*) total FROM media_chunks WHERE asset_id=?',[mediaId])
    expect(Number(chunks.total)).toBeGreaterThan(0)
    const banner=await request(app).post('/api/admin/banners').set('Authorization',auth)
      .send({heading:'Isolated test banner',description:'Test only',ctaLabel:'Explore',ctaPath:'/products',mediaAssetId:Number(mediaId),isEnabled:true,sortOrder:1,startsAt:null,endsAt:null}).expect(201)
    bannerId=banner.body.data.id
    const feed=await request(app).get('/api/homepage/banners').expect(200)
    expect(JSON.stringify(feed.body.data)).toContain('Isolated test banner')
    const publicImage=await request(app).get('/api/media/'+mediaFilename).expect(200)
    expect(publicImage.headers['content-type']).toContain('image/webp')
    expect(publicImage.body.length).toBeGreaterThan(0)
  })
})
