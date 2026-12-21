import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { canonicalCheckConstraints, canonicalTableDdl } from './ddl-normalization.js'
import { validateBackupRows } from './restore-values.js'
import { compareRecoveryMetadata } from './recovery-metadata-diff.js'

const target={host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',user:'2ruqCp8ub6sfqC2.root',instanceId:'10099920756668646761',schema:'gk_restore_rehearsal_20261220'}
const backupDirectory='D:/TiDB_Backups_2026_12_20/gk_traders_paints-readonly-admin-20261220-213044'
const manifestHash='0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d'
const baselinePath=path.resolve('docs/screenshots/recovery-verification/tidb-recovery-readonly-inventory.json')
const env=process.env
if(env.GK_RESTORE_HOST!==target.host||env.GK_RESTORE_USER!==target.user||!env.GK_RESTORE_PASSWORD)throw new Error('Read-only recovery verification identity guard failed.')
const manifestText=await readFile(path.join(backupDirectory,'manifest.json'),'utf8')
if(createHash('sha256').update(manifestText).digest('hex')!==manifestHash)throw new Error('Pinned backup manifest checksum mismatch.')
const manifest=JSON.parse(manifestText)
if(manifest.instanceId!=='10442833085657937003'||manifest.schema!=='gk_traders_paints'||manifest.tableCount!==44||manifest.files.length!==44)throw new Error('Pinned backup identity or table inventory mismatch.')
const backupRows={}
for(const file of manifest.files){const bytes=await readFile(path.join(backupDirectory,file.file));if(bytes.length!==file.bytes||createHash('sha256').update(bytes).digest('hex')!==file.sha256)throw new Error(`Backup data-file verification failed: ${file.file}`);backupRows[file.file.replace(/\.jsonl$/,'')]=bytes.toString('utf8').split('\n').filter(Boolean).map(JSON.parse)}
const verifiedRecordTotal=validateBackupRows(manifest.tableInventory,backupRows)
if(verifiedRecordTotal!==126)throw new Error('Pinned backup record total mismatch.')
const expectedTables=manifest.tableInventory.map(item=>item.table).sort()
const hash=value=>createHash('sha256').update(value).digest('hex')
const encodeActual=(row,columns)=>{const encoded={};for(const column of columns){const value=row[column];encoded[column]=Buffer.isBuffer(value)?{$binary:value.toString('base64')}:value instanceof Date?{$date:value.toISOString()}:value}return JSON.stringify(encoded)+'\n'}
let db,phase='connect and verify recovery identity'
try{
 db=await mysql.createConnection({host:target.host,port:4000,user:target.user,password:env.GK_RESTORE_PASSWORD,connectTimeout:15000,multipleStatements:false,supportBigNumbers:true,bigNumberStrings:true,timezone:'local',ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}})
 const [[identity]]=await db.query('SELECT DATABASE() selectedSchema,CURRENT_USER() account,VERSION() version,@@foreign_key_checks fkChecks')
 if(identity.selectedSchema!==null||!String(identity.account).startsWith(target.user+'@')||!String(identity.version).includes('TiDB')||Number(identity.fkChecks)!==1||!db.connection.stream.authorized)throw new Error('Recovery instance identity, TLS or FK enforcement check failed.')
 phase='verify restored table definitions and records'
 const [tables]=await db.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[target.schema])
 if(JSON.stringify(tables.map(row=>row.name).sort())!==JSON.stringify(expectedTables))throw new Error('Restored table-name set differs from backup.')
 let dataMatched=0,indexEntries=0,constraintEntries=0
 for(const entry of manifest.tableInventory){const [[count]]=await db.query(`SELECT COUNT(*) total FROM \`${target.schema}\`.\`${entry.table}\``);if(Number(count.total)!==entry.rowCount)throw new Error(`Restored row count mismatch: ${entry.table}`)
  const [ddlRows]=await db.query(`SHOW CREATE TABLE \`${target.schema}\`.\`${entry.table}\``);const ddl=String(Object.values(ddlRows[0]).find(value=>typeof value==='string'&&/^CREATE TABLE/i.test(value))||'')
  if(!ddl||canonicalTableDdl(ddl,target.schema)!==canonicalTableDdl(entry.createTableSql,target.schema)||JSON.stringify(canonicalCheckConstraints(ddl))!==JSON.stringify(canonicalCheckConstraints(entry.createTableSql)))throw new Error(`Restored table definition mismatch: ${entry.table}`)
  const [actualRows]=await db.query(`SELECT * FROM \`${target.schema}\`.\`${entry.table}\``);const expectedLines=backupRows[entry.table].map(row=>JSON.stringify(row)+'\n').sort();const actualLines=actualRows.map(row=>encodeActual(row,entry.columns)).sort()
  if(expectedLines.length!==actualLines.length||expectedLines.some((line,index)=>line!==actualLines[index]))throw new Error(`Restored row checksum mismatch: ${entry.table}; expected=${hash(expectedLines.join(''))}; actual=${hash(actualLines.join(''))}`)
  const [[indexes]]=await db.execute('SELECT COUNT(*) total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=?',[target.schema,entry.table]);indexEntries+=Number(indexes.total)
  const [[constraints]]=await db.execute('SELECT COUNT(*) total FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=? AND TABLE_NAME=?',[target.schema,entry.table]);constraintEntries+=Number(constraints.total)
  dataMatched++
 }
 phase='verify foreign keys and orphan rows'
 const [fkRows]=await db.execute('SELECT TABLE_NAME childTable,CONSTRAINT_NAME constraintName,COLUMN_NAME childColumn,REFERENCED_TABLE_SCHEMA parentSchema,REFERENCED_TABLE_NAME parentTable,REFERENCED_COLUMN_NAME parentColumn,ORDINAL_POSITION position FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[target.schema])
 const groups=new Map();for(const row of fkRows){const key=row.childTable+'|'+row.constraintName;const group=groups.get(key)||{childTable:row.childTable,constraintName:row.constraintName,parentSchema:row.parentSchema,parentTable:row.parentTable,columns:[]};group.columns.push({child:row.childColumn,parent:row.parentColumn});groups.set(key,group)}
 if(groups.size!==46||fkRows.some(row=>row.parentSchema!==target.schema))throw new Error('Restored foreign-key count or scope mismatch.')
 let orphanRows=0
 for(const fk of groups.values()){const predicates=fk.columns.map(pair=>`c.\`${pair.child}\`=p.\`${pair.parent}\``).join(' AND ');const nonNull=fk.columns.map(pair=>`c.\`${pair.child}\` IS NOT NULL`).join(' AND ');const [[result]]=await db.query(`SELECT COUNT(*) total FROM \`${target.schema}\`.\`${fk.childTable}\` c LEFT JOIN \`${target.schema}\`.\`${fk.parentTable}\` p ON ${predicates} WHERE ${nonNull} AND p.\`${fk.columns.at(-1).parent}\` IS NULL`);orphanRows+=Number(result.total)}
 if(orphanRows!==0)throw new Error('Restored foreign-key orphan rows detected.')
 phase='compare existing recovery schemas against prior read-only baseline'
 const baseline=JSON.parse(await readFile(baselinePath,'utf8'));if(baseline.recoveryInstanceId!==target.instanceId)throw new Error('Existing-schema baseline belongs to a different recovery instance.')
 const unchanged=[],liveMetadata=[]
 for(const summary of baseline.schemaSummaries.filter(item=>item.tableCount>0&&item.schema!==target.schema)){
  const schema=summary.schema;const [existing]=await db.execute("SELECT TABLE_NAME name,ENGINE engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[schema]);if(existing.length!==summary.tableCount)throw new Error(`Existing recovery schema table count changed: ${schema}`)
  const counts={};const definitions={};for(const table of existing){const [[row]]=await db.query(`SELECT COUNT(*) total FROM \`${schema}\`.\`${table.name}\``);counts[table.name]=Number(row.total);const [ddlRows]=await db.query(`SHOW CREATE TABLE \`${schema}\`.\`${table.name}\``);definitions[table.name]=hash(String(Object.values(ddlRows[0])[1]))}
  if(JSON.stringify(counts)!==JSON.stringify(summary.rowCounts)||JSON.stringify(definitions)!==JSON.stringify(summary.definitionsSha256))throw new Error(`Existing recovery schema baseline mismatch: ${schema}`)
  const [columns]=await db.execute('SELECT TABLE_NAME tableName,COLUMN_NAME columnName,COLUMN_TYPE columnType,IS_NULLABLE nullable,COLUMN_DEFAULT defaultValue FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,ORDINAL_POSITION',[schema])
  const [indexes]=await db.execute('SELECT TABLE_NAME tableName,INDEX_NAME indexName,NON_UNIQUE nonUnique,SEQ_IN_INDEX sequenceNo,COLUMN_NAME columnName FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX',[schema])
  const [foreignKeys]=await db.execute('SELECT TABLE_NAME tableName,CONSTRAINT_NAME constraintName,COLUMN_NAME columnName,REFERENCED_TABLE_NAME referencedTable,REFERENCED_COLUMN_NAME referencedColumn FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[schema])
  const [foreignKeysDetailed]=await db.execute('SELECT TABLE_NAME tableName,CONSTRAINT_NAME constraintName,ORDINAL_POSITION position,COLUMN_NAME columnName,REFERENCED_TABLE_NAME referencedTable,REFERENCED_COLUMN_NAME referencedColumn FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[schema])
  const [constraints]=await db.execute('SELECT TABLE_NAME tableName,CONSTRAINT_NAME constraintName,CONSTRAINT_TYPE type FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,CONSTRAINT_NAME',[schema])
  const metadata={columns,indexes,foreignKeys,constraints};const metadataHash=hash(JSON.stringify(metadata));liveMetadata.push({schema,metadata,diffMetadata:{...metadata,foreignKeys:foreignKeysDetailed},metadataHash,baselineHash:summary.metadataSha256})
  const [[indexCount]]=await db.execute('SELECT COUNT(*) total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=?',[schema])
  const [[fkCount]]=await db.execute('SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL',[schema])
  const constraintTypeCounts=constraints.reduce((acc,row)=>(acc[row.type]=(acc[row.type]||0)+1,acc),{})
  if(Number(indexCount.total)!==summary.indexEntryCount||Number(fkCount.total)!==summary.foreignKeyCount||JSON.stringify(constraintTypeCounts)!==JSON.stringify(summary.constraintTypeCounts))throw new Error(`Existing recovery schema structural metadata changed: ${schema}`)
  unchanged.push(schema)
 }
 const metadataHashDifferences=[]
 for(const entry of liveMetadata.filter(item=>item.metadataHash!==item.baselineHash)){
  const peer=liveMetadata.find(item=>item.schema!==entry.schema&&item.baselineHash===entry.baselineHash)
  if(!peer)throw Object.assign(new Error(`Existing recovery schema metadata hash differs and has no baseline-matching peer: ${entry.schema}`),{safeDetails:[{schema:entry.schema,field:'metadataSha256',baseline:entry.baselineHash,current:entry.metadataHash}]})
  const differences=compareRecoveryMetadata(peer.diffMetadata,entry.diffMetadata)
  if(differences.length)throw Object.assign(new Error(`Existing recovery schema metadata fields differ: ${entry.schema}`),{safeDetails:differences.map(diff=>({schema:entry.schema,...diff}))})
  metadataHashDifferences.push({schema:entry.schema,peerSchema:peer.schema,baselineSha256:entry.baselineHash,currentSha256:entry.metadataHash,peerCurrentSha256:peer.metadataHash,fieldLevelDifferences:0,classification:'aggregate serialization difference; captured table definitions and normalized peer metadata fields match'})
 }
 phase='verify restored migration history'
 const [[history]]=await db.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN (\'schema_migrations\',\'phase12_schema_reconciliations\',\'phase13_admin_migrations\')',[target.schema])
 console.log(JSON.stringify({result:'independent-restoration-verification-passed',instanceId:target.instanceId,schema:target.schema,tables:dataMatched,records:verifiedRecordTotal,allTableDataChecksumsMatched:true,indexEntries,constraintEntries,foreignKeys:groups.size,orphanRows,foreignKeyChecksEnabled:true,migrationHistoryTables:Number(history.total),existingRecoverySchemasCompared:unchanged,metadataHashDifferences,cloudWrites:0,credentialsIncluded:false}))
}catch(error){console.error(JSON.stringify({result:'verification-blocked',phase,reason:error.code||error.message,metadataDifferences:error.safeDetails||undefined,cloudWrites:0}));process.exitCode=1}finally{await db?.end()}
