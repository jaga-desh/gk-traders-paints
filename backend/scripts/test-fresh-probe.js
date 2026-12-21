import { spawn } from 'node:child_process'
import { readFile, unlink, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { clonePort, copyData, freshDir, snapshotData, source } from './fresh-clone-files.js'
import { authenticate, createProbeIdentity, evidence, withServer } from './fresh-clone-server.js'
import { copyTestSchema, tableChecksums } from './isolated-schema-copy.js'
import { verifyLiveBaseline } from './rehearse-migration-010.js'

const workspace=path.resolve(import.meta.dirname,'../..')
const probe=createProbeIdentity()
const stage='probe-'+probe.schema.slice(-10)
const result={stage,port:clonePort}
let step='preflight'
async function integration() {
  const env={...process.env,DB_INTEGRATION_ACK:'I_CONFIRM_ISOLATED_TEST_DATABASE',
    DB_INTEGRATION_NAME:probe.schema,DB_INTEGRATION_USER:probe.user,DB_INTEGRATION_PASSWORD:probe.password,
    DB_INTEGRATION_HOST:'127.0.0.1',DB_INTEGRATION_PORT:String(clonePort),JWT_SECRET:randomBytes(48).toString('hex')}
  for(const key of Object.keys(env)) if (/^(GK_|DB_PHASE13_|DB_PASSWORD$)/.test(key)) delete env[key]
  const output=path.join(freshDir,stage,'vitest-private.json')
  const status=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run','--config','vitest.integration.config.js','--reporter=json','--outputFile='+output],{cwd:workspace,env,windowsHide:true,stdio:'ignore'})
    child.once('error',reject)
    child.once('close',resolve)
  })
  const report=JSON.parse(await readFile(output,'utf8').finally(()=>unlink(output)))
  const owner=report.testResults.find(file=>file.name.endsWith('first-owner.test.js'))
  const counts={passed:report.numPassedTests,failed:report.numFailedTests,skipped:report.numPendingTests,total:report.numTotalTests,
    ownersPassed:owner?.assertionResults.filter(row=>row.status==='passed').length??0}
  console.log(counts)
  for (const file of report.testResults) {
    const failures=file.assertionResults.filter(row=>row.status==='failed')
    if(!failures.length&&!file.message)continue
    const errors=[file.message,...failures.flatMap(row=>row.failureMessages)].join('\n')
    const reasons=errors.match(/ER_[A-Z_]+|[A-Za-z]+Error|expected \d+ .*?got \d+|[a-z-]+\.test\.js:\d+|Unknown column '[a-z0-9._]+'|Table '[a-z0-9._]+' doesn't exist|[a-zA-Z]+ command denied|[A-Za-z]+ guard mismatch|Cannot add or update a child row|cannot be null|Duplicate entry|Cannot delete or update a parent row/gi)??[]
    console.log(path.basename(file.name),failures.length,[...new Set(reasons)].slice(0,12))
  }
  if(status!==0 || counts.ownersPassed!==11 || counts.passed<29 || counts.passed!==counts.total || counts.skipped || counts.failed)throw new Error('Incomplete isolated tests.')
  return counts
}

