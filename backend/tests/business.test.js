import { describe, it, expect } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { publicBusiness } from '../src/services/business.js'

describe('public store details', () => {
  it('filters all private keys and unsupported contact values', () => {
    expect(publicBusiness({ phone: 'unknown', instagram: 'javascript:void(0)', private: true,
      youtube: 'https://youtube.com.attacker.invalid/channel' }, { JWT_SECRET: 'private' })).toEqual({})
  })
  it('prefers configured public fields and validates HTTPS links', () => {
    expect(publicBusiness({ location: 'Test location', facebook: 'https://www.facebook.com/example' },
      { BUSINESS_LOCATION: 'Fallback', BUSINESS_HOURS: 'Test hours' })).toEqual({
      facebook: 'https://www.facebook.com/example', location: 'Test location', hours: 'Test hours'
    })
  })
  it('publishes only an approved HTTPS website origin for offer sharing', () => {
    expect(publicBusiness({}, { PUBLIC_SITE_URL: 'https://store.example/offers' }).siteUrl).toBe('https://store.example')
    expect(publicBusiness({}, { PUBLIC_SITE_URL: 'http://localhost:5173' })).toEqual({})
    expect(publicBusiness({}, { PUBLIC_SITE_URL: 'https://user@store.example' })).toEqual({})
  })
  it('publishes the confirmed business identity and telephone fields without inventing WhatsApp or email', () => {
    expect(publicBusiness({}, {
      BUSINESS_NAME: 'G.K. Traders Paints', BUSINESS_TAGLINE: 'Colouring your world with trust',
      BUSINESS_BRAND_STATEMENT: 'Your Trust. Our Pride.', BUSINESS_PHONE: '7010499526',
      BUSINESS_SECONDARY_PHONE: '9123501787', BUSINESS_LOCATION: '15/5C, Rajiv Gandhi Nagar',
      BUSINESS_ADDRESS_LINE: '15/5C, Rajiv Gandhi Nagar', BUSINESS_LOCALITY: 'Sivakasi Main Road',
      BUSINESS_CITY: 'Srivilliputhur', BUSINESS_DISTRICT: 'Virudhunagar', BUSINESS_STATE: 'Tamil Nadu',
      BUSINESS_POSTAL_CODE: '626125', BUSINESS_COUNTRY: 'India'
    })).toMatchObject({ name: 'G.K. Traders Paints', tagline: 'Colouring your world with trust',
      brandStatement: 'Your Trust. Our Pride.', phone: '7010499526', secondaryPhone: '9123501787',
      addressLine: '15/5C, Rajiv Gandhi Nagar', locality: 'Sivakasi Main Road', city: 'Srivilliputhur',
      district: 'Virudhunagar', state: 'Tamil Nadu', postalCode: '626125', country: 'India' })
    expect(publicBusiness({}, { BUSINESS_PHONE: '7010499526' })).not.toHaveProperty('whatsapp')
    expect(publicBusiness({}, { BUSINESS_PHONE: '7010499526' })).not.toHaveProperty('email')
  })
  it('reports an available database without leaking private settings', async () => {
    const api = createApp({ ready: async () => {}, settings: async () => ({ internal: 'private' }) })
    const result = await request(api).get('/api/settings').expect(200)
    expect(result.body.data.directory).toBe('database')
    expect(result.body.data.business).not.toHaveProperty('internal')
  })
  it('keeps public reference navigation available during database outages', async () => {
    const api = createApp({ ready: async () => { throw new Error('offline') } })
    const response = await request(api).get('/api/settings').expect(200)
    expect(response.body.data.directory).toBe('reference')
  })
})
