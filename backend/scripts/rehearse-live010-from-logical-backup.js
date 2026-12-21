import { createHash, randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import mysql from 'mysql2/promise'
import { clonePort, copyData, freshDir, source, verifyFiles } from './fresh-clone-files.js'
import { authenticate, evidence, withServer, createProbeIdentity } from './fresh-clone-server.js'
import { splitMigrationSql, expectedChecksum } from './rehearse-migration-010.js'
import { tableChecksums } from './isolated-schema-copy.js'

const backup='D:/MariaDB_Backup_2026_12_20/pre-migration010-live-20261220-113411442/gk_traders_paints.sql'
const backupMeta='D:/MariaDB_Backup_2026_12_20/pre-migration010-live-20261220-113411442/verification.json'
const expectedBackupHash='b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a'
const migrationPath=path.resolve(import.meta.dirname,'../../database/migrations/010_booking_loyalty_banners.sql')
const hash=value=>createHash('sha256').update(value).digest('hex')
const exact=(a,b,label)=>{
  if(JSON.stringify(a)===JSON.stringify(b))return
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
    const differences=Object.keys({...a,...b}).filter(key=>JSON.stringify(a[key])!==JSON.stringify(b[key]))
    if(differences.length===1&&differences[0]==='checks'&&Array.isArray(a.checks)&&Array.isArray(b.checks)){
      const left=new Map(a.checks.map(row=>[row.CONSTRAINT_NAME,row.CHECK_CLAUSE]))
      const right=new Map(b.checks.map(row=>[row.CONSTRAINT_NAME,row.CHECK_CLAUSE]))
      const names=[...new Set([...left.keys(),...right.keys()])].filter(name=>left.get(name)!==right.get(name))
      throw new Error(`${label} mismatch in checks: ${a.checks.length}/${b.checks.length} clauses; ${names.slice(0,8).join(',')}.`)
    }
    throw new Error(`${label} mismatch in ${differences.join(',')}.`)
  }
  throw new Error(`${label} mismatch.`)
}
let phase='backup checksum and manifest'

async function shape(db, schema) {
  const [tables]=await db.execute("SELECT TABLE_NAME,ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[schema])
  const [columns]=await db.execute('SELECT TABLE_NAME,ORDINAL_POSITION,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,ORDINAL_POSITION',[schema])
  const [indexes]=await db.execute('SELECT TABLE_NAME,INDEX_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME,SUB_PART,COLLATION FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX',[schema])
  const [foreignKeys]=await db.execute('SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_SCHEMA,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME,ORDINAL_POSITION FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[schema])
  // Use SHOW CREATE TABLE for CHECK validation. MariaDB can hide
  // information_schema.CHECK_CONSTRAINTS rows from schema-scoped accounts even
  // when the CHECK clauses are present in the table definition.
  const checks=[]
  for(const {TABLE_NAME} of tables){
    const [[ddl]]=await db.query('SHOW CREATE TABLE `'+TABLE_NAME.replaceAll('`','``')+'`')
    const create=ddl['Create Table']||ddl['Create View']||''
    for(const clause of create.split(/\r?\n/).map(line=>line.trim()).filter(line=>/\bCHECK\b/i.test(line)))checks.push({TABLE_NAME,clause})
  }
  return {tables,columns,indexes,foreignKeys:foreignKeys.map(row=>({...row,REFERENCED_TABLE_SCHEMA:'schema'})),checks}
}

async function restore(connection, dumpText) {
  const started=performance.now()
  await connection.query(dumpText)
  return Math.round(performance.now()-started)
}

async function runApi(probe, stage, mode, runKey) {
  const workspace=path.resolve(import.meta.dirname,'../..')
  const childEnv={...process.env,DB_HOST:'127.0.0.1',DB_PORT:String(clonePort),DB_NAME:probe.schema,DB_USER:probe.user,DB_PASSWORD:probe.password,
    DB_INTEGRATION_NAME:probe.schema,GK_REHEARSAL_PROBE_ID:probe.schema.slice(-10),GK_REHEARSAL_MODE:mode,
    GK_REHEARSAL_DATA_DIR:`${freshDir}/${stage}/data/`,GK_REHEARSAL_RUN_KEY:runKey,JWT_SECRET:randomBytes(48).toString('hex')}
  for(const key of Object.keys(childEnv))if(/^(GK_LOCAL_ADMIN_SECRET|DB_PHASE13_|DB_INTEGRATION_ACK|DB_INTEGRATION_CLIENT_NAME)$/.test(key))delete childEnv[key]
  return await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['backend/scripts/verify-migrated-workflows.js'],{cwd:workspace,env:childEnv,windowsHide:true,stdio:['ignore','pipe','pipe']})
    let output='',errorOutput=''
    child.stdout.on('data',chunk=>{output+=chunk.toString('utf8')})
    child.stderr.on('data',chunk=>{errorOutput+=chunk.toString('utf8')})
    child.once('error',reject)
    child.once('close',code=>{
      if(code!==0){
        let reason='failed without a sanitized result'
        try { reason=JSON.parse(errorOutput.trim().split(/\r?\n/).at(-1)).reason||reason } catch { reason='failed without a sanitized result' }
        return reject(new Error(`Database-backed workflow verifier failed: ${reason}.`))
      }
      try{resolve(JSON.parse(output.trim().split(/\r?\n/).at(-1)))}catch{reject(new Error('Workflow verifier did not emit a valid sanitized result.'))}
    })
  })
}

