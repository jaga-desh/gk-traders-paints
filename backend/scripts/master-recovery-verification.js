import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { connectRecoveryVerified, diagnosticTarget as target } from './recovery-connection-diagnostic-core.js'
import { canonicalCheckConstraints, canonicalTableDdl } from './ddl-normalization.js'
import { compareTableRecords, primaryKeyColumns } from './record-diff.js'
import { validateBackupRows } from './restore-values.js'

const backupDir='D:/TiDB_Backups_2026_12_20/gk_traders_paints-readonly-admin-20261220-213044'
const manifestSha='0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d'
const migrationName='010_booking_loyalty_banners.sql'
const migrationSha='636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285'
const featureNames=['booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners']
const archive={bookings:'bookings_legacy_pre010',loyalty_transactions:'loyalty_transactions_legacy_pre010'}
const sha=value=>createHash('sha256').update(value).digest('hex')
const report={capturedAtUtc:new Date().toISOString(),instanceId:target.instanceId,schema:target.schema,status:'blocked',checks:[],tableResults:[],discrepancies:[],cloudWrites:0,credentialsIncluded:false,customerValuesIncluded:false}
const record=(name,status,details={})=>{report.checks.push({name,status,...details});if(status==='failed')report.discrepancies.push(name)}
const safe=async(name,run)=>{try{const details=await run();record(name,details?.status||'passed',details||{});return details}catch(error){record(name,'failed',{reason:error.code||error.message});return null}}
const validName=value=>typeof value==='string'&&/^[a-zA-Z0-9_]+$/.test(value)
const sqlName=value=>{if(!validName(value))throw new Error('Unapproved SQL identifier in protected evidence.');return '`'+value+'`'}

let manifest,backupRows,sql
try{
 const text=await readFile(path.join(backupDir,'manifest.json'),'utf8')
 if(sha(text)!==manifestSha)throw new Error('Protected backup manifest checksum mismatch.')
 manifest=JSON.parse(text)
 if(manifest.instanceId!=='10442833085657937003'||manifest.schema!=='gk_traders_paints'||manifest.tableCount!==44||manifest.files.length!==44||manifest.tableInventory.reduce((n,item)=>n+item.rowCount,0)!==126)throw new Error('Protected backup identity, table count or record total mismatch.')
 backupRows={}
 for(const file of manifest.files){if(!validName(file.file.replace(/\.jsonl$/,''))||!file.file.endsWith('.jsonl'))throw new Error('Protected backup file name rejected.');const bytes=await readFile(path.join(backupDir,file.file));if(bytes.length!==file.bytes||sha(bytes)!==file.sha256)throw new Error('Protected backup file checksum mismatch: '+file.file);backupRows[file.file.replace(/\.jsonl$/,'')]=bytes.toString('utf8').split('\n').filter(Boolean).map(JSON.parse)}
 if(validateBackupRows(manifest.tableInventory,backupRows)!==126)throw new Error('Protected backup record inventory mismatch.')
 sql=(await readFile('database/tidb-migrations/'+migrationName,'utf8')).replaceAll('\r\n','\n')
 if(sha(sql)!==migrationSha)throw new Error('Pinned Migration 010 source checksum mismatch.')
 record('protected backup and migration source','passed',{backupFiles:44,originalTables:44,originalRecords:126})
}catch(error){record('protected backup and migration source','failed',{reason:error.message});console.log(JSON.stringify(report));process.exit(1)}

let db
try{
 const connected=await connectRecoveryVerified(process.env.GK_RECOVERY_DIAG_PASSWORD)
 db=connected.connection
 record('recovery identity and TLS','passed',{accountMatched:true,schemaMatched:true,tlsCertificateVerified:true,serverVersion:connected.identity.version,connectionAttempts:connected.attempts,addressFamilies:connected.addressFamilies})
 const [[switches]]=await db.query('SELECT @@foreign_key_checks fkChecks,@@tidb_enable_check_constraint checkEnabled,@@tidb_enable_foreign_key fkEnabled')
 if(Number(switches.fkChecks)!==1||Number(switches.checkEnabled)!==1||Number(switches.fkEnabled)!==1)throw new Error('Foreign key or CHECK enforcement is disabled.')
 record('constraint enforcement','passed')
}catch(error){record('recovery identity and TLS','failed',{reason:error.code||error.message,attempts:error.attempts||1});console.log(JSON.stringify(report));process.exit(1)}

