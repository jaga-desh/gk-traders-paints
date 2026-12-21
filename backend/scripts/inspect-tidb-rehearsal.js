import mysql from 'mysql2/promise'
import { createHash } from 'node:crypto'
const target={host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',user:'2ruqCp8ub6sfqC2.root',schema:'gk_restore_rehearsal_20261220'}
const host=process.env.GK_RESTORE_HOST||'';const user=process.env.GK_RESTORE_USER||'';const password=process.env.GK_RESTORE_PASSWORD||''
if(host!==target.host||user!==target.user||!password)throw new Error('Read-only rehearsal inspection identity guard failed.')
let db
try{
 db=await mysql.createConnection({host,port:4000,user,password,connectTimeout:15000,multipleStatements:false,ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}})
 const [[id]]=await db.query('SELECT DATABASE() selectedSchema,CURRENT_USER() account,VERSION() version')
 if(id.selectedSchema!==null||!String(id.account).startsWith(user+'@')||!String(id.version).includes('TiDB')||!db.connection.stream.authorized)throw new Error('Recovery instance/TLS identity check failed.')
 const [[exists]]=await db.execute('SELECT COUNT(*) total FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[target.schema])
 if(Number(exists.total)!==1)throw new Error('Authorized partial rehearsal schema does not exist.')
 const [tables]=await db.execute("SELECT TABLE_NAME name,ENGINE engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[target.schema])
 const inventory=[]
 for(const table of tables){const [[count]]=await db.query(`SELECT COUNT(*) total FROM \`${target.schema}\`.\`${table.name}\``);const [[indexCount]]=await db.execute('SELECT COUNT(*) total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=?',[target.schema,table.name]);const [ddlRows]=await db.query(`SHOW CREATE TABLE \`${target.schema}\`.\`${table.name}\``);const ddl=String(Object.values(ddlRows[0])[1]);inventory.push({table:table.name,rows:Number(count.total),indexEntries:Number(indexCount.total),createTableSql:ddl,definitionSha256:createHash('sha256').update(ddl).digest('hex')})}
 const [fkRows]=await db.execute('SELECT TABLE_NAME childTable,CONSTRAINT_NAME constraintName,COLUMN_NAME childColumn,REFERENCED_TABLE_SCHEMA parentSchema,REFERENCED_TABLE_NAME parentTable,REFERENCED_COLUMN_NAME parentColumn,ORDINAL_POSITION position FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION',[target.schema])
 const grouped=new Map()
 for(const row of fkRows){const key=row.childTable+'|'+row.constraintName;const group=grouped.get(key)||{childTable:row.childTable,constraintName:row.constraintName,parentSchema:row.parentSchema,parentTable:row.parentTable,columns:[]};group.columns.push({child:row.childColumn,parent:row.parentColumn});grouped.set(key,group)}
 const fkResults=[]
 for(const fk of grouped.values()){
  const predicates=fk.columns.map(pair=>`c.\`${pair.child}\`=p.\`${pair.parent}\``).join(' AND ')
  const nonNull=fk.columns.map(pair=>`c.\`${pair.child}\` IS NOT NULL`).join(' AND ')
  if(fk.parentSchema!==target.schema)throw new Error(`Cross-schema foreign key detected: ${fk.constraintName}`)
  const sql=`SELECT COUNT(*) total FROM \`${target.schema}\`.\`${fk.childTable}\` c LEFT JOIN \`${target.schema}\`.\`${fk.parentTable}\` p ON ${predicates} WHERE ${nonNull} AND p.\`${fk.columns.at(-1).parent}\` IS NULL`
  const [[orphan]]=await db.query(sql)
  fkResults.push({...fk,orphanRows:Number(orphan.total)})
 }
 const [markers]=await db.execute("SELECT TABLE_NAME tableName FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN ('schema_migrations','phase12_schema_reconciliations','phase13_admin_migrations')",[target.schema])
 console.log(JSON.stringify({result:'read-only partial rehearsal inventory',instanceId:'10099920756668646761',tlsVerified:true,schema:target.schema,tableCount:tables.length,tableInventory:inventory,foreignKeyCount:fkResults.length,foreignKeys:fkResults,migrationMarkerTables:markers.map(row=>row.tableName),cloudWrites:0}))
}catch(error){console.error(JSON.stringify({result:'inspection blocked',phase:'read-only partial rehearsal inventory',reason:error.code||error.message,cloudWrites:0}));process.exitCode=1}finally{await db?.end()}
