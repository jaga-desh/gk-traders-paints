export const recoveryMigrationTarget=Object.freeze({
  instanceId:'10099920756668646761',
  host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',
  port:4000,
  user:'2ruqCp8ub6sfqC2.root',
  schema:'gk_restore_rehearsal_20261220',
})

export function recoveryMigrationConnectionOptions(password){
  if(typeof password!=='string'||password.length===0)throw new Error('A private recovery administrator credential is required.')
  return {
    host:recoveryMigrationTarget.host,
    port:recoveryMigrationTarget.port,
    database:recoveryMigrationTarget.schema,
    user:recoveryMigrationTarget.user,
    password,
    charset:'utf8mb4',
    timezone:'Z',
    connectTimeout:12000,
    multipleStatements:false,
    supportBigNumbers:true,
    bigNumberStrings:true,
    ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'},
  }
}

export function resolveRecoveryMigrationMode(args){
  const preflightOnly=args.includes('--preflight-only')
  const executeApproved=args.includes('--execute-approved')
  if(preflightOnly===executeApproved)throw new Error('Recovery rehearsal requires exactly one of --preflight-only or --execute-approved.')
  return {mode:preflightOnly?'preflight-only':'execute-approved',writesAllowed:executeApproved}
}
