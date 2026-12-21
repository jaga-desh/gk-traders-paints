const IST_OFFSET = '+05:30'
const IST_ZONE = 'Asia/Kolkata'

export function databaseTimestampToIso(value) {
  if (value instanceof Date) return Number.isNaN(value.valueOf()) ? '' : value.toISOString()
  if (typeof value !== 'string' || !value.trim()) return ''
  const input = value.trim()
  const timestamp = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/.test(input)
    ? input.replace(' ', 'T') + 'Z'
    : input
  const date = new Date(timestamp)
  return Number.isNaN(date.valueOf()) ? '' : date.toISOString()
}

export function databaseTimestampToIstInput(value) {
  const iso = databaseTimestampToIso(value)
  if (!iso) return ''
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_ZONE,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(iso)).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export function istInputToIso(value) {
  if (typeof value !== 'string') return ''
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value)
  if (!match) return ''
  const [, date, hour, minute, second = '00', millisecond = '000'] = match
  const [year, month, day] = date.split('-').map(Number)
  const calendar = new Date(Date.UTC(year, month - 1, day))
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day ||
      Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return ''
  const timestamp = new Date(`${date}T${hour}:${minute}:${second}.${millisecond.padEnd(3, '0')}${IST_OFFSET}`)
  return Number.isNaN(timestamp.valueOf()) ? '' : timestamp.toISOString()
}

export function formatDatabaseTimestampInIst(value, options = {}) {
  const iso = databaseTimestampToIso(value)
  return iso ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: IST_ZONE, ...options }).format(new Date(iso)) : ''
}
