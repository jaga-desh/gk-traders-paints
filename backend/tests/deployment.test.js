import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { featureTables, legacyPre010Tables } from '../scripts/rehearse-migration-010.js'

const read = name => readFileSync(new URL('../../' + name, import.meta.url), 'utf8').replaceAll('\r\n', '\n')

describe('production configuration without remote connections', () => {
  beforeEach(() => {
    vi.resetModules()
    const config = {
      NODE_ENV: 'production', FRONTEND_URL: 'https://store.example.invalid',
      DB_HOST: 'fixture.tidbcloud.com', DB_PORT: '4000', DB_TLS: 'true',
      DB_NAME: 'gk_traders_paints', DB_USER: 'fixture.gk_app',
      DB_PASSWORD: randomBytes(32).toString('hex'), JWT_SECRET: randomBytes(48).toString('hex')
    }
    for (const [name, value] of Object.entries(config)) vi.stubEnv(name, value)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('configures certificate and identity verification for TiDB', async () => {
    const { dbOptions } = await import('../src/config/database.js')
    const { port, ssl, multipleStatements } = dbOptions()
    expect(port).toBe(4000)
    expect(ssl).toMatchObject({ rejectUnauthorized:true, verifyIdentity:true, minVersion:'TLSv1.2' })
    expect(multipleStatements).toBe(false)
  })

  it.each([
    ['FRONTEND_URL', 'http://store.example.invalid'],
    ['FRONTEND_URL', 'https://store.example.invalid/path'],
    ['DB_TLS', 'false'],
    ['DB_USER', 'fixture.root'],
    ['DB_HOST', '127.0.0.1'],
    ['JWT_SECRET', '']
  ])('refuses unsafe production configuration for %s (%s)', async (name, value) => {
    vi.stubEnv(name, value)
    await expect(import('../src/config/env.js')).rejects.toThrow(/Production requires|verified TLS/)
  })

  it('accepts only the configured browser origin and rejects anonymous dashboard access', async () => {
    const { createApp } = await import('../src/app.js')
    const app = createApp({})
    const origin = 'https://store.example.invalid'
    await request(app).options('/api/auth/login').set('Origin',origin)
      .set('Access-Control-Request-Method','POST').expect(204)
      .expect('Access-Control-Allow-Origin',origin)
      .expect('Access-Control-Allow-Headers',/Authorization/)
    await request(app).get('/api/health').set('Origin','https://unauthorized.example.invalid').expect(403)
    await request(app).get('/api/admin/dashboard').set('Origin',origin).expect(401).expect('Cache-Control','no-store')
  })
})

describe('deployment files', () => {
  it('leaves both Git deployment triggers off and retains monorepo dependencies', () => {
    const render = read('render.yaml')
    expect(render).toContain('autoDeployTrigger: "off"')
    expect(render).not.toMatch(/^\s+rootDir:\s*backend\s*$/m)
    expect(render).toContain('buildCommand: npm ci --workspace @gk/backend --omit=dev')
    expect(render).toContain('startCommand: npm run start --workspace @gk/backend')
    expect(render).toContain('# Keep the repository root as the service root')
    for (const required of ['shared/**','database/migrations/**','backend/**','package-lock.json']) {
      expect(render).toContain('- ' + required)
    }
    for (const name of ['DB_HOST','DB_USER','DB_PASSWORD','FRONTEND_URL']) {
      expect(render).toContain('key: ' + name + '\n        sync: false')
    }
    expect(render).toContain('key: JWT_SECRET\n        generateValue: true')
    const vercel = JSON.parse(read('frontend/vercel.json'))
    expect(vercel.git.deploymentEnabled).toBe(false)
    expect(vercel.rewrites).toContainEqual({ source:'/(.*)', destination:'/index.html' })
    expect(vercel.outputDirectory).toBe('dist')
  })

  it('identifies the pre-010 TiDB table conflicts and validates referenced key types offline', () => {
    const ddl = read('database/tidb-schema.sql').replaceAll('\x60','')
    const tables = new Map([...ddl.matchAll(/^CREATE TABLE (\w+) \(([\s\S]+?)\n\)/gm)].map(([,name,body]) => [name,body]))
    expect(tables.size).toBe(44)
    const conflicts = Object.keys(featureTables).filter(name=>tables.has(name)).sort()
    expect(conflicts).toEqual(Object.keys(legacyPre010Tables).sort())
    expect(tables.get('bookings')).not.toContain('booking_reference')
    expect(tables.get('loyalty_transactions')).toContain('loyalty_account_id')
    for (const table of ['users','media_assets']) expect(tables.get(table)).toMatch(/\bid bigint unsigned NOT NULL/i)
    expect(tables.get('media_assets')).not.toContain('homepage-banner')
  })
})
