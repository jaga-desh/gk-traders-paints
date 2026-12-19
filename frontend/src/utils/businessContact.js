export const generalMessage = 'Hello G.K Traders Paints, I would like to enquire about your paint products.'

export function normalizePhone(value) {
  if (typeof value !== 'string' || !/^\+?[\d ()-]{7,25}$/.test(value.trim())) return ''
  const digits = value.replace(/\D/g, '')
  return /^[1-9]\d{6,14}$/.test(digits) ? digits : ''
}

export function whatsappUrl(number, message = generalMessage) {
  const digits = normalizePhone(number)
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : ''
}

export function mapsUrl(value, embed = false) {
  if (typeof value !== 'string' || value.length > 2000) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return ''
    if (embed) return ['www.google.com','google.com'].includes(url.hostname) && url.pathname === '/maps/embed' &&
      url.searchParams.has('pb') && [...url.searchParams.keys()].every(key => key === 'pb') ? url.href : ''
    return (url.hostname === 'maps.app.goo.gl' && /^\/[A-Za-z0-9_-]{5,100}$/.test(url.pathname) && !url.search) ||
      (['www.google.com','google.com','maps.google.com'].includes(url.hostname) &&
      (/^\/maps\/(place|dir)\//.test(url.pathname) || url.pathname === '/maps')) ? url.href : ''
  } catch { return '' }
}

export function openNow(hours, instant = new Date(), timezone = 'Asia/Kolkata', specialHours = {}) {
  if (!hours || typeof hours !== 'object' || Object.keys(hours).length !== 7) return null
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'long', year:'numeric', month:'2-digit', day:'2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instant)
    const get = type => parts.find(part => part.type === type)?.value
    const today = specialHours[`${get('year')}-${get('month')}-${get('day')}`] || hours[get('weekday').toLowerCase()]
    if (!today) return null
    if (today.closed) return false
    const current = `${get('hour')}:${get('minute')}`
    return current >= today.open && current < today.close && !(today.breaks || []).some(item => current >= item.start && current < item.end)
  } catch { return null }
}
