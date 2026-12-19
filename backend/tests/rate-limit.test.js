import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'

const live = { ok: true, data: { status: 'alive' } }
const fixture = () => ({ categories: vi.fn(async () => []), ready: vi.fn(async () => {}) })

describe('independent bounded liveness rate limit', () => {
  it('keeps real GET and HEAD liveness available after the general API quota is exhausted', async () => {
    const store = fixture()
    const api = request(createApp(store))
    await api.get('/api/health').expect(200).expect(live)
    for (let index = 0; index < 120; index++) await api.get('/api/categories').expect(200)
    const blocked = await api.get('/api/categories').expect(429)
    expect(blocked.body.error.code).toBe('RATE_LIMIT')
    expect(store.categories).toHaveBeenCalledTimes(120)
    await api.get('/api/health?probe=1').expect(200).expect(live)
    await api.head('/api/health').expect(200)
    await api.get('/api/health/ready').expect(429)
    await api.post('/api/health').expect(429)
    expect(store.ready).not.toHaveBeenCalled()
  })

  it('limits excessive liveness requests without consuming the general API quota', async () => {
    const api = request(createApp(fixture()))
    for (let index = 0; index < 120; index++) await api.get('/api/health').expect(200).expect(live)
    const blocked = await api.get('/api/health').expect(429)
    expect(blocked.body.error.code).toBe('RATE_LIMIT')
    await api.get('/api/categories').expect(200)
    await api.get('/api/health/ready').expect(200)
  })

  it('retains the stricter login quota independently of liveness', async () => {
    const api = request(createApp(fixture()))
    for (let index = 0; index < 6; index++) await api.post('/api/auth/login').send({}).expect(400)
    const blocked = await api.post('/api/auth/login').send({}).expect(429)
    expect(blocked.body.error.code).toBe('RATE_LIMIT')
    await api.get('/api/health').expect(200).expect(live)
  })
})
