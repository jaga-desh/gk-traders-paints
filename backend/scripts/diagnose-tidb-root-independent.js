import mysql from 'mysql2/promise'

const expectedSchema='gk_test_tidb_20261220'
const host=process.env.GK_DIAG_HOST||''
const user=process.env.GK_DIAG_USER||''
const password=process.env.GK_DIAG_PASSWORD||''
const options={host,port:4000,user,password,connectTimeout:12000,multipleStatements:false,
  ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}}
if(process.argv.includes('--self-test')){
  if(password!=='test#:@/%?&+\\ ü' || options.database!==undefined ||
     options.ssl.rejectUnauthorized!==true || options.ssl.verifyIdentity!==true){
    throw new Error(`Direct mysql2 self-test failed: passwordRoundTrip=${password==='test#:@/%?&+\\ ü'}, noDefaultDatabase=${options.database===undefined}, certificateVerification=${options.ssl.rejectUnauthorized===true&&options.ssl.verifyIdentity===true}.`)
  }
  console.log('Direct mysql2 credential and TLS self-test passed; no connection attempted.')
  process.exit(0)
}
if(!/^[a-z0-9.-]+\.tidbcloud\.com$/i.test(host)||!/^[-A-Za-z0-9]+\.root$/.test(user)||!password){
  throw new Error('Connect-panel host, cluster-prefixed root username, or private password is missing or invalid.')
}
let connection
try{
  connection=await mysql.createConnection(options)
  const [[identity]]=await connection.query('SELECT 1 one,DATABASE() selected_schema,CURRENT_USER() account,VERSION() version')
  if(Number(identity.one)!==1||identity.selected_schema!==null||
     !String(identity.account).startsWith(user+'@')||!String(identity.version).includes('TiDB')||
     !connection.connection.stream.authorized){
    throw new Error('Connected identity, no-default-schema, or TLS certificate verification failed.')
  }
  const [[schema]]=await connection.execute('SELECT COUNT(*) total FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[expectedSchema])
  const [[tables]]=await connection.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=?',[expectedSchema])
  const prefix=user.slice(0,-5)
  let accountState='unavailable'
  try{
    const [accounts]=await connection.execute('SELECT User FROM mysql.user WHERE User IN (?,?) AND Host=?',
      [prefix+'.gk_mig_20261220',prefix+'.gk_test_20261220','%'])
    accountState={migration:accounts.some(row=>row.User===prefix+'.gk_mig_20261220'),
      application:accounts.some(row=>row.User===prefix+'.gk_test_20261220')}
  }catch(error){if(!['ER_TABLEACCESS_DENIED_ERROR','ER_DBACCESS_DENIED_ERROR'].includes(error.code))throw error}
  console.log(JSON.stringify({result:'authenticated read-only',selectOne:true,defaultSchema:null,
    identityMatched:true,tlsCertificateVerified:true,server:'TiDB',testSchemaExists:Number(schema.total)===1,
    testTableCount:Number(tables.total),testAccounts:accountState,cloudWrites:0}))
}catch(error){
  console.error(JSON.stringify({result:'blocked',reason:error.code||error.message,cloudWrites:0}))
  process.exitCode=1
}finally{await connection?.end()}
