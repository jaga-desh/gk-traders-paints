import mysql from 'mysql2/promise'
import { dbOptions } from '../src/config/database.js'
import { env, tidb } from '../src/config/env.js'

if(!tidb||env.DB_TLS!=='true'||env.DB_PORT!==4000||env.DB_NAME!=='gk_traders_paints'||!env.DB_USER.endsWith('.gksetup')){
  throw new Error('Refusing setup-account inspection outside the guarded read-only profile.')
}
let connection
try{
  connection=await mysql.createConnection(dbOptions())
  const [[identity]]=await connection.query('SELECT DATABASE() schema_name,CURRENT_USER() account,VERSION() version')
  if(identity.schema_name!==env.DB_NAME||!identity.version.includes('TiDB')||!identity.account.startsWith(env.DB_USER+'@')||!connection.connection.stream.authorized){
    throw new Error('TLS or setup-account identity verification failed.')
  }
  const [rows]=await connection.query('SHOW GRANTS')
  const grants=rows.map(row=>String(Object.values(row)[0]))
  const inventory=grants.map(grant=>{
    const match=grant.match(/^GRANT\s+(.+?)\s+ON\s+(.+?)\s+TO\s/i)
    return match?{privileges:match[1].toUpperCase(),scope:match[2].replaceAll('`','').replaceAll('\\_','_').replaceAll("'",'').toLowerCase()}:null
  }).filter(Boolean)
  const result={profile:'setup identity (read-only inspection)',version:identity.version,grantRows:inventory.length,inventory,grantOption:grants.some(grant=>/WITH GRANT OPTION/i.test(grant)),writesPerformed:false,credentialsIncluded:false}
  console.log(JSON.stringify(result))
}catch(error){
  console.error(JSON.stringify({result:'blocked',reason:error.code||error.name,writesPerformed:false}))
  process.exitCode=1
}finally{await connection?.end()}
