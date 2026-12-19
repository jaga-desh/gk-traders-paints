import { describe, expect, it } from 'vitest'
import { discountText, offerDate, offerStatus, publicOfferUrl, readOfferFavourites, remainingParts } from './offerUtils.js'

const offer = { startsAt: '2026-12-17T00:00:00Z', endsAt: '2026-12-18T00:00:00Z' }
describe('offer display rules', () => {
  it('uses exact start and expiry boundaries', () => {
    expect(offerStatus(offer, Date.parse('2026-12-16T23:59:59Z'))).toBe('upcoming')
    expect(offerStatus(offer, Date.parse(offer.startsAt))).toBe('active')
    expect(offerStatus(offer, Date.parse(offer.endsAt))).toBe('expired')
    expect(remainingParts(offer.endsAt, Date.parse(offer.endsAt))).toEqual([0, 0, 0, 0])
  })
  it('formats store dates in India time', () => {
    expect(offerDate('2026-12-17T00:00:00Z')).toContain('5:30')
    expect(offerDate('2026-12-17T00:00:00Z')).toContain('IST')
  })
  it('keeps percentage and fixed discount units separate', () => {
    expect(discountText({ discountType: 'percentage', discountValue: '12' })).toBe('12% off')
    expect(discountText({ discountType: 'fixed', discountValue: '250' })).toContain('250')
    expect(discountText({ discountType: 'none', discountValue: null })).toBeNull()
  })
  it('never shares localhost or unsafe configured URLs', () => {
    expect(publicOfferUrl('fixture-offer', 'http://localhost:5173')).toBeNull()
    expect(publicOfferUrl('fixture-offer', 'https://example.invalid')).toBe('https://example.invalid/offers/fixture-offer')
    expect(publicOfferUrl('fixture-offer', 'https://user@example.invalid')).toBeNull()
  })
  it('recovers from corrupt or unexpected saved data', () => {
    expect(readOfferFavourites({ getItem: () => '{bad' })).toEqual([])
    expect(readOfferFavourites({ getItem: () => '["fixture-one","fixture-one","BAD","fixture-two"]' })).toEqual(['fixture-one','fixture-two'])
  })
})
