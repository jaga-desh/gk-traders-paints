$ErrorActionPreference = 'Stop'
$workspace = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$cloneRoot = 'D:\MariaDB_Backup_2026_12_19\pre009-20261219-113916\clone'
$preBackup = if ($env:GK_PRE010_BACKUP) { $env:GK_PRE010_BACKUP } else { 'D:\MariaDB_Backup_2026_12_19\pre-migration010-rehearsal-20261220-123858' }
$mysqld = 'C:\xampp\mysql\bin\mysqld.exe'
$ini = Join-Path $cloneRoot 'isolated.ini'
$sourceData = Join-Path $cloneRoot 'data'
$preflightPassed = $false
$success = $false
$cloneProcessId = $null
$nativeSecret = [IntPtr]::Zero
$plainSecret = $null
$secureSecret = $null
$postBackup = $null
$restoreCompleted = $false

function Assert-CloneListener {
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue)
    if (-not $listeners.Count -or @($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count) {
        throw 'The clone must listen only on 127.0.0.1:43322 before the launcher can continue.'
    }
    $owners = @($listeners.OwningProcess | Sort-Object -Unique)
    if ($owners.Count -ne 1) { throw 'Clone port ownership was ambiguous; stopped.' }
    $process = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $owners[0])
    if ($process.ExecutablePath -ne $mysqld -or -not $process.CommandLine.Contains($ini)) {
        throw 'Clone port is not owned by mysqld using the approved isolated.ini; stopped.'
    }
    return [int]$owners[0]
}

function Assert-LiveInstanceUntouched {
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 3306 -ErrorAction SilentlyContinue)
    if (-not $listeners.Count -or @($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count) {
        throw 'The live MariaDB listener no longer matches its loopback baseline; stopped.'
    }
    foreach ($owner in @($listeners.OwningProcess | Sort-Object -Unique)) {
        $process = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $owner)
        if ($process.ExecutablePath -ne $mysqld -or $process.CommandLine.Contains($ini)) {
            throw 'Live MariaDB process identity changed or overlaps the clone config; stopped.'
        }
    }
}

function Verify-Manifest($base, $targetRoot) {
    $manifest = Import-Csv -LiteralPath (Join-Path $base 'manifest-sha256.csv')
    $missing = 0; $sizeMismatch = 0; $hashMismatch = 0; [long]$totalBytes = 0
    foreach ($row in $manifest) {
        $file = [IO.Path]::GetFullPath((Join-Path $targetRoot $row.Path))
        $rootPath = [IO.Path]::GetFullPath($targetRoot).TrimEnd('\') + '\'
        if (-not $file.StartsWith($rootPath, [StringComparison]::OrdinalIgnoreCase)) { throw 'Backup manifest contains an unsafe path.' }
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { $missing++; continue }
        $item = Get-Item -LiteralPath $file
        $totalBytes += $item.Length
        if ([long]$item.Length -ne [long]$row.Bytes) { $sizeMismatch++; continue }
        if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() -ne $row.SHA256.ToLowerInvariant()) { $hashMismatch++ }
    }
    if ($missing -or $sizeMismatch -or $hashMismatch) { throw "Snapshot verification failed: missing=$missing size=$sizeMismatch hash=$hashMismatch" }
    return [pscustomobject]@{ entries = $manifest.Count; bytes = $totalBytes; missing = 0; sizeMismatch = 0; hashMismatch = 0 }
}

function Write-Manifest($folder) {
    $files = @(Get-ChildItem -LiteralPath $folder -Recurse -File)
    $rows = foreach ($file in $files) {
        $relative = $file.FullName.Substring($folder.Length + 1)
        [pscustomobject]@{ Path = $relative; Bytes = $file.Length; SHA256 = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
    }
    $rows | Export-Csv -LiteralPath (Join-Path $folder 'manifest-sha256.csv') -NoTypeInformation -Encoding UTF8
    return $files.Count
}

function Invoke-Node($relative) {
    Push-Location $workspace
    try {
        & node $relative
        if ($LASTEXITCODE -ne 0) { throw "Node rehearsal command failed with exit code $LASTEXITCODE ($relative)." }
    } finally { Pop-Location }
}

function Wait-CloneStop {
    $deadline = (Get-Date).AddSeconds(30)
    do {
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue)
        $process = if ($cloneProcessId) { Get-Process -Id $cloneProcessId -ErrorAction SilentlyContinue } else { $null }
        if (-not $listeners.Count -and -not $process) { return }
        Start-Sleep -Milliseconds 400
    } while ((Get-Date) -lt $deadline)
    throw 'The disposable clone process did not exit after graceful shutdown; it was not force-killed.'
}

