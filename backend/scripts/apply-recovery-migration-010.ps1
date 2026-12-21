param([switch]$PreflightOnly,[switch]$ExecuteApproved)
$ErrorActionPreference='Stop'
if($PreflightOnly -eq $ExecuteApproved){throw 'Choose exactly one of -PreflightOnly or -ExecuteApproved.'}
$secure=Read-Host 'Enter recovery-instance root password (masked; Migration 010 rehearsal target only)' -AsSecureString
if($secure.Length -eq 0){throw 'A private recovery password is required.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$start=New-Object Diagnostics.ProcessStartInfo;$start.FileName=(Get-Command node.exe).Source
$start.Arguments=if($PreflightOnly){'backend/scripts/apply-tidb-migration-010.js --recovery-rehearsal --preflight-only'}else{'backend/scripts/apply-tidb-migration-010.js --recovery-rehearsal --execute-approved'}
$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path;$start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
$start.EnvironmentVariables['DB_HOST']='gateway01.ap-southeast-1.prod.aws.tidbcloud.com';$start.EnvironmentVariables['DB_PORT']='4000';$start.EnvironmentVariables['DB_NAME']='gk_restore_rehearsal_20261220';$start.EnvironmentVariables['DB_USER']='2ruqCp8ub6sfqC2.root';$start.EnvironmentVariables['DB_PASSWORD']=$password;$start.EnvironmentVariables['DB_TLS']='true';$start.EnvironmentVariables['NODE_ENV']='test'
$process=New-Object Diagnostics.Process;$process.StartInfo=$start
try{if(!$process.Start()){throw 'Guarded recovery Migration 010 runner did not start.'};$out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync();$process.WaitForExit();$stdout=$out.GetAwaiter().GetResult().Trim();$stderr=$err.GetAwaiter().GetResult().Trim();if($stdout){Write-Output $stdout};if($stderr){Write-Output $stderr};if($process.ExitCode -ne 0){throw 'Guarded recovery Migration 010 preflight or execution stopped.'}}
finally{$start.EnvironmentVariables.Remove('DB_PASSWORD');$password=$null;$secure=$null;$process.Dispose()}
