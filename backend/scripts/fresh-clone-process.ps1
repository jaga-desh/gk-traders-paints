param(
    [Parameter(Mandatory)][ValidateSet('preflight','verify','shutdown','released')][string]$Action,
    [ValidatePattern('^(working|rehearsal|rollback|probe(-[a-f0-9]{10})?)$')][string]$Stage='working',
    [int]$ServerId=0
)
$ErrorActionPreference='Stop'
$base='D:\MariaDB_Backup_2026_12_20\fresh-010-4d2728fc44e24ad0926169452b1931c7'
$bin='C:\xampp\mysql\bin\mysqld.exe'
$folder=Join-Path $base $Stage
$config=Join-Path $folder 'isolated.ini'
$acl=Get-Acl -LiteralPath $base
$currentSid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
if (!$acl.AreAccessRulesProtected -or @($acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]) | Where-Object { $_.IdentityReference.Value -ne $currentSid }).Count) { throw 'Private working directory permissions changed.' }

$listeners = @(Get-NetTCPConnection -State Listen -ErrorAction Stop)
function Get-ClonePortOwners([int]$PortValue) {
    $listeners | Where-Object LocalPort -eq $PortValue
}
function Assert-LocalMariaDb([int]$PortValue,[string]$Ini,[string]$DataPath) {
    $rows=@(Get-ClonePortOwners $PortValue)
    if ($rows.Count -ne 1 -or $rows[0].LocalAddress -ne '127.0.0.1') { throw "Loopback binding mismatch on $PortValue." }
    $owner=Get-CimInstance Win32_Process -Filter ('ProcessId='+$rows[0].OwningProcess)
    $line=$owner.CommandLine.Trim().Replace('"','')
    if ($owner.ExecutablePath -ne $bin -or $line -ne ($bin+' --defaults-file='+$Ini)) { throw "Wrong executable or config on $PortValue." }
    $settings=@(Get-Content -LiteralPath $Ini | Where-Object { $_ -match '^\s*datadir\s*=' })
    if ($settings.Count -ne 1 -or $settings[0].Split('=')[1].Trim().Trim('"').Replace('/','\') -ne $DataPath) {throw 'Unexpected data location.'}
    return [int]$owner.ProcessId
}

if ($Action -eq 'preflight') {
    [void](Assert-LocalMariaDb 3306 'C:\xampp\mysql\bin\my.ini' 'C:\xampp\mysql\data')
    $existing='D:\MariaDB_Backup_2026_12_19\pre009-20261219-113916\clone'
    if (@(Get-ClonePortOwners 43322).Count) { [void](Assert-LocalMariaDb 43322 (Join-Path $existing 'isolated.ini') (Join-Path $existing 'data')) }
    if (@(Get-ClonePortOwners 43323).Count) { throw 'Diagnostic port occupied.' }
}
if ($Action -in @('preflight','released')) {
    if (@(Get-ClonePortOwners 43324).Count) { throw 'Fresh clone port occupied.' }
    $active=@(Get-CimInstance Win32_Process -Filter "Name='mysqld.exe' OR Name='mariadbd.exe'" | Where-Object { $_.CommandLine -like "*$base*" })
    if ($active.Count) { throw 'Previous fresh server is still running.' }
    return
}
$proc=Get-Process -Id $ServerId
$handle=$proc.Handle
if ($ServerId -le 0 -or $ServerId -ne (Assert-LocalMariaDb 43324 $config (Join-Path $folder 'data')) -or
    (Get-Content -LiteralPath (Join-Path $folder 'mariadb.pid')) -ne [string]$ServerId -or $proc.HasExited) { throw 'Fresh server identity mismatch.' }
if ($Action -eq 'shutdown') {
    $sockets=@(Get-NetTCPConnection -OwningProcess $ServerId)
    if (@($sockets | Where-Object { $_.LocalPort -ne 43324 -or $_.State -eq 'Established' }).Count) { throw 'Unexpected connections on fresh clone.' }
    $eventHandle=[Threading.EventWaitHandle]::OpenExisting('MySQLShutdown'+$ServerId)
    try {
        if ($proc.HasExited -or !$eventHandle.Set()) { throw 'Graceful shutdown request failed.' }
    } finally { $eventHandle.Dispose() }
}
