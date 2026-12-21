param([string]$Snapshot = 'D:\MariaDB_Backup_2026_12_20\pre-migration010-auth-recovered-20261220-143214')

$ErrorActionPreference = 'Stop'
$mysqld = 'C:\xampp\mysql\bin\mysqld.exe'
$nodeScript = Join-Path $PSScriptRoot 'recover-isolated-clone-admin.js'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$testRoot = Join-Path 'D:\MariaDB_Backup_2026_12_20' ('automated-recovery-e2e-' + $stamp)
$testData = Join-Path $testRoot 'data'
$testIni = Join-Path $testRoot 'recovery.ini'
$serverPid = $null
$bstr = [IntPtr]::Zero
$secret = $null
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$prior = @{}
foreach ($name in @('GK_CLONE_RECOVERY_MODE','GK_CLONE_RECOVERY_PORT','GK_CLONE_RECOVERY_DATA_DIR','GK_CLONE_RECOVERY_SECRET','GK_CLONE_RECOVERY_SHUTDOWN')) { $prior[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
$results = [ordered]@{ snapshot='not-run'; tempCredentialReset='not-run'; wrongPasswordRejected='not-run'; correctPassword='not-run'; gracefulShutdown='not-run'; repeatedRun='not-run'; portConflict='not-run'; interruptedFailureCleanup='not-run'; livePort3306Touched=$false }

function Assert-FreePort([int]$port) {
    if (@(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue).Count) { throw "Port $port is occupied; recovery test refuses startup." }
    $processes = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'mysqld.exe' -and $_.CommandLine -match 'recovery\.ini' })
    if ($processes.Count) { throw 'A stale diagnostic MariaDB process exists; recovery test refuses startup.' }
}

function Verify-Snapshot([string]$root) {
    $manifestPath = Join-Path $root 'manifest-sha256.csv'
    $rows = @(Import-Csv -LiteralPath $manifestPath)
    if (-not $rows.Count) { throw 'Snapshot manifest has no entries.' }
    $listed = @($rows | ForEach-Object { $_.Path.Replace('/','\') } | Sort-Object -Unique)
    if ($listed.Count -ne $rows.Count) { throw 'Snapshot manifest contains duplicate paths.' }
    foreach ($row in $rows) {
        $path = [IO.Path]::GetFullPath((Join-Path $root $row.Path))
        if (-not $path.StartsWith([IO.Path]::GetFullPath($root).TrimEnd('\') + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Snapshot path escapes its root.' }
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Snapshot file missing: $($row.Path)" }
        $item = Get-Item -LiteralPath $path
        if ($item.Length -ne [long]$row.Bytes) { throw "Snapshot size mismatch: $($row.Path)" }
        if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() -ne $row.SHA256.ToLowerInvariant()) { throw "Snapshot hash mismatch: $($row.Path)" }
    }
    $physical = @(Get-ChildItem -LiteralPath $root -Recurse -File -Force | Where-Object FullName -ne $manifestPath | ForEach-Object { $_.FullName.Substring($root.Length+1).Replace('/','\') } | Sort-Object -Unique)
    if (@($physical | Where-Object { $_ -notin $listed }).Count -or @($listed | Where-Object { $_ -notin $physical }).Count) { throw 'Snapshot manifest and inventory differ.' }
    return $rows.Count
}

function Start-TestServer([switch]$BypassGrants) {
    Assert-FreePort 43323
    $arguments = @('--defaults-file=' + $testIni)
    if ($BypassGrants) { $arguments += '--skip-grant-tables' }
    $proc = Start-Process -FilePath $mysqld -ArgumentList $arguments -WindowStyle Hidden -PassThru
    $deadline = (Get-Date).AddSeconds(45)
    do {
        Start-Sleep -Milliseconds 400
        if ($proc.HasExited) {
            $log = Join-Path $testRoot 'mariadb.log'
            $tail = if (Test-Path -LiteralPath $log) { (Get-Content -LiteralPath $log -Tail 12) -join ' | ' } else { 'no diagnostic log' }
            throw "Disposable test MariaDB exited during startup (code $($proc.ExitCode)); sanitized server log: $tail"
        }
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue)
    } while (-not $listeners.Count -and (Get-Date) -lt $deadline)
    if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or $listeners[0].OwningProcess -ne $proc.Id) { throw 'Disposable test server listener identity did not verify.' }
    $identity = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $proc.Id)
    if ($identity.ExecutablePath -ne $mysqld -or -not $identity.CommandLine.Contains($testIni)) { throw 'Disposable test process/config identity mismatch.' }
    return [int]$proc.Id
}

function Wait-TestServerStop([int]$id) {
    $deadline = (Get-Date).AddSeconds(120)
    do {
        Start-Sleep -Milliseconds 500
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue)
        if ($listeners.Count -and ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or $listeners[0].OwningProcess -ne $id)) { throw 'Test shutdown port was claimed by an unexpected process.' }
        $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $id) -ErrorAction SilentlyContinue
        if ($proc -and ($proc.ExecutablePath -ne $mysqld -or -not $proc.CommandLine.Contains($testIni))) { throw 'Test process identity changed while waiting for shutdown.' }
    } while (($listeners.Count -or $proc) -and (Get-Date) -lt $deadline)
    if ($listeners.Count -or $proc) { throw 'Temporary MariaDB did not exit within the bounded graceful wait.' }
    if (@(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue).Count) { throw 'Temporary MariaDB did not release port 43323.' }
}

function Stop-TestServerAfterRejectedAuth([int]$id) {
    $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $id) -ErrorAction SilentlyContinue
    if (-not $proc) { return }
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue)
    if ($proc.ExecutablePath -ne $mysqld -or -not $proc.CommandLine.Contains($testIni) -or $listeners.Count -ne 1 -or $listeners[0].OwningProcess -ne $id) { throw 'Refusing interrupted-test cleanup because process identity did not verify.' }
    Stop-Process -Id $id
    $deadline = (Get-Date).AddSeconds(10)
    do { Start-Sleep -Milliseconds 250; $still = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $id) -ErrorAction SilentlyContinue } while ($still -and (Get-Date) -lt $deadline)
    if ($still -or @(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue).Count) { throw 'Interrupted test cleanup did not release only its temporary process.' }
}

