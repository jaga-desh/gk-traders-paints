export function utcEpoch(value) {
  if (value instanceof Date) return value.valueOf()
  if (typeof value !== 'string' || !value.trim()) return Number.NaN
  const input = value.trim()
  const timestamp = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/.test(input)
    ? input.replace(' ', 'T') + 'Z'
    : input
  const parsed = new Date(timestamp).valueOf()
  return Number.isNaN(parsed) ? Number.NaN : parsed
}

export function utcIso(value) {
  const milliseconds = utcEpoch(value)
  return Number.isNaN(milliseconds) ? '' : new Date(milliseconds).toISOString()
}

export function sameUtcInstant(left, right) {
  const leftTime = utcEpoch(left)
  const rightTime = utcEpoch(right)
  return !Number.isNaN(leftTime) && leftTime === rightTime
}
