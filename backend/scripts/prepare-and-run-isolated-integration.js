import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import mysql from 'mysql2/promise'

const sourceSchema = 'gk_traders_paints'
const testSchema = 'gk_test_submission_20261219_' + randomBytes(5).toString('hex')
const testUser = 'gk_test_runner_submission'
const expectedDataDir = 'd:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/'
if (!process.env.GK_LOCAL_ADMIN_SECRET) throw new Error('Private local clone administrator credential is unavailable.')

const admin = await mysql.createConnection({ host:'127.0.0.1',port:43322,database:sourceSchema,user:'root',password:process.env.GK_LOCAL_ADMIN_SECRET,connectTimeout:5000 })
let testPassword
let accountCreated=false
let testSchemaCreated=false

async function tableChecksums(db,schema) {
  const [tables]=await db.query(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME`,[schema])
  const result=[]
  for(const {TABLE_NAME} of tables) {
    const name=String(TABLE_NAME).replaceAll('`','``')
    const [[row]]=await db.query(`CHECKSUM TABLE \`${schema}\`.\`${name}\``)
    result.push([TABLE_NAME,row.Checksum])
  }
  return result
}

try {
  const [[identity]]=await admin.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir')
  if(identity.schemaName!==sourceSchema||identity.account!=='root@localhost'||Number(identity.port)!==43322||identity.bindAddress!=='127.0.0.1'||String(identity.dataDir).replaceAll('\\','/').toLowerCase()!==expectedDataDir) throw new Error('The disposable clone identity did not match the approved isolated restoration.')
  const [already]=await admin.query('SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[testSchema])
  if (already.length) throw new Error('The new isolated schema identifier is already in use.')
  const [[userExists]]=await admin.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?',[testUser,'127.0.0.1'])
  if(Number(userExists.total)) throw new Error('The isolated test account already exists; inspect it before reuse.')
  const [history]=await admin.query('SELECT version_name FROM schema_migrations ORDER BY version_name')
  if(history.length!==1||history[0].version_name!=='009_username_authentication.sql') throw new Error('The disposable source clone is not at the verified post-009 test baseline.')
  const [sourceTables]=await admin.query(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME`,[sourceSchema])
  const [fkRows]=await admin.query(`SELECT TABLE_NAME,REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL`,[sourceSchema,sourceSchema])
  const names=sourceTables.map(row=>row.TABLE_NAME)
  const dependencies=new Map(names.map(name=>[name,new Set()]))
  for(const row of fkRows) if(row.TABLE_NAME!==row.REFERENCED_TABLE_NAME) dependencies.get(row.TABLE_NAME).add(row.REFERENCED_TABLE_NAME)
  const ordered=[]
  while(dependencies.size) {
    const ready=[...dependencies].filter(([,parents])=>[...parents].every(parent=>ordered.includes(parent))).map(([name])=>name).sort()
    if(!ready.length) throw new Error('The source clone has cyclic cross-table references; isolated copy stopped before schema creation.')
    for(const name of ready){ordered.push(name);dependencies.delete(name)}
  }
  const before=await tableChecksums(admin,sourceSchema)
  if(!already.length) {
    await admin.query(`CREATE DATABASE \`${testSchema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
    testSchemaCreated=true
    for(const name of ordered) {
      const escaped=String(name).replaceAll('`','``')
      const [[ddl]]=await admin.query(`SHOW CREATE TABLE \`${sourceSchema}\`.\`${escaped}\``)
      const create=Object.values(ddl).find(value=>typeof value==='string'&&value.trimStart().toUpperCase().startsWith('CREATE TABLE'))
      if(!create) throw new Error(`Could not read isolated table definition for ${name}.`)
      const copyDdl=create.replace(/^CREATE TABLE\s+`[^`]+`/i,`CREATE TABLE \`${testSchema}\`.\`${escaped}\``)
      if(copyDdl===create) throw new Error(`Could not safely retarget table definition for ${name}.`)
      await admin.query(copyDdl)
    }
    for(const name of ordered) {
      const escaped=String(name).replaceAll('`','``')
      const [columns]=await admin.query(`SELECT COLUMN_NAME,EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY ORDINAL_POSITION`,[sourceSchema,name])
      const insertable=columns.filter(column=>!String(column.EXTRA).includes('GENERATED'))
      const namesSql=insertable.map(column=>'`'+String(column.COLUMN_NAME).replaceAll('`','``')+'`').join(',')
      if(insertable.length) await admin.query(`INSERT INTO \`${testSchema}\`.\`${escaped}\` (${namesSql}) SELECT ${namesSql} FROM \`${sourceSchema}\`.\`${escaped}\``)
    }
  }
  const after=await tableChecksums(admin,testSchema)
  if(JSON.stringify(before)!==JSON.stringify(after)) throw new Error('The isolated test copy does not match the source clone table checksums.')
  const [[copyFk]]=await admin.query(`SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL`,[testSchema])
  const [[externalFk]]=await admin.query(`SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL AND REFERENCED_TABLE_SCHEMA<>?`,[testSchema,testSchema])
  if(Number(externalFk.total)) throw new Error('The isolated test schema contains a cross-schema foreign key.')
  testSchemaCreated=true
  if(Number(copyFk.total)!==fkRows.length) throw new Error('The isolated test schema did not preserve all foreign keys.')

  testPassword=randomBytes(36).toString('base64url')
  await admin.query(`CREATE USER '${testUser}'@'127.0.0.1' IDENTIFIED BY '${testPassword}'`)
  accountCreated=true
  await admin.query(`GRANT SELECT,INSERT,UPDATE,DELETE ON \`${testSchema}\`.* TO '${testUser}'@'127.0.0.1'`)
  const app=await mysql.createConnection({host:'127.0.0.1',port:43322,database:testSchema,user:testUser,password:testPassword,connectTimeout:5000})
  try {
    const [[appIdentity]]=await app.query('SELECT CURRENT_USER() account,DATABASE() schemaName,@@port port')
    const [globals]=await app.query('SELECT PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.USER_PRIVILEGES WHERE GRANTEE=?',[`'${testUser}'@'127.0.0.1'`])
    const [scopes]=await app.query('SELECT TABLE_SCHEMA,TABLE_NAME,PRIVILEGE_TYPE,IS_GRANTABLE FROM information_schema.TABLE_PRIVILEGES WHERE GRANTEE=?',[`'${testUser}'@'127.0.0.1'`])
    if(appIdentity.account!==`${testUser}@127.0.0.1`||appIdentity.schemaName!==testSchema||Number(appIdentity.port)!==43322||globals.some(grant=>grant.PRIVILEGE_TYPE!=='USAGE'||grant.IS_GRANTABLE!=='NO')||scopes.some(grant=>grant.TABLE_SCHEMA!==testSchema||grant.IS_GRANTABLE!=='NO')) throw new Error('The integration user scope did not verify as schema-only DML.')
    const [external]=await Promise.allSettled([app.query(`SELECT 1 FROM \`${sourceSchema}\`.roles LIMIT 1`)])
    if(external.status!=='rejected'||!['ER_TABLEACCESS_DENIED_ERROR','ER_DBACCESS_DENIED_ERROR'].includes(external.reason.code)) throw new Error('The integration user can access the unrelated source schema.')
  } finally { await app.end() }

  const env={...process.env,DB_INTEGRATION_ACK:'I_CONFIRM_ISOLATED_TEST_DATABASE',DB_INTEGRATION_NAME:testSchema,DB_INTEGRATION_USER:testUser,DB_INTEGRATION_PASSWORD:testPassword,DB_INTEGRATION_HOST:'127.0.0.1',DB_INTEGRATION_PORT:'43322'}
  delete env.GK_LOCAL_ADMIN_SECRET
  delete env.DB_PHASE13_CLEANUP_PASSWORD
  delete env.DB_PHASE13_OWNER_CLEANUP_PASSWORD
  const status=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run','--config','vitest.integration.config.js'],{cwd:process.cwd(),env,windowsHide:true,stdio:['ignore','pipe','pipe']})
    child.stdout.on('data',chunk=>process.stdout.write(chunk))
    child.stderr.on('data',chunk=>process.stderr.write(chunk))
    child.once('error',reject)
    child.once('close',code=>resolve(code??1))
  })
  console.log(JSON.stringify({isolatedClone: 'port 43322',schema:testSchema,baseTables:sourceTables.length,foreignKeys:Number(copyFk.total),sourceCopyChecksumsMatched:true,applicationAccount:'schema-scoped DML only',unrelatedSchemaAccess:'denied',integrationExitCode:status,credentialsEmitted:false}))
  if(status!==0) process.exitCode=status
} finally {
  if(accountCreated) await admin.query(`DROP USER IF EXISTS '${testUser}'@'127.0.0.1'`).catch(()=>{})
  await admin.end()
  if(testSchemaCreated) console.error(JSON.stringify({isolatedTestSchemaPreserved:true,cleanup:'test account removed; isolated database retained'}))
}
