import { createHash } from 'node:crypto'
import { mkdtemp,rm,writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe,expect,it } from 'vitest'
import { assertProductionMigrationGrants,assertProductionMigrationIdentity,destructiveTopLevelStatement,loadProductionMigrationEvidence,productionMigrationTarget } from '../scripts/production-migration010-guard.js'

const migrationUser='2suzMtMcdCXCuYG.gk_mig_reviewed'
const identity={account:migrationUser+'@%',version:'TiDB-v8.5.3',selectedSchema:null,tlsAuthorized:true,tlsCipher:'TLS_AES_128_GCM_SHA256',user:migrationUser}
const requiredGrant="GRANT SELECT, INSERT, CREATE, ALTER, INDEX, REFERENCES ON `gk_traders_paints`.* TO 'migration'@'%'"
const legacyDropGrants=[
  {Grant:"GRANT DROP ON `gk_traders_paints`.`bookings` TO 'migration'@'%'"},
  {Grant:"GRANT DROP ON `gk_traders_paints`.`loyalty_transactions` TO 'migration'@'%'"},
]

describe('production Migration 010 safety guards',()=>{
  it('requires the production cluster prefix, restricted migration account and verified TLS before selecting a schema',()=>{
    expect(()=>assertProductionMigrationIdentity(identity)).not.toThrow()
    expect(()=>assertProductionMigrationIdentity({...identity,account:'2ruqCp8ub6sfqC2.root@%'})).toThrow()
    expect(()=>assertProductionMigrationIdentity({...identity,user:'2suzMtMcdCXCuYG.root'})).toThrow()
    expect(()=>assertProductionMigrationIdentity({...identity,tlsAuthorized:false})).toThrow()
    expect(()=>assertProductionMigrationIdentity({...identity,selectedSchema:'gk_traders_paints'})).toThrow()
    expect(productionMigrationTarget.instanceId).toBe('10442833085657937003')
  })

  it('accepts schema-scoped migration privileges and table-scoped DROP only for the two legacy tables',()=>{
    expect(()=>assertProductionMigrationGrants([{Grant:"GRANT USAGE ON *.* TO 'migration'@'%'"},{Grant:requiredGrant},...legacyDropGrants])).not.toThrow()
    expect(()=>assertProductionMigrationGrants([{Grant:"GRANT ALL PRIVILEGES ON *.* TO 'migration'@'%'"},{Grant:requiredGrant},...legacyDropGrants])).toThrow()
    expect(()=>assertProductionMigrationGrants([{Grant:requiredGrant.replace('gk_traders_paints','other_schema')}])).toThrow()
    expect(()=>assertProductionMigrationGrants([{Grant:requiredGrant.replace(', REFERENCES','')}])).toThrow()
    expect(()=>assertProductionMigrationGrants([{Grant:requiredGrant.replace('REFERENCES','REFERENCES, DROP')},...legacyDropGrants])).toThrow()
    expect(()=>assertProductionMigrationGrants([{Grant:requiredGrant},legacyDropGrants[0],{Grant:legacyDropGrants[0].Grant.replace('bookings','users')},legacyDropGrants[1]])).toThrow()
    expect(()=>assertProductionMigrationGrants([{Grant:requiredGrant},legacyDropGrants[0]])).toThrow()
    expect(()=>assertProductionMigrationGrants([{Grant:requiredGrant+' WITH GRANT OPTION'},...legacyDropGrants])).toThrow()
  })

  it('rejects a manifest with duplicate table files before any database connection',async()=>{
    const folder=await mkdtemp(path.join(tmpdir(),'gk-prod-migration-guard-'))
    try{
      const manifest={instanceId:productionMigrationTarget.instanceId,schema:productionMigrationTarget.schema,tableCount:44,
        tableInventory:Array.from({length:44},(_,i)=>({table:'table_'+i,rowCount:0})),
        files:Array.from({length:44},()=>({file:'same.jsonl',bytes:0,sha256:'0'.repeat(64)}))}
      const content=JSON.stringify(manifest)
      await writeFile(path.join(folder,'manifest.json'),content)
      await expect(loadProductionMigrationEvidence({backupDirectory:folder,backupManifestSha256:createHash('sha256').update(content).digest('hex')})).rejects.toThrow('inventory mismatch')
    }finally{await rm(folder,{recursive:true,force:true})}
  })

  it('allows referential ON DELETE actions while rejecting top-level destructive statements',()=>{
    expect(destructiveTopLevelStatement('CONSTRAINT fk_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL')).toBe(false)
    expect(destructiveTopLevelStatement('DROP TABLE users')).toBe(true)
    expect(destructiveTopLevelStatement('DELETE FROM users')).toBe(true)
  })
})
