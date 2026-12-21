import { describe, expect, it } from 'vitest'
import { connectWithBoundedRetry, connectProductionVerified, diagnosticConnectionOptions, diagnosticTarget, productionDiagnosticTarget } from '../scripts/recovery-connection-diagnostic-core.js'

describe('independent recovery connection diagnostic',()=>{
  it('pins the recovery target, uses direct parameters, verified TLS and no default schema',()=>{
    const options=diagnosticConnectionOptions('test#:@/%?&+\\ ü')
    expect(diagnosticTarget).toMatchObject({instanceId:'10099920756668646761',schema:'gk_restore_rehearsal_20261220',port:4000,user:'2ruqCp8ub6sfqC2.root'})
    expect(options.password).toBe('test#:@/%?&+\\ ü')
    expect(options.database).toBeUndefined()
    expect(options.ssl).toEqual({rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'})
    expect(options.multipleStatements).toBe(false)
  })
  it('never retries an authentication rejection',async()=>{
    let attempts=0
    await expect(connectWithBoundedRetry(async()=>{attempts++;throw Object.assign(new Error('rejected'),{code:'ER_ACCESS_DENIED_ERROR'})},{})).rejects.toMatchObject({code:'ER_ACCESS_DENIED_ERROR'})
    expect(attempts).toBe(1)
  })
  it('retries one transient timeout and stops after the second failure',async()=>{
    let attempts=0
    await expect(connectWithBoundedRetry(async()=>{attempts++;throw Object.assign(new Error('timeout'),{code:'ETIMEDOUT'})},{},async()=>{})).rejects.toMatchObject({code:'ETIMEDOUT',attempts:2})
    expect(attempts).toBe(2)
  })
  it('returns a successful connection after one transient timeout',async()=>{
    let attempts=0
    const result=await connectWithBoundedRetry(async()=>{attempts++;if(attempts===1)throw Object.assign(new Error('timeout'),{code:'ETIMEDOUT'});return {ready:true}},{},async()=>{})
    expect(result).toEqual({connection:{ready:true},attempts:2})
  })
  it('pins production root separately and selects its schema only after authenticated TLS identity',async()=>{
    const queries=[]
    const connection={connection:{stream:{authorized:true,getCipher:()=>({name:'TLS_AES_128_GCM_SHA256'})}},query:async sql=>{queries.push(sql);if(sql.startsWith('SELECT CURRENT_USER'))return [[{account:productionDiagnosticTarget.user+'@%',version:'TiDB-v8.5.3',selectedSchema:null}]];if(sql.startsWith('SELECT DATABASE()'))return [[{selectedSchema:productionDiagnosticTarget.schema}]];return [[]]},execute:async()=>[[{total:1}]],end:async()=>{}}
    const result=await connectProductionVerified('private-test-value',{connect:async options=>{expect(options).toMatchObject({user:productionDiagnosticTarget.user,host:productionDiagnosticTarget.host,port:4000});expect(options.database).toBeUndefined();expect(options.ssl.rejectUnauthorized).toBe(true);return connection},resolve:async()=>[{family:4,address:'127.0.0.1'}]})
    expect(result.connection).toBe(connection)
    expect(queries).toContain('USE `gk_traders_paints`')
    expect(queries).not.toContain('USE `gk_restore_rehearsal_20261220`')
  })
})