function Start-Clone {
    if (Test-Path -LiteralPath $sourceData -PathType Container) {
        $process = Start-Process -FilePath $mysqld -ArgumentList @('--defaults-file=' + $ini) -WindowStyle Hidden -PassThru
    } else { throw 'Restored clone data directory is missing; stopped.' }
    $deadline = (Get-Date).AddSeconds(30)
    do {
        Start-Sleep -Milliseconds 500
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue)
        if ($process.HasExited) { throw "Restored clone failed to start (exit $($process.ExitCode))." }
        if ($listeners.Count) { break }
    } while ((Get-Date) -lt $deadline)
    $current = @(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue)
    if (-not $current.Count -or @($current | Where-Object LocalAddress -ne '127.0.0.1').Count -or @($current | Where-Object OwningProcess -ne $process.Id).Count) {
        throw 'Restored clone listener identity did not verify.'
    }
    return [int]$process.Id
}

function Restore-PreMigrationData {
    if (Test-Path -LiteralPath $sourceData) { throw 'Refusing to copy over an existing clone data directory.' }
    New-Item -ItemType Directory -Path $sourceData | Out-Null
    foreach ($item in Get-ChildItem -LiteralPath (Join-Path $preBackup 'data') -Force) {
        Copy-Item -LiteralPath $item.FullName -Destination $sourceData -Recurse
    }
}

Assert-LiveInstanceUntouched
$cloneProcessId = Assert-CloneListener
if (-not (Test-Path -LiteralPath (Join-Path $preBackup 'manifest-sha256.csv') -PathType Leaf)) { throw 'Verified pre-migration snapshot manifest not found.' }
$preBackupCheck = Verify-Manifest $preBackup $preBackup
if ($env:GK_REHEARSAL_SECRET_ALREADY_CONFIRMED -eq '1' -and $env:GK_LOCAL_ADMIN_SECRET) {
    $plainSecret = $env:GK_LOCAL_ADMIN_SECRET
    Write-Host 'Port/config checks passed. Using the password entered privately at the clone-recovery prompt.'
} else {
    Write-Host 'Port/config checks passed. Enter the disposable clone administrator credential at the masked prompt; it is not saved or displayed.'
    $secureSecret = Read-Host 'Disposable clone MariaDB administrator password (masked)' -AsSecureString
    if ($secureSecret.Length -eq 0) { throw 'No credential entered; no database operation started.' }
    $nativeSecret = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureSecret)
    $plainSecret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($nativeSecret)
    $env:GK_LOCAL_ADMIN_SECRET = $plainSecret
}

