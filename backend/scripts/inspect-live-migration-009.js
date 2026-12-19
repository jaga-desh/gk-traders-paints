import { createHash } from 'node:crypto'
import mysql from 'mysql2/promise'

const password=process.env.GK_LOCAL_ADMIN_SECRET
if(!password) throw new Error('Private local administrator credential is unavailable.')
const live=await mysql.createConnection({host:'127.0.0.1',port:3306,database:'gk_traders_paints',user:'root',password,connectTimeout:4000})
const clone=await mysql.createConnection({host:'127.0.0.1',port:43322,database:'gk_traders_paints',user:'root',password,connectTimeout:4000})
const digest=value=>createHash('sha256').update(JSON.stringify(value,(_,item)=>typeof item==='bigint'?item.toString():item)).digest('hex')
async function describe(db) {
  const [[identity]]=await db.query('SELECT CURRENT_USER() account,DATABASE() schemaName,@@port port,@@bind_address bindAddress,@@datadir dataDir')
  const [columns]=await db.query(`SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,CHARACTER_SET_NAME,COLLATION_NAME,EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION`)
  const [indexes]=await db.query(`SELECT TABLE_NAME,INDEX_NAME,COLUMN_NAME,NON_UNIQUE,SEQ_IN_INDEX,SUB_PART,INDEX_TYPE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX`)
  const [foreignKeys]=await db.query(`SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME,ORDINAL_POSITION FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION`)
  const userColumns=columns.filter(column=>column.TABLE_NAME==='users')
  const fields=userColumns.map(column=>'`'+column.COLUMN_NAME.replaceAll('`','``')+'`').join(',')
  const [users]=await db.query(`SELECT ${fields} FROM users ORDER BY id`)
  const [migration]=await db.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',['009_username_authentication.sql'])
  const [[temp]]=await db.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?',['gk_mig_phase13j_live','127.0.0.1'])
  const [usernameIndex]=await db.query(`SELECT COLUMN_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLLATION,INDEX_TYPE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND INDEX_NAME='uq_users_username' ORDER BY SEQ_IN_INDEX`)
  return {identity,columns,indexes,foreignKeys,users,userColumns,migration,temp:temp.total,usernameIndex}
}
try {
  const current=await describe(live)
  const reference=await describe(clone)
  const checksum='8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c'
  const username=current.userColumns.find(column=>column.COLUMN_NAME==='username')
  const email=current.userColumns.find(column=>column.COLUMN_NAME==='email')
  const metadataMatch=digest({columns:current.columns,indexes:current.indexes,foreignKeys:current.foreignKeys})===digest({columns:reference.columns,indexes:reference.indexes,foreignKeys:reference.foreignKeys})
  console.log(JSON.stringify({
    liveIdentity:{schema:current.identity.schemaName,port:Number(current.identity.port),loopback:current.identity.bindAddress==='127.0.0.1',dataDir:String(current.identity.dataDir).replaceAll('\\','/')},
    cloneIdentity:{schema:reference.identity.schemaName,port:Number(reference.identity.port),loopback:reference.identity.bindAddress==='127.0.0.1'},
    migrationMarker:{present:current.migration.length===1,checksumMatches:current.migration[0]?.checksum===checksum},
    usernameColumn:{present:Boolean(username),type:username?.COLUMN_TYPE,nullable:username?.IS_NULLABLE==='YES',collation:username?.COLLATION_NAME},
    emailNullable:email?.IS_NULLABLE==='YES',uniqueUsernameIndex:current.usernameIndex.length===1&&Number(current.usernameIndex[0].NON_UNIQUE)===0,
    userRows:current.users.length,userDataMatchesRestoredClone:digest(current.users)===digest(reference.users),
    schemaMetadataMatchesRestoredClone:metadataMatch,temporaryMigrationAccountRemoved:Number(current.temp)===0,
    credentialsEmitted:false
  }))
} finally { await Promise.all([live.end(),clone.end()]) }
