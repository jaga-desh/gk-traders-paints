import { randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import mysql from 'mysql2/promise'
import request from 'supertest'
import { env } from '../src/config/env.js'
import { closeDatabase } from '../src/config/database.js'
import { createApp } from '../src/app.js'
import { createMemorySessions } from '../src/services/session-store.js'

const schema = process.env.DB_INTEGRATION_NAME
const probeId = process.env.GK_REHEARSAL_PROBE_ID
const mode = process.env.GK_REHEARSAL_MODE
const expectedDir = process.env.GK_REHEARSAL_DATA_DIR
if (env.DB_HOST !== '127.0.0.1' || env.DB_PORT !== 43324 || !/^gk_test_submission_20261219_[a-f0-9]{10}$/.test(schema || '') ||
    !/^gk_probe_[a-f0-9]{10}$/.test(env.DB_USER) || !/^[a-f0-9]{10}$/.test(probeId || '') ||
    schema !== `gk_test_submission_20261219_${probeId}` || !['run','verify'].includes(mode) || !env.DB_PASSWORD || !expectedDir || !env.JWT_SECRET) {
  throw new Error('Migration workflow guard rejected the database target.')
}

const connection = await mysql.createConnection({ host: env.DB_HOST, port: env.DB_PORT, database: schema, user: env.DB_USER, password: env.DB_PASSWORD, timezone: 'Z' })
const [[identity]] = await connection.query('SELECT DATABASE() db,@@port port,@@bind_address bind,@@datadir dataDir,CURRENT_USER() account')
if (identity.db !== schema || Number(identity.port) !== 43324 || identity.bind !== '127.0.0.1' ||
    String(identity.dataDir).replaceAll('\\','/').toLowerCase() !== expectedDir.replaceAll('\\','/').toLowerCase() ||
    identity.account !== `${env.DB_USER}@127.0.0.1`) {
  await connection.end()
  throw new Error('Migration workflow database identity mismatch.')
}

const suffix = probeId
const phone = '+91' + BigInt('0x'+suffix).toString().padStart(10,'0').slice(-10)
const bookingNote = `migration010-${suffix}`
const bannerHeading = `Isolated banner ${suffix}`
const app = createApp(undefined, undefined, createMemorySessions())
const check = async (call, status, name) => {
  const response = await call
  if (response.status !== status) throw new Error(`${name} returned HTTP ${response.status}; expected ${status}.`)
  return response.body?.data
}

try {
  if (mode === 'run') {
    const [[ownerRole]] = await connection.query("SELECT id FROM roles WHERE code='owner' LIMIT 1")
    if (!ownerRole) throw new Error('Supported owner role is missing on the restored schema.')
    const ownerUsername = `iso_owner_${suffix}`
    const ownerPassword = randomUUID() + randomUUID()
    const [created] = await connection.execute('INSERT INTO users(username,email,display_name,password_hash,role_id,status) VALUES(?,?,?,?,?,\'active\')',
      [ownerUsername, `${ownerUsername}@integration.invalid`, `Isolated Owner ${suffix}`, await bcrypt.hash(ownerPassword, 12), ownerRole.id])
    const login = await check(request(app).post('/api/auth/login').send({username:ownerUsername,password:ownerPassword}),200,'isolated owner login')
    const token = login.token
    const auth = { Authorization: `Bearer ${token}` }
    await check(request(app).get('/api/admin/dashboard'),401,'unauthenticated dashboard')
    const initialDashboard = await check(request(app).get('/api/admin/dashboard').set(auth),200,'initial owner dashboard')
    if (initialDashboard.bookings?.configured !== true || Number(initialDashboard.bookings.pending) !== 0 ||
        initialDashboard.loyalty?.configured !== true || Number(initialDashboard.loyalty.members) !== 0) throw new Error('Initial owner dashboard did not show truthful empty feature counts.')

    const slot = new Date(Date.now()+3*60*60*1000)
    slot.setUTCSeconds(0,0)
    const range = {from:new Date(slot.getTime()-60*60*1000).toISOString(),to:new Date(slot.getTime()+2*60*60*1000).toISOString()}
    const bookingInput = {requestKey:randomUUID(),name:`Isolation ${suffix}`,phone,email:'',serviceType:'Colour consultation',scheduledAt:slot.toISOString(),durationMinutes:60,note:bookingNote}
    const booking = await check(request(app).post('/api/bookings').send(bookingInput),201,'booking creation')
    const duplicate = await check(request(app).post('/api/bookings').send(bookingInput),200,'duplicate booking')
    if (!duplicate.duplicate || duplicate.id !== booking.id) throw new Error('Duplicate booking was not idempotent.')
    await check(request(app).post('/api/bookings').send({...bookingInput,requestKey:randomUUID(),name:`Conflict ${suffix}`}),409,'booking conflict')
    const availability = await check(request(app).get('/api/bookings/availability').query(range),200,'booking availability')
    if (!availability.some(row=>new Date(row.scheduled_at).getTime()===slot.getTime())) throw new Error('New booking was absent from availability.')
    const calendar = await check(request(app).get('/api/admin/bookings/calendar').query(range).set(auth),200,'admin booking calendar')
    if (!calendar.some(row=>row.id===booking.id)) throw new Error('Owner calendar did not include the stored booking.')
    let [[bookingRow]] = await connection.execute('SELECT updated_at FROM bookings WHERE id=?',[booking.id])
    const confirmed = await check(request(app).post(`/api/admin/bookings/${booking.id}/update`).set(auth).send({status:'confirmed',expectedUpdatedAt:new Date(bookingRow.updated_at).toISOString()}),200,'booking confirmation')
    if (confirmed.status!=='confirmed') throw new Error('Booking confirmation was not persisted.')
    const confirmedDashboard = await check(request(app).get('/api/admin/dashboard').set(auth),200,'confirmed booking dashboard')
    if (Number(confirmedDashboard.bookings.confirmed)!==1) throw new Error('Owner dashboard did not report the confirmed booking.')
    ;[[bookingRow]] = await connection.execute('SELECT updated_at FROM bookings WHERE id=?',[booking.id])
    const cancelled = await check(request(app).post(`/api/admin/bookings/${booking.id}/update`).set(auth).send({status:'cancelled',expectedUpdatedAt:new Date(bookingRow.updated_at).toISOString()}),200,'booking cancellation')
    if (cancelled.status!=='cancelled') throw new Error('Booking cancellation was not persisted.')
    const history = await check(request(app).get(`/api/admin/bookings/${booking.id}/history`).set(auth),200,'booking history')
    if (history.length < 3) throw new Error('Booking event history is incomplete.')

    const member = await check(request(app).post('/api/loyalty/members').send({name:`Isolated member ${suffix}`,phone,email:`member-${suffix}@integration.invalid`}),201,'loyalty registration')
    const [[memberRow]] = await connection.execute('SELECT id,points_balance FROM loyalty_members WHERE phone=?',[phone])
    if (!memberRow || Number(memberRow.points_balance)!==0 || member.pointsBalance!==0) throw new Error('New member did not persist with a zero balance.')
    const reward = await check(request(app).post('/api/admin/rewards').set(auth).send({name:`Isolated reward ${suffix}`,description:'Disposable migration verification.',pointsCost:50,status:'active'}),201,'reward creation')
    const pointsKey = randomUUID()
    const pointsInput = {memberId:Number(memberRow.id),pointsDelta:120,requestKey:pointsKey,reason:'Isolated Migration 010 persistence verification.'}
    const points = await check(request(app).post('/api/admin/loyalty/points/adjust').set(auth).send(pointsInput),200,'points adjustment')
    const duplicatePoints = await check(request(app).post('/api/admin/loyalty/points/adjust').set(auth).send(pointsInput),200,'duplicate points adjustment')
    if (points.balance!=='120'||!duplicatePoints.duplicate) throw new Error('Points adjustment or duplicate prevention failed.')
    const redemption = await check(request(app).post('/api/admin/loyalty/redemptions').set(auth).send({memberId:Number(memberRow.id),rewardId:Number(reward.id),requestKey:randomUUID()}),201,'reward redemption')
    const fulfilled = await check(request(app).post(`/api/admin/loyalty/redemptions/${redemption.id}/update`).set(auth).send({status:'fulfilled'}),200,'redemption fulfillment')
    if (fulfilled.status!=='fulfilled') throw new Error('Redemption fulfillment failed.')
    const transactions = await check(request(app).get('/api/admin/loyalty_transactions?page=1&pageSize=100').set(auth),200,'loyalty transaction history')
    const [[memberAfter]] = await connection.execute('SELECT points_balance FROM loyalty_members WHERE id=?',[memberRow.id])
    const [[transactionCount]] = await connection.execute('SELECT COUNT(*) total FROM loyalty_transactions WHERE member_id=?',[memberRow.id])
    if (Number(memberAfter.points_balance)!==70||Number(transactionCount.total)!==2||!transactions) throw new Error('Loyalty balance or transaction history did not persist.')
    const loyaltyDashboard = await check(request(app).get('/api/admin/dashboard').set(auth),200,'loyalty dashboard')
    if (Number(loyaltyDashboard.loyalty.members)!==1) throw new Error('Owner dashboard did not report the isolated loyalty member.')

    const startsAt = new Date(Date.now()-60_000).toISOString()
    const endsAt = new Date(Date.now()+60*60_000).toISOString()
    const filename=randomUUID()
    const [asset]=await connection.execute(`INSERT INTO media_assets(filename,media_type,storage_path,original_name,mime_type,size_bytes,sha256,alt_text,uploaded_by)
      VALUES(?,'homepage-banner',?,?,?,?,?,?,?)`,[filename,`isolated/${filename}.webp`,`isolated-${suffix}.webp`,'image/webp',64,'0'.repeat(64),`Isolated banner ${suffix}`,created.insertId])
    const banner = await check(request(app).post('/api/admin/banners').set(auth).send({heading:bannerHeading,description:'Disposable test banner.',ctaLabel:'Explore',ctaPath:'/products',mediaAssetId:Number(asset.insertId),isEnabled:false,sortOrder:60000,startsAt,endsAt}),201,'banner creation')
    await check(request(app).post('/api/admin/banners').set(auth).send({heading:'Invalid',ctaPath:'javascript:alert(1)'}),400,'invalid banner input')
    let [[bannerRow]] = await connection.execute('SELECT updated_at FROM homepage_banners WHERE id=?',[banner.id])
    await check(request(app).post(`/api/admin/banners/${banner.id}/update`).set(auth).send({isEnabled:true,expectedUpdatedAt:new Date(bannerRow.updated_at).toISOString()}),200,'banner publish')
    ;[[bannerRow]] = await connection.execute('SELECT is_enabled,updated_at FROM homepage_banners WHERE id=?',[banner.id])
    if (!bannerRow.is_enabled) throw new Error('Banner publish did not persist.')
    const publicBanners = await check(request(app).get('/api/homepage/banners'),200,'public banner feed')
    if (!publicBanners.items.some(row=>String(row.id)===String(banner.id))) throw new Error('Published scheduled banner is missing from public feed.')
    ;[[bannerRow]] = await connection.execute('SELECT updated_at FROM homepage_banners WHERE id=?',[banner.id])
    const expiredStart = new Date(Date.now()-180_000).toISOString()
    const expiredEnd = new Date(Date.now()-120_000).toISOString()
    await check(request(app).post(`/api/admin/banners/${banner.id}/update`).set(auth).send({startsAt:expiredStart,endsAt:expiredEnd,expectedUpdatedAt:new Date(bannerRow.updated_at).toISOString()}),200,'banner expiry update')
    const expiredFeed = await check(request(app).get('/api/homepage/banners'),200,'expired banner feed')
    if (expiredFeed.items.some(row=>String(row.id)===String(banner.id))) throw new Error('Expired banner was exposed publicly.')
    ;[[bannerRow]] = await connection.execute('SELECT updated_at FROM homepage_banners WHERE id=?',[banner.id])
    await check(request(app).post(`/api/admin/banners/${banner.id}/update`).set(auth).send({isEnabled:false,expectedUpdatedAt:new Date(bannerRow.updated_at).toISOString()}),200,'banner unpublish')
    ;[[bannerRow]] = await connection.execute('SELECT is_enabled FROM homepage_banners WHERE id=?',[banner.id])
    if (bannerRow.is_enabled) throw new Error('Banner unpublish did not persist.')
    const recentDashboard = await check(request(app).get('/api/admin/dashboard').set(auth),200,'recent activity dashboard')
    if (!Array.isArray(recentDashboard.recentActivities)||!recentDashboard.recentActivities.length) throw new Error('Dashboard recent activity is empty after verified owner actions.')
    console.log(JSON.stringify({result:'passed',scope:'disposable restored schema only',booking:{created:true,availability:true,duplicatePrevented:true,conflictRejected:true,confirmed:true,cancelled:true,history:true},loyalty:{registered:true,pointsAccumulated:true,duplicatePrevented:true,redeemed:true,transactionHistory:true,balancePersisted:true},banner:{created:true,published:true,expiredHidden:true,unpublished:true,invalidRejected:true},dashboard:{emptyState:true,bookingSummary:true,loyaltySummary:true,recentActivity:true},unauthorizedDashboardRejected:true,testOwnerPersisted:true}))
  } else {
    const [[booking]] = await connection.execute('SELECT status FROM bookings WHERE customer_note=?',[bookingNote])
    const [[member]] = await connection.execute('SELECT points_balance FROM loyalty_members WHERE phone=?',[phone])
    const [[banner]] = await connection.execute('SELECT is_enabled,ends_at FROM homepage_banners WHERE heading=?',[bannerHeading])
    const [[history]] = await connection.execute('SELECT COUNT(*) total FROM booking_events e JOIN bookings b ON b.id=e.booking_id WHERE b.customer_note=?',[bookingNote])
    const [[transactions]] = await connection.execute('SELECT COUNT(*) total FROM loyalty_transactions t JOIN loyalty_members m ON m.id=t.member_id WHERE m.phone=?',[phone])
    if (booking?.status!=='cancelled'||Number(member?.points_balance)!==70||Boolean(banner?.is_enabled)||new Date(banner.ends_at).getTime()>Date.now()||Number(history.total)<3||Number(transactions.total)!==2) throw new Error('Database restart did not preserve isolated feature records.')
    console.log(JSON.stringify({result:'passed',scope:'disposable restored schema after complete MariaDB restart',bookingStatus:booking.status,bookingEvents:Number(history.total),loyaltyBalance:Number(member.points_balance),loyaltyTransactions:Number(transactions.total),bannerUnpublished:true,bannerExpired:true}))
  }
} catch (error) {
  const reason=String(error.message||'workflow failure').replace(/[^a-z0-9 ,._:/-]/gi,' ').slice(0,180)
  console.error(JSON.stringify({result:'failed',code:error.code,errno:error.errno,reason}))
  process.exitCode=1
} finally {
  await connection.end()
  await closeDatabase()
}
