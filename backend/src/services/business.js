import { defaultWhatsAppEnabled, defaultWhatsAppGeneralMessage, defaultWhatsAppNumber, defaultWhatsAppProductMessage } from '../../../shared/whatsapp.js'

const publicFields = {
  name: 'BUSINESS_NAME', tagline: 'BUSINESS_TAGLINE', brandStatement: 'BUSINESS_BRAND_STATEMENT',
  phone: 'BUSINESS_PHONE', secondaryPhone: 'BUSINESS_SECONDARY_PHONE',
  whatsapp: 'BUSINESS_WHATSAPP', whatsappEnabled: 'BUSINESS_WHATSAPP_ENABLED',
  whatsappGeneralMessage: 'BUSINESS_WHATSAPP_GENERAL_MESSAGE',
  whatsappProductMessage: 'BUSINESS_WHATSAPP_PRODUCT_MESSAGE',
  email: 'BUSINESS_EMAIL', hours: 'BUSINESS_HOURS',
  openingHours: 'BUSINESS_OPENING_HOURS_JSON', timezone: 'BUSINESS_TIMEZONE',
  specialHours: 'BUSINESS_SPECIAL_HOURS_JSON',
  location: 'BUSINESS_LOCATION', addressLine: 'BUSINESS_ADDRESS_LINE', locality: 'BUSINESS_LOCALITY',
  city: 'BUSINESS_CITY', district: 'BUSINESS_DISTRICT', state: 'BUSINESS_STATE',
  postalCode: 'BUSINESS_POSTAL_CODE', country: 'BUSINESS_COUNTRY',
  mapsUrl: 'GOOGLE_MAPS_PLACE_URL', mapsEmbedUrl: 'GOOGLE_MAPS_EMBED_URL',
  latitude: 'BUSINESS_LATITUDE', longitude: 'BUSINESS_LONGITUDE',
  instagram: 'BUSINESS_INSTAGRAM', facebook: 'BUSINESS_FACEBOOK', youtube: 'BUSINESS_YOUTUBE',
  siteUrl: 'PUBLIC_SITE_URL',
  calculatorWastagePercent: 'CALCULATOR_WASTAGE_PERCENT', calculatorLabourRate: 'CALCULATOR_LABOUR_RATE',
  calculatorTaxPercent: 'CALCULATOR_TAX_PERCENT', calculatorDisclaimer: 'CALCULATOR_ESTIMATE_DISCLAIMER'
}
export const publicKeys = Object.keys(publicFields)

export function normalizePhone(raw) {
  if (typeof raw !== 'string' || !/^\+?[\d ()-]{7,25}$/.test(raw.trim())) return ''
  const digits = raw.replace(/\D/g, '')
  return /^[1-9]\d{6,14}$/.test(digits) ? digits : ''
}

export function safeMapUrl(raw, embed = false) {
  if (typeof raw !== 'string' || raw.length > 2000) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return ''
    const host = url.hostname.toLowerCase()
    if (embed) return ['www.google.com', 'google.com'].includes(host) &&
      url.pathname === '/maps/embed' && url.searchParams.has('pb') &&
      [...url.searchParams.keys()].every(key => key === 'pb') ? url.href : ''
    return (host === 'maps.app.goo.gl' && /^\/[A-Za-z0-9_-]{5,100}$/.test(url.pathname) && !url.search) ||
      (['www.google.com', 'google.com', 'maps.google.com'].includes(host) &&
        (/^\/maps\/(place|dir)\//.test(url.pathname) || url.pathname === '/maps')) ? url.href : ''
  } catch { return '' }
}

const weekdays = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday']
const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
export function normalizeHours(raw) {
  let input = raw
  if (typeof raw === 'string') { try { input = JSON.parse(raw) } catch { return } }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  const result = {}
  for (const day of weekdays) {
    const entry = input[day]
    if (entry === 'closed') { result[day] = { closed: true }; continue }
    if (!entry || typeof entry !== 'object' || !validTime(entry.open) || !validTime(entry.close) || entry.open >= entry.close) return
    const periods = Array.isArray(entry.breaks) ? entry.breaks.filter(item => validTime(item.start) && validTime(item.end) && item.start < item.end && item.start >= entry.open && item.end <= entry.close).slice(0,3) : []
    result[day] = { open: entry.open, close: entry.close, ...(periods.length && { breaks: periods.map(({ start,end }) => ({ start,end })) }) }
  }
  return Object.keys(result).length === 7 ? result : undefined
}

export function normalizeSpecialHours(raw) {
  let input = raw
  if (typeof raw === 'string') { try { input = JSON.parse(raw) } catch { return } }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  const result = {}
  for (const [date, entry] of Object.entries(input)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Object.keys(result).length >= 40) return
    if (entry === 'closed') result[date] = { closed:true }
    else if (entry && validTime(entry.open) && validTime(entry.close) && entry.open < entry.close) result[date] = { open:entry.open, close:entry.close }
    else return
  }
  return result
}

