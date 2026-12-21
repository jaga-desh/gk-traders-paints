import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import dns from 'node:dns'
import { dbOptions } from '../src/config/database.js'
import { env, tidb } from '../src/config/env.js'
import { canonicalTableDdl } from './ddl-normalization.js'
import { compareTableRecords, primaryKeyColumns } from './record-diff.js'
import { connectWithBoundedRetry } from './recovery-connection-diagnostic-core.js'

const backupDir='D:/TiDB_Backups_2026_12_20/gk_traders_paints-readonly-admin-20261220-213044'
const pinnedManifestSha='0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d'
if(!tidb||env.DB_NAME!=='gk_traders_paints'||!env.DB_USER.startsWith('2suzMtMcdCXCuYG.')||!env.DB_USER.endsWith('.gk_app')||!env.DB_PASSWORD||env.DB_TLS!=='true'||env.DB_PORT!==4000)throw new Error('Read-only production backup comparison target guard failed.')
const sha=value=>createHash('sha256').update(value).digest('hex')
const manifestText=await readFile(path.join(backupDir,'manifest.json'),'utf8')
if(sha(manifestText)!==pinnedManifestSha)throw new Error('Protected backup manifest checksum mismatch.')
const manifest=JSON.parse(manifestText)
if(manifest.instanceId!=='10442833085657937003'||manifest.schema!=='gk_traders_paints'||manifest.tableCount!==44||manifest.consistentSnapshot!==true)throw new Error('Protected backup identity or scope mismatch.')
for(const file of manifest.files||[]){const bytes=await readFile(path.join(backupDir,file.file));if(bytes.length!==file.bytes||sha(bytes)!==file.sha256)throw new Error(`Protected backup file integrity mismatch: ${file.file}`)}
const results=[];let connection;let phase='read-only production identity and TLS'
try{
 dns.setDefaultResultOrder('ipv4first')
 const connected=await connectWithBoundedRetry(options=>mysql.createConnection(options),{...dbOptions(),timezone:'local',connectTimeout:20000})
 connection=connected.connection
 const [[identity]]=await connection.query('SELECT DATABASE() schemaName,CURRENT_USER() account,VERSION() version')
 if(identity.schemaName!=='gk_traders_paints'||!String(identity.account).startsWith(env.DB_USER+'@')||!String(identity.version).includes('TiDB')||!connection.connection.stream.authorized)throw new Error('Production identity or TLS check failed.')
 phase='read-only comparison to protected consistent backup'
 const [visible]=await connection.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE'",[env.DB_NAME]);const visibleNames=new Set(visible.map(row=>row.name))
 for(const entry of manifest.tableInventory){if(!visibleNames.has(entry.table)){results.push({table:entry.table,status:'not-visible-to-runtime-account'});continue}
  try{
   const [[ddlRow]]=await connection.query(`SHOW CREATE TABLE \`${entry.table}\``);const ddl=String(Object.values(ddlRow).find(value=>typeof value==='string'&&/^CREATE TABLE/i.test(value))||'')
   const [rows]=await connection.query(`SELECT * FROM \`${entry.table}\``)
   const backupRows=(await readFile(path.join(backupDir,entry.dataFile),'utf8')).split('\n').filter(Boolean).map(JSON.parse)
   const comparison=compareTableRecords(backupRows,rows,entry.columns,primaryKeyColumns(entry.createTableSql))
   results.push({table:entry.table,backupRows:entry.rowCount,currentRows:rows.length,rowCountMatched:rows.length===entry.rowCount,recordChecksumMatched:comparison.matched,added:comparison.added,modified:comparison.modified,missing:comparison.missing,definitionMatched:canonicalTableDdl(ddl,env.DB_NAME)===canonicalTableDdl(entry.createTableSql,env.DB_NAME)})
  }catch(error){if(error.code==='ER_TABLEACCESS_DENIED_ERROR'||error.code==='ER_DBACCESS_DENIED_ERROR'){results.push({table:entry.table,status:'select-denied-to-runtime-account'});continue}throw error}
 }
 const comparable=results.filter(row=>row.status===undefined),unavailable=results.filter(row=>row.status),drift=comparable.filter(row=>!row.rowCountMatched||!row.recordChecksumMatched||!row.definitionMatched)
 const report={capturedAtUtc:new Date().toISOString(),productionInstanceId:'10442833085657937003',schema:'gk_traders_paints',backupCapturedAtUtc:manifest.capturedAtUtc,backupManifestSha256:pinnedManifestSha,backupFilesVerified:(manifest.files||[]).length,tlsVerified:true,visibleTables:visibleNames.size,comparableTables:comparable.length,unavailableTables:unavailable,driftTables:drift.map(({table,rowCountMatched,recordChecksumMatched,definitionMatched,added,modified,missing})=>({table,rowCountMatched,recordChecksumMatched,definitionMatched,added,modified,missing})),tableResults:results.map(({table,status,backupRows,currentRows,rowCountMatched,recordChecksumMatched,definitionMatched,added,modified,missing})=>({table,status,backupRows,currentRows,rowCountMatched,recordChecksumMatched,definitionMatched,added,modified,missing})),dataContentIncluded:false,dbWrites:0,credentialsIncluded:false}
 const evidence=path.resolve('docs/screenshots/deployment-preparation');await mkdir(evidence,{recursive:true});const evidenceName=`tidb-production-backup-drift-${new Date().toISOString().replace(/[-:.TZ]/g,'')}.json`;await writeFile(path.join(evidence,evidenceName),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
 console.log(JSON.stringify({result:'read-only-production-backup-comparison-complete',instanceId:report.productionInstanceId,backupFilesVerified:report.backupFilesVerified,visibleTables:report.visibleTables,comparableTables:report.comparableTables,unavailableTables:unavailable.length,driftTables:drift.length,dbWrites:0,evidence:`docs/screenshots/deployment-preparation/${evidenceName}`}))
}catch(error){console.error(JSON.stringify({result:'blocked',phase,reason:error.code||error.message,dbWrites:0}));process.exitCode=1}finally{await connection?.end()}
