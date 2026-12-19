export const offerTypes = {
  general: 'Paint offer',
  'product-discount': 'Product discount', 'percentage-discount': 'Percentage discount',
  'fixed-discount': 'Fixed amount discount', combo: 'Combo offer', bulk: 'Bulk purchase offer',
  seasonal: 'Seasonal offer', festival: 'Festival offer', brand: 'Brand offer',
  category: 'Category offer', coupon: 'Coupon offer', 'free-accessory': 'Free accessory offer',
  loyalty: 'Loyalty member offer'
}

export function offerStatus(offer, now = Date.now()) {
  if (!offer?.endsAt || new Date(offer.endsAt).getTime() <= now) return 'expired'
  return new Date(offer.startsAt).getTime() > now ? 'upcoming' : 'active'
}

export function offerDate(value) {
  if (!value || !Number.isFinite(new Date(value).getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(value)) + ' IST'
}

export function discountText(offer) {
  const value = Number(offer.discountValue)
  if (!Number.isFinite(value) || value <= 0) return null
  if (offer.discountType === 'percentage' && value <= 100) return `${value}% off`
  if (offer.discountType === 'fixed') return `₹${new Intl.NumberFormat('en-IN').format(value)} off`
  return null
}

export function remainingParts(end, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((new Date(end).getTime() - now) / 1000))
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60]
}

export function publicOfferUrl(slug, configured) {
  try {
    const url = new URL(configured)
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      ['localhost','127.0.0.1','::1'].includes(url.hostname)) return null
    return new URL('/offers/' + encodeURIComponent(slug), url).href
  } catch { return null }
}

export const favouritesKey = 'gk-offer-favourites-v1'
export function readOfferFavourites(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(favouritesKey) || '[]')
    return Array.isArray(parsed) ? [...new Set(parsed.filter(value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)))].slice(0, 100) : []
  } catch { return [] }
}