try{
 const [currentTables]=await db.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'")
 const currentNames=new Set(currentTables.map(row=>row.name))
 const expectedOriginal=new Set(manifest.tableInventory.map(entry=>archive[entry.table]||entry.table))
 for(const name of expectedOriginal)if(!currentNames.has(name))record('original table '+name,'failed',{reason:'missing table or legacy archive'})
 for(const entry of manifest.tableInventory){
  const name=archive[entry.table]||entry.table
  if(!currentNames.has(name))continue
  await safe('original table '+entry.table,async()=>{
   const [[ddlRow]]=await db.query(`SHOW CREATE TABLE ${sqlName(name)}`)
   let ddl=String(Object.values(ddlRow).find(value=>typeof value==='string'&&/^CREATE TABLE/i.test(value))||'')
   if(name!==entry.table)ddl=ddl.replace(new RegExp('^CREATE TABLE `'+name+'`'),'CREATE TABLE `'+entry.table+'`')
   if(entry.table==='media_assets')ddl=ddl.replace(/,\s*`media_purpose`[^,\r\n]*/i,'')
   const definitionMatched=canonicalTableDdl(ddl,target.schema)===canonicalTableDdl(entry.createTableSql,target.schema)&&JSON.stringify(canonicalCheckConstraints(ddl))===JSON.stringify(canonicalCheckConstraints(entry.createTableSql))
   const selected=entry.columns.map(sqlName).join(',')
   const [allRows]=await db.query(`SELECT ${selected} FROM ${sqlName(name)}`)
   const isMarker=entry.table==='schema_migrations'
   const additions=isMarker?allRows.filter(row=>row.version_name===migrationName):[]
   const originalRows=isMarker?allRows.filter(row=>row.version_name!==migrationName):allRows
   const diff=compareTableRecords(backupRows[entry.table],originalRows,entry.columns,primaryKeyColumns(entry.createTableSql))
   const result={table:entry.table,actualTable:name,definitionMatched,primaryKeyColumns:diff.primaryKeyColumns,expectedRows:diff.expectedRows,actualRows:diff.actualRows,expectedCanonicalSha256:diff.expectedCanonicalSha256,actualCanonicalSha256:diff.actualCanonicalSha256,added:diff.added,modified:diff.modified,missing:diff.missing,recordMatched:diff.matched,legitimateMigration010Additions:additions.length,status:definitionMatched&&diff.matched&&(isMarker?additions.length===1:true)?'passed':'failed'}
   report.tableResults.push(result)
   return {status:result.status,table:entry.table,definitionMatched,recordMatched:diff.matched,added:diff.added,modified:diff.modified,missing:diff.missing,legitimateMigration010Additions:additions.length}
  })
 }
 record('original table inventory',report.tableResults.length===44?'passed':'failed',{verified:report.tableResults.length,expected:44})
 await safe('Migration 010 marker',async()=>{const [rows]=await db.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',[migrationName]);return {status:rows.length===1&&rows[0].checksum===migrationSha?'passed':'failed',markerCount:rows.length,checksumMatched:rows.length===1&&rows[0].checksum===migrationSha}})
 const statements=sql.split(';').map(item=>item.trim()).filter(Boolean)
 record('read-only idempotency review',statements.length===12&&statements.every(item=>/IF NOT EXISTS/i.test(item)||/^INSERT IGNORE/i.test(item))?'passed':'failed',{statementCount:statements.length,repeatExecutionPerformed:false})
 for(const name of featureNames){
  await safe('feature table '+name,async()=>{
   if(!currentNames.has(name))return {status:'failed',reason:'missing table'}
   const statement=statements.find(item=>new RegExp('CREATE TABLE IF NOT EXISTS\\s+'+name+'\\s*\\(','i').test(item))
   if(!statement)return {status:'failed',reason:'missing source definition'}
   const [[row]]=await db.query(`SHOW CREATE TABLE ${sqlName(name)}`)
   const ddl=String(row['Create Table'])
   const expectedChecks=canonicalCheckConstraints(statement).map(item=>item.expression).sort()
   const actualChecks=canonicalCheckConstraints(ddl)
   const checkMatched=JSON.stringify(actualChecks.map(item=>item.expression).sort())===JSON.stringify(expectedChecks)&&actualChecks.every(item=>item.enforcement!=='not-enforced')
   const expectedIndexes=[...statement.matchAll(/\bINDEX\s+([a-z0-9_]+)\s*\(([^)]+)\)/gi)].map(match=>({name:match[1],columns:match[2].split(',').map(col=>col.trim().replaceAll('`',''))}))
   const [indexRows]=await db.execute('SELECT INDEX_NAME name,SEQ_IN_INDEX position,COLUMN_NAME columnName FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[name])
   const indexesMatched=expectedIndexes.every(index=>{const actual=indexRows.filter(row=>row.name===index.name).sort((a,b)=>Number(a.position)-Number(b.position)).map(row=>row.columnName);return JSON.stringify(actual)===JSON.stringify(index.columns)})
   const expectedFks=[...statement.matchAll(/\bCONSTRAINT\s+(\w+)\s+FOREIGN KEY\s*\(([^)]+)\)\s+REFERENCES\s+(\w+)\s*\(([^)]+)\)/gi)].map(match=>({name:match[1],column:match[2].replaceAll('`','').trim(),parent:match[3],parentColumn:match[4].replaceAll('`','').trim()}))
   const [fks]=await db.execute('SELECT CONSTRAINT_NAME name,COLUMN_NAME columnName,REFERENCED_TABLE_SCHEMA parentSchema,REFERENCED_TABLE_NAME parentTable,REFERENCED_COLUMN_NAME parentColumn FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND REFERENCED_TABLE_NAME IS NOT NULL',[name])
   const fksMatched=fks.length===expectedFks.length&&expectedFks.every(fk=>fks.some(row=>row.name===fk.name&&row.columnName===fk.column&&row.parentSchema===target.schema&&row.parentTable===fk.parent&&row.parentColumn===fk.parentColumn))
   return {status:checkMatched&&indexesMatched&&fksMatched?'passed':'failed',checkMatched,indexesMatched,fksMatched,checkCount:actualChecks.length,namedIndexCount:expectedIndexes.length,foreignKeyCount:fks.length}
  })
 }
 await safe('all foreign key orphans',async()=>{
  const [fks]=await db.execute('SELECT TABLE_NAME childTable,CONSTRAINT_NAME constraintName,COLUMN_NAME childColumn,REFERENCED_TABLE_SCHEMA parentSchema,REFERENCED_TABLE_NAME parentTable,REFERENCED_COLUMN_NAME parentColumn FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION')
  const groups=new Map();for(const row of fks){const key=row.childTable+'|'+row.constraintName;const group=groups.get(key)||{child:row.childTable,parent:row.parentTable,parentSchema:row.parentSchema,pairs:[]};group.pairs.push([row.childColumn,row.parentColumn]);groups.set(key,group)}
  let orphanRows=0;let crossSchema=0
  for(const group of groups.values()){if(group.parentSchema!==target.schema){crossSchema++;continue}const join=group.pairs.map(([child,parent])=>`c.${sqlName(child)}=p.${sqlName(parent)}`).join(' AND '),nonNull=group.pairs.map(([child])=>`c.${sqlName(child)} IS NOT NULL`).join(' AND ');const [[row]]=await db.query(`SELECT COUNT(*) total FROM ${sqlName(group.child)} c LEFT JOIN ${sqlName(group.parent)} p ON ${join} WHERE ${nonNull} AND p.${sqlName(group.pairs[0][1])} IS NULL`);orphanRows+=Number(row.total)}
  return {status:orphanRows===0&&crossSchema===0?'passed':'failed',foreignKeys:groups.size,orphanRows,crossSchema}
 })
 await safe('other recovery schema baselines',async()=>{
  const baseline=JSON.parse(await readFile('docs/screenshots/recovery-verification/tidb-recovery-readonly-inventory.json','utf8'))
  if(baseline.recoveryInstanceId!==target.instanceId)throw new Error('Recovery baseline identity mismatch.')
  const differences=[]
  for(const summary of baseline.schemaSummaries.filter(item=>item.tableCount>0&&item.schema!==target.schema)){
   const schema=sqlName(summary.schema)
   const [tables]=await db.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[summary.schema])
   if(tables.length!==summary.tableCount)differences.push({schema:summary.schema,kind:'table-count',expected:summary.tableCount,actual:tables.length})
   for(const table of tables){
    const [[count]]=await db.query(`SELECT COUNT(*) total FROM ${schema}.${sqlName(table.name)}`)
    if(Number(count.total)!==summary.rowCounts[table.name])differences.push({schema:summary.schema,table:table.name,kind:'row-count',expected:summary.rowCounts[table.name],actual:Number(count.total)})
    const [[ddlRow]]=await db.query(`SHOW CREATE TABLE ${schema}.${sqlName(table.name)}`)
    const ddl=String(ddlRow['Create Table'])
    if(sha(ddl)!==summary.definitionsSha256[table.name]){
     const peer=baseline.schemaSummaries.find(item=>item.schema!==summary.schema&&item.definitionsSha256?.[table.name]===summary.definitionsSha256[table.name])
     let equivalent=false
     if(peer){const [[peerDdlRow]]=await db.query(`SHOW CREATE TABLE ${sqlName(peer.schema)}.${sqlName(table.name)}`);const peerDdl=String(peerDdlRow['Create Table']);equivalent=canonicalTableDdl(ddl,summary.schema)===canonicalTableDdl(peerDdl,peer.schema)&&JSON.stringify(canonicalCheckConstraints(ddl))===JSON.stringify(canonicalCheckConstraints(peerDdl))}
     if(!equivalent)differences.push({schema:summary.schema,table:table.name,kind:'definition-hash',classification:'material difference or no authoritative semantic comparator'})
    }
   }
   const [[indexes]]=await db.execute('SELECT COUNT(*) total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=?',[summary.schema])
   const [[fks]]=await db.execute('SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL',[summary.schema])
   if(Number(indexes.total)!==summary.indexEntryCount)differences.push({schema:summary.schema,kind:'index-count',expected:summary.indexEntryCount,actual:Number(indexes.total)})
   if(Number(fks.total)!==summary.foreignKeyCount)differences.push({schema:summary.schema,kind:'foreign-key-count',expected:summary.foreignKeyCount,actual:Number(fks.total)})
  }
  return {status:differences.length?'failed':'passed',schemasCompared:baseline.schemaSummaries.filter(item=>item.tableCount>0&&item.schema!==target.schema).map(item=>item.schema),differences,recordLevelBaselineAvailable:false}
 })
}finally{await db.end()}

report.status=report.discrepancies.length?'failed':'passed'
report.summary={checks:report.checks.length,passed:report.checks.filter(item=>item.status==='passed').length,failed:report.checks.filter(item=>item.status==='failed').length,originalTablesCompared:report.tableResults.length,originalRecordsExpected:126,originalRecordsCompared:report.tableResults.reduce((total,item)=>total+item.actualRows,0),allOriginalRecordsMatched:report.tableResults.length===44&&report.tableResults.every(item=>item.recordMatched)}
const evidenceDir=path.resolve('docs/screenshots/recovery-verification');await mkdir(evidenceDir,{recursive:true});const evidenceName=`migration010-master-${new Date().toISOString().replace(/[-:.TZ]/g,'')}.json`;await writeFile(path.join(evidenceDir,evidenceName),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({result:'master-read-only-verification-complete',status:report.status,summary:report.summary,evidence:`docs/screenshots/recovery-verification/${evidenceName}`,cloudWrites:0}))
if(report.status!=='passed')process.exitCode=1
