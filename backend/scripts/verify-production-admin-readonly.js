import { createHash } from 'node:crypto'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import path from 'node:path'
import { connectProductionVerified, productionDiagnosticTarget as target } from './recovery-connection-diagnostic-core.js'
import { canonicalTableDdl,canonicalCheckConstraints } from './ddl-normalization.js'
import { compareTableRecords,primaryKeyColumns } from './record-diff.js'

const backupDir='D:/TiDB_Backups_2026_12_20/gk_traders_paints-readonly-admin-20261220-213044'
const manifestHash='0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d'
const password=process.env.GK_PRODUCTION_ADMIN_PASSWORD
const sha=value=>createHash('sha256').update(value).digest('hex')
if(process.argv.includes('--self-test')){
 if(password!=='test#:@/%?&+\\ \u00fc')throw new Error('Production administrator password forwarding failed.')
 console.log(JSON.stringify({result:'production-admin-forwarding-self-test-passed',cloudConnections:0,cloudWrites:0}))
}else{
 if(!password)throw new Error('A private production administrator password is required.')
 const text=await readFile(path.join(backupDir,'manifest.json'),'utf8')
 if(sha(text)!==manifestHash)throw new Error('Protected production backup manifest checksum mismatch.')
 const manifest=JSON.parse(text)
 if(manifest.instanceId!==target.instanceId||manifest.schema!==target.schema||manifest.tableCount!==44)throw new Error('Protected production baseline identity mismatch.')
 for(const file of manifest.files){const bytes=await readFile(path.join(backupDir,file.file));if(bytes.length!==file.bytes||sha(bytes)!==file.sha256)throw new Error('Protected backup file checksum mismatch: '+file.file)}
 let db
 const report={capturedAtUtc:new Date().toISOString(),instanceId:target.instanceId,schema:target.schema,backupManifestSha256:manifestHash,backupCapturedAtUtc:manifest.capturedAtUtc,backupFilesVerified:44,status:'blocked',tableResults:[],discrepancies:[],cloudWrites:0,credentialsIncluded:false,customerValuesIncluded:false}
 try{
  const connected=await connectProductionVerified(password)
  db=connected.connection
  const [[identity]]=await db.query('SELECT DATABASE() selectedSchema,CURRENT_USER() account,VERSION() version')
  if(identity.selectedSchema!==target.schema||!String(identity.account).startsWith(target.user+'@')||!String(identity.version).includes('TiDB')||db.connection.stream.authorized!==true)throw new Error('Production instance or TLS identity mismatch.')
  report.tlsCertificateVerified=true;report.connectionAttempts=connected.attempts
  report.addressFamilies=connected.addressFamilies
  const [[settings]]=await db.query('SELECT @@foreign_key_checks fkChecks,@@tidb_enable_check_constraint checksEnabled,@@tidb_enable_foreign_key foreignKeysEnabled')
  report.constraintsEnabled=Number(settings.fkChecks)===1&&Number(settings.checksEnabled)===1&&Number(settings.foreignKeysEnabled)===1
  if(!report.constraintsEnabled)report.discrepancies.push({kind:'constraint-enforcement-disabled'})
  const [grantRows]=await db.query('SHOW GRANTS')
  report.grantRows=grantRows.length
  report.grantScopes=[...new Set(grantRows.map(row=>String(Object.values(row)[0]).match(/\sON\s+(.+?)\s+TO\s/i)?.[1]||'unparsed'))]
  const [tables]=await db.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE'",[target.schema]);const names=new Set(tables.map(row=>row.name))
  if(names.has('schema_migrations')){const [marker]=await db.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',['010_booking_loyalty_banners.sql']);report.productionMigration010MarkerPresent=marker.length>0;if(marker.length)report.discrepancies.push({kind:'unexpected-production-migration010-marker'})}
  else report.productionMigration010MarkerPresent=null
  const [[indexCount]]=await db.execute('SELECT COUNT(*) total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=?',[target.schema]);report.indexEntries=Number(indexCount.total)
  const [[foreignKeyCount]]=await db.execute('SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL',[target.schema]);report.foreignKeyColumns=Number(foreignKeyCount.total)
  const [[constraintCount]]=await db.execute('SELECT COUNT(*) total FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=?',[target.schema]);report.tableConstraints=Number(constraintCount.total)
  report.legacyTableNames={bookings:names.has('bookings'),loyaltyTransactions:names.has('loyalty_transactions')}
  for(const entry of manifest.tableInventory){
   if(!names.has(entry.table)){report.discrepancies.push({table:entry.table,kind:'missing-table'});continue}
   try{
    const [[ddlRow]]=await db.query(`SHOW CREATE TABLE \`${entry.table}\``);const ddl=String(ddlRow['Create Table'])
    const [actual]=await db.query(`SELECT ${entry.columns.map(name=>`\`${name}\``).join(',')} FROM \`${entry.table}\``)
    const backup=(await readFile(path.join(backupDir,entry.dataFile),'utf8')).split('\n').filter(Boolean).map(JSON.parse)
    const comparison=compareTableRecords(backup,actual,entry.columns,primaryKeyColumns(entry.createTableSql))
    const definitionMatched=canonicalTableDdl(ddl,target.schema)===canonicalTableDdl(entry.createTableSql,target.schema)&&JSON.stringify(canonicalCheckConstraints(ddl))===JSON.stringify(canonicalCheckConstraints(entry.createTableSql))
    const row={table:entry.table,definitionMatched,recordsMatched:comparison.matched,backupRows:entry.rowCount,currentRows:actual.length,added:comparison.added,modified:comparison.modified,missing:comparison.missing}
    report.tableResults.push(row)
    if(!definitionMatched||!comparison.matched)report.discrepancies.push(row)
   }catch(error){report.discrepancies.push({table:entry.table,kind:'inspection-error',reason:error.code||error.name})}
  }
  report.tableCount=names.size;report.tablesCompared=report.tableResults.length;report.status=report.discrepancies.length?'changed':'matched'
  const evidenceDir=path.resolve('docs/screenshots/deployment-preparation');await mkdir(evidenceDir,{recursive:true});const evidenceName=`tidb-production-admin-inventory-${new Date().toISOString().replace(/[-:.TZ]/g,'')}.json`;await writeFile(path.join(evidenceDir,evidenceName),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({result:'read-only-production-admin-inventory-complete',status:report.status,tablesCompared:report.tablesCompared,discrepancies:report.discrepancies.length,evidence:`docs/screenshots/deployment-preparation/${evidenceName}`,cloudWrites:0}))
  if(report.status!=='matched')process.exitCode=2
 }catch(error){console.error(JSON.stringify({result:'blocked',phase:'production administrator identity and read-only inventory',reason:error.code||error.message,attempts:error.attempts||1,cloudWrites:0}));process.exitCode=1}finally{await db?.end()}
}
