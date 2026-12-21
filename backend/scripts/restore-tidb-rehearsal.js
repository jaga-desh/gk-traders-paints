import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'

const target={host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',user:'2ruqCp8ub6sfqC2.root',instanceId:'10099920756668646761',schema:'gk_restore_rehearsal_20261220'}
const backupDirectory=process.env.GK_RESTORE_BACKUP_DIRECTORY||''
const host=process.env.GK_RESTORE_HOST||''
const user=process.env.GK_RESTORE_USER||''
const password=process.env.GK_RESTORE_PASSWORD||''
const execute=process.argv.includes('--execute-approved')
if(host!==target.host||user!==target.user||!password||!path.isAbsolute(backupDirectory))throw new Error('Recovery restore target guard failed.')
const manifestText=await readFile(path.join(backupDirectory,'manifest.json'),'utf8')
const manifest=JSON.parse(manifestText)
const expectedManifestHash='0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d'
if(createHash('sha256').update(manifestText).digest('hex')!==expectedManifestHash||manifest.instanceId!=='10442833085657937003'||manifest.schema!=='gk_traders_paints'||manifest.tableCount!==44||manifest.files.length!==44||manifest.consistentSnapshot!==true)throw new Error('Production backup manifest did not pass its pinned integrity guard.')
for(const item of manifest.files){const data=await readFile(path.join(backupDirectory,item.file));if(data.length!==item.bytes||createHash('sha256').update(data).digest('hex')!==item.sha256)throw new Error(`Backup data file hash mismatch: ${item.file}`)}
for(const table of manifest.tableInventory){if(createHash('sha256').update(table.createTableSql).digest('hex')!==table.createTableSha256)throw new Error(`Backup definition hash mismatch: ${table.table}`)}
function dependencies(entry){const refs=[...entry.createTableSql.matchAll(/REFERENCES\s+`?([A-Za-z0-9_]+)`?/gi)].map(match=>match[1]);return [...new Set(refs.filter(name=>manifest.tableInventory.some(item=>item.table===name)&&name!==entry.table))]}
const remaining=new Map(manifest.tableInventory.map(item=>[item.table,item]))
const createOrder=[]
while(remaining.size){const ready=[...remaining.values()].filter(item=>dependencies(item).every(name=>createOrder.includes(name))).sort((a,b)=>a.table.localeCompare(b.table));if(!ready.length)throw new Error('Backup contains cyclic or unresolved foreign-key dependencies; restore stopped before connecting.');for(const item of ready){createOrder.push(item.table);remaining.delete(item.table)}}
console.log(JSON.stringify({phase:'preflight',result:'backup verified',tables:manifest.tableCount,rows:manifest.tableInventory.reduce((sum,item)=>sum+item.rowCount,0),createOrder,restoreSchema:target.schema,instanceId:target.instanceId,execute,cloudWrites:0}))
if(!execute){console.log('Dry run only. Schema creation/import requires --execute-approved after owner approval.');process.exit(0)}
let db
let created=false
let phase='connect and verify recovery identity'
let currentTable=null
try{
 db=await mysql.createConnection({host,port:4000,user,password,connectTimeout:15000,multipleStatements:false,ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}})
 const [[identity]]=await db.query('SELECT DATABASE() selectedSchema,CURRENT_USER() account,VERSION() version')
 if(identity.selectedSchema!==null||!String(identity.account).startsWith(user+'@')||!String(identity.version).includes('TiDB')||!db.connection.stream.authorized)throw new Error('Recovery identity/TLS guard failed.')
 const [[existing]]=await db.execute('SELECT COUNT(*) total FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[target.schema])
 if(Number(existing.total)!==0)throw new Error('Rehearsal schema already exists; no overwrite is allowed.')
 const [[usage]]=await db.query("SELECT COALESCE(SUM(DATA_LENGTH+INDEX_LENGTH),0) bytes FROM information_schema.TABLES WHERE TABLE_TYPE='BASE TABLE' AND TABLE_SCHEMA NOT IN ('mysql','information_schema','performance_schema','sys')")
 const estimatedUsage=Number(usage.bytes)
 const freeRowLimit=5*1024*1024*1024
 if(!Number.isFinite(estimatedUsage)||estimatedUsage<0||estimatedUsage+manifest.backupBytes*2>freeRowLimit)throw new Error('Recovery storage estimate exceeds the documented free row-storage allowance or could not be measured.')
 const [beforeSchemas]=await db.query("SELECT SCHEMA_NAME name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME NOT IN ('mysql','information_schema','performance_schema','sys') ORDER BY SCHEMA_NAME")
 phase='create the approved rehearsal schema'
 await db.query(`CREATE DATABASE \`${target.schema}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);created=true
 phase='create tables in foreign-key dependency order'
 for(const tableName of createOrder){currentTable=tableName;const entry=manifest.tableInventory.find(item=>item.table===tableName);const ddl=entry.createTableSql.replace(/^CREATE TABLE\s+`[^`]+`/i,`CREATE TABLE \`${target.schema}\`.\`${tableName}\``);await db.query(ddl)}
 phase='import rows in foreign-key dependency order'
 const entriesByName=new Map(manifest.tableInventory.map(item=>[item.table,item]))
 for(const tableName of createOrder){const entry=entriesByName.get(tableName);currentTable=tableName;const raw=await readFile(path.join(backupDirectory,entry.dataFile),'utf8');const lines=raw.split('\n').filter(Boolean);const columnSql=entry.columns.map(column=>`\`${column}\``).join(',');for(const line of lines){const row=JSON.parse(line);const values=entry.columns.map(column=>{const value=row[column];if(value&&typeof value==='object'&&'$binary'in value)return Buffer.from(value.$binary,'base64');if(value&&typeof value==='object'&&'$date'in value)return value.$date;return value});await db.execute(`INSERT INTO \`${target.schema}\`.\`${entry.table}\` (${columnSql}) VALUES (${entry.columns.map(()=>'?').join(',')})`,values)}}
 phase='verify restored row counts and metadata'
 const verification=[]
 for(const entry of manifest.tableInventory){const [[count]]=await db.query(`SELECT COUNT(*) total FROM \`${target.schema}\`.\`${entry.table}\``);if(Number(count.total)!==entry.rowCount)throw new Error(`Restored row count mismatch: ${entry.table}`);const [[indexCount]]=await db.execute('SELECT COUNT(*) total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=?',[target.schema,entry.table]);const [constraints]=await db.execute('SELECT CONSTRAINT_TYPE type,COUNT(*) total FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? GROUP BY CONSTRAINT_TYPE',[target.schema,entry.table]);verification.push({table:entry.table,rows:Number(count.total),indexEntries:Number(indexCount.total),constraints})}
 const [afterSchemas]=await db.query("SELECT SCHEMA_NAME name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME NOT IN ('mysql','information_schema','performance_schema','sys') AND SCHEMA_NAME<>? ORDER BY SCHEMA_NAME",[target.schema])
 if(JSON.stringify(beforeSchemas.map(row=>row.name))!==JSON.stringify(afterSchemas.map(row=>row.name)))throw new Error('An existing recovery schema changed unexpectedly.')
 console.log(JSON.stringify({result:'restore import and row-count verification passed',schema:target.schema,tableCount:manifest.tableCount,cloudWrites:1,recoveryInstance:target.instanceId,existingSchemasUnchanged:true,estimatedPreRestoreRowStorageBytes:estimatedUsage,freePlanRowStorageLimitBytes:freeRowLimit,verification,created}))
}catch(error){console.error(JSON.stringify({result:'restore blocked',phase,table:currentTable,sqlState:error.sqlState||null,errno:error.errno||null,reason:error.code||error.name||'Error',cloudWrites:created?1:0,partialSchemaMayExist:created}));process.exitCode=1}
finally{await db?.end()}
