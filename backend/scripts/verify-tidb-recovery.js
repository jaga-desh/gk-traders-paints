import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { recoveryTarget, verifyRecoveryIdentity, isRestoredApplicationSchema } from './tidb-recovery-identity.js'
const host=process.env.GK_RECOVERY_HOST||''
const user=process.env.GK_RECOVERY_USER||''
const password=process.env.GK_RECOVERY_PASSWORD||''
if(host!==recoveryTarget.host||user!==recoveryTarget.user||user===recoveryTarget.productionUser||!password){throw new Error('Recovery target guard rejected host, administrator identity, or missing private password.')}
const connectionOptions={host,port:4000,user,password,connectTimeout:15000,multipleStatements:false,
  ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}}
if(process.argv.includes('--self-test')){
  if(host!==recoveryTarget.host||user!==recoveryTarget.user||
     connectionOptions.database!==undefined||connectionOptions.ssl.rejectUnauthorized!==true||
     connectionOptions.ssl.verifyIdentity!==true||!password.includes('#:@/%?&+')){
    throw new Error('Recovery verifier PowerShell credential/TLS self-test failed.')
  }
  console.log('PowerShell 5.1 recovery verifier self-test passed; no cloud connection attempted.')
  process.exit(0)
}
let db
let phase='connect and verify recovery identity'
try{
  db=await mysql.createConnection(connectionOptions)
  const [[identity]]=await db.query('SELECT 1 one,DATABASE() selectedSchema,CURRENT_USER() account,VERSION() serverVersion')
  const socket=db.connection.stream
  const cipher=socket.getCipher?.()?.name||''
  const identityResult=verifyRecoveryIdentity({host,port:4000,user,authenticatedAccount:identity.account,
    serverVersion:identity.serverVersion,tlsAuthorized:socket.authorized,cipher})
  if(Number(identity.one)!==1||identity.selectedSchema!==null||!identityResult.verified){
    throw new Error('Recovery identity, no-default-schema, TiDB server, or certificate-verified TLS check failed.')
  }
  phase='enumerate restored schemas'
  const [schemaRows]=await db.query("SELECT SCHEMA_NAME name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME NOT IN ('mysql','information_schema','performance_schema','sys') ORDER BY SCHEMA_NAME")
  const schemaNames=schemaRows.map(row=>row.name)
  const summaries=[]
  for(const schema of schemaNames){
    phase='inspect schema '+schema
    const [tables]=await db.execute("SELECT TABLE_NAME name,ENGINE engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[schema])
    const [columns]=await db.execute('SELECT TABLE_NAME tableName,COLUMN_NAME columnName,COLUMN_TYPE columnType,IS_NULLABLE nullable,COLUMN_DEFAULT defaultValue FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,ORDINAL_POSITION',[schema])
    const [indexes]=await db.execute('SELECT TABLE_NAME tableName,INDEX_NAME indexName,NON_UNIQUE nonUnique,SEQ_IN_INDEX sequenceNo,COLUMN_NAME columnName FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX',[schema])
    const [foreignKeys]=await db.execute('SELECT TABLE_NAME tableName,CONSTRAINT_NAME constraintName,COLUMN_NAME columnName,REFERENCED_TABLE_NAME referencedTable,REFERENCED_COLUMN_NAME referencedColumn FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[schema])
    const [constraints]=await db.execute("SELECT TABLE_NAME tableName,CONSTRAINT_NAME constraintName,CONSTRAINT_TYPE type FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,CONSTRAINT_NAME",[schema])
    const tableRows={}
    for(const {name} of tables){const [[row]]=await db.query(`SELECT COUNT(*) total FROM \`${schema}\`.\`${name}\``);tableRows[name]=Number(row.total)}
    const markers={}
    for(const markerTable of ['schema_migrations','phase12_schema_reconciliations','phase13_admin_migrations']){
      if(tables.some(row=>row.name===markerTable)){
        const [rows]=await db.query(`SELECT * FROM \`${schema}\`.\`${markerTable}\``)
        markers[markerTable]=rows.filter(row=>/^(007|008|009|010|007_|008_|009_|010_)/i.test(String(row.version_name||row.version||'')))
          .map(row=>({version:row.version_name||row.version,checksum:row.checksum||null}))
      }
    }
    const definitionHashes={}
    for(const {name} of tables){const [rows]=await db.query(`SHOW CREATE TABLE \`${schema}\`.\`${name}\``);definitionHashes[name]=createHash('sha256').update(String(Object.values(rows[0])[1])).digest('hex')}
    const candidateScore={expectedTableCount:tables.length===44,hasProducts:tables.some(row=>row.name==='products'),
      hasBrands:tables.some(row=>row.name==='brands'),hasCategories:tables.some(row=>row.name==='categories'),
      hasUsers:tables.some(row=>row.name==='users'),hasMigrations:Object.keys(markers).length>0,
      hasRuntimeSettings:tables.some(row=>row.name==='business_settings'||row.name==='website_settings')}
    summaries.push({schema,tableCount:tables.length,tableNames:tables.map(row=>row.name),engines:tables.every(row=>String(row.engine).toLowerCase()==='innodb')?'all InnoDB':'mixed or unknown',rowCounts:tableRows,
      columnCount:columns.length,indexEntryCount:indexes.length,foreignKeyCount:foreignKeys.length,constraintTypeCounts:constraints.reduce((acc,row)=>(acc[row.type]=(acc[row.type]||0)+1,acc),{}),
      migrationMarkers:markers,candidateScore,definitionsSha256:definitionHashes,metadataSha256:createHash('sha256').update(JSON.stringify({columns,indexes,foreignKeys,constraints})).digest('hex')})
  }
  phase='inspect account and permission visibility'
  let accountInventory={available:false,reason:'privileged account tables unavailable'}
  try{
    const [accounts]=await db.query('SELECT User user,Host host FROM mysql.user ORDER BY User,Host')
    const grants=[]
    for(const account of accounts){try{const [rows]=await db.query('SHOW GRANTS FOR ?@?',[account.user,account.host]);grants.push({user:account.user,host:account.host,grantCount:rows.length,grants:rows.map(row=>String(Object.values(row)[0]).replace(/IDENTIFIED BY PASSWORD .*/i,'IDENTIFIED BY PASSWORD [REDACTED]'))})}catch(error){grants.push({user:account.user,host:account.host,inventoryError:error.code||'unavailable'})}}
    accountInventory={available:true,accounts:accounts.map(({user,host})=>({user,host})),grants}
  }catch(error){accountInventory={available:false,reason:error.code||'privileged account tables unavailable'}}
  const expectedCounts={tables:36,logicalBackupBytes:64068,logicalBackupSha256:'b0f0aca98075d4d989db246a4cb5d35fdc4360464a82a531a272c3178cf4718a',snapshotUtc:'2026-12-19T18:00:30Z'}
  const candidates=summaries.filter(summary=>isRestoredApplicationSchema(summary)&&summary.candidateScore.hasProducts&&summary.candidateScore.hasBrands&&summary.candidateScore.hasCategories&&summary.candidateScore.hasUsers&&summary.candidateScore.hasMigrations&&summary.candidateScore.hasRuntimeSettings)
  const report={capturedAt:new Date().toISOString(),recoveryInstance:identityResult.instance,recoveryInstanceId:identityResult.instanceId,identityEvidence:identityResult.independentIdSource,target:{host,port:4000,account:user,clusterIdentityMatched:true,productionClusterIdentityRejected:true,serverVersion:identity.serverVersion,tlsCertificateVerified:true,tlsCipher:cipher,defaultSchema:null,monthlySpendLimitUsd:0},backup:{snapshotUtc:expectedCounts.snapshotUtc,logicalBackupEvidence:expectedCounts,verification:'metadata comparison only; exact snapshot row counts must be supplied if provider exposes them'},schemas:schemaNames,productionSchemaCandidates:candidates.map(summary=>summary.schema),schemaSummaries:summaries,accountInventory,cloudWrites:0,credentialsIncluded:false}
  const evidenceDirectory=path.resolve(import.meta.dirname,'../../docs/screenshots/recovery-verification')
  await mkdir(evidenceDirectory,{recursive:true})
  const evidencePath=path.join(evidenceDirectory,'tidb-recovery-readonly-inventory.json')
  const evidence={...report,sha256:createHash('sha256').update(JSON.stringify(report)).digest('hex')}
  await writeFile(evidencePath,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({result:'verified read-only inventory',recoveryInstance:report.recoveryInstance,recoveryInstanceId:report.recoveryInstanceId,tlsCertificateVerified:true,productionClusterIdentityRejected:true,schemas:schemaNames,candidates:report.productionSchemaCandidates,summary:report.schemaSummaries.map(({schema,tableCount,indexEntryCount,foreignKeyCount,candidateScore})=>({schema,tableCount,indexEntryCount,foreignKeyCount,candidateScore})),accountInventoryAvailable:accountInventory.available,cloudWrites:0,evidencePath}))
}catch(error){console.error(JSON.stringify({result:'blocked',phase,reason:error.code||error.message,cloudWrites:0}));process.exitCode=1}
finally{await db?.end()}
