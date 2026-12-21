import mysql from 'mysql2/promise'

const schema='gk_test_tidb_20261220'
const host=process.env.GK_DIAG_HOST||''
const admin=process.env.GK_DIAG_USER||''
const adminPassword=process.env.GK_DIAG_PASSWORD||''
const migrationUser=process.env.GK_TIDB_MIGRATION_USER||''
const migrationPassword=process.env.GK_TIDB_MIGRATION_PASSWORD||''
const testUser=process.env.GK_TIDB_TEST_USER||''
const testPassword=process.env.GK_TIDB_TEST_PASSWORD||''
const prefix=admin.replace(/\.root$/,'')
if(!/^[a-z0-9.-]+\.tidbcloud\.com$/i.test(host)||!/^[-A-Za-z0-9]+\.root$/.test(admin)||
   migrationUser!==prefix+'.gk_mig_20261220'||testUser!==prefix+'.gk_test_20261220'||
   !adminPassword||![migrationPassword,testPassword].every(value=>value.length>=24)){
  throw new Error('Isolated TiDB setup identity guard failed.')
}
let db
let stage='connect'
try{
  db=await mysql.createConnection({host,port:4000,user:admin,password:adminPassword,
    ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'},multipleStatements:false,connectTimeout:12000})
  const [[identity]]=await db.query('SELECT DATABASE() db,CURRENT_USER() account,VERSION() version')
  if(identity.db!==null||!String(identity.account).startsWith(admin+'@')||
     !String(identity.version).includes('TiDB')||!db.connection.stream.authorized){
    throw new Error('TiDB administrator, TLS, or unselected-database guard failed.')
  }
  stage='verify target absence'
  const [[target]]=await db.execute('SELECT COUNT(*) total FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[schema])
  const [[tablesBefore]]=await db.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=?',[schema])
  const [existingAccounts]=await db.query('SELECT User FROM mysql.user WHERE User IN (?,?) AND Host=?',[migrationUser,testUser,'%'])
  if(Number(target.total)!==0||existingAccounts.length){
    console.error(JSON.stringify({result:'partial isolated setup requires review',schemaExists:Number(target.total)===1,
      tableCount:Number(tablesBefore.total),migrationAccountExists:existingAccounts.some(row=>row.User===migrationUser),
      testAccountExists:existingAccounts.some(row=>row.User===testUser)}))
    throw new Error('Existing isolated schema or account found; setup stopped before writes.')
  }
  stage='create isolated schema'
  await db.query('CREATE DATABASE `gk_test_tidb_20261220` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
  stage='create isolated accounts'
  await db.query('CREATE USER ?@? IDENTIFIED BY ?',[migrationUser,'%',migrationPassword])
  await db.query('CREATE USER ?@? IDENTIFIED BY ?',[testUser,'%',testPassword])
  stage='grant isolated privileges'
  await db.query('GRANT SELECT,INSERT,CREATE,ALTER,DROP,INDEX,REFERENCES ON `gk_test_tidb_20261220`.* TO ?@?',[migrationUser,'%'])
  await db.query('GRANT SELECT,INSERT,UPDATE,DELETE,CREATE TEMPORARY TABLES ON `gk_test_tidb_20261220`.* TO ?@?',[testUser,'%'])
  for(const user of [migrationUser,testUser]){
    const [rows]=await db.query('SHOW GRANTS FOR ?@?',[user,'%'])
    const grants=rows.map(row=>String(Object.values(row)[0]).replaceAll('\\_','_'))
    if(grants.some(grant=>/WITH GRANT OPTION/i.test(grant)||(/ON \*\.\*/i.test(grant)&&!/GRANT USAGE ON \*\.\*/i.test(grant)))||
       !grants.some(grant=>grant.includes('gk_test_tidb_20261220'))){
      throw new Error('An isolated account has an unexpected privilege scope.')
    }
  }
  const [[tables]]=await db.query("SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA='gk_test_tidb_20261220'")
  if(Number(tables.total)!==0)throw new Error('The test schema was not empty after account setup.')
  console.log(JSON.stringify({result:'isolated TiDB schema and accounts verified',schema,tableCount:0,accountCount:2,grantScope:'schema only'}))
}catch(error){
  console.error(JSON.stringify({result:'blocked',stage,reason:error.code||error.message}))
  process.exitCode=1
}finally{await db?.end()}