async function runDatabaseIntegration(probe,stage) {
  const workspace=path.resolve(import.meta.dirname,'../..')
  const childEnv={...process.env,DB_INTEGRATION_ACK:'I_CONFIRM_ISOLATED_TEST_DATABASE',DB_INTEGRATION_NAME:probe.schema,
    DB_INTEGRATION_USER:probe.user,DB_INTEGRATION_PASSWORD:probe.password,DB_INTEGRATION_HOST:'127.0.0.1',DB_INTEGRATION_PORT:String(clonePort),
    GK_REHEARSAL_DATA_DIR:`${freshDir}/${stage}/data/`,JWT_SECRET:randomBytes(48).toString('hex')}
  for(const key of Object.keys(childEnv))if(/^(GK_LOCAL_ADMIN_SECRET|DB_PHASE13_|DB_INTEGRATION_CLIENT_NAME)$/.test(key))delete childEnv[key]
  return await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run','--config','vitest.integration.config.js'],{cwd:workspace,env:childEnv,windowsHide:true,stdio:['ignore','pipe','pipe']})
    let output='',errorOutput=''
    child.stdout.on('data',chunk=>{output+=chunk.toString('utf8')})
    child.stderr.on('data',chunk=>{errorOutput+=chunk.toString('utf8')})
    child.once('error',reject)
    child.once('close',code=>{
      const text=output+'\n'+errorOutput
      const match=text.match(/Tests\s+(\d+)\s+passed(?:\s*\|\s*(\d+)\s+skipped)?(?:\s*\|\s*(\d+)\s+failed)?/i)
      const result={result:code===0?'passed':'failed',executed:match?Number(match[1])+Number(match[2]||0)+Number(match[3]||0):null,
        passed:match?Number(match[1]):null,skipped:match?Number(match[2]||0):null,failed:match?Number(match[3]||0):null,
        scope:'disposable clone and imported pre-migration schema'}
      if(code!==0||!match||result.passed!==29||result.skipped!==0||result.failed!==0)return reject(new Error(`Isolated integration suite did not reach 29/29: ${result.passed??'unknown'} passed, ${result.skipped??'unknown'} skipped, ${result.failed??'unknown'} failed.`))
      resolve(result)
    })
  })
}