try {
    # This first connection performs read-only target identity and baseline checks.
    Invoke-Node 'backend/scripts/verify-isolated-clone-admin.js'
    $preflightPassed = $true
    Invoke-Node 'backend/scripts/prepare-and-run-isolated-integration.js'
    Invoke-Node 'backend/scripts/rehearse-migration-010.js'

    Invoke-Node 'backend/scripts/shutdown-isolated-clone.js'
    Wait-CloneStop
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $postBackup = Join-Path 'D:\MariaDB_Backup_2026_12_19' ('post-migration010-rehearsal-' + $stamp)
    if (Test-Path -LiteralPath $postBackup) { throw 'Post-migration backup destination already exists.' }
    New-Item -ItemType Directory -Path $postBackup | Out-Null
    Move-Item -LiteralPath $sourceData -Destination (Join-Path $postBackup 'data')
    Copy-Item -LiteralPath $ini -Destination (Join-Path $postBackup 'isolated.ini')
    $postFiles = Write-Manifest $postBackup
    $postIntegrity = Verify-Manifest $postBackup $postBackup

    # Keep the migrated state in the post-run backup and restore only the approved clone copy.
    Restore-PreMigrationData
    $restoredIntegrity = Verify-Manifest $preBackup $cloneRoot
    $cloneProcessId = Start-Clone
    Invoke-Node 'backend/scripts/verify-migration-010-rollback.js'
    $restoreCompleted = $true
    Invoke-Node 'backend/scripts/shutdown-isolated-clone.js'
    Wait-CloneStop
    $success = $true
    $summary = [pscustomobject]@{
        ownerIntegrationCommand = 'passed'
        migration010Command = 'passed'
        preMigrationBackup = $preBackup
        preMigrationBackupVerification = $preBackupCheck
        postMigrationBackup = $postBackup
        postMigrationBackupFiles = $postFiles
        postMigrationBackupVerification = $postIntegrity
        restoredPreMigrationBackupVerification = $restoredIntegrity
        cloneStopped = $true
        livePort3306Modified = $false
        passwordLoggedOrPersisted = $false
    }
    $output = Join-Path $workspace 'docs\screenshots\database-rehearsal\launcher-result.json'
    $summary | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $output -Encoding UTF8
    Write-Host ($summary | ConvertTo-Json -Depth 6)
} finally {
    [Environment]::SetEnvironmentVariable('GK_LOCAL_ADMIN_SECRET', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_REHEARSAL_SECRET_ALREADY_CONFIRMED', $null, 'Process')
    [Environment]::SetEnvironmentVariable('GK_PRE010_BACKUP', $null, 'Process')
    if ($nativeSecret -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($nativeSecret) }
    if ($secureSecret) { $secureSecret.Dispose() }
    if (-not $success -and $preflightPassed -and -not $restoreCompleted) {
        try {
            $env:GK_LOCAL_ADMIN_SECRET = $plainSecret
            if (@(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue).Count) {
                Invoke-Node 'backend/scripts/shutdown-isolated-clone.js'
                Wait-CloneStop
            }
            if (Test-Path -LiteralPath $sourceData -PathType Container) {
                $recoveryBackup = Join-Path 'D:\MariaDB_Backup_2026_12_19' ('failed-rehearsal-preserved-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
                if (Test-Path -LiteralPath $recoveryBackup) { throw 'Failure-state preservation folder already exists.' }
                New-Item -ItemType Directory -Path $recoveryBackup | Out-Null
                Move-Item -LiteralPath $sourceData -Destination (Join-Path $recoveryBackup 'data')
                Copy-Item -LiteralPath $ini -Destination (Join-Path $recoveryBackup 'isolated.ini')
                [void](Write-Manifest $recoveryBackup)
                [void](Verify-Manifest $recoveryBackup $recoveryBackup)
            }
            if (-not (Test-Path -LiteralPath $sourceData -PathType Container)) {
                Restore-PreMigrationData
            } else {
                throw 'Clone data still exists after preserving the failed state; no restore attempted.'
            }
            [void](Verify-Manifest $preBackup $cloneRoot)
            $cloneProcessId = Start-Clone
            Invoke-Node 'backend/scripts/verify-migration-010-rollback.js'
            $restoreCompleted = $true
            Invoke-Node 'backend/scripts/shutdown-isolated-clone.js'
            Wait-CloneStop
            Write-Host 'Failure path restored the verified pre-migration clone snapshot; live database was not targeted.'
        } catch {
            Write-Error 'Automatic isolated-clone rollback verification needs operator review. The clone was not force-killed.'
        } finally {
            [Environment]::SetEnvironmentVariable('GK_LOCAL_ADMIN_SECRET', $null, 'Process')
        }
    }
    if (-not $success -and $preflightPassed -and $restoreCompleted -and @(Get-NetTCPConnection -State Listen -LocalPort 43322 -ErrorAction SilentlyContinue).Count) {
        try { $env:GK_LOCAL_ADMIN_SECRET = $plainSecret; Invoke-Node 'backend/scripts/shutdown-isolated-clone.js'; Wait-CloneStop }
        catch { Write-Error 'The restored clone did not confirm graceful shutdown; it was not force-killed.' }
        finally { [Environment]::SetEnvironmentVariable('GK_LOCAL_ADMIN_SECRET', $null, 'Process') }
    }
    $plainSecret = $null
    try { Invoke-Node 'frontend/scripts/capture-database-rehearsal-evidence.mjs' } catch { Write-Warning 'Sanitized database evidence screenshot could not be refreshed.' }
}
