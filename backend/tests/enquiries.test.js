import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { enquirySchema } from '../src/validators/enquiry.js'
import { createStoredEnquiry } from '../src/models/enquiry-store.js'
import { publicBusiness, normalizeHours, normalizePhone, safeMapUrl } from '../src/services/business.js'
import { unavailable } from '../src/utils/http.js'

const valid = () => ({ requestKey:'cfcaa77a-e1b9-4cd9-a167-82a78ae34411', name:'அருண் Kumar', contactMethod:'phone',
  phone:'+91 98765 43210', type:'general', message:'Please help me choose paint for a room.' })

describe('Phase 11 enquiry validation and public settings', () => {
  it('accepts an Indian phone number and non-English customer name', () => {
    expect(enquirySchema.parse(valid()).name).toBe('அருண் Kumar')
  })
  it('requires the selected contact channel', () => {
    expect(enquirySchema.safeParse({ ...valid(), phone:undefined }).success).toBe(false)
    expect(enquirySchema.safeParse({ ...valid(), contactMethod:'email', phone:undefined }).success).toBe(false)
    expect(enquirySchema.safeParse({ ...valid(), contactMethod:'email', email:'a@example.com', phone:undefined }).success).toBe(true)
  })
  it('rejects invalid phones, emails, types and oversized messages', () => {
    for (const patch of [{ phone:'123' }, { contactMethod:'email', email:'not-email' }, { type:'appointment' }, { message:'a'.repeat(2001) }]) {
      expect(enquirySchema.safeParse({ ...valid(), ...patch }).success).toBe(false)
    }
  })
  it('rejects invalid contexts and unexpected fields', () => {
    for (const patch of [{ colour:{ hex:'#ABCDEZ' } }, { product:{ id:'invalid' } },
      { estimate:{ paintLitres:-2 } }, { offer:{ id:'0' } }, { project:{ budget:-1 } },
      { project:{ colourHex:'#NOTHEX' } }, { admin:true }, { website:'spam' }]) {
      expect(enquirySchema.safeParse({ ...valid(), ...patch }).success).toBe(false)
    }
  })
  it('normalizes WhatsApp and restricts map URLs', () => {
    expect(normalizePhone('+91 (98765) 43210')).toBe('919876543210')
    expect(normalizePhone('not a number')).toBe('')
    expect(safeMapUrl('https://www.google.com/maps/place/Verified+Fixture')).toMatch(/google.com/)
    expect(safeMapUrl('https://evil.example/maps/place/store')).toBe('')
    expect(safeMapUrl('https://www.google.com/maps/embed?pb=fixture', true)).toMatch(/maps\/embed/)
    expect(safeMapUrl('https://www.google.com/maps/place/Store', true)).toBe('')
  })
  it('requires complete hours before computing an open status', () => {
    expect(normalizeHours('{"monday":{"open":"09:00","close":"18:00"}}')).toBeUndefined()
    expect(normalizeHours(Object.fromEntries(['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].map(day => [day,{open:'09:00',close:'18:00'}])))).toHaveProperty('sunday.close','18:00')
  })
  it('filters secrets and returns only validated public business details', () => {
    expect(publicBusiness({ email:'store@example.com', mapsEmbedUrl:'https://evil.example/maps/embed?pb=x', private:'secret' }, {}))
      .toMatchObject({ email:'store@example.com', whatsapp:'917010499526', whatsappEnabled:true })
  })
})

describe('Phase 11 enquiry endpoint', () => {
  it('returns a reference only after fixture persistence and exposes no list endpoint', async () => {
    const createEnquiry = vi.fn(async () => ({ reference:'GK-FIXTURE', type:'general', duplicate:false }))
    const app = createApp({ createEnquiry })
    const result = await request(app).post('/api/enquiries').send(valid()).expect(201)
    expect(result.body.data).toEqual({ reference:'GK-FIXTURE', type:'general', duplicate:false })
    expect(createEnquiry).toHaveBeenCalledOnce()
    await request(app).get('/api/enquiries').expect(404)
  })
  it('rejects malformed input before any persistence call', async () => {
    const createEnquiry = vi.fn()
    const app = createApp({ createEnquiry })
    await request(app).post('/api/enquiries').send({ ...valid(), email:'bad' }).expect(400)
    expect(createEnquiry).not.toHaveBeenCalled()
  })
  it('returns a controlled outage response without customer details', async () => {
    const app = createApp({ createEnquiry: async () => { throw unavailable() } })
    const result = await request(app).post('/api/enquiries').send(valid()).expect(503)
    expect(JSON.stringify(result.body)).not.toContain('அருண்')
  })
  it('persists once with an isolated database fixture and returns only confirmation', async () => {
    const calls = []
    const fixture = { execute: vi.fn(async (sql, params) => {
      calls.push({ sql, params })
      return sql.startsWith('SELECT') ? [[],[]] : [{insertId:7},[]]
    }) }
    const response = await createStoredEnquiry(enquirySchema.parse(valid()), fixture)
    expect(response.reference).toMatch(/^GK-[A-F0-9]{16}$/)
    expect(response).not.toHaveProperty('name')
    expect(calls.filter(item => item.sql.startsWith('INSERT'))).toHaveLength(1)
    expect(calls.at(-1).params).toContain('அருண் Kumar')
  })
  it('returns the original reference for a repeated matching request key', async () => {
    const input = enquirySchema.parse(valid())
    let hash
    const fixture = { execute: vi.fn(async (sql, params) => {
      if (sql.startsWith('INSERT')) { hash = params[2]; return [{insertId:1},[]] }
      return hash ? [[{reference:'GK-FIRST',request_hash:hash,enquiry_type:'general'}],[]] : [[],[]]
    }) }
    await createStoredEnquiry(input, fixture)
    const repeated = await createStoredEnquiry(input, fixture)
    expect(repeated).toEqual({reference:'GK-FIRST',type:'general',duplicate:true})
    expect(fixture.execute.mock.calls.filter(([sql]) => sql.startsWith('INSERT'))).toHaveLength(1)
  })
})
