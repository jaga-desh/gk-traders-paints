$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$path=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-test-20261220.dpapi'
if(!(Test-Path -LiteralPath $path)){throw 'Protected isolated TiDB test profile is unavailable.'}
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$settings=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json}finally{[Array]::Clear($bytes,0,$bytes.Length)}
if($settings.DB_NAME -ne 'gk_test_tidb_20261220' -or !$settings.DB_USER.StartsWith('2suzMtMcdCXCuYG.') -or !$settings.DB_USER.EndsWith('.gk_test_20261220') -or !$settings.DB_PASSWORD -or !$settings.DB_TLS -or $settings.DB_PORT -ne '4000'){throw 'Protected isolated TiDB test profile rejected.'}
$start=New-Object Diagnostics.ProcessStartInfo;$start.FileName=(Get-Command node.exe).Source;$start.Arguments='backend/scripts/inspect-bookings-check.js';$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path;$start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
$start.EnvironmentVariables['GK_CHECK_HOST']=$settings.DB_HOST;$start.EnvironmentVariables['GK_CHECK_USER']=$settings.DB_USER;$start.EnvironmentVariables['GK_CHECK_PASSWORD']=$settings.DB_PASSWORD
$process=New-Object Diagnostics.Process;$process.StartInfo=$start
try{if(!$process.Start()){throw 'Read-only CHECK inspection did not start.'};$out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync();$process.WaitForExit();$stdout=$out.GetAwaiter().GetResult().Trim();$stderr=$err.GetAwaiter().GetResult().Trim();if($stdout){Write-Output $stdout};if($process.ExitCode -ne 0){if($stderr){Write-Output $stderr};throw 'Read-only CHECK inspection stopped.'}}finally{$start.EnvironmentVariables.Remove('GK_CHECK_PASSWORD');$settings=$null;$process.Dispose()}
