import { describe, expect, it } from 'vitest'
import { mapsUrl, normalizePhone, openNow, whatsappUrl } from './businessContact'

describe('public contact actions', () => {
  it('normalizes phone numbers and encodes a reviewed WhatsApp message', () => {
    expect(normalizePhone('+91 (98765) 43210')).toBe('919876543210')
    expect(whatsappUrl('+91 98765 43210', 'Paint & primer?')).toBe('https://wa.me/919876543210?text=Paint%20%26%20primer%3F')
    expect(whatsappUrl('invalid')).toBe('')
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
