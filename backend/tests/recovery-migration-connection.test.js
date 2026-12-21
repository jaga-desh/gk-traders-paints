import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dbOptions } from '../src/config/database.js'
import { recoveryMigrationConnectionOptions, recoveryMigrationTarget, resolveRecoveryMigrationMode } from '../scripts/recovery-migration-connection.js'

describe('pinned recovery Migration 010 connection', () => {
  it('uses direct parameters only for the exact recovery instance, account, and schema', () => {
    const options=recoveryMigrationConnectionOptions('test-only-private-value')
    expect(recoveryMigrationTarget).toEqual({instanceId:'10099920756668646761',host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',port:4000,user:'2ruqCp8ub6sfqC2.root',schema:'gk_restore_rehearsal_20261220'})
    expect(options).toMatchObject({host:recoveryMigrationTarget.host,port:4000,database:recoveryMigrationTarget.schema,user:recoveryMigrationTarget.user,multipleStatements:false})
    expect(options.ssl).toEqual({rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'})
    expect(()=>recoveryMigrationConnectionOptions('')).toThrow(/private recovery administrator credential/)
  })

  it('keeps the shared application connection helper restricted against root', () => {
    expect(()=>dbOptions(recoveryMigrationTarget.user,'test-only-private-value')).toThrow(/restricted database user/)
  })

  it('allows a connected read-only preflight mode and rejects an ambiguous mode', () => {
    expect(resolveRecoveryMigrationMode(['--recovery-rehearsal','--preflight-only']))
      .toEqual({mode:'preflight-only',writesAllowed:false})
    expect(resolveRecoveryMigrationMode(['--recovery-rehearsal','--execute-approved']))
      .toEqual({mode:'execute-approved',writesAllowed:true})
    expect(()=>resolveRecoveryMigrationMode(['--preflight-only','--execute-approved'])).toThrow(/exactly one/)
  })

  it('forwards the masked PowerShell password as a process environment value, not a URL or CLI argument', () => {
    const launcher=readFileSync(new URL('../scripts/apply-recovery-migration-010.ps1',import.meta.url),'utf8')
    expect(launcher).toContain("$start.EnvironmentVariables['DB_PASSWORD']=$password")
    expect(launcher).toContain("--recovery-rehearsal --preflight-only")
    expect(launcher).toContain("--recovery-rehearsal --execute-approved")
    expect(launcher).not.toMatch(/DB_PASSWORD=.*Arguments|mysql:\/\/.*password/i)
  })

  it('uses the successful pinned connection helper in the read-only verifier', () => {
    const launcher=readFileSync(new URL('../scripts/verify-migration010-rehearsal.ps1',import.meta.url),'utf8')
    const verifier=readFileSync(new URL('../scripts/master-recovery-verification.js',import.meta.url),'utf8')
    expect(launcher).toContain("$start.EnvironmentVariables['GK_RECOVERY_DIAG_PASSWORD']=$password")
    expect(launcher).toContain('diagnose-recovery-connection.js')
    expect(launcher).toContain('master-recovery-verification.js')
    expect(verifier).toContain('connectRecoveryVerified(process.env.GK_RECOVERY_DIAG_PASSWORD)')
    expect(verifier).toContain('diagnosticTarget as target')
    expect(verifier).not.toContain('mysql.createConnection(')
  })

  it.skipIf(process.platform!=='win32')('round trips a special-character password from a masked PowerShell value to Node without a cloud connection', () => {
    const launcher=new URL('../scripts/verify-migration010-rehearsal.ps1',import.meta.url)
    const output=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',decodeURI(launcher.pathname).replace(/^\//,'').replaceAll('/','\\'),'-SelfTest'],{encoding:'utf8',timeout:20000})
    expect(output).toContain('credential-forwarding-self-test-passed')
    expect(output).toContain('"cloudConnections":0')
  })
})
