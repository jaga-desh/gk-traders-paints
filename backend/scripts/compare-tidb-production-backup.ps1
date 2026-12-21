$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$profile=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-runtime.dpapi'
if(!(Test-Path -LiteralPath $profile)){throw 'The protected runtime credential profile is unavailable.'}
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($profile),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$settings=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json}finally{[Array]::Clear($bytes,0,$bytes.Length)}
if($settings.DB_NAME -ne 'gk_traders_paints' -or !$settings.DB_USER.StartsWith('2suzMtMcdCXCuYG.') -or !$settings.DB_USER.EndsWith('.gk_app') -or !$settings.DB_PASSWORD -or !$settings.DB_TLS -or $settings.DB_PORT -ne '4000'){throw 'Protected runtime profile is not the pinned production read-only application identity.'}
$start=[Diagnostics.ProcessStartInfo]::new();$start.FileName=(Get-Command node.exe).Source;$start.Arguments='backend/scripts/compare-tidb-production-backup.js';$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path;$start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
foreach($key in @('DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_TLS')){$start.EnvironmentVariables[$key]=[string]$settings.$key}
$process=[Diagnostics.Process]::new();$process.StartInfo=$start
try{if(!$process.Start()){throw 'Could not start the read-only production backup comparison.'};$out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync();$process.WaitForExit();$stdout=$out.GetAwaiter().GetResult();$stderr=$err.GetAwaiter().GetResult();if($stdout){Write-Output $stdout.Trim()};if($process.ExitCode -ne 0){if($stderr){Write-Output $stderr.Trim()};throw 'Read-only production backup comparison failed; no database writes were run.'}}finally{$process.Dispose();$settings=$null}
