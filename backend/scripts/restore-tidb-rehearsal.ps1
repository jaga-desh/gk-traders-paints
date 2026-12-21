param([switch]$ExecuteApproved)
$ErrorActionPreference='Stop'
$hostName='gateway01.ap-southeast-1.prod.aws.tidbcloud.com'
$userName='2ruqCp8ub6sfqC2.root'
$backupDirectory='D:\TiDB_Backups_2026_12_20\gk_traders_paints-readonly-admin-20261220-213044'
$secure=Read-Host 'Enter recovery-instance root password (masked; recovery instance only)' -AsSecureString
if($secure.Length -eq 0){throw 'A private recovery password is required.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$privatePassword=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$start=New-Object Diagnostics.ProcessStartInfo
$start.FileName=(Get-Command node.exe).Source
$start.Arguments=if($ExecuteApproved){'backend/scripts/restore-tidb-rehearsal.js --execute-approved'}else{'backend/scripts/restore-tidb-rehearsal.js'}
$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path;$start.UseShellExecute=$false;$start.CreateNoWindow=$true
$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
$start.EnvironmentVariables['GK_RESTORE_HOST']=$hostName;$start.EnvironmentVariables['GK_RESTORE_USER']=$userName
$start.EnvironmentVariables['GK_RESTORE_PASSWORD']=$privatePassword;$start.EnvironmentVariables['GK_RESTORE_BACKUP_DIRECTORY']=$backupDirectory
$process=New-Object Diagnostics.Process;$process.StartInfo=$start
try{if(!$process.Start()){throw 'Could not start guarded recovery restore preparation.'};$out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync();$process.WaitForExit();$stdout=$out.GetAwaiter().GetResult().Trim();$stderr=$err.GetAwaiter().GetResult().Trim();if($stdout){Write-Output $stdout};if($stderr){Write-Output $stderr};if($process.ExitCode -ne 0){throw 'Recovery restore launcher stopped; no overwrite is permitted.'}}
finally{$start.EnvironmentVariables.Remove('GK_RESTORE_PASSWORD');$privatePassword=$null;$secure=$null;$process.Dispose()}