function validate(key, raw) {
  if (key === 'calculatorDisclaimer') return typeof raw === 'string' && raw.trim().length > 0 && raw.length <= 1200 ? raw.trim() : undefined
  if (['calculatorWastagePercent','calculatorLabourRate','calculatorTaxPercent'].includes(key)) {
    const value = String(raw).trim()
    if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(value)) return
    const number = Number(value)
    if (!Number.isFinite(number) || number < 0 || (key !== 'calculatorLabourRate' && number > 100)) return
    return value
  }
  if (key === 'whatsappEnabled') {
    if (raw === true || raw === 1 || raw === 'true' || raw === '1') return true
    if (raw === false || raw === 0 || raw === 'false' || raw === '0') return false
    return
  }
  if (key === 'whatsappGeneralMessage' || key === 'whatsappProductMessage') {
    return typeof raw === 'string' && raw.trim().length > 0 && raw.length <= 500 ? raw.trim() : undefined
  }
  if (key === 'openingHours') return normalizeHours(raw)
  if (key === 'specialHours') return normalizeSpecialHours(raw)
  if (typeof raw !== 'string') return
  const value = raw.trim()
  if (!value) return
  if (key === 'phone' || key === 'secondaryPhone' || key === 'whatsapp') {
    const digits = normalizePhone(value)
    return digits ? key === 'whatsapp' ? digits : value : undefined
  }
  if (key === 'email') return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : undefined
  if (key === 'mapsUrl') return safeMapUrl(value) || undefined
  if (key === 'mapsEmbedUrl') return safeMapUrl(value, true) || undefined
  if (key === 'latitude' || key === 'longitude') {
    const number = Number(value)
    return Number.isFinite(number) && Math.abs(number) <= (key === 'latitude' ? 90 : 180) ? number : undefined
  }
  if (key === 'timezone') {
    if (value.length > 80) return
    try { new Intl.DateTimeFormat('en-US',{ timeZone:value }); return value } catch { return }
  }
  if (key === 'postalCode') return /^[A-Za-z0-9 -]{3,12}$/.test(value) ? value : undefined
  if (['hours','location','name','tagline','brandStatement','addressLine','locality','city','district','state','country'].includes(key)) return value.length <= 240 ? value : undefined
  if (value.length > 500) return
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return
    if (key === 'siteUrl') return !['localhost','127.0.0.1','::1'].includes(url.hostname) ? url.origin : undefined
    const domain = key + '.com'
    return [domain,'www.' + domain].includes(url.hostname) && url.pathname.length > 1 ? url.href : undefined
  } catch { return }
}

export function validateBusinessSettings(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  const allowed=new Set(publicKeys)
  if (Object.keys(input).some(key=>!allowed.has(key))) return
  const result={}
  for (const [key,value] of Object.entries(input)) {
    if (key === 'whatsapp' && (value === null || value === '')) return
    if (value===null || value==='') { result[key]=null; continue }
    const normalized=validate(key,value)
    if (normalized===undefined) return
    result[key]=normalized
  }
  if ((result.latitude===null)!==(result.longitude===null) ||
      (result.latitude!==undefined)!==(result.longitude!==undefined)) {
    if (result.latitude===null || result.longitude===null || result.latitude===undefined || result.longitude===undefined) return
  }
  return result
}

// Only named, validated public fields can leave the server.
export function publicBusiness(settings = {}, variables = process.env) {
  const data = {}
  for (const [key, envKey] of Object.entries(publicFields)) {
    const value = validate(key, settings[key]) ?? validate(key, variables[envKey])
    if (value !== undefined) data[key] = value
  }
  data.whatsapp = validate('whatsapp', settings.whatsapp) || normalizePhone(variables.BUSINESS_WHATSAPP) || defaultWhatsAppNumber
  data.whatsappEnabled = validate('whatsappEnabled', settings.whatsappEnabled) ?? (variables.BUSINESS_WHATSAPP_ENABLED === undefined ? defaultWhatsAppEnabled : variables.BUSINESS_WHATSAPP_ENABLED !== 'false')
  data.whatsappGeneralMessage = validate('whatsappGeneralMessage', settings.whatsappGeneralMessage) ||
    variables.BUSINESS_WHATSAPP_GENERAL_MESSAGE || defaultWhatsAppGeneralMessage
  data.whatsappProductMessage = validate('whatsappProductMessage', settings.whatsappProductMessage) ||
    variables.BUSINESS_WHATSAPP_PRODUCT_MESSAGE || defaultWhatsAppProductMessage
  if ((data.latitude === undefined) !== (data.longitude === undefined)) {
    delete data.latitude
    delete data.longitude
  }
  return data
}
