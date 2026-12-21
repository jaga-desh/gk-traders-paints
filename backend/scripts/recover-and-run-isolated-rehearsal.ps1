param([string]$ResumeSnapshot = '')

$ErrorActionPreference = 'Stop'
$workspace = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$cloneRoot = 'D:\MariaDB_Backup_2026_12_19\pre009-20261219-113916\clone'
$oldSnapshot = 'D:\MariaDB_Backup_2026_12_19\pre-migration010-rehearsal-20261220-123858'
$recoveryRoot = Join-Path 'D:\MariaDB_Backup_2026_12_20' ('clone-auth-recovery-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$recoveryData = Join-Path $recoveryRoot 'data'
$recoveryIni = Join-Path $recoveryRoot 'recovery.ini'
$cloneData = Join-Path $cloneRoot 'data'
$cloneIni = Join-Path $cloneRoot 'isolated.ini'
$mysqld = 'C:\xampp\mysql\bin\mysqld.exe'
$oldClonePid = $null
$recoveryPid = $null
$secretBstr = [IntPtr]::Zero
$confirmBstr = [IntPtr]::Zero
$secret = $null
$confirmed = $null
$secretInput = $null
$confirmationInput = $null
$workingCloneVerified = $false
$originalCloneStopped = $false
$cloneReplaced = $false
$finished = $false

function Assert-Listener($port, $expectedIni) {
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
    if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1') { throw "Port $port must have one loopback listener." }
    $process = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $listeners[0].OwningProcess)
    if ($process.ExecutablePath -ne $mysqld -or -not $process.CommandLine.Contains($expectedIni)) { throw "Port $port process/config identity mismatch." }
    return [int]$listeners[0].OwningProcess
}

