import { createHash } from 'node:crypto'
import { writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'

const expectedSchema='gk_traders_paints'
const host=process.env.GK_BACKUP_HOST||''
const user=process.env.GK_BACKUP_USER||''
const password=process.env.GK_BACKUP_PASSWORD||''
const outputDirectory=process.env.GK_BACKUP_DIRECTORY||''
if(!host||!((/^[-A-Za-z0-9]+\.gk_app$/.test(user)&&user.startsWith('2suzMtMcdCXCuYG.'))||user==='2suzMtMcdCXCuYG.root')||!password||!path.isAbsolute(outputDirectory)){
  throw new Error('Read-only production backup target guard failed.')
}
const db=await mysql.createConnection({host,port:4000,user,password,database:expectedSchema,connectTimeout:15000,
  multipleStatements:false,ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'},supportBigNumbers:true,bigNumberStrings:true})
let snapshotOpen=false
try{
  const [[identity]]=await db.query('SELECT DATABASE() schemaName,CURRENT_USER() account,VERSION() serverVersion,UTC_TIMESTAMP(3) capturedAt')
  if(identity.schemaName!==expectedSchema||!String(identity.account).startsWith(user+'@')||!String(identity.serverVersion).includes('TiDB')||!db.connection.stream.authorized){
    throw new Error('Production identity or certificate-verified TLS guard failed.')
  }
  await db.beginTransaction({consistentSnapshot:true})
  snapshotOpen=true
  const [grantRows]=await db.query('SHOW GRANTS')
  const [tables]=await db.query("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[expectedSchema])
  if(tables.length<36||tables.some(({name})=>!/^[a-zA-Z0-9_]+$/.test(name)))throw new Error('Production table inventory is incomplete or unexpected.')
  const entries=[]
  let backupBytes=0
  for(const {name} of tables){
    const [[ddlRow]]=await db.query(`SHOW CREATE TABLE \`${expectedSchema}\`.\`${name}\``)
    const ddl=String(Object.values(ddlRow).find(value=>typeof value==='string'&&/^CREATE TABLE/i.test(value))||'')
    if(!ddl)throw new Error(`CREATE TABLE metadata unavailable for ${name}.`)
    const [columns]=await db.execute('SELECT COLUMN_NAME name,EXTRA extra FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY ORDINAL_POSITION',[expectedSchema,name])
    const autoColumns=new Set(columns.filter(column=>String(column.extra).includes('auto_increment')).map(column=>column.name))
    const rowHash=createHash('sha256')
    const rowsPath=path.join(outputDirectory,`${name}.jsonl`)
    const [rows]=await db.query(`SELECT * FROM \`${expectedSchema}\`.\`${name}\``)
    let count=0
    let body=''
    let wrote=false
    for(const row of rows){
      const encoded={}
      for(const [key,value] of Object.entries(row))encoded[key]=Buffer.isBuffer(value)?{$binary:value.toString('base64')}:value instanceof Date?{$date:value.toISOString()}:value
      const line=JSON.stringify(encoded)+'\n'
      rowHash.update(line)
      body+=line
      count++
      if(Buffer.byteLength(body)>4*1024*1024){await writeFile(rowsPath,body,{flag:wrote?'a':'wx'});wrote=true;backupBytes+=Buffer.byteLength(body);body=''}
    }
    if(body){await writeFile(rowsPath,body,{flag:wrote?'a':'wx'});backupBytes+=Buffer.byteLength(body)}
    if(!wrote&&!body)await writeFile(rowsPath,'',{flag:'wx'})
    const snapshotCount=Number(count)
    entries.push({table:name,rowCount:snapshotCount,columns:columns.map(column=>column.name),autoIncrementColumns:[...autoColumns],createTableSql:ddl,createTableSha256:createHash('sha256').update(ddl).digest('hex'),dataSha256:rowHash.digest('hex'),dataFile:path.basename(rowsPath)})
  }
  const manifest={format:'gk-tidb-consistent-logical-backup-v1',capturedAtUtc:identity.capturedAt,instanceId:'10442833085657937003',schema:expectedSchema,host,port:4000,account:user,serverVersion:identity.serverVersion,tlsVerified:true,tlsCipher:db.connection.stream.getCipher?.()?.name||null,consistentSnapshot:true,tableCount:entries.length,backupBytes,grantInventory:grantRows.map(row=>String(Object.values(row)[0]).replace(/IDENTIFIED BY PASSWORD .*/i,'IDENTIFIED BY PASSWORD [REDACTED]')),tableInventory:entries,credentialsIncluded:false,customerRowsPrinted:false}
  const manifestText=JSON.stringify(manifest,null,2)+'\n'
  await writeFile(path.join(outputDirectory,'manifest.json'),manifestText,{flag:'wx'})
  const fileHashes=[]
  for(const entry of entries){const content=await readFile(path.join(outputDirectory,entry.dataFile));fileHashes.push({file:entry.dataFile,bytes:content.length,sha256:createHash('sha256').update(content).digest('hex')})}
  const bundleManifest={...manifest,files:fileHashes}
  const finalText=JSON.stringify(bundleManifest,null,2)+'\n'
  await writeFile(path.join(outputDirectory,'manifest.json'),finalText,{flag:'w'})
  const manifestHash=createHash('sha256').update(finalText).digest('hex')
  await writeFile(path.join(outputDirectory,'manifest.sha256'),`${manifestHash}  manifest.json\n`,{flag:'wx'})
  await db.commit()
  snapshotOpen=false
  console.log(JSON.stringify({result:'read-only consistent snapshot export complete',instanceId:manifest.instanceId,schema:expectedSchema,serverVersion:manifest.serverVersion,tlsVerified:true,tableCount:entries.length,backupBytes,manifestSha256:manifestHash,outputDirectory,cloudWrites:0}))
}catch(error){if(snapshotOpen){try{await db.rollback()}catch(rollbackError){console.error(JSON.stringify({rollbackResult:'failed',reason:rollbackError.code||rollbackError.name}))}}console.error(JSON.stringify({result:'blocked',reason:error.code||error.message,cloudWrites:0}));process.exitCode=1}
finally{await db.end()}
