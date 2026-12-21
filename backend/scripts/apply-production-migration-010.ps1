param(
  [switch]$PreflightOnly,
  [switch]$ExecuteApproved,
  [switch]$VerifyOnly,
  [switch]$SelfTest,
  [string]$MigrationUser,
  [string]$BackupDirectory,
  [string]$BackupManifestSha256,
  [string]$RecoveryPoint
)
$ErrorActionPreference='Stop'
$workspace=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if($SelfTest){
  & node.exe --check (Join-Path $PSScriptRoot 'apply-production-migration-010.js')
  if($LASTEXITCODE -ne 0){throw 'Production migration launcher JavaScript syntax check failed.'}
  Write-Output 'Production migration launcher self-test passed; no credential prompt or cloud connection.'
  return
}
if(([int]$PreflightOnly+[int]$ExecuteApproved+[int]$VerifyOnly) -ne 1){throw 'Choose exactly one of -PreflightOnly, -ExecuteApproved or -VerifyOnly.'}
if($MigrationUser -notmatch '^2suzMtMcdCXCuYG\.gk_mig_[a-z0-9_]+$'){throw 'Use the reviewed, restricted production migration account.'}
if(!(Test-Path -LiteralPath $BackupDirectory -PathType Container) -or $BackupManifestSha256 -notmatch '^[a-f0-9]{64}$'){
  throw 'A verified production backup folder and exact manifest SHA-256 are required.'
}
$approval=$null
if($ExecuteApproved){
  if(!$RecoveryPoint){throw 'Record the verified production recovery point before execution.'}
  $typed=Read-Host 'Type APPROVED PRODUCTION 010 to confirm the separately approved live operation'
  if($typed -cne 'APPROVED PRODUCTION 010'){throw 'Operator confirmation did not match.'}
  $approval='APPROVED-010-10442833085657937003'
}
Write-Host 'Pinned target: production TiDB instance 10442833085657937003; schema gk_traders_paints; TLS required.'
$secure=Read-Host 'Enter restricted production migration account password (masked)' -AsSecureString
if($secure.Length -eq 0){throw 'A private migration password is required.'}
$ptr=[IntPtr]::Zero;$password=$null;$start=$null;$process=$null
try{
  $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  $password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $start=New-Object Diagnostics.ProcessStartInfo
  $start.FileName=(Get-Command node.exe -ErrorAction Stop).Source
  $start.Arguments=if($PreflightOnly){'backend/scripts/apply-production-migration-010.js --preflight-only'}elseif($VerifyOnly){'backend/scripts/apply-production-migration-010.js --verify-only'}else{'backend/scripts/apply-production-migration-010.js --execute-approved'}
  $start.WorkingDirectory=$workspace;$start.UseShellExecute=$false;$start.CreateNoWindow=$true
  $start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
  $start.EnvironmentVariables['GK_PROD_MIGRATION_USER']=$MigrationUser
  $start.EnvironmentVariables['GK_PROD_MIGRATION_PASSWORD']=$password
  $start.EnvironmentVariables['GK_PROD_BACKUP_DIR']=(Resolve-Path -LiteralPath $BackupDirectory).Path
  $start.EnvironmentVariables['GK_PROD_BACKUP_SHA256']=$BackupManifestSha256
  if($ExecuteApproved){$start.EnvironmentVariables['GK_PROD_MIGRATION_APPROVAL']=$approval;$start.EnvironmentVariables['GK_PROD_RECOVERY_POINT']=$RecoveryPoint}
  $process=New-Object Diagnostics.Process;$process.StartInfo=$start
  if(!$process.Start()){throw 'Guarded production Migration 010 process did not start.'}
  $out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync()
  $process.WaitForExit()
  $stdout=$out.GetAwaiter().GetResult().Trim();$stderr=$err.GetAwaiter().GetResult().Trim()
  if($stdout){Write-Output $stdout};if($stderr){Write-Output $stderr}
  if($process.ExitCode -ne 0){throw 'Guarded production Migration 010 stopped; inspect the sanitized phase and do not retry partial DDL.'}
}finally{
  if($start){$start.EnvironmentVariables.Remove('GK_PROD_MIGRATION_PASSWORD')}
  if($ptr -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
  $password=$null;$secure=$null;if($process){$process.Dispose()}
}