async function run() {
  await verifyLiveBaseline(workspace)
  result.dataFiles=await copyData(source,stage)
  step='startup'
  await withServer(stage,{probe},async ({inventory})=>{
    result.originalInventory=inventory
    step='restricted reader authentication'
    const reader=await authenticate(stage,probe.readerPassword,probe.reader)
    try {
      result.negativeAuthVerified=true
      step='schema copy'
      const {before,foreignKeys,baseTables}=await copyTestSchema(reader,probe.schema,false)
      console.log({baseTables,foreignKeys})
      result.baseTables=baseTables
      result.foreignKeys=foreignKeys
      result.sourceTables=before
      const [[actor]]=await reader.query("SELECT COUNT(*) n FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='audit_logs' AND COLUMN_NAME='actor_id' AND REFERENCED_TABLE_NAME='users'")
      result.auditActorForeignKey=Number(actor.n)>0
      step='account scope'
      const runner=await mysql.createConnection({host:'127.0.0.1',port:clonePort,user:probe.user,password:probe.password,database:probe.schema})
      try {
        const [globals]=await runner.query("SELECT PRIVILEGE_TYPE FROM information_schema.USER_PRIVILEGES WHERE PRIVILEGE_TYPE<>'USAGE'")
        const [scopes]=await runner.query('SELECT TABLE_SCHEMA,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.SCHEMA_PRIVILEGES')
        if(globals.length || scopes.some(r=>r.TABLE_SCHEMA.replaceAll('\\_','_')!==probe.schema||r.IS_GRANTABLE!=='NO') ||
          scopes.map(r=>r.PRIVILEGE_TYPE).sort().join('|')!=='CREATE TEMPORARY TABLES|DELETE|INSERT|SELECT|UPDATE') throw new Error('Unexpected privileges.')
        try {await runner.query('SELECT 1 FROM gk_traders_paints.roles');throw new Error('Unexpected cross-schema access.')}
        catch(e){if(![1044,1142].includes(e.errno))throw e}
      } finally {await runner.end()}
      step='integration'
      result.tests=await integration()
      step='preservation'
      if(JSON.stringify(before)!==JSON.stringify(await tableChecksums(reader,'gk_traders_paints')))throw new Error('Source data changed.')
    } finally {await reader.end()}
  })
  step='restart'
  await withServer(stage,null,async ()=>{
    const db=await authenticate(stage,probe.readerPassword,probe.reader)
    try {
      if(JSON.stringify(result.sourceTables)!==JSON.stringify(await tableChecksums(db,'gk_traders_paints')))throw new Error('Changed after restart.')
    } finally {await db.end()}
  })
  result.restartAndShutdownVerified=true
  step='verified offline copy'
  const snapshot=await snapshotData(stage)
  const copiedStage='probe-'+randomBytes(5).toString('hex')
  const files=await copyData(snapshot.path,copiedStage,snapshot.manifestSHA256)
  step='copied snapshot authentication'
  await withServer(copiedStage,null,async ()=>{
    const db=await authenticate(copiedStage,probe.readerPassword,probe.reader)
    try {
      if(JSON.stringify(result.sourceTables)!==JSON.stringify(await tableChecksums(db,'gk_traders_paints')))throw new Error('Snapshot data changed.')
    } finally {await db.end()}
  })
  result.verifiedCopy={stage:copiedStage,files,snapshotFiles:snapshot.files,authenticated:true}
  step='retire test users'
  for (const dir of [stage,copiedStage]) {
    await withServer(dir,{removeProbe:probe},async({inventory})=>{
      if(inventory!==result.originalInventory)throw new Error('Original permissions were not restored.')
    })
  }
  result.originalAccountsAndGrantsRestored=true
  result.liveAfter=await verifyLiveBaseline(workspace)
  const save=async (name,data)=>writeFile(path.join(evidence,name+'.json'),JSON.stringify(data,null,2)+'\n')
  await save('fresh-probe',result)
  await save('owner-integration-result',{isolatedClone:'127.0.0.1:'+clonePort,sourceCopyChecksumsMatched:true,testsPassed:result.tests.passed,
    testsExecuted:result.tests.total,testsSkipped:result.tests.skipped,testsFailed:result.tests.failed,ownerTestsPassed:result.tests.ownersPassed,stage})
  console.log('Fresh probe passed. Independent restart verified and port released.')
}
run().catch(e=>{
  console.error({step,code:e.code,errno:e.errno,location:e.stack?.split('\n').filter(s=>s.includes('backend/scripts/')).map(s=>s.split('/').pop()).slice(0,3)})
  process.exitCode=1
})
