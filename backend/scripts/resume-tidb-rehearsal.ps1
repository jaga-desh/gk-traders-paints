param([switch]$ResumeEmptySchema,[switch]$PreflightOnly,[switch]$ExecuteApproved)
$ErrorActionPreference='Stop'
if(!$ResumeEmptySchema){throw 'Use the explicit -ResumeEmptySchema mode for the existing partial schema.'}
if($PreflightOnly -and $ExecuteApproved){throw 'Choose either -PreflightOnly or -ExecuteApproved.'}
$backupDirectory='D:\TiDB_Backups_2026_12_20\gk_traders_paints-readonly-admin-20261220-213044'
$secure=Read-Host 'Enter recovery-instance root password (masked; data-only rehearsal schema)' -AsSecureString
if($secure.Length -eq 0){throw 'A private recovery password is required.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$start=New-Object Diagnostics.ProcessStartInfo;$start.FileName=(Get-Command node.exe).Source
$start.Arguments=if($ExecuteApproved){'backend/scripts/resume-tidb-rehearsal.js --execute-approved'}elseif($PreflightOnly){'backend/scripts/resume-tidb-rehearsal.js --preflight-only'}else{'backend/scripts/resume-tidb-rehearsal.js'}
$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path;$start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
$start.EnvironmentVariables['GK_RESTORE_HOST']='gateway01.ap-southeast-1.prod.aws.tidbcloud.com';$start.EnvironmentVariables['GK_RESTORE_USER']='2ruqCp8ub6sfqC2.root';$start.EnvironmentVariables['GK_RESTORE_PASSWORD']=$password;$start.EnvironmentVariables['GK_RESTORE_BACKUP_DIRECTORY']=$backupDirectory
$process=New-Object Diagnostics.Process;$process.StartInfo=$start
try{if(!$process.Start()){throw 'Could not start the guarded data-only importer.'};$out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync();$process.WaitForExit();$stdout=$out.GetAwaiter().GetResult().Trim();$stderr=$err.GetAwaiter().GetResult().Trim();if($stdout){Write-Output $stdout};if($stderr){Write-Output $stderr};if($process.ExitCode -ne 0){throw 'Data-only restore stopped. Existing schema was not dropped or recreated.'}}
finally{$start.EnvironmentVariables.Remove('GK_RESTORE_PASSWORD');$password=$null;$secure=$null;$process.Dispose()}
