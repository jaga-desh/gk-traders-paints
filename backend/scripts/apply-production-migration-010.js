import dns from 'node:dns'
import mysql from 'mysql2/promise'
import { connectWithBoundedRetry } from './recovery-connection-diagnostic-core.js'
import { assertProductionMigrationGrants,assertProductionMigrationIdentity,loadProductionMigrationEvidence,productionMigrationTarget as target,verifyProductionMigrationBaseline } from './production-migration010-guard.js'
import { compareTableRecords,primaryKeyColumns } from './record-diff.js'
import { canonicalCheckConstraints } from './ddl-normalization.js'

const modes=['--preflight-only','--execute-approved','--verify-only'].filter(flag=>process.argv.includes(flag))
if(modes.length!==1)throw new Error('Choose exactly one production migration mode.')
const mode=modes[0]==='--preflight-only'?'preflight':modes[0]==='--execute-approved'?'execute':'verify'
const user=process.env.GK_PROD_MIGRATION_USER||''
const password=process.env.GK_PROD_MIGRATION_PASSWORD||''
if(!password||!/^2suzMtMcdCXCuYG\.gk_mig_[a-z0-9_]+$/.test(user))throw new Error('A private, restricted production migration identity is required.')
if(mode==='execute'&&(process.env.GK_PROD_MIGRATION_APPROVAL!=='APPROVED-010-10442833085657937003'||!process.env.GK_PROD_RECOVERY_POINT))throw new Error('Separate production migration approval and verified recovery point are required.')

const backup=await loadProductionMigrationEvidence({backupDirectory:process.env.GK_PROD_BACKUP_DIR||'',backupManifestSha256:process.env.GK_PROD_BACKUP_SHA256||''})
dns.setDefaultResultOrder('ipv4first')
const options={host:target.host,port:target.port,user,password,connectTimeout:20000,multipleStatements:false,
  supportBigNumbers:true,bigNumberStrings:true,timezone:'local',ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}}
