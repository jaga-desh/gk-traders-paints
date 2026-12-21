import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { dbPoolOptions } from '../src/config/database.js'
import { createNetlifyApp } from '../../netlify/server/app.mjs'

describe('Netlify Server hosting adapter', () => {
  it('closes idle database connections before Netlify’s 60-second outbound idle cutoff', () => {
    const options = dbPoolOptions()
    expect(options.idleTimeout).toBe(45000)
    expect(options.maxIdle).toBeLessThan(options.connectionLimit)
  })

  it('serves API liveness and SPA routes without masking API 404s', async () => {
    const app = createNetlifyApp()
    const health = await request(app).get('/api/health')
    expect(health.status).toBe(200)

    const clientRoute = await request(app).get('/products/example')
    expect(clientRoute.status).toBe(200)
    expect(clientRoute.text).toContain('<div id="root">')

    const missingApi = await request(app).get('/api/not-a-route')
    expect(missingApi.status).toBe(404)
  })
})