function Invoke-RecoveryNode([string]$Mode,[string]$Password,[bool]$Shutdown) {
    $env:GK_CLONE_RECOVERY_MODE = $Mode
    $env:GK_CLONE_RECOVERY_PORT = '43323'
    $env:GK_CLONE_RECOVERY_DATA_DIR = $testData
    $env:GK_CLONE_RECOVERY_SECRET = $Password
    $env:GK_CLONE_RECOVERY_SHUTDOWN = if ($Shutdown) { '1' } else { $null }
    $savedAction = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $output = @(& node $nodeScript 2>&1)
        $code = [int]$LASTEXITCODE
    } finally { $ErrorActionPreference = $savedAction }
    return [pscustomobject]@{ exitCode=$code; output=($output -join "`n") }
}

try {
    Assert-FreePort 43323
    $resolved = (Resolve-Path -LiteralPath $Snapshot).Path
    $approved = [IO.Path]::GetFullPath('D:\MariaDB_Backup_2026_12_20').TrimEnd('\') + '\'
    if (-not $resolved.StartsWith($approved,[StringComparison]::OrdinalIgnoreCase)) { throw 'Test snapshot is outside the approved backup root.' }
    $count = Verify-Snapshot $resolved
    $results.snapshot = "passed ($count files; all sizes/hashes/inventory matched)"
    New-Item -ItemType Directory -Path $testData -Force | Out-Null
    foreach ($item in Get-ChildItem -LiteralPath (Join-Path $resolved 'data') -Force) { Copy-Item -LiteralPath $item.FullName -Destination $testData -Recurse }
    $copyFiles = @(Get-ChildItem -LiteralPath $testData -Recurse -File -Force)
    $manifestData = @(Import-Csv (Join-Path $resolved 'manifest-sha256.csv') | Where-Object { $_.Path -like 'data\*' -or $_.Path -like 'data/*' })
    if ($copyFiles.Count -ne $manifestData.Count) { throw 'Temporary working copy file inventory does not match the snapshot.' }
    foreach ($row in $manifestData) { $dst=Join-Path $testData ($row.Path.Substring(5).Replace('/','\')); if((Get-Item -LiteralPath $dst).Length -ne [long]$row.Bytes -or (Get-FileHash -LiteralPath $dst -Algorithm SHA256).Hash.ToLowerInvariant() -ne $row.SHA256.ToLowerInvariant()){throw "Temporary copy checksum mismatch: $($row.Path)"} }
    $iniBody = @('[mysqld]','basedir=C:/xampp/mysql',('datadir=' + $testData.Replace('\','/')),'port=43323','bind-address=127.0.0.1',('pid-file=' + ($testRoot.Replace('\','/') + '/mariadb.pid')),('log-error=' + ($testRoot.Replace('\','/') + '/mariadb.log')),'innodb_buffer_pool_size=64M') -join "`r`n"
    Set-Content -LiteralPath $testIni -Value $iniBody -Encoding ASCII
    $bytes = New-Object byte[] 24; $rng.GetBytes($bytes); $secret = 'E2e!' + ([BitConverter]::ToString($bytes).Replace('-',''))
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR((ConvertTo-SecureString -String $secret -AsPlainText -Force))
    $secret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)

    $serverPid = Start-TestServer -BypassGrants
    $reset = Invoke-RecoveryNode 'reset' $secret $false
    if ($reset.exitCode -ne 0 -or $reset.output -notmatch '"grantsPreserved":true') { throw 'Temporary credential setup on disposable copy failed.' }
    Wait-TestServerStop $serverPid; $serverPid=$null
    $results.tempCredentialReset = 'passed on isolated temporary copy only'

    $serverPid = Start-TestServer
    $wrong = Invoke-RecoveryNode 'verify' ($secret + '-wrong') $false
    if ($wrong.exitCode -eq 0 -or $wrong.output -notmatch 'ER_ACCESS_DENIED_ERROR' -or $wrong.output -notmatch '"stage":"target-guard"') { throw 'Incorrect-password rejection did not match the expected safe target-guard response.' }
    Stop-TestServerAfterRejectedAuth $serverPid; $serverPid=$null
    $results.wrongPasswordRejected = 'passed (ER_ACCESS_DENIED_ERROR; no identity query followed)'
    $results.interruptedFailureCleanup = 'passed (only exact disposable process ended; port released)'

    for ($iteration=1; $iteration -le 2; $iteration++) {
        $serverPid = Start-TestServer
        $ok = Invoke-RecoveryNode 'verify' $secret $true
        if ($ok.exitCode -ne 0 -or $ok.output -notmatch '"authenticatedAccount":"root@localhost"' -or $ok.output -notmatch '"emptyPasswordRejected":true') { throw "Correct-password authentication failed on repeat $iteration." }
        Wait-TestServerStop $serverPid; $serverPid=$null
        if ($iteration -eq 1) { $results.correctPassword = 'passed'; $results.gracefulShutdown = 'passed; 43323 released'; $results.repeatedRun = 'passed (two consecutive authenticated runs)' }
    }

    $sentinel = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Parse('127.0.0.1'),43323)
    $sentinel.Start()
    try {
        $conflict = $false
        try { Assert-FreePort 43323 } catch { $conflict = $_.Exception.Message -like '*occupied*' }
        if (-not $conflict) { throw 'Port conflict was not rejected before starting MariaDB.' }
        $results.portConflict = 'passed (existing loopback listener rejected before start)'
    } finally { $sentinel.Stop() }
    if (@(Get-NetTCPConnection -State Listen -LocalPort 43323 -ErrorAction SilentlyContinue).Count) { throw 'Port 43323 remained occupied after the conflict test.' }

    Get-NetTCPConnection -State Listen -LocalPort 3306,43322 -ErrorAction SilentlyContinue | ForEach-Object {
        $owner = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $_.OwningProcess)
        if ($_.LocalAddress -ne '127.0.0.1' -or $owner.ExecutablePath -ne $mysqld) { throw 'Unrelated database port identity changed during test.' }
    }
    $results | ConvertTo-Json -Depth 4
} finally {
    if ($serverPid) { try { Stop-TestServerAfterRejectedAuth $serverPid } catch { Write-Error 'Disposable automated test process remains for operator review.' } }
    foreach ($name in @('GK_CLONE_RECOVERY_MODE','GK_CLONE_RECOVERY_PORT','GK_CLONE_RECOVERY_DATA_DIR','GK_CLONE_RECOVERY_SECRET','GK_CLONE_RECOVERY_SHUTDOWN')) { [Environment]::SetEnvironmentVariable($name,$prior[$name],'Process') }
    if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    $rng.Dispose()
    $secret = $null
    if (Test-Path -LiteralPath $testRoot) {
        $resolvedTest = [IO.Path]::GetFullPath($testRoot)
        $allowedPrefix = [IO.Path]::GetFullPath('D:\MariaDB_Backup_2026_12_20').TrimEnd('\') + '\automated-recovery-e2e-'
        if (-not $resolvedTest.StartsWith($allowedPrefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'Refusing cleanup outside the generated disposable test directory.' }
        Remove-Item -LiteralPath $resolvedTest -Recurse -Force
    }
}
