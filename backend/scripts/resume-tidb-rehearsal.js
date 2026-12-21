import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { orderRowsByReferences } from './restore-order.js'
import { canonicalCheckConstraints, canonicalTableDdl } from './ddl-normalization.js'
import { resolveResumeMode } from './resume-mode.js'
import { restoreBackupValue, rollbackRestoreTransaction, validateBackupRows } from './restore-values.js'

const target={host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',user:'2ruqCp8ub6sfqC2.root',instanceId:'10099920756668646761',schema:'gk_restore_rehearsal_20261220'}
const resumeMode=resolveResumeMode(process.argv)
const backupDirectory=process.env.GK_RESTORE_BACKUP_DIRECTORY||''
if(process.env.GK_RESTORE_HOST!==target.host||process.env.GK_RESTORE_USER!==target.user||!process.env.GK_RESTORE_PASSWORD||!path.isAbsolute(backupDirectory))throw new Error('Resume restore identity guard failed.')
const text=await readFile(path.join(backupDirectory,'manifest.json'),'utf8'),manifest=JSON.parse(text)
if(createHash('sha256').update(text).digest('hex')!=='0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d'||manifest.instanceId!=='10442833085657937003'||manifest.tableCount!==44||manifest.files.length!==44||manifest.tableInventory.reduce((sum,item)=>sum+item.rowCount,0)!==126)throw new Error('Pinned backup manifest verification failed.')
const backupRows={}
let ordered={},validatedRecords=0
if(resumeMode.mode!=='preflight-only'){
 for(const file of manifest.files){const bytes=await readFile(path.join(backupDirectory,file.file));if(bytes.length!==file.bytes||createHash('sha256').update(bytes).digest('hex')!==file.sha256)throw new Error(`Backup file hash mismatch: ${file.file}`);backupRows[file.file.replace(/\.jsonl$/,'')]=bytes.toString('utf8').split('\n').filter(Boolean).map(JSON.parse)}
 ordered=orderRowsByReferences({tableInventory:manifest.tableInventory,rowsByTable:backupRows})
 validatedRecords=validateBackupRows(manifest.tableInventory,backupRows)
}
console.log(JSON.stringify({phase:'preflight',mode:resumeMode.mode,tables:manifest.tableCount,records:manifest.tableInventory.reduce((sum,item)=>sum+item.rowCount,0),importOrder:resumeMode.mode==='preflight-only'?undefined:Object.keys(ordered),cloudWrites:0}))
if(!resumeMode.requiresConnection){console.log('Local backup verification only. No database connection or write performed.');process.exit(0)}
let db,transaction=false,transactionStarted=false,commitAttempted=false,dataCommitted=false,rollbackStatus='not-started',insertStatements=0,phase='connect and verify recovery identity',table=null
try{
 db=await mysql.createConnection({host:target.host,port:4000,user:target.user,password:process.env.GK_RESTORE_PASSWORD,connectTimeout:15000,multipleStatements:false,supportBigNumbers:true,bigNumberStrings:true,timezone:'local',ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}})
 const [[identity]]=await db.query('SELECT DATABASE() selectedSchema,CURRENT_USER() account,VERSION() version,@@foreign_key_checks fkChecks')
 if(identity.selectedSchema!==null||!String(identity.account).startsWith(target.user+'@')||!String(identity.version).includes('TiDB')||!db.connection.stream.authorized||Number(identity.fkChecks)!==1)throw new Error('Recovery instance, authenticated user, TLS, or FK enforcement guard failed.')
 phase='verify existing empty schema structure'
 const [tables]=await db.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[target.schema])
 const mismatches=[]
 const [schemas]=await db.execute('SELECT SCHEMA_NAME name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[target.schema])
 if(schemas.length!==1)mismatches.push({kind:'schema',expected:target.schema,actual:schemas.map(row=>row.name)})
 const actualNames=tables.map(row=>row.name).sort(),expectedNames=manifest.tableInventory.map(item=>item.table).sort()
 for(const name of expectedNames)if(!actualNames.includes(name))mismatches.push({table:name,kind:'missing-table'})
 for(const name of actualNames)if(!expectedNames.includes(name))mismatches.push({table:name,kind:'unexpected-table'})
 if(tables.length!==44)mismatches.push({kind:'table-count',expected:44,actual:tables.length})
 for(const entry of manifest.tableInventory){table=entry.table;if(!actualNames.includes(table))continue;try{const [[count]]=await db.query(`SELECT COUNT(*) total FROM \`${target.schema}\`.\`${table}\``);if(Number(count.total)!==0)mismatches.push({table,kind:'not-empty',rows:Number(count.total)});const [actualRows]=await db.query(`SHOW CREATE TABLE \`${target.schema}\`.\`${table}\``);const actualDdl=String(Object.values(actualRows[0])[1]);if(canonicalTableDdl(actualDdl,target.schema)!==canonicalTableDdl(entry.createTableSql,target.schema))mismatches.push({table,kind:'definition',expectedSha256:entry.createTableSha256,actualSha256:createHash('sha256').update(actualDdl).digest('hex')});const expectedChecks=canonicalCheckConstraints(entry.createTableSql),actualChecks=canonicalCheckConstraints(actualDdl);if(JSON.stringify(expectedChecks)!==JSON.stringify(actualChecks))mismatches.push({table,kind:'check-constraints',expected:expectedChecks,actual:actualChecks})}catch(error){mismatches.push({table,kind:'inspection-error',code:error.code||error.name,errno:error.errno||null})}}
 const [[preflightFks]]=await db.execute("SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL AND REFERENCED_TABLE_SCHEMA=?",[target.schema,target.schema]);if(Number(preflightFks.total)!==46)mismatches.push({kind:'foreign-key-count',expected:46,actual:Number(preflightFks.total)})
 const [[fk]]=await db.execute("SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL AND (REFERENCED_TABLE_SCHEMA IS NULL OR REFERENCED_TABLE_SCHEMA<>?)",[target.schema,target.schema]);if(Number(fk.total)!==0)mismatches.push({kind:'cross-schema-foreign-keys',actual:Number(fk.total)})
 if(mismatches.length)throw Object.assign(new Error('Structural preflight mismatch; no import attempted.'),{safeDetails:mismatches})
 if(resumeMode.mode==='preflight-only'){console.log(JSON.stringify({result:'preflight-passed',schema:target.schema,tableDefinitionsMatched:44,emptyTables:44,records:0,foreignKeys:46,foreignKeyChecksEnabled:true,crossSchemaForeignKeys:0,cloudWrites:0}));await db.end();db=null;process.exit(0)}
 phase='begin atomic data import';await db.beginTransaction();transaction=true;transactionStarted=true
 for(const tableName of Object.keys(ordered)){const entry=manifest.tableInventory.find(item=>item.table===tableName);table=tableName;phase='insert table records';const sourceLines=backupRows[table].map(row=>JSON.stringify(row)+'\n');const cols=entry.columns.map(col=>`\`${col}\``).join(',');for(const row of ordered[table]){const values=entry.columns.map(col=>restoreBackupValue(row[col]));await db.execute(`INSERT INTO \`${target.schema}\`.\`${table}\` (${cols}) VALUES (${entry.columns.map(()=>'?').join(',')})`,values);insertStatements++}
  phase='verify table record count and checksum';const [restored]=await db.query(`SELECT * FROM \`${target.schema}\`.\`${table}\``);if(restored.length!==entry.rowCount)throw Object.assign(new Error('Restored table row count mismatch.'),{code:'RESTORE_ROW_COUNT_MISMATCH',expectedRows:entry.rowCount,actualRows:restored.length});const canonical=row=>{const out={};for(const col of entry.columns){const value=row[col];out[col]=Buffer.isBuffer(value)?{$binary:value.toString('base64')}:value instanceof Date?{$date:value.toISOString()}:value}return JSON.stringify(out)+'\n'};const expected=sourceLines.slice().sort(),actual=restored.map(canonical).sort();if(expected.length!==actual.length||expected.some((line,index)=>line!==actual[index]))throw Object.assign(new Error('Restored table data checksum mismatch.'),{code:'RESTORE_DATA_CHECKSUM_MISMATCH',expectedHash:createHash('sha256').update(expected.join('')).digest('hex'),actualHash:createHash('sha256').update(actual.join('')).digest('hex'),expectedRows:expected.length,actualRows:actual.length})
 }
 phase='verify all foreign keys';const [constraints]=await db.execute('SELECT TABLE_NAME child,CONSTRAINT_NAME name,COLUMN_NAME childColumn,REFERENCED_TABLE_SCHEMA parentSchema,REFERENCED_TABLE_NAME parent,REFERENCED_COLUMN_NAME parentColumn,ORDINAL_POSITION position FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[target.schema]);if(constraints.length!==46||constraints.some(row=>row.parentSchema!==target.schema))throw new Error('Foreign-key count or schema scope mismatch.')
 commitAttempted=true;await db.commit();transaction=false;dataCommitted=true;rollbackStatus='not-needed-committed'
 console.log(JSON.stringify({result:'verified',schema:target.schema,tableCount:44,records:126,allTableDataChecksumsMatched:true,foreignKeys:46,foreignKeyChecksEnabled:true,dataImportCommitted:true,insertStatements,cloudWrites:insertStatements?1:0,persistedCloudWrites:1,rolledBack:false}))
}catch(error){if(transaction){const rollback=await rollbackRestoreTransaction(db,commitAttempted);rollbackStatus=rollback.status}else if(!transactionStarted)rollbackStatus='not-started';console.error(JSON.stringify({result:'restore blocked',phase,table,reason:error.code||error.name,detail:String(error.code||'').startsWith('RESTORE_')?error.message:undefined,expectedHash:error.expectedHash,actualHash:error.actualHash,expectedRows:error.expectedRows,actualRows:error.actualRows,errno:error.errno||null,sqlState:error.sqlState||null,mismatches:error.safeDetails||undefined,transactionStarted,rolledBack:rollbackStatus==='succeeded'?true:rollbackStatus==='commit-outcome-unknown'?null:false,rollbackStatus,dataImportCommitted:dataCommitted,insertStatements,validatedRecords,cloudWrites:insertStatements?1:0,persistedCloudWrites:dataCommitted?1:rollbackStatus==='commit-outcome-unknown'?null:0,schemaWasCreated:false}));process.exitCode=1}finally{await db?.end()}
