param([ValidateSet('runtime','test')][string]$Profile='runtime')
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$directory=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore'
$filename=if($Profile -eq 'runtime'){'gk-tidb-runtime.dpapi'}else{'gk-tidb-test.dpapi'}
$path=Join-Path $directory $filename
if(!(Test-Path -LiteralPath $path)){throw 'The selected protected TiDB credential profile is unavailable.'}
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$settings=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json}finally{[Array]::Clear($bytes,0,$bytes.Length)}
$expectedSchema=if($Profile -eq 'runtime'){'gk_traders_paints'}else{'gk_test_tidb_20261219'}
$expectedSuffix=if($Profile -eq 'runtime'){'.gk_app'}else{'.gk_test'}
if($settings.DB_NAME -ne $expectedSchema -or !$settings.DB_USER.EndsWith($expectedSuffix) -or !$settings.DB_PASSWORD -or !$settings.DB_TLS -or $settings.DB_PORT -ne '4000' -or $settings.DB_HOST -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$'){throw 'Protected TiDB credential profile does not match the approved read-only target.'}
$start=[Diagnostics.ProcessStartInfo]::new()
$start.FileName=(Get-Command node.exe).Source
$start.Arguments='backend/scripts/verify-tidb-readonly.js'
$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$start.UseShellExecute=$false
$start.CreateNoWindow=$true
$start.RedirectStandardOutput=$true
$start.RedirectStandardError=$true
foreach($key in @('DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_TLS')){$start.EnvironmentVariables[$key]=[string]$settings.$key}
$start.EnvironmentVariables['NODE_ENV']='test'
$process=[Diagnostics.Process]::new()
$process.StartInfo=$start
if(!$process.Start()){throw 'Could not start the read-only TiDB preflight.'}
$stdout=$process.StandardOutput.ReadToEndAsync()
$stderr=$process.StandardError.ReadToEndAsync()
$process.WaitForExit()
$output=$stdout.GetAwaiter().GetResult()
$errorOutput=$stderr.GetAwaiter().GetResult()
if($process.ExitCode -ne 0){if($errorOutput){Write-Output ($errorOutput.Trim())};throw 'Read-only TiDB verification failed. No DDL or data modification was run.'}
Write-Output $output.Trim()
$process.Dispose()
$settings=$null