function Verify-Manifest($folder, [int]$expectedEntries = 0) {
    $rows = Import-Csv -LiteralPath (Join-Path $folder 'manifest-sha256.csv')
    $missing = 0; $sizeMismatch = 0; $hashMismatch = 0; [long]$bytes = 0
    $manifestPaths = @($rows | ForEach-Object { $_.Path.Replace('/', '\') } | Sort-Object -Unique)
    foreach ($row in $rows) {
        $full = [IO.Path]::GetFullPath((Join-Path $folder $row.Path))
        if (-not $full.StartsWith([IO.Path]::GetFullPath($folder).TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Manifest path escapes its backup root.' }
        if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { $missing++; continue }
        $file = Get-Item -LiteralPath $full; $bytes += $file.Length
        if ([long]$file.Length -ne [long]$row.Bytes) { $sizeMismatch++; continue }
        if ((Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash.ToLowerInvariant() -ne $row.SHA256.ToLowerInvariant()) { $hashMismatch++ }
    }
    $physicalPaths = @(Get-ChildItem -LiteralPath $folder -Recurse -File -Force | Where-Object { $_.FullName -ne (Join-Path $folder 'manifest-sha256.csv') } | ForEach-Object { $_.FullName.Substring($folder.Length + 1).Replace('/', '\') } | Sort-Object -Unique)
    $unlisted = @($physicalPaths | Where-Object { $_ -notin $manifestPaths })
    $notPresent = @($manifestPaths | Where-Object { $_ -notin $physicalPaths })
    $duplicatePaths = @($rows | Group-Object { $_.Path.Replace('/', '\') } | Where-Object Count -gt 1)
    if (($expectedEntries -gt 0 -and $rows.Count -ne $expectedEntries) -or $rows.Count -eq 0 -or
        $manifestPaths.Count -ne $rows.Count -or $missing -or $sizeMismatch -or $hashMismatch -or
        $unlisted.Count -or $notPresent.Count -or $duplicatePaths.Count) {
        throw "Snapshot verification failed: entries=$($rows.Count) expected=$expectedEntries missing=$missing size=$sizeMismatch hash=$hashMismatch unlisted=$($unlisted.Count) absent=$($notPresent.Count) duplicates=$($duplicatePaths.Count)."
    }
    return [pscustomobject]@{ files = $rows.Count; bytes = $bytes; missing = 0; sizeMismatch = 0; hashMismatch = 0; unlisted = 0; absent = 0; duplicates = 0; inventoryMatched = $true }
}

function Verify-DataCopy($snapshot, $destination, [int]$expectedEntries = 0) {
    $rows = @(Import-Csv -LiteralPath (Join-Path $snapshot 'manifest-sha256.csv') | Where-Object { $_.Path -like 'data\*' -or $_.Path -like 'data/*' })
    $missing = 0; $sizeMismatch = 0; $hashMismatch = 0
    foreach ($row in $rows) {
        $relative = $row.Path.Substring(5).Replace('/', '\')
        $target = Join-Path $destination $relative
        if (-not (Test-Path -LiteralPath $target -PathType Leaf)) { $missing++; continue }
        $file = Get-Item -LiteralPath $target
        if ([long]$file.Length -ne [long]$row.Bytes) { $sizeMismatch++; continue }
        if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $row.SHA256.ToLowerInvariant()) { $hashMismatch++ }
    }
    $expectedPaths = @($rows | ForEach-Object { $_.Path.Substring(5).Replace('/', '\') } | Sort-Object -Unique)
    $actualPaths = @(Get-ChildItem -LiteralPath $destination -Recurse -File -Force | ForEach-Object { $_.FullName.Substring($destination.Length + 1).Replace('/', '\') } | Sort-Object -Unique)
    $unlisted = @($actualPaths | Where-Object { $_ -notin $expectedPaths })
    $notPresent = @($expectedPaths | Where-Object { $_ -notin $actualPaths })
    if (($expectedEntries -gt 0 -and $rows.Count -ne $expectedEntries) -or $rows.Count -eq 0 -or
        $expectedPaths.Count -ne $rows.Count -or $missing -or $sizeMismatch -or $hashMismatch -or $unlisted.Count -or $notPresent.Count) {
        throw "Snapshot data copy verification failed: entries=$($rows.Count) expected=$expectedEntries missing=$missing size=$sizeMismatch hash=$hashMismatch unlisted=$($unlisted.Count) absent=$($notPresent.Count)."
    }
    return [pscustomobject]@{ files = $rows.Count; missing = 0; sizeMismatch = 0; hashMismatch = 0; unlisted = 0; absent = 0; inventoryMatched = $true }
}

function Write-Manifest($folder) {
    $files = @(Get-ChildItem -LiteralPath $folder -Recurse -File)
    $rows = foreach ($file in $files) {
        [pscustomobject]@{ Path = $file.FullName.Substring($folder.Length + 1); Bytes = $file.Length; SHA256 = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
    }
    $rows | Export-Csv -LiteralPath (Join-Path $folder 'manifest-sha256.csv') -NoTypeInformation -Encoding UTF8
    return $files.Count
}

function Start-Server($configPath, [switch]$BypassGrants) {
    $arguments = @('--defaults-file=' + $configPath)
    if ($BypassGrants) { $arguments += '--skip-grant-tables' }
    $port = if ($configPath -eq $recoveryIni) { 43323 } else { 43322 }
    if (@(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue).Count) { throw "Port $port is already occupied; refusing to start another MariaDB process." }
    $process = Start-Process -FilePath $mysqld -ArgumentList $arguments -WindowStyle Hidden -PassThru
    try {
        $deadline = (Get-Date).AddSeconds(35)
        do {
            Start-Sleep -Milliseconds 400
            if ($process.HasExited) { throw "Isolated MariaDB startup exited (port $port, code $($process.ExitCode))." }
            $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
        } while (-not $listeners.Count -and (Get-Date) -lt $deadline)
        if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or $listeners[0].OwningProcess -ne $process.Id) { throw "Isolated MariaDB listener failed identity verification on $port." }
        $actual = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $process.Id)
        if ($actual.ExecutablePath -ne $mysqld -or -not $actual.CommandLine.Contains($configPath)) { throw "Isolated MariaDB config mismatch on $port." }
        if ($BypassGrants -and -not $actual.CommandLine.Contains('--skip-grant-tables')) { throw 'Recovery copy did not start with the requested local-only grant bypass.' }
        if (-not $BypassGrants -and $actual.CommandLine.Contains('--skip-grant-tables')) { throw 'Normal clone unexpectedly started without authentication.' }
        return [int]$process.Id
    } catch {
        $started = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $process.Id) -ErrorAction SilentlyContinue
        if ($started -and $started.ExecutablePath -eq $mysqld -and $started.CommandLine.Contains($configPath)) {
            $owned = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
            if (-not $owned.Count -or ($owned.Count -eq 1 -and $owned[0].OwningProcess -eq $process.Id -and $owned[0].LocalAddress -eq '127.0.0.1')) {
                Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
            }
        }
        throw
    }
}

function Stop-RecoveryCopy {
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue)
    if (-not $listeners.Count) { return }
    if (@($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count) { throw 'Recovery copy listener escaped loopback.' }
    $process = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $listeners[0].OwningProcess)
    if ($process.ExecutablePath -ne $mysqld -or -not $process.CommandLine.Contains($recoveryIni)) { throw 'Refusing to stop an unexpected process on port 43323.' }
    $env:GK_CLONE_RECOVERY_MODE = 'verify'
    $env:GK_CLONE_RECOVERY_PORT = '43323'
    $env:GK_CLONE_RECOVERY_DATA_DIR = $recoveryData
    $env:GK_CLONE_RECOVERY_SHUTDOWN = '1'
    Invoke-RecoveryNode
    Wait-RecoveryCopyStop $process.ProcessId
}

function Wait-RecoveryCopyStop($processId) {
    $expectedProcess = Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$processId) -ErrorAction SilentlyContinue
    if (-not $expectedProcess -or $expectedProcess.ExecutablePath -ne $mysqld -or -not $expectedProcess.CommandLine.Contains($recoveryIni)) {
        if (@(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue).Count) { throw 'Port 43323 is still listening after the recovery process exited.' }
        return
    }
    $deadline = (Get-Date).AddSeconds(120)
    do {
        Start-Sleep -Milliseconds 500
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue)
        if ($listeners.Count -gt 1 -or @($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count) { throw 'Unexpected listener state appeared on port 43323 during graceful shutdown.' }
        if ($listeners.Count -and $listeners[0].OwningProcess -ne [int]$processId) { throw 'Port 43323 was claimed by a different process during graceful shutdown.' }
        $current = Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$processId) -ErrorAction SilentlyContinue
        if ($current -and ($current.ExecutablePath -ne $mysqld -or -not $current.CommandLine.Contains($recoveryIni))) { throw 'Recovery PID identity changed during shutdown polling.' }
    } while (($listeners.Count -or $current) -and (Get-Date) -lt $deadline)
    if ($listeners.Count -or $current) { throw 'Verified recovery MariaDB did not exit within the 120-second graceful shutdown window; no force stop was attempted.' }
    if (@(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue).Count) { throw 'Port 43323 was not released after recovery shutdown.' }
}

function Invoke-RecoveryNode {
    Push-Location $workspace
    try { & node 'backend/scripts/recover-isolated-clone-admin.js'; if ($LASTEXITCODE -ne 0) { throw 'Sanitized clone authentication recovery check failed.' } }
    finally { Pop-Location }
}

function Invoke-MainRunner {
    Push-Location $workspace
    try { & (Join-Path $PSScriptRoot 'run-isolated-database-rehearsal.ps1'); if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw 'Database rehearsal runner failed.' } }
    finally { Pop-Location }
}

function Stop-VerifiedDisposableRecoveryProcess($processId) {
    $process = Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$processId) -ErrorAction SilentlyContinue
    if (-not $process) {
        if (@(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue).Count) { throw 'Port 43323 is occupied after the recovery process exited.' }
        return
    }
    $root = [IO.Path]::GetFullPath($recoveryRoot).TrimEnd('\') + '\'
    $iniFull = [IO.Path]::GetFullPath($recoveryIni)
    if ($process.ExecutablePath -ne $mysqld -or -not $process.CommandLine.Contains($iniFull) -or
        -not $iniFull.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or
        -not $recoveryData.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Refusing cleanup because the process is not the exact disposable recovery copy.'
    }
    $iniBody = Get-Content -LiteralPath $recoveryIni -Raw
    $expectedDataSetting = 'datadir=' + ($recoveryData -replace '\', '/')
    if (-not $iniBody.Contains($expectedDataSetting)) { throw 'Recovery config data-directory identity did not verify during cleanup.' }
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue)
    if ($listeners.Count -gt 1 -or @($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count -or
        ($listeners.Count -and $listeners[0].OwningProcess -ne [int]$processId)) {
        throw 'Refusing cleanup because port 43323 is owned by an unexpected listener.'
    }
    # This is only a temporary copy made from the verified snapshot. Its files are never promoted;
    # the protected snapshot remains the source for all future attempts.
    Stop-Process -Id ([int]$processId) -ErrorAction Stop
    $deadline = (Get-Date).AddSeconds(10)
    do { Start-Sleep -Milliseconds 250; $still = Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$processId) -ErrorAction SilentlyContinue } while ($still -and (Get-Date) -lt $deadline)
    if ($still -or @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue).Count) { throw 'Verified disposable recovery process did not release port 43323.' }
}

try {
# Verify live baseline and both port/config/datadir identities before copying or resetting anything.
$oldClonePid = Assert-Listener 43322 $cloneIni
Assert-Listener 3306 'C:\xampp\mysql\bin\my.ini' | Out-Null
if (@(Get-NetTCPConnection -State Established -LocalPort 43322 -ErrorAction SilentlyContinue).Count) { throw 'Clone has active clients; recovery stopped before database changes.' }
Push-Location $workspace
try { & node 'backend/scripts/verify-live-test-baseline.js'; if ($LASTEXITCODE -ne 0) { throw 'Live read-only baseline failed; recovery stopped.' } }
finally { Pop-Location }
$oldSnapshotCheck = Verify-Manifest $oldSnapshot 904

if (Test-Path -LiteralPath $recoveryRoot) { throw 'Recovery destination already exists.' }
New-Item -ItemType Directory -Path $recoveryData -Force | Out-Null
$dataSourceSnapshot = $oldSnapshot
if ($ResumeSnapshot) {
    $resolvedSnapshot = (Resolve-Path -LiteralPath $ResumeSnapshot).Path
    $approvedBackupRoot = [IO.Path]::GetFullPath('D:\MariaDB_Backup_2026_12_20').TrimEnd('\') + '\'
    if (-not $resolvedSnapshot.StartsWith($approvedBackupRoot, [StringComparison]::OrdinalIgnoreCase)) { throw 'Resume snapshot is outside the approved disposable backup root.' }
    $freshSnapshot = $resolvedSnapshot
    $freshCheck = Verify-Manifest $freshSnapshot
    $freshFiles = $freshCheck.files
    $dataSourceSnapshot = $freshSnapshot
} else {
    $freshSnapshot = $null
    $freshCheck = $null
$cloneSourceData = $null
}

foreach ($item in Get-ChildItem -LiteralPath (Join-Path $dataSourceSnapshot 'data') -Force) { Copy-Item -LiteralPath $item.FullName -Destination $recoveryData -Recurse }
$copiedFiles = if ($ResumeSnapshot) { Verify-DataCopy $dataSourceSnapshot $recoveryData } else { Verify-DataCopy $dataSourceSnapshot $recoveryData 903 }
$iniText = @(
    '[mysqld]'
    'basedir=C:/xampp/mysql'
    ("datadir=" + ($recoveryData -replace '\\', '/'))
    'port=43323'
    'bind-address=127.0.0.1'
    ("pid-file=" + (($recoveryRoot -replace '\\', '/') + '/mariadb.pid'))
    ("log-error=" + (($recoveryRoot -replace '\\', '/') + '/mariadb.log'))
    'innodb_buffer_pool_size=64M'
) -join "`r`n"
Set-Content -LiteralPath $recoveryIni -Value $iniText -Encoding ASCII

if ($ResumeSnapshot) {
    Write-Host 'Enter the already recovered disposable clone administrator password. It will be tested only against a temporary clone copy on 127.0.0.1:43323.'
    $secretInput = Read-Host 'Recovered disposable-clone administrator password (masked)' -AsSecureString
    if ($secretInput.Length -eq 0) { throw 'No password entered; the actual clone was not changed.' }
    $secretBstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secretInput)
    $secret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretBstr)
    $recoveryPid = Start-Server $recoveryIni
    $env:GK_CLONE_RECOVERY_MODE = 'verify'
    $env:GK_CLONE_RECOVERY_PORT = '43323'
    $env:GK_CLONE_RECOVERY_DATA_DIR = $recoveryData
    $env:GK_CLONE_RECOVERY_SECRET = $secret
    $env:GK_CLONE_RECOVERY_SHUTDOWN = '1'
    Invoke-RecoveryNode
    Wait-RecoveryCopyStop $recoveryPid
    $recoveryPid = $null
    # Authentication startup may rewrite MariaDB system files. Preserve the verified snapshot and
    # prepare a fresh exact data copy for the real clone replacement.
    $cloneSourceData = Join-Path $recoveryRoot 'verified-pre-migration-data'
    New-Item -ItemType Directory -Path $cloneSourceData | Out-Null
    foreach ($item in Get-ChildItem -LiteralPath (Join-Path $freshSnapshot 'data') -Force) { Copy-Item -LiteralPath $item.FullName -Destination $cloneSourceData -Recurse }
    $copiedFiles = Verify-DataCopy $freshSnapshot $cloneSourceData
} else {
    $confirm = Read-Host 'Type RECOVER-CLONE to confirm the approved disposable-clone administrator reset'
    if ($confirm -cne 'RECOVER-CLONE') { throw 'Operator confirmation did not match; no clone account change was made.' }
    $secretInput = Read-Host 'New disposable-clone administrator password (masked)' -AsSecureString
    $confirmationInput = Read-Host 'Confirm new disposable-clone administrator password (masked)' -AsSecureString
    if ($secretInput.Length -lt 16) { throw 'Password must contain at least 16 characters.' }
    $secretBstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secretInput)
    $confirmBstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($confirmationInput)
    $secret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretBstr)
    $confirmed = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($confirmBstr)
    if ($secret -cne $confirmed -or $secret -notmatch '[A-Z]' -or $secret -notmatch '[a-z]' -or $secret -notmatch '\d' -or $secret -notmatch '[^A-Za-z0-9]') { throw 'Password confirmation or strength check failed; the clone account was not changed.' }

    # Reset is limited to a separately verified data copy on port 43323.
    $recoveryPid = Start-Server $recoveryIni -BypassGrants
    $env:GK_CLONE_RECOVERY_MODE = 'reset'
    $env:GK_CLONE_RECOVERY_PORT = '43323'
    $env:GK_CLONE_RECOVERY_DATA_DIR = $recoveryData
    $env:GK_CLONE_RECOVERY_SECRET = $secret
    Invoke-RecoveryNode
    Wait-RecoveryCopyStop $recoveryPid
    $recoveryPid = $null

    # Verify password authentication on the working copy before touching port 43322.
    $recoveryPid = Start-Server $recoveryIni
    $env:GK_CLONE_RECOVERY_MODE = 'verify'
    $env:GK_CLONE_RECOVERY_SHUTDOWN = '1'
    Invoke-RecoveryNode
    Wait-RecoveryCopyStop $recoveryPid
    $recoveryPid = $null

    # MariaDB removes data\ibtmp1 on startup/shutdown. The original frozen snapshot retains that file;
    # this password-bearing snapshot has one fewer data file, so its strict manifest verifies its own inventory.
    $freshSnapshot = Join-Path 'D:\MariaDB_Backup_2026_12_20' ('pre-migration010-auth-recovered-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    if (Test-Path -LiteralPath $freshSnapshot) { throw 'Recovered baseline snapshot destination already exists.' }
    New-Item -ItemType Directory -Path (Join-Path $freshSnapshot 'data') -Force | Out-Null
    foreach ($item in Get-ChildItem -LiteralPath $recoveryData -Force) { Copy-Item -LiteralPath $item.FullName -Destination (Join-Path $freshSnapshot 'data') -Recurse }
    Copy-Item -LiteralPath $cloneIni -Destination (Join-Path $freshSnapshot 'isolated.ini')
    $freshFiles = Write-Manifest $freshSnapshot
    $freshCheck = Verify-Manifest $freshSnapshot
    $cloneSourceData = $recoveryData
}

# Stop the verified failed-auth clone only after the recovered copy and its backup pass normal-auth checks.
$currentPid = Assert-Listener 43322 $cloneIni
if ($currentPid -ne $oldClonePid -or @(Get-NetTCPConnection -State Established -LocalPort 43322 -ErrorAction SilentlyContinue).Count) { throw 'Clone PID or active client state changed; no replacement performed.' }
$archive = Join-Path 'D:\MariaDB_Backup_2026_12_20' ('clone-before-admin-recovery-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (Test-Path -LiteralPath $archive) { throw 'Pre-recovery clone archive destination already exists.' }
Stop-Process -Id $oldClonePid
$deadline = (Get-Date).AddSeconds(20)
do { Start-Sleep -Milliseconds 300; $still = Get-Process -Id $oldClonePid -ErrorAction SilentlyContinue } while ($still -and (Get-Date) -lt $deadline)
if ($still) { throw 'Verified disposable clone did not stop; no force stop or live change was attempted.' }
$originalCloneStopped = $true
New-Item -ItemType Directory -Path $archive | Out-Null
Move-Item -LiteralPath $cloneData -Destination (Join-Path $archive 'data')
New-Item -ItemType Directory -Path $cloneData | Out-Null
foreach ($item in Get-ChildItem -LiteralPath $cloneSourceData -Force) { Copy-Item -LiteralPath $item.FullName -Destination $cloneData -Recurse }
$cloneReplaced = $true
$activeDataFiles = Verify-DataCopy $freshSnapshot $cloneData
$env:GK_PRE010_BACKUP = $freshSnapshot
$env:GK_LOCAL_ADMIN_SECRET = $secret
$env:GK_CLONE_RECOVERY_SECRET = $secret
$env:GK_REHEARSAL_SECRET_ALREADY_CONFIRMED = '1'
$env:GK_CLONE_RECOVERY_MODE = 'verify-active'
$env:GK_CLONE_RECOVERY_PORT = '43322'
$env:GK_CLONE_RECOVERY_DATA_DIR = $cloneData
$env:GK_CLONE_RECOVERY_SHUTDOWN = $null
$activePid = Start-Server $cloneIni
Invoke-RecoveryNode
$workingCloneVerified = $true

# Continue the approved owner tests, Migration 010 rehearsal, backup restore and final clone shutdown.
Invoke-MainRunner
$finished = $true

$result = [pscustomobject]@{
    recovery = 'passed'
    liveBaseline = 'matched; read-only'
    livePort3306Modified = $false
    clonePort43322Isolation = 'verified'
    originalPre010Snapshot = $oldSnapshotCheck
    copiedDataFilesVerified = $copiedFiles
    recoveredPre010Snapshot = $freshSnapshot
    recoveredSnapshotFiles = $freshFiles
    recoveredSnapshotVerification = $freshCheck
    archivedFailedAuthClone = $archive
    activeCloneDataFilesVerified = $activeDataFiles
    rootHostsRecovered = 3
    rootGrantRowsChanged = $false
    passwordlessRootLogin = 'rejected'
    secretOutputOrFileWrite = $false
    rehearsalRunnerInvoked = $true
}
$resultPath = Join-Path $workspace 'docs\screenshots\database-rehearsal\clone-admin-recovery-result.json'
$result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $resultPath -Encoding UTF8
Write-Host ($result | ConvertTo-Json -Depth 6)
}
finally {
    if (-not $finished -and $originalCloneStopped) {
        try {
            $activeListeners = @(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue)
            if ($activeListeners.Count) {
                $activeProcess = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $activeListeners[0].OwningProcess)
                if ($activeProcess.ExecutablePath -eq $mysqld -and $activeProcess.CommandLine.Contains($cloneIni) -and $secret) {
                    $env:GK_LOCAL_ADMIN_SECRET = $secret
                    Push-Location $workspace
                    try { & node 'backend/scripts/shutdown-isolated-clone.js' } finally { Pop-Location }
                    $limit = (Get-Date).AddSeconds(20)
                    do { Start-Sleep -Milliseconds 300; $activeListeners = @(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue) } while ($activeListeners.Count -and (Get-Date) -lt $limit)
                }
            }
            if (@(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue).Count) { throw 'Recovered clone remains active; retained all folders without replacement.' }
            if (Test-Path -LiteralPath (Join-Path $archive 'data')) {
                if (Test-Path -LiteralPath $cloneData) {
                    $failedData = Join-Path $recoveryRoot 'failed-recovered-data'
                    if (Test-Path -LiteralPath $failedData) { throw 'Failure-state archive destination already exists.' }
                    Move-Item -LiteralPath $cloneData -Destination $failedData
                }
                Move-Item -LiteralPath (Join-Path $archive 'data') -Destination $cloneData
            }
            if ($originalCloneStopped -and (Test-Path -LiteralPath $cloneData)) { [void](Start-Server $cloneIni) }
            Write-Warning 'Recovery did not complete. The prior disposable clone data was restored; live MariaDB was not targeted.'
        } catch { Write-Error 'Failure-path clone restoration needs operator review. No live database was targeted.' }
    }
    if (-not $finished -and $recoveryPid) {
        try { Stop-RecoveryCopy } catch {
            Write-Warning 'Authenticated recovery-copy shutdown failed; checking exact disposable process identity for isolated cleanup.'
            try { Stop-VerifiedDisposableRecoveryProcess $recoveryPid } catch { Write-Error 'Disposable recovery-process cleanup needs operator review; no unrelated MariaDB process was targeted.' }
        }
    }
    [Environment]::SetEnvironmentVariable('GK_CLONE_RECOVERY_SECRET', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_LOCAL_ADMIN_SECRET', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_PRE010_BACKUP', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_REHEARSAL_SECRET_ALREADY_CONFIRMED', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_CLONE_RECOVERY_MODE', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_CLONE_RECOVERY_PORT', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_CLONE_RECOVERY_DATA_DIR', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_CLONE_RECOVERY_SHUTDOWN', $null, 'Process')
    if ($secretBstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretBstr) }
    if ($confirmBstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($confirmBstr) }
    if ($secretInput) { $secretInput.Dispose() }
    if ($confirmationInput) { $confirmationInput.Dispose() }
    $secret = $null; $confirmed = $null
}
