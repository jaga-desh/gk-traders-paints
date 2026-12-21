import mysql from 'mysql2/promise'

const schema='gk_test_tidb_20261220'
const host=process.env.GK_DIAG_HOST||''
const admin=process.env.GK_DIAG_USER||''
const password=process.env.GK_DIAG_PASSWORD||''
const migrationUser=admin.replace(/\.root$/,'')+'.gk_mig_20261220'
if(!/^[a-z0-9.-]+\.tidbcloud\.com$/i.test(host)||!/^[-A-Za-z0-9]+\.root$/.test(admin)||!password){
  throw new Error('Private TiDB administrator input failed the identity guard.')
}
let db
let phase='connect and verify isolated identity'
let revocationAttempted=false
try{
  db=await mysql.createConnection({host,port:4000,user:admin,password,
    ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'},multipleStatements:false,connectTimeout:12000})
  const [[identity]]=await db.query('SELECT DATABASE() db,CURRENT_USER() account,VERSION() version')
  if(identity.db!==null||!String(identity.account).startsWith(admin+'@')||
     !String(identity.version).includes('TiDB')||!db.connection.stream.authorized){
    throw new Error('Administrator, TLS, or unselected-database guard failed.')
  }
  phase='inspect exact test-only account grants'
  const [rows]=await db.query('SHOW GRANTS FOR ?@?',[migrationUser,'%'])
  const grants=rows.map(row=>String(Object.values(row)[0]).replaceAll('\\_','_'))
  const schemaGrant=grants.filter(grant=>grant.includes('`gk_test_tidb_20261220`.*')||grant.includes('gk_test_tidb_20261220.*'))
  const forbidden=grants.some(grant=>/WITH GRANT OPTION/i.test(grant)||(/ON \*\.\*/i.test(grant)&&!/GRANT USAGE ON \*\.\*/i.test(grant)))
  if(forbidden||schemaGrant.length>1||grants.some(grant=>/ ON /i.test(grant)&&
     !/GRANT USAGE ON \*\.\*/i.test(grant)&&!schemaGrant.includes(grant))){
    throw new Error('Unexpected test-account grant scope; no revocation attempted.')
  }
  if(schemaGrant.length===1){
    const expected=['SELECT','INSERT','CREATE','ALTER','DROP','INDEX','REFERENCES']
    const normalized=schemaGrant[0].replaceAll('`','').toUpperCase()
    const actualPrivileges=normalized.match(/^GRANT (.+) ON /)?.[1]?.split(',').map(value=>value.trim()).sort()
    if(!actualPrivileges||actualPrivileges.join(',')!==expected.slice().sort().join(',')){
      throw new Error('Migration account grants differ from the approved set; no revocation attempted.')
    }
    if(!normalized.includes(' ON '+schema.toUpperCase()+'.*')){
      throw new Error('Migration account schema guard failed.')
    }
    phase='revoke only the isolated migration schema privileges'
    revocationAttempted=true
    await db.query('REVOKE SELECT,INSERT,CREATE,ALTER,DROP,INDEX,REFERENCES ON `gk_test_tidb_20261220`.* FROM ?@?',[migrationUser,'%'])
  }
  phase='verify no remaining non-USAGE grants'
  const [after]=await db.query('SHOW GRANTS FOR ?@?',[migrationUser,'%'])
  const remaining=after.map(row=>String(Object.values(row)[0]))
  if(remaining.some(grant=>!/GRANT USAGE ON \*\.\*/i.test(grant)))throw new Error('Test migration account retains a non-USAGE grant.')
  console.log(JSON.stringify({result:'verified',accountSuffix:'.gk_mig_20261220',schema,grantScope:'USAGE only',revocationAttempted}))
}catch(error){
  console.error(JSON.stringify({result:'blocked',phase,reason:error.code||error.message,revocationAttempted}))
  process.exitCode=1
}finally{await db?.end()}
