import { connectRecoveryVerified, diagnosticConnectionOptions, diagnosticTarget } from './recovery-connection-diagnostic-core.js'

const password=process.env.GK_RECOVERY_DIAG_PASSWORD
if(process.argv.includes('--self-test')){
  const options=diagnosticConnectionOptions(password)
  if(password!=='test#:@/%?&+\\ \u00fc'||options.database!==undefined||options.ssl.rejectUnauthorized!==true||options.ssl.verifyIdentity!==true)throw new Error('Private credential forwarding self-test failed.')
  console.log(JSON.stringify({result:'credential-forwarding-self-test-passed',cloudConnections:0,cloudWrites:0}))
}else{
  let connection
  try{
    const result=await connectRecoveryVerified(password)
    connection=result.connection
    console.log(JSON.stringify({result:'recovery-authenticated-read-only',instance:diagnosticTarget.instance,instanceId:diagnosticTarget.instanceId,instanceIdEvidence:'owner-verified Connect panel plus cluster-prefixed authenticated account',accountMatched:true,schemaMatched:true,tlsCertificateVerified:true,serverVersion:result.identity.version,attempts:result.attempts,addressFamilies:result.addressFamilies,cloudWrites:0}))
  }catch(error){
    console.error(JSON.stringify({result:'blocked',phase:'independent recovery authentication and identity',reason:error.code||error.message,attempts:error.attempts||1,cloudWrites:0}))
    process.exitCode=1
  }finally{await connection?.end()}
}
