import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { legacyPre010Tables } from '../scripts/rehearse-migration-010.js'

const root = new URL('../../', import.meta.url)
const recovery = readFileSync(new URL('backend/scripts/recover-isolated-clone-admin.js', root), 'utf8')
const launcher = readFileSync(new URL('backend/scripts/recover-and-run-isolated-rehearsal.ps1', root), 'utf8')
const e2e = readFileSync(new URL('backend/scripts/test-isolated-clone-recovery-e2e.ps1', root), 'utf8')

describe('disposable clone administrator recovery safeguards', () => {
  it('locks recovery and authentication verification to loopback ports 43323 and 43322', () => {
    expect(recovery).toContain("host: '127.0.0.1'")
    expect(recovery).toContain("mode === 'reset' || mode === 'verify' ? 43323 : 43322")
    expect(recovery).toContain("identity.bindAddress !== '127.0.0.1'")
    expect(launcher).toContain("Assert-Listener 43322 $cloneIni")
    expect(launcher).toContain("Assert-Listener 3306 'C:\\xampp\\mysql\\bin\\my.ini'")
  })

  it('uses only the three reviewed root entries and does not read password hashes', () => {
    expect(recovery).toContain("['localhost', '127.0.0.1', '::1']")
    expect(recovery).toContain("SELECT User,Host,plugin,Shutdown_priv,Super_priv,Grant_priv FROM mysql.user")
    expect(recovery).not.toMatch(/SELECT[^\n]*(Password|authentication_string)/i)
    expect(recovery).toContain('hashesRead: false')
  })

  it('collects the new credential only through masked local prompts and clears it on exit', () => {
    expect(launcher).toContain("Read-Host 'New disposable-clone administrator password (masked)' -AsSecureString")
    expect(launcher).toContain("Read-Host 'Confirm new disposable-clone administrator password (masked)' -AsSecureString")
    expect(launcher).toContain('ZeroFreeBSTR')
    expect(launcher).toContain("SetEnvironmentVariable('GK_CLONE_RECOVERY_SECRET', $null, 'Process')")
    expect(launcher).toContain('secretOutputOrFileWrite = $false')
  })

  it('preserves the two empty legacy tables instead of dropping or overwriting them', () => {
    expect(legacyPre010Tables.bookings.columns).toHaveLength(16)
    expect(legacyPre010Tables.loyalty_transactions.columns).toHaveLength(7)
    expect(legacyPre010Tables.bookings.archive).toBe('bookings_legacy_pre010')
    expect(legacyPre010Tables.loyalty_transactions.archive).toBe('loyalty_transactions_legacy_pre010')
    expect(recovery).toContain('ownerOrSuperAdminCount: 0')
  })

  it('verifies each snapshot manifest against its own exact file inventory', () => {
    expect(launcher).toContain('function Verify-Manifest($folder, [int]$expectedEntries = 0)')
    expect(launcher).toContain('Verify-Manifest $oldSnapshot 904')
    expect(launcher).toContain('$freshCheck = Verify-Manifest $freshSnapshot')
    expect(launcher).toContain('unlisted=$($unlisted.Count) absent=$($notPresent.Count)')
    expect(launcher).toContain('data\\ibtmp1')
    expect(launcher).toContain("param([string]$ResumeSnapshot = '')")
    expect(launcher).toContain("$cloneSourceData = Join-Path $recoveryRoot 'verified-pre-migration-data'")
    expect(launcher).not.toMatch(/\$rows\.Count\s*-ne\s*904/)
    expect(launcher).not.toMatch(/\$rows\.Count\s*-ne\s*903/)
  })

  it('records graceful shutdown outcome and polls only the verified recovery PID with a bounded wait', () => {
    expect(recovery).toContain('async function requestGracefulShutdown(connection)')
    expect(recovery).toContain("connection.query('SHUTDOWN')")
    expect(recovery).toContain("shutdown, secretEmitted: false")
    expect(launcher).toContain("$deadline = (Get-Date).AddSeconds(120)")
    expect(launcher).toContain("$current.ExecutablePath -ne $mysqld")
    expect(launcher).toContain("$current.CommandLine.Contains($recoveryIni)")
    expect(launcher).toContain('Port 43323 was not released after recovery shutdown.')
    expect(launcher).not.toContain('Recovery copy did not exit cleanly; no force stop was attempted.')
  })

  it('rejects port conflicts and limits failed-auth cleanup to a verified disposable copy', () => {
    expect(launcher).toContain('Port $port is already occupied; refusing to start another MariaDB process.')
    expect(launcher).toContain('function Stop-VerifiedDisposableRecoveryProcess($processId)')
    expect(launcher).toContain("$process.CommandLine.Contains($iniFull)")
    expect(launcher).toContain("$expectedDataSetting")
    expect(launcher).toContain('Stop-VerifiedDisposableRecoveryProcess $recoveryPid')
    expect(e2e).toContain('wrongPasswordRejected')
    expect(e2e).toContain('repeatedRun')
    expect(e2e).toContain('portConflict')
    expect(e2e).toContain('interruptedFailureCleanup')
    expect(e2e).toContain('livePort3306Touched=$false')
  })
})
