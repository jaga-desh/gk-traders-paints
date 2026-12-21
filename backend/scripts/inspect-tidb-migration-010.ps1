param([switch]$Resume)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$path=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-migration-20261220.dpapi'
if(!(Test-Path -LiteralPath $path)){throw 'The protected isolated migration profile is missing.'}
$protected=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$profile=[Text.Encoding]::UTF8.GetString($protected)|ConvertFrom-Json}finally{[Array]::Clear($protected,0,$protected.Length)}
if($profile.DB_NAME -ne 'gk_test_tidb_20261220' -or !$profile.DB_USER.EndsWith('.gk_mig_20261220') -or
   [int]$profile.DB_PORT -ne 4000 -or $profile.DB_TLS -ne $true -or !$profile.DB_PASSWORD -or
   $profile.DB_HOST -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$'){throw 'The protected migration identity does not match the isolated target.'}
$start=New-Object Diagnostics.ProcessStartInfo
$start.FileName=(Get-Command node.exe).Source
$start.Arguments=if($Resume){'backend/scripts/apply-tidb-migration-010.js'}else{'backend/scripts/inspect-tidb-migration-010.js'}
$start.WorkingDirectory=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$start.UseShellExecute=$false
$start.CreateNoWindow=$true
$start.RedirectStandardOutput=$true
$start.RedirectStandardError=$true
foreach($key in @('DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_TLS')){$start.EnvironmentVariables[$key]=[string]$profile.$key}
$start.EnvironmentVariables['DB_TLS']='true'
$start.EnvironmentVariables['NODE_ENV']='test'
$process=New-Object Diagnostics.Process
$process.StartInfo=$start
try{
    if(!$process.Start()){throw 'Read-only inventory process did not start.'}
    $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
    $process.WaitForExit()
    $out=$outTask.GetAwaiter().GetResult().Trim();$err=$errTask.GetAwaiter().GetResult().Trim()
    if($out){Write-Output $out};if($err){Write-Output $err}
    if($process.ExitCode -ne 0){throw 'Guarded isolated TiDB inspection or migration resume failed.'}
}finally{$process.Dispose();$profile=$null}
