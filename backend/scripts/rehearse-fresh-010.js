import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { clonePort, copyData, source, verifyFiles } from './fresh-clone-files.js'
import { authenticate, evidence, migrationIdentity, withServer } from './fresh-clone-server.js'
import { expectedChecksum, featureTables, preserveLegacyTables, recordBaseline, splitMigrationSql, validateFeatureSchema, verifyLiveBaseline } from './rehearse-migration-010.js'

const workspace=path.resolve(import.meta.dirname,'../..')
const app='gk_traders_paints'
const digest=value=>createHash('sha256').update(value).digest('hex')
const migration=async file=>(await readFile(path.join(workspace,'database/migrations',file),'utf8')).replaceAll('\r\n','\n')
const filename='010_booking_loyalty_banners.sql'
const previous='009_username_authentication.sql'
const exact=(actual,expected,message)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error(message)}
const readEvidence=async name=>JSON.parse(await readFile(path.join(evidence,name+'.json'),'utf8'))
const save=async (name,result)=>writeFile(path.join(evidence,name+'.json'),JSON.stringify(result,null,2)+'\n')
let step='initial verification'

async function checkHistory(db,applied=false) {
  const [rows]=await db.query('SELECT version_name,checksum FROM schema_migrations ORDER BY version_name')
  const expected=[{version_name:previous,checksum:digest(await migration(previous))}]
  if(applied)expected.push({version_name:filename,checksum:expectedChecksum})
  exact(rows,expected,'Migration history mismatch.')
}

