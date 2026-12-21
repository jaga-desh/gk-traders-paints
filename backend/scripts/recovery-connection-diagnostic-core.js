export const diagnosticTarget=Object.freeze({
  instance:'gk-restore-test-20261220',
  instanceId:'10099920756668646761',
  host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',
  port:4000,
  user:'2ruqCp8ub6sfqC2.root',
  schema:'gk_restore_rehearsal_20261220',
})
export const productionDiagnosticTarget=Object.freeze({
  instance:'gk-traders-paints',instanceId:'10442833085657937003',
  host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',port:4000,
  user:'2suzMtMcdCXCuYG.root',schema:'gk_traders_paints',
})

export function diagnosticConnectionOptions(password){
  if(typeof password!=='string'||password.length===0)throw new Error('A private recovery password is required.')
  return {host:diagnosticTarget.host,port:diagnosticTarget.port,user:diagnosticTarget.user,password,
    connectTimeout:20000,multipleStatements:false,supportBigNumbers:true,bigNumberStrings:true,timezone:'local',
    ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}}
}

export const transientNetworkError=error=>['ETIMEDOUT','EHOSTUNREACH','ENETUNREACH','ECONNRESET'].includes(error?.code)

export async function connectWithBoundedRetry(connect,options,delay=()=>new Promise(resolve=>setTimeout(resolve,700))){
  try{return {connection:await connect(options),attempts:1}}
  catch(error){
    if(!transientNetworkError(error))throw error
    await delay()
    try{return {connection:await connect(options),attempts:2}}
    catch(second){second.attempts=2;throw second}
  }
}
import dns from 'node:dns'
import { lookup } from 'node:dns/promises'
import mysql from 'mysql2/promise'


async function connectPinnedVerified(target,password,{connect=value=>mysql.createConnection(value),resolve=lookup}={}){
  if(typeof password!=='string'||password.length===0)throw new Error('A private administrator password is required.')
  const options={...diagnosticConnectionOptions(password),host:target.host,port:target.port,user:target.user}
  const addresses=await resolve(target.host,{all:true})
  if(!addresses.length)throw new Error('Pinned TiDB endpoint DNS returned no addresses.')
  dns.setDefaultResultOrder('ipv4first')
  let connection
  try{
    const connected=await connectWithBoundedRetry(connect,options)
    connection=connected.connection
    const [[identity]]=await connection.query('SELECT CURRENT_USER() account,VERSION() version,DATABASE() selectedSchema')
    const socket=connection.connection.stream
    if(!String(identity.account).startsWith(target.user+'@')||!String(identity.version).includes('TiDB')||identity.selectedSchema!==null||socket.authorized!==true||!socket.getCipher?.()?.name)throw new Error('Authenticated pinned identity or TLS verification failed.')
    const [[schema]]=await connection.execute('SELECT COUNT(*) total FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[target.schema])
    if(Number(schema.total)!==1)throw new Error('Pinned TiDB schema is unavailable.')
    await connection.query(`USE \`${target.schema}\``)
    const [[selected]]=await connection.query('SELECT DATABASE() selectedSchema')
    if(selected.selectedSchema!==target.schema)throw new Error('Pinned TiDB schema selection failed.')
    return {connection,identity,attempts:connected.attempts,addressFamilies:[...new Set(addresses.map(item=>item.family))]}
  }catch(error){await connection?.end();throw error}
}

export const connectRecoveryVerified=(password,dependencies)=>connectPinnedVerified(diagnosticTarget,password,dependencies)
export const connectProductionVerified=(password,dependencies)=>connectPinnedVerified(productionDiagnosticTarget,password,dependencies)
