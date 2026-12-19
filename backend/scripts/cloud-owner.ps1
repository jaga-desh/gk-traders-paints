$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$filename = Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-runtime.dpapi'
$bytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($filename), $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
$settings = [Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
$info = New-Object System.Diagnostics.ProcessStartInfo
$info.FileName = (Get-Command node.exe).Source
$info.UseShellExecute = $false
$info.WorkingDirectory = $PSScriptRoot
$info.Arguments = 'create-first-owner.js --tidb'
foreach ($key in @('DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_TLS')) {
    if (!$settings.$key) { throw 'Incomplete TiDB runtime configuration.' }
    $info.EnvironmentVariables[$key] = $settings.$key
}
$process = [Diagnostics.Process]::Start($info)
$process.WaitForExit()
if ($process.ExitCode -ne 0) { throw 'Cloud provisioning did not finish.' }
