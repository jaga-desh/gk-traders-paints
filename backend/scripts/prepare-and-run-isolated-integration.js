import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import mysql from 'mysql2/promise'
import { copyTestSchema } from './isolated-schema-copy.js'

const sourceSchema = 'gk_traders_paints'
const testSchema = 'gk_test_submission_20261219_' + randomBytes(5).toString('hex')
const testUser = 'gk_test_runner_submission'
const expectedDataDir = 'd:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/'
if (!process.env.GK_LOCAL_ADMIN_SECRET) throw new Error('Private local clone administrator credential is unavailable.')

const admin = await mysql.createConnection({ host:'127.0.0.1',port:43322,database:sourceSchema,user:'root',password:process.env.GK_LOCAL_ADMIN_SECRET,connectTimeout:5000 })
let testPassword
let accountCreated=false
let testSchemaCreated=false


try {
  const [[identity]]=await admin.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir')
  if(identity.schemaName!==sourceSchema||identity.account!=='root@localhost'||Number(identity.port)!==43322||identity.bindAddress!=='127.0.0.1'||String(identity.dataDir).replaceAll('\\','/').toLowerCase()!==expectedDataDir) throw new Error('The disposable clone identity did not match the approved isolated restoration.')
  const [already]=await admin.query('SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[testSchema])
  if (already.length) throw new Error('The new isolated schema identifier is already in use.')
  const [[userExists]]=await admin.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?',[testUser,'127.0.0.1'])
  if(Number(userExists.total)) throw new Error('The isolated test account already exists; inspect it before reuse.')
  const [history]=await admin.query('SELECT version_name FROM schema_migrations ORDER BY version_name')
  if(history.length!==1||history[0].version_name!=='009_username_authentication.sql') throw new Error('The disposable source clone is not at the verified post-009 test baseline.')
  const { baseTables, foreignKeys }=await copyTestSchema(admin,testSchema,true)
  testSchemaCreated=true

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
  const captured=[]
  const status=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run','--config','vitest.integration.config.js'],{cwd:process.cwd(),env,windowsHide:true,stdio:['ignore','pipe','pipe']})
    child.stdout.on('data',chunk=>{captured.push(chunk.toString());process.stdout.write(chunk)})
    child.stderr.on('data',chunk=>{captured.push(chunk.toString());process.stderr.write(chunk)})
    child.once('error',reject)
    child.once('close',code=>resolve(code??1))
  })
  const escape=String.fromCharCode(27)
  const cleanOutput=captured.join('').split(escape).map((part,index)=>index===0?part:part.replace(/^\[[0-?]*[ -/]*[@-~]/,'')).join('')
  const summary=cleanOutput.match(/Tests\s+(\d+)\s+passed(?:\s*\|\s*(\d+)\s+skipped)?(?:\s*\|\s*(\d+)\s+failed)?/i)
  const evidence={isolatedClone:'127.0.0.1:43322',schema:testSchema,baseTables,foreignKeys,sourceCopyChecksumsMatched:true,applicationAccount:'schema-scoped DML only',unrelatedSchemaAccess:'denied',integrationExitCode:status,testsExecuted:summary?Number(summary[1])+Number(summary[2]||0)+Number(summary[3]||0):null,testsPassed:summary?Number(summary[1]):null,testsSkipped:summary?Number(summary[2]||0):null,testsFailed:summary?Number(summary[3]||0):null,credentialsEmitted:false}
  const {mkdir,writeFile}=await import('node:fs/promises')
  const {resolve}=await import('node:path')
  const evidenceDir=resolve('docs/screenshots/database-rehearsal')
  await mkdir(evidenceDir,{recursive:true})
  await writeFile(resolve(evidenceDir,'owner-integration-result.json'),JSON.stringify(evidence,null,2)+'\n')
  console.log(JSON.stringify(evidence))
  if(status!==0) process.exitCode=status
} finally {
  if(accountCreated) {
    let cleanupVerified
    try {
      await admin.query(`DROP USER IF EXISTS '${testUser}'@'127.0.0.1'`)
      const [[remaining]]=await admin.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?',[testUser,'127.0.0.1'])
      cleanupVerified=Number(remaining.total)===0
    } catch {
      cleanupVerified=false
    }
    if(!cleanupVerified) {
      process.exitCode=1
      console.error('Temporary isolated integration-account cleanup did not verify.')
    }
  }
  await admin.end()
  if(testSchemaCreated) console.error(JSON.stringify({isolatedTestSchemaPreserved:true,cleanup:'test account removed; isolated database retained'}))
}