async function main() {
  const file=await readFile(backup)
  if(file.length!==64068||hash(file)!==expectedBackupHash)throw new Error('Exact logical backup checksum guard failed.')
  const meta=JSON.parse(await readFile(backupMeta,'utf8'))
  if(meta.bytes!==file.length||meta.sha256!==expectedBackupHash||meta.tableInventory.length!==36)throw new Error('Backup verification metadata mismatch.')
  const sql=(await readFile(migrationPath,'utf8')).replaceAll('\r\n','\n')
  if(hash(sql)!==expectedChecksum)throw new Error('Migration 010 checksum guard failed.')
  const statements=splitMigrationSql(sql)
  const original=(await verifyFiles(source)).summary
  const probe=createProbeIdentity()
  const stage=`probe-${probe.schema.slice(-10)}`
  phase='copying verified physical clone source'
  const files=await copyData(source,stage)
  const runKey=probe.schema.slice(-10)
  let startedInventory
  let restoreMs=0
  let migrationMs=0
  let preCounts
  let preShape
  let workflowRun
  let workflowAfterRestart
  let databaseIntegration
  let rollbackMs=0
  let cleanupVerified=false
  const live=await mysql.createConnection({host:'127.0.0.1',port:3306,user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:'gk_traders_paints',timezone:'Z'})
  try { phase='read-only live schema inventory'; preShape=await shape(live,'gk_traders_paints') } finally { await live.end() }

  phase='isolated server setup and test-account creation'
  await withServer(stage,{probe},async({inventory})=>{
    startedInventory=inventory
    phase='authenticate isolated backup reader'
    const reader=await authenticate(stage,probe.readerPassword,probe.reader)
    try {
      phase='compare isolated source baseline'
      const originalChecksums=await tableChecksums(reader,'gk_traders_paints')
      const emptyShape=await shape(reader,probe.schema)
      if(emptyShape.tables.length)throw new Error('Restore schema was not empty before import.')
      phase='open disposable restore schema'
      const schemaConnection=await mysql.createConnection({host:'127.0.0.1',port:clonePort,user:probe.reader,password:probe.readerPassword,database:probe.schema,multipleStatements:true,connectTimeout:5000})
      try {
        phase='restore exact logical backup'
        restoreMs=await restore(schemaConnection,file.toString('utf8'))
        const afterShape=await shape(schemaConnection,probe.schema)
        phase='verify restored schema definitions and row counts'
        exact(afterShape,preShape,'Restored schema definitions, indexes or constraints')
        if(afterShape.tables.length!==36)throw new Error('Exact backup restore did not produce 36 tables.')
        const [rows]=await schemaConnection.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME")
        const counts=[]
        for(const {TABLE_NAME} of rows){const [[count]]=await schemaConnection.query('SELECT COUNT(*) total FROM `'+TABLE_NAME.replaceAll('`','``')+'`');counts.push({table:TABLE_NAME,rows:Number(count.total)})}
        exact(counts,meta.tableInventory,'Restored row counts')
        preCounts=counts
        const [liveMarker]=await schemaConnection.execute("SELECT COUNT(*) total FROM schema_migrations WHERE version_name='010_booking_loyalty_banners.sql'")
        if(Number(liveMarker[0].total)!==0)throw new Error('Restored pre-migration backup unexpectedly has Migration 010.')

        phase='prepare cloned schema for isolated owner integration tests'
        const ownerTestDb=await mysql.createConnection({host:'127.0.0.1',port:clonePort,user:probe.user,password:probe.password,database:probe.schema,connectTimeout:5000})
        try {
          const [[target]]=await ownerTestDb.query('SELECT DATABASE() db,@@port port,@@bind_address bind,CURRENT_USER() account')
          if(target.db!==probe.schema||Number(target.port)!==clonePort||target.bind!=='127.0.0.1'||target.account!==probe.user+'@127.0.0.1')throw new Error('Owner test fixture cleanup target identity mismatch.')
          const [ownerRows]=await ownerTestDb.query("SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin') ORDER BY u.id")
          for(const row of ownerRows){
            await ownerTestDb.execute('DELETE FROM admin_sessions WHERE user_id=?',[row.id])
            await ownerTestDb.execute("DELETE FROM audit_logs WHERE actor_id=? OR (resource_type='users' AND resource_id=?)",[row.id,String(row.id)])
            await ownerTestDb.execute('DELETE FROM users WHERE id=?',[row.id])
          }
        } finally { await ownerTestDb.end() }
        phase='run full isolated MariaDB and first-owner integration suite'
        databaseIntegration=await runDatabaseIntegration(probe,stage)

        phase='apply Migration 010 to disposable schema'
        const migrationStarted=performance.now()
        for(const statement of statements)await schemaConnection.query(statement)
        migrationMs=Math.round(performance.now()-migrationStarted)
        const [[mark]]=await schemaConnection.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN (\'booking_schedule_mutex\',\'bookings\',\'booking_events\',\'loyalty_members\',\'loyalty_rewards\',\'loyalty_redemptions\',\'loyalty_transactions\',\'loyalty_rules\',\'homepage_banners\')',[probe.schema])
        if(Number(mark.total)!==9)throw new Error('Migration 010 did not create all nine tables on the restored schema.')
        await schemaConnection.execute('INSERT INTO schema_migrations(version_name,checksum) VALUES(?,?)',['010_booking_loyalty_banners.sql',expectedChecksum])
        const featureShape=await shape(schemaConnection,probe.schema)
        if(featureShape.tables.length!==45)throw new Error('Expected 36 restored tables plus nine Migration 010 tables.')
        phase='run API-backed owner, booking, loyalty and banner tests'
        const workflow=await runApi(probe,stage,'run',runKey)
        if(workflow.result!=='passed')throw new Error('Database-backed feature workflow tests failed.')
        workflowRun=workflow
      } finally { await schemaConnection.end() }
      const [[countsBeforeRestart]]=await reader.query('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE=\'BASE TABLE\'',[probe.schema])
      if(Number(countsBeforeRestart.total)!==45)throw new Error('Migrated schema count changed before restart.')
      const afterChecksums=await tableChecksums(reader,'gk_traders_paints')
      exact(afterChecksums,originalChecksums,'Source clone rows/checksums')
    } finally { await reader.end() }
  })

  await withServer(stage,null,async()=>{
    phase='verify workflow persistence after MariaDB restart'
    workflowAfterRestart=await runApi(probe,stage,'verify',runKey)
    if(workflowAfterRestart.result!=='passed')throw new Error('Feature data did not survive database restart.')
  })

  await withServer(stage,null,async()=>{
    phase='rollback Migration 010 and restore exact logical backup in disposable schema'
    const reader=await authenticate(stage,probe.readerPassword,probe.reader)
    try {
      const connection=await mysql.createConnection({host:'127.0.0.1',port:clonePort,user:probe.reader,password:probe.readerPassword,database:probe.schema,multipleStatements:true})
      try {
        const started=performance.now()
        await connection.query('SET FOREIGN_KEY_CHECKS=0')
        for(const table of ['homepage_banners','loyalty_rules','loyalty_transactions','loyalty_redemptions','loyalty_rewards','loyalty_members','booking_events','bookings','booking_schedule_mutex'])await connection.query(`DROP TABLE IF EXISTS \`${table}\``)
        await connection.query('SET FOREIGN_KEY_CHECKS=1')
        await restore(connection,file.toString('utf8'))
        rollbackMs=Math.round(performance.now()-started)
        const restored=await shape(connection,probe.schema)
        exact(restored,preShape,'Rollback restore schema')
        const rows=[]
        for(const {TABLE_NAME} of restored.tables){const [[count]]=await connection.query('SELECT COUNT(*) total FROM `'+TABLE_NAME.replaceAll('`','``')+'`');rows.push({table:TABLE_NAME,rows:Number(count.total)})}
        exact(rows,preCounts,'Rollback restore row counts')
        const [[history]]=await connection.query("SELECT COUNT(*) total FROM schema_migrations WHERE version_name='010_booking_loyalty_banners.sql'")
        if(Number(history.total)!==0)throw new Error('Rollback restore retained Migration 010 history.')
      } finally { await connection.end() }
    } finally { await reader.end() }
  })

  await withServer(stage,{removeProbe:probe},async({inventory})=>{
    phase='verify temporary isolated accounts are retired'
    if(inventory!==startedInventory)throw new Error('Temporary test account/grant cleanup did not restore the original inventory.')
    cleanupVerified=true
  })

  const result={result:'passed',scope:'disposable clone and isolated schema only',backup:{path:backup,bytes:file.length,sha256:expectedBackupHash,restoredTables:preCounts.length,rowCountsMatched:true,definitionsIndexesConstraintsMatched:true},
    clone:{port:clonePort,dataDirectory:`${freshDir}/${stage}/data`,files,sourceSnapshot:original},
    migration:{sha256:expectedChecksum,statements:statements.length,featureTables:9},databaseIntegration,workflowRun,workflowAfterRestart,
    durationsMs:{restore:restoreMs,migration:migrationMs,rollbackAndRestore:rollbackMs},isolatedRollback:{restoredTo36Tables:true,migration010MarkerAbsent:true,temporaryAccountsRemoved:cleanupVerified},liveDatabaseModified:false}
  await writeFile(path.join(evidence,'logical-restore-migration010-result.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify(result))
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) main().catch(error=>{
  const safeReason=String(error.message||'').replace(/[^a-z0-9 ,._:/-]/gi,' ').slice(0,180)
  console.error(JSON.stringify({result:'failed',phase,code:error.code,errno:error.errno,reason:safeReason||'Inspect isolated stage; no live DDL was run.'}))
  process.exitCode=1
})