async function inspect(db,probe) {
  await checkHistory(db)
  const tables=await recordBaseline(db)
  if(!tables.length||tables.some(r=>r.checksum===null))throw new Error('Missing table checksums.')
  exact(tables.map(r=>[r.table,Number(r.checksum)]),probe.sourceTables,'Data differs from verified probe.')
  for(const row of tables) {
    const [checks]=await db.query('CHECK TABLE ??',[row.table])
    if(!checks.some(r=>r.Msg_type==='status' && r.Msg_text==='OK') ||
       checks.some(r=>r.Msg_type==='error'||(r.Msg_type==='status'&&r.Msg_text!=='OK')))throw new Error('Table integrity failed.')
  }
  const [[owner]]=await db.query("SELECT COUNT(*) n FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
  if(Number(owner.n))throw new Error('Unexpected pre-existing owner.')
  const [[media]]=await db.query("SELECT COLUMN_TYPE kind FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='media_assets' AND COLUMN_NAME='media_type'")
  if(!media||media.kind!=="enum('product-image','category-image','brand-logo','offer-artwork','document')")throw new Error('Unexpected original media enum.')
  const legacy=tables.filter(r=>Object.hasOwn(featureTables,r.table))
  exact(legacy.map(r=>[r.table,r.rows]),[['bookings',0],['loyalty_transactions',0]],'Legacy table state differs.')
  return tables
}

async function verifyScope(db,readOnly) {
  const [globals]=await db.query("SELECT PRIVILEGE_TYPE FROM information_schema.USER_PRIVILEGES WHERE PRIVILEGE_TYPE<>'USAGE'")
  const [scope]=await db.query('SELECT TABLE_SCHEMA,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.SCHEMA_PRIVILEGES')
  const privileges=scope.map(r=>r.PRIVILEGE_TYPE).sort()
  exact(privileges,readOnly?['SELECT']:['ALTER','CREATE','INDEX','INSERT','REFERENCES','SELECT'],'Migration scope mismatch.')
  if(globals.length||scope.some(r=>r.IS_GRANTABLE!=='NO'||r.TABLE_SCHEMA.replaceAll('\\_','_')!==app))throw new Error('Unexpected database privileges.')
  try {await db.query('SELECT 1 FROM mysql.user');throw new Error('Unexpected system access.')}catch(e){if(![1044,1142].includes(e.errno))throw e}
  return privileges
}

async function confirmSchema(db,original) {
  const schema=await validateFeatureSchema(db)
  const [[media]]=await db.query("SELECT COLUMN_TYPE kind FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='media_assets' AND COLUMN_NAME='media_type'")
  if(media.kind!=="enum('product-image','category-image','brand-logo','offer-artwork','document','homepage-banner')")throw new Error('Media enum expansion failed.')
  const tables=await recordBaseline(db)
  const old=tables.filter(r=>!Object.hasOwn(featureTables,r.table)&&r.table!=='schema_migrations')
    .map(r=>({...r,table:r.table.replace(/_legacy_pre010$/,'')})).sort((a,b)=>a.table.localeCompare(b.table))
  exact(old,original.filter(r=>r.table!=='schema_migrations').sort((a,b)=>a.table.localeCompare(b.table)),'Existing rows or checksums changed.')
  const [keys]=await db.query('SELECT TABLE_NAME t,COLUMN_NAME c,REFERENCED_TABLE_NAME p,REFERENCED_COLUMN_NAME k FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN (?) AND REFERENCED_TABLE_NAME IS NOT NULL',[Object.keys(featureTables)])
  const sql=await migration(filename)
  for(const row of keys){
    const body=sql.split('CREATE TABLE IF NOT EXISTS '+row.t+' (')[1]?.split(') ENGINE=')[0]
    if(!body?.includes('FOREIGN KEY ('+row.c+') REFERENCES '+row.p+'('+row.k+')'))throw new Error('Foreign key target mismatch.')
  }
  let uniques=0
  for(const table of Object.keys(featureTables)){
    const [[ddl]]=await db.query('SHOW CREATE TABLE ??',[table])
    if(!ddl['Create Table'].includes('ENGINE=InnoDB'))throw new Error('Incorrect feature table engine.')
    const definition=sql.split('CREATE TABLE IF NOT EXISTS '+table+' (')[1].split(') ENGINE=')[0]
    const [columns]=await db.query('SELECT COLUMN_NAME name, COLUMN_TYPE kind,IS_NULLABLE nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? ORDER BY ORDINAL_POSITION',[table])
    const declared=definition.trim().split(/\r?\n/).map(s=>s.trim()).filter(s=>/^[a-z0-9_]+ /.test(s))
    exact(columns.map(r=>r.name),declared.map(s=>s.split(' ')[0]),'Column name or order mismatch.')
    for(const [i,col] of columns.entries()){
      const line=declared[i].slice(col.name.length+1).toLowerCase().replace(/^boolean /,'tinyint ')
      const type=col.kind.replace(/^(bigint|int|smallint|tinyint)\(\d+\)/,'$1')
      if(!line.startsWith(type+' ')||col.nullable!==(line.includes('not null')?'NO':'YES'))throw new Error('Feature column type or nullability mismatch.')
    }
    const [indexes]=await db.query("SELECT INDEX_NAME name, NON_UNIQUE nonUnique,GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) cols FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? GROUP BY INDEX_NAME,NON_UNIQUE",[table])
    const expectedUnique=declared.filter(s=>s.includes(' UNIQUE')).map(s=>s.split(' ')[0]).sort()
    exact(indexes.filter(i=>!Number(i.nonUnique)&&i.name!=='PRIMARY').map(i=>i.cols).sort(),expectedUnique,'Unique index mismatch.')
    if(!indexes.some(i=>i.name==='PRIMARY'&&i.cols==='id'))throw new Error('Missing primary key.')
    for(const [,name,cols] of definition.matchAll(/INDEX (\w+) \(([^)]+)\)/g)){
      if(!indexes.some(i=>i.name===name&&i.cols===cols))throw new Error('Incorrect index columns.')
    }
    uniques+=expectedUnique.length
  }
  return {schema:{...schema,primaryKeys:9,uniqueIndexes:uniques},tables}
}

async function checkEnforcement(db) {
  const invalid=[
    'INSERT INTO booking_schedule_mutex(id) VALUES(2)',
    "INSERT INTO bookings(booking_reference,request_key,customer_name,customer_phone,service_type,scheduled_at,duration_minutes) VALUES ('test',UUID(),'test','0','test',UTC_TIMESTAMP(),31)",
    "INSERT INTO loyalty_rewards(name,points_cost) VALUES('test',0)",
    "INSERT INTO loyalty_redemptions(member_id,reward_id,request_key,points_spent,created_by) VALUES(1,1,UUID(),0,1)",
    "INSERT INTO loyalty_transactions(member_id,request_key,kind,points_delta) VALUES(1,UUID(),'earn',0)",
    'INSERT INTO loyalty_rules(id) VALUES(2)',
    "INSERT INTO homepage_banners(heading,starts_at,ends_at) VALUES('test','2026-02-01','2026-01-01')"
  ]
  await db.beginTransaction()
  try {
    for(const statement of invalid){
      try {await db.query(statement);throw new Error('Invalid feature row accepted.')}
      catch(e){if(e.errno!==4025)throw e}
    }
    try {await db.query("INSERT INTO booking_events(booking_id,action_name) VALUES(1,'test')");throw new Error('Orphan booking event accepted.')}
    catch(e){if(e.errno!==1452)throw e}
    try {await db.query('INSERT INTO booking_schedule_mutex(id) VALUES(1)');throw new Error('Duplicate mutex accepted.')}
    catch(e){if(e.errno!==1062)throw e}
  } finally {await db.rollback()}
  return {checksRejected:invalid.length,foreignKeyRejected:true,duplicatePrimaryRejected:true}
}

