const origin = import.meta.env.VITE_API_ORIGIN || ''
if (origin && (!origin.startsWith('https://') || new URL(origin).origin !== origin)) {
  throw new Error('Invalid public API origin.')
}

export const apiUrl = path => origin + '/api' + path

export async function request(path, { token, data, signal, query, method } = {}) {
  const suffix = query ? '?' + new URLSearchParams(query).toString() : ''
  const response = await fetch(apiUrl(path) + suffix, {
    method: method || (data ? 'POST' : 'GET'),
    headers: {
      ...(data && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token })
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000)
  })
  const payload = JSON.parse(await response.text(), (key, value) =>
    ['image','url','logo','cover_image','coverImage'].includes(key) && typeof value === 'string' && /^\/api\/(media|documents)\//.test(value)
      ? origin + value : value)
  if (!response.ok || !payload.ok) {
    const error = new Error(payload.error?.message || 'Request failed.')
    error.status = response.status
    error.code = payload.error?.code
    throw error
  }
  return payload.data
}
