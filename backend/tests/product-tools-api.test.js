import { beforeEach,describe,it,expect,vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import request from 'supertest'
vi.hoisted(()=>{process.env.JWT_SECRET='test-only-'+('a'.repeat(64));process.env.DB_USER='';process.env.DB_PASSWORD=''})
import { env } from '../src/config/env.js'
import { createApp } from '../src/app.js'
import { createMemorySessions } from '../src/services/session-store.js'

let role,token,app
beforeEach(async()=>{
  role='staff'
  const sessions=createMemorySessions(),jti=randomUUID()
  await sessions.create(jti,'19',new Date(Date.now()+60000))
  token=jwt.sign({jti},env.JWT_SECRET,{subject:'19',issuer:'gk-api',audience:'gk-admin',expiresIn:'1m'})
  app=createApp({findById:async()=>({id:'19',role})},{},sessions)
})
describe('product import and catalogue authorization',()=>{
  const operations=[['get','/api/admin/products/import/template.csv'],['post','/api/admin/products/import/preview'],['post','/api/admin/products/import/commit'],['get','/api/admin/catalogue/config'],['post','/api/admin/catalogue/config'],['post','/api/admin/catalogue/preview']]
  it('rejects anonymous import and catalogue administration before database access',async()=>{
    for(const [method,path] of operations)await request(app)[method](path).expect(401)
  })
  it('rejects staff modifications and protects catalogue settings from product managers',async()=>{
    for(const [method,path] of operations)await request(app)[method](path).set('Authorization','Bearer '+token).expect(403)
    role='product_manager'
    await request(app).post('/api/admin/catalogue/config').set('Authorization','Bearer '+token).send({}).expect(403)
  })
  it('lets product managers download a header-only template without fabricated products',async()=>{
    role='product_manager'
    const response=await request(app).get('/api/admin/products/import/template.csv').set('Authorization','Bearer '+token).expect(200)
    expect(response.headers['content-disposition']).toContain('attachment')
    expect(response.text.trim().split(/\r?\n/)).toHaveLength(1)
  })
  it('requires explicit confirmation and a preview digest before import',async()=>{
    role='admin'
    await request(app).post('/api/admin/products/import/commit').set('Authorization','Bearer '+token).send({csv:'name\npaint',confirmed:false}).expect(400)
    await request(app).post('/api/admin/catalogue/config').set('Authorization','Bearer '+token).send({config:{enabled:true},action:'publish',expectedVersion:0}).expect(400)
  })
})
