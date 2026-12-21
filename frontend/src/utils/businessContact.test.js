import { describe, expect, it } from 'vitest'
import { generalMessage, makeProductMessage, mapsUrl, normalizePhone, openNow, productMessage, whatsappUrl } from './businessContact'

describe('public contact actions', () => {
  it('normalizes phone numbers and encodes a reviewed WhatsApp message', () => {
    expect(normalizePhone('+91 (98765) 43210')).toBe('919876543210')
    expect(whatsappUrl('+91 98765 43210', 'Paint & primer?')).toBe('https://wa.me/919876543210?text=Paint%20%26%20primer%3F')
    expect(whatsappUrl('invalid')).toBe('')
  })
  it('uses the approved general text and builds product messages from actual product selections', () => {
    expect(generalMessage).toBe('Hello G.K. Traders Paints! I would like to know more about your paint products and services.')
    expect(productMessage({ name:'Interior Emulsion', brand:'Berger Paints', size:'4 L', colour:'Ivory' }))
      .toBe('Hello G.K. Traders Paints! I am interested in Interior Emulsion, Berger Paints, 4 L and Ivory. Please provide pricing and availability.')
    const actual = makeProductMessage({ name:'Interior Emulsion', brand:{ name:'Berger Paints' } }, { size:'4 L', colour:'Ivory' })
    expect(decodeURIComponent(whatsappUrl('+91 7010499526', actual))).toContain(actual)
    expect(makeProductMessage({ name:'Primer' })).toContain('[Selected Size] and [Selected Colour]')
  })
  it('rejects missing, malformed and unsafe WhatsApp phone values', () => {
    for (const value of ['', null, undefined, 'not-a-number', '0000000', 'https://wa.me/917010499526']) {
      expect(whatsappUrl(value)).toBe('')
    }
  })
  it('allows only supported Google Maps place and embed URLs', () => {
    expect(mapsUrl('https://www.google.com/maps/place/Fixture')).toMatch(/Fixture/)
    expect(mapsUrl('https://www.google.com/maps/embed?pb=fixture', true)).toMatch(/maps\/embed/)
    expect(mapsUrl('https://malicious.example/maps/embed?pb=fixture', true)).toBe('')
    expect(mapsUrl('javascript:alert(1)')).toBe('')
  })
  it('calculates opening status in the configured store timezone', () => {
    const hours = Object.fromEntries(['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].map(day => [day,{open:'09:00',close:'18:00'}]))
    expect(openNow(hours, new Date('2026-12-17T06:00:00Z'))).toBe(true)
    expect(openNow(hours, new Date('2026-12-17T16:00:00Z'))).toBe(false)
    expect(openNow({ monday:{open:'09:00',close:'18:00'} })).toBeNull()
  })
})