let db,phase='connect and verify production identity',writesMayHaveOccurred=false
async function verifyAfterMigration(db){
  const discrepancies=[]
  const archives=['bookings','loyalty_transactions']
  for(const entry of backup.manifest.tableInventory){
    const actualName=archives.includes(entry.table)?entry.table+'_legacy_pre010':entry.table
    const [rows]=await db.query(`SELECT ${entry.columns.map(name=>'`'+name+'`').join(',')} FROM \`${actualName}\``)
    const originals=entry.table==='schema_migrations'?rows.filter(row=>row.version_name!==target.migration):rows
    const diff=compareTableRecords(backup.rows[entry.table],originals,entry.columns,primaryKeyColumns(entry.createTableSql))
    if(!diff.matched)discrepancies.push({table:entry.table,kind:'original-record-difference',added:diff.added,modified:diff.modified,missing:diff.missing})
  }
  const names=['booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners']
  const [[features]]=await db.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN ('+names.map(()=>'?').join(',')+')',[target.schema,...names])
  const [fks]=await db.execute('SELECT TABLE_NAME child,CONSTRAINT_NAME name,COLUMN_NAME childColumn,REFERENCED_TABLE_SCHEMA parentSchema,REFERENCED_TABLE_NAME parent,REFERENCED_COLUMN_NAME parentColumn FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[target.schema])
  const [indexes]=await db.execute('SELECT TABLE_NAME tableName,INDEX_NAME name,SEQ_IN_INDEX position,COLUMN_NAME columnName FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME IN ('+names.map(()=>'?').join(',')+')',[target.schema,...names])
  const expectedIndexes=['idx_bookings_schedule_status','idx_bookings_phone_created','idx_booking_event_history','idx_loyalty_members_status_created','idx_loyalty_rewards_status_cost','idx_loyalty_redemption_history','idx_loyalty_tx_history','idx_home_banner_public']
  const [marker]=await db.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',[target.migration])
  const [[purpose]]=await db.execute("SELECT COLUMN_TYPE type,IS_NULLABLE nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='media_assets' AND COLUMN_NAME='media_purpose'",[target.schema])
  if(Number(features.total)!==9)discrepancies.push({kind:'feature-table-count',actual:Number(features.total)})
  if(fks.filter(row=>names.includes(row.child)).length!==13||fks.some(row=>row.parentSchema!==target.schema))discrepancies.push({kind:'feature-foreign-key-mismatch'})
  let checkCount=0
  for(const name of names){
    const statement=backup.statements.find(item=>new RegExp('CREATE TABLE IF NOT EXISTS\\s+'+name+'\\s*\\(','i').test(item))
    if(!statement){discrepancies.push({table:name,kind:'migration-source-definition-missing'});continue}
    const [[row]]=await db.query(`SHOW CREATE TABLE \`${name}\``)
    const expected=canonicalCheckConstraints(statement).map(item=>item.expression).sort()
    const actual=canonicalCheckConstraints(String(row['Create Table']))
    checkCount+=actual.length
    if(JSON.stringify(expected)!==JSON.stringify(actual.map(item=>item.expression).sort())||actual.some(item=>item.enforcement==='not-enforced'))discrepancies.push({table:name,kind:'feature-check-mismatch'})
    const declaredIndexes=[...statement.matchAll(/\bINDEX\s+([a-z0-9_]+)\s*\(([^)]+)\)/gi)].map(match=>({name:match[1],columns:match[2].split(',').map(col=>col.trim().replaceAll('`',''))}))
    for(const index of declaredIndexes){const columns=indexes.filter(item=>item.tableName===name&&item.name===index.name).sort((a,b)=>Number(a.position)-Number(b.position)).map(item=>item.columnName);if(JSON.stringify(columns)!==JSON.stringify(index.columns))discrepancies.push({table:name,index:index.name,kind:'feature-index-mismatch'})}
    const declaredFks=[...statement.matchAll(/\bCONSTRAINT\s+(\w+)\s+FOREIGN KEY\s*\(([^)]+)\)\s+REFERENCES\s+(\w+)\s*\(([^)]+)\)/gi)]
    for(const fk of declaredFks){const actualFk=fks.find(item=>item.child===name&&item.name===fk[1]&&item.childColumn===fk[2].replaceAll('`','').trim()&&item.parent===fk[3]&&item.parentColumn===fk[4].replaceAll('`','').trim()&&item.parentSchema===target.schema);if(!actualFk)discrepancies.push({table:name,constraint:fk[1],kind:'feature-foreign-key-mismatch'})}
  }
  if(checkCount!==7)discrepancies.push({kind:'feature-check-count',actual:checkCount})
  if(expectedIndexes.some(name=>!indexes.some(row=>row.name===name)))discrepancies.push({kind:'named-index-missing'})
  if(marker.length!==1||marker[0].checksum!==target.checksum)discrepancies.push({kind:'migration010-marker-mismatch'})
  if(!purpose||String(purpose.type).toLowerCase()!=='varchar(32)'||purpose.nullable!=='YES')discrepancies.push({kind:'media-purpose-column-mismatch'})
  const groups=new Map()
  for(const row of fks){const key=row.child+'|'+row.name;const group=groups.get(key)||{child:row.child,parent:row.parent,pairs:[]};group.pairs.push([row.childColumn,row.parentColumn]);groups.set(key,group)}
  let orphanRows=0
  for(const group of groups.values()){
    const join=group.pairs.map(([child,parent])=>`c.\`${child}\`=p.\`${parent}\``).join(' AND ')
    const nonNull=group.pairs.map(([child])=>`c.\`${child}\` IS NOT NULL`).join(' AND ')
    const [[row]]=await db.query(`SELECT COUNT(*) total FROM \`${group.child}\` c LEFT JOIN \`${group.parent}\` p ON ${join} WHERE ${nonNull} AND p.\`${group.pairs[0][1]}\` IS NULL`)
    orphanRows+=Number(row.total)
  }
  if(orphanRows!==0)discrepancies.push({kind:'foreign-key-orphans',count:orphanRows})
  const idempotentSource=backup.statements.every(item=>/IF NOT EXISTS/i.test(item)||/^INSERT IGNORE/i.test(item))
  if(!idempotentSource)discrepancies.push({kind:'source-idempotency-review-failed'})
  return {status:discrepancies.length?'failed':'passed',originalTablesCompared:44,originalRecordsExpected:backup.manifest.tableInventory.reduce((n,item)=>n+item.rowCount,0),featureTables:Number(features.total),foreignKeys:fks.length,featureChecks:checkCount,namedIndexesExpected:expectedIndexes.length,orphanRows,idempotentSource,repeatExecutionPerformed:false,discrepancies}
}
try{
  const connected=await connectWithBoundedRetry(value=>mysql.createConnection(value),options)
  db=connected.connection
  const [[identity]]=await db.query('SELECT CURRENT_USER() account,VERSION() version,DATABASE() selectedSchema')
  const stream=db.connection.stream
  assertProductionMigrationIdentity({account:identity.account,version:identity.version,selectedSchema:identity.selectedSchema,tlsAuthorized:stream.authorized,tlsCipher:stream.getCipher?.()?.name,user})
  const [[schema]]=await db.execute('SELECT COUNT(*) total FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[target.schema])
  if(Number(schema.total)!==1)throw new Error('Pinned production schema is unavailable.')
  await db.query('USE `gk_traders_paints`')
  const [[selected]]=await db.query('SELECT DATABASE() schemaName')
  if(selected.schemaName!==target.schema)throw new Error('Pinned production schema selection failed.')
  phase='verify schema-scoped migration grants'
  const [grants]=await db.query('SHOW GRANTS')
  assertProductionMigrationGrants(grants)
  phase='compare all protected production tables and migration prerequisites'
  const before=mode==='verify'?null:await verifyProductionMigrationBaseline(db,backup)
  if(mode==='verify'){
    phase='read-only Migration 010 post-verification'
    const after=await verifyAfterMigration(db)
    console.log(JSON.stringify({result:'production-migration010-readonly-verification',instanceId:target.instanceId,schema:target.schema,checksum:target.checksum,tlsCertificateVerified:true,cloudWrites:0,...after}))
    if(after.status!=='passed')process.exitCode=2
  }else
  if(before.status!=='passed'){
    console.error(JSON.stringify({result:'blocked',phase,instanceId:target.instanceId,schema:target.schema,findings:before.findings,tablesMatched:before.tablesMatched,cloudWrites:0}))
    process.exitCode=2
  }else if(mode==='preflight'){
    console.log(JSON.stringify({result:'production-migration010-preflight-passed',instanceId:target.instanceId,schema:target.schema,checksum:target.checksum,tablesMatched:before.tablesMatched,originalRecords:backup.manifest.tableInventory.reduce((n,item)=>n+item.rowCount,0),legacyToArchive:before.legacyToArchive,prerequisiteMarkersChecked:before.prerequisiteMarkersChecked,tlsCertificateVerified:true,connectionAttempts:connected.attempts,cloudWrites:0}))
  }else{
    if(before.legacyToArchive.join(',')!=='bookings,loyalty_transactions')throw new Error('Reviewed legacy archive plan changed.')
    phase='archive verified legacy tables'
    for(const table of before.legacyToArchive){writesMayHaveOccurred=true;await db.query(`RENAME TABLE \`${table}\` TO \`${table}_legacy_pre010\``)}
    phase='execute pinned Migration 010 statements'
    for(const statement of backup.statements){writesMayHaveOccurred=true;await db.query(statement)}
    phase='record Migration 010 checksum'
    writesMayHaveOccurred=true
    await db.execute('INSERT INTO schema_migrations (version_name,checksum) VALUES (?,?)',[target.migration,target.checksum])
    phase='verify original records and feature structures'
    const after=await verifyAfterMigration(db)
    if(after.status!=='passed')throw Object.assign(new Error('Production Migration 010 postconditions failed; retain partial-DDL evidence and stop.'),{discrepancies:after.discrepancies})
    console.log(JSON.stringify({result:'production-migration010-executed-and-verified',instanceId:target.instanceId,schema:target.schema,checksum:target.checksum,writesMayHaveOccurred:true,...after}))
  }
}catch(error){
  console.error(JSON.stringify({result:'blocked',phase,reason:error.code||error.message,discrepancies:error.discrepancies||undefined,writesMayHaveOccurred}))
  process.exitCode=1
}finally{await db?.end()}
