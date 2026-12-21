import { createHash } from 'node:crypto'
import mysql from 'mysql2/promise'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

const input=await new Promise((resolve,reject)=>{
  let text=''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data',chunk=>{text+=chunk;if(text.includes('\n'))resolve(text.split(/\r?\n/,1)[0])})
  process.stdin.once('error',reject)
})
const passwordBytes=Buffer.from(input,'base64')
const password=passwordBytes.toString('utf8')
process.stdin.pause()
if(!password)throw new Error('Private credential input was empty.')
const db=await mysql.createConnection({host:'127.0.0.1',port:3306,user:'root',password,connectTimeout:8000,multipleStatements:false})
passwordBytes.fill(0)
try {
  const [[identity]]=await db.query('SELECT @@port port,@@bind_address bind,@@datadir datadir,VERSION() version,CURRENT_USER() account')
  if(Number(identity.port)!==3306||identity.bind!=='127.0.0.1'||String(identity.datadir).replaceAll('\\','/').toLowerCase()!=='c:/xampp/mysql/data/'||identity.account!=='root@localhost'||!String(identity.version).startsWith('10.4.32-MariaDB')) {
    throw new Error('Authenticated MariaDB instance identity did not match the approved live target.')
  }
  const [accounts]=await db.query("SELECT Host,User,JSON_VALUE(Priv,'$.plugin') plugin,CAST(JSON_VALUE(Priv,'$.access') AS UNSIGNED) globalAccessMask,JSON_VALUE(Priv,'$.is_role') isRole,JSON_VALUE(Priv,'$.default_role') defaultRole FROM mysql.global_priv ORDER BY Host,User")
  const [databaseGrants]=await db.query('SELECT Host,Db,User,Select_priv,Insert_priv,Update_priv,Delete_priv,Create_priv,Drop_priv,Grant_priv,References_priv,Index_priv,Alter_priv,Create_tmp_table_priv,Lock_tables_priv,Create_view_priv,Show_view_priv,Create_routine_priv,Alter_routine_priv,Execute_priv,Event_priv,Trigger_priv FROM mysql.db ORDER BY Host,Db,User')
  const [tableGrants]=await db.query('SELECT Host,Db,User,Table_name,Table_priv,Column_priv FROM mysql.tables_priv ORDER BY Host,Db,User,Table_name')
  const [columnGrants]=await db.query('SELECT Host,Db,User,Table_name,Column_name,Column_priv FROM mysql.columns_priv ORDER BY Host,Db,User,Table_name,Column_name')
  const [routineGrants]=await db.query('SELECT Host,Db,User,Routine_name,Routine_type,Proc_priv FROM mysql.procs_priv ORDER BY Host,Db,User,Routine_name,Routine_type')
  const [roles]=await db.query('SELECT Host,User,Role,Admin_option FROM mysql.roles_mapping ORDER BY Host,User,Role')
  const [proxies]=await db.query('SELECT Host,User,Proxied_host,Proxied_user,With_grant FROM mysql.proxies_priv ORDER BY Host,User,Proxied_host,Proxied_user')
  const inventory={capturedAt:new Date().toISOString(),scope:'read-only live MariaDB account/grant inventory',identity,accounts,databaseGrants,tableGrants,columnGrants,routineGrants,roles,proxies}
  const digest=createHash('sha256').update(JSON.stringify(inventory)).digest('hex')
  const report={...inventory,sha256:digest,summary:{accountCount:accounts.length,databaseGrantRows:databaseGrants.length,tableGrantRows:tableGrants.length,columnGrantRows:columnGrants.length,routineGrantRows:routineGrants.length,roleMappings:roles.length,proxyRows:proxies.length}}
  const evidence=path.resolve(import.meta.dirname,'../../docs/screenshots/database-rehearsal/live-privileged-account-grant-inventory.json')
  await writeFile(evidence,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({result:'verified',identity,summary:report.summary,sha256:digest,evidence:'docs/screenshots/database-rehearsal/live-privileged-account-grant-inventory.json'}))
} finally { await db.end() }