async function runPhase(rollback,probe,callback) {
  const identity=migrationIdentity(rollback)
  const stage='probe-'+identity.id
  step='copy '+stage
  const files=await copyData(source,stage)
  let authenticated=false
  try {
    step='starting '+stage
    return await withServer(stage,{migration:identity},async ({inventory})=>{
      if(inventory!==probe.originalInventory)throw new Error('Unexpected grant baseline.')
      step='authentication '+stage
      const db=await authenticate(stage,identity.secret,identity.runner)
      try {
        const privileges=await verifyScope(db,rollback)
        authenticated=true
        step='original checks '+stage
        const before=await inspect(db,probe)
        return await callback({db,identity,before,stage,files,privileges})
      } finally {await db.end()}
    })
  } finally {
    if(authenticated){
      const originalStep=step
      step='retire '+stage
      await withServer(stage,{retire:identity},async({inventory})=>{
        if(inventory!==probe.originalInventory)throw new Error('Grant inventory not restored.')
      })
      step=originalStep
    }
  }
}

async function main() {
  const probe=await readEvidence('fresh-probe')
  if(probe.tests.ownersPassed!==11||!probe.restartAndShutdownVerified)throw new Error('Owner verification is incomplete.')
  const backup=(await verifyFiles(source)).summary
  const sql=await migration(filename)
  const statements=splitMigrationSql(sql)
  if(digest(sql)!==expectedChecksum||statements.length!==12)throw new Error('Migration source changed.')
  const liveBefore=await verifyLiveBaseline(workspace)
  let preMigrationInventory
  const applied=await runPhase(false,probe,async({db,identity,before,stage,files,privileges})=>{
    preMigrationInventory=before
    step='legacy verification'
    const archive=await authenticate(stage,identity.archiveSecret,identity.archive)
    let preserved
    try {
      const present=before.filter(r=>Object.hasOwn(featureTables,r.table)).map(r=>({TABLE_NAME:r.table}))
      preserved=await preserveLegacyTables(archive,present)
    } finally {await archive.end()}
    step='migration execution'
    for(const statement of statements)await db.query(statement)
    step='schema verification'
    const first=await confirmSchema(db,before)
    step='constraint enforcement'
    const enforcement=await checkEnforcement(db)
    await db.execute('INSERT INTO schema_migrations(version_name,checksum) VALUES(?,?)',[filename,expectedChecksum])
    await checkHistory(db,true)
    step='repeat verification'
    const tracked=await recordBaseline(db)
    for(const statement of statements)await db.query(statement)
    const repeated=await confirmSchema(db,before)
    exact(repeated.tables,tracked,'Repeat changed stored records.')
    await checkHistory(db,true)
    return {stage,files,privileges,preMigrationTables:before.length,preserved,schema:first.schema,repeatSchema:repeated.schema,enforcement,
      migration:{file:filename,sha256:expectedChecksum,statements:statements.length,applied:true,repeatExecution:'passed'}}
  })
  console.log({migration:applied.migration,schema:applied.schema})
  const restored=await runPhase(true,probe,async({stage,before,files})=>{
    step='compare restored names, row counts and checksums'
    exact(before,preMigrationInventory,'Restored table inventory differs from pre-migration copy.')
    return {stage,files,existingCloneTables:before.length,rowCountsCompared:before.length,
      existingCloneRowsAndChecksumsMatch:true,tableIntegrityChecks:before.length,migration009MarkerRestored:true,
      migration010MarkerPresent:false,preMigrationSnapshotRestored:true}
  })
  step='final baseline'
  const liveAfter=await verifyLiveBaseline(workspace)
  exact(liveAfter,liveBefore,'Live baseline mismatch.')
  await save('migration010-result',{...applied,port:clonePort,backup,liveAfter,originalGrantsRestored:true})
  await save('rollback-result',{...restored,port:clonePort,liveBaselineUnchanged:true,cloneAccountsAndGrantsMatch:true})
  console.log({restored,liveAfter})
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  main().catch(e=>{
    console.error({step,code:e.code,errno:e.errno,reason:!e.code&&/^[a-z0-9 ,._-]+$/i.test(e.message)?e.message:'Inspect stage and error code.',
      location:e.stack?.split('\n').filter(s=>s.includes('backend/scripts/')).map(s=>s.split('/').pop()).slice(0,3)})
    process.exitCode=1
  })
}
