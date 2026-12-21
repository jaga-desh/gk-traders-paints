$selfTest = $args -contains '-SelfTest'
$ErrorActionPreference='Stop'
$hostName='gateway01.ap-southeast-1.prod.aws.tidbcloud.com'
$userName='2suzMtMcdCXCuYG.root'
if ($selfTest) {
  $node = Get-Command node.exe -ErrorAction Stop
  & $node.Source --check (Join-Path $PSScriptRoot 'export-tidb-readonly-backup.js')
  if ($LASTEXITCODE -ne 0) { throw 'Read-only backup exporter syntax check failed.' }
  $workspace = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
  $exporter = (Resolve-Path (Join-Path $PSScriptRoot 'export-tidb-readonly-backup.js')).Path
  if (!$exporter.StartsWith($workspace, [StringComparison]::OrdinalIgnoreCase)) { throw 'Backup exporter resolved outside the workspace.' }
  Write-Output 'Near-cutover backup launcher self-test passed; no password prompt, directory creation, or cloud connection.'
  return
}
Write-Host 'Read-only logical export target: production TiDB instance 10442833085657937003; schema gk_traders_paints.'
$secure=Read-Host 'Enter the existing production TiDB administrator password (masked)' -AsSecureString
if($secure.Length -eq 0){throw 'A private administrator password is required.'}
$pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)}
$stamp=Get-Date -Format 'yyyyMMdd-HHmmss'
$directory=Join-Path 'D:\TiDB_Backups_2026_12_21' ('gk_traders_paints-near-cutover-readonly-'+$stamp)
if(Test-Path -LiteralPath $directory){throw 'The timestamped backup destination already exists.'}
New-Item -ItemType Directory -Path $directory -Force|Out-Null
$acl=New-Object Security.AccessControl.DirectorySecurity
$acl.SetAccessRuleProtection($true,$false)
$current=[Security.Principal.WindowsIdentity]::GetCurrent().User
foreach($sid in @($current,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'))){$acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow')))}
Set-Acl -LiteralPath $directory -AclObject $acl
$start=New-Object Diagnostics.ProcessStartInfo
$start.FileName=(Get-Command node.exe).Source;$start.Arguments='backend/scripts/export-tidb-readonly-backup.js'
$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path;$start.UseShellExecute=$false;$start.CreateNoWindow=$true
$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
$start.EnvironmentVariables['GK_BACKUP_HOST']=$hostName;$start.EnvironmentVariables['GK_BACKUP_USER']=$userName
$start.EnvironmentVariables['GK_BACKUP_PASSWORD']=$password;$start.EnvironmentVariables['GK_BACKUP_DIRECTORY']=$directory
$process=New-Object Diagnostics.Process;$process.StartInfo=$start
try{
  if(!$process.Start()){throw 'Could not start the guarded read-only logical export.'}
  $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
  $process.WaitForExit();$out=$outTask.GetAwaiter().GetResult().Trim();$err=$errTask.GetAwaiter().GetResult().Trim()
  if($out){Write-Output $out};if($err){Write-Output $err}
  if($process.ExitCode -ne 0){throw 'Privileged read-only backup stopped; retain its protected partial folder for review.'}
  $manifestPath=Join-Path $directory 'manifest.json';$sumPath=Join-Path $directory 'manifest.sha256'
  $expected=(Get-Content -LiteralPath $sumPath -Raw).Trim().Split(' ')[0]
  $actual=(Get-FileHash -LiteralPath $manifestPath -Algorithm SHA256).Hash.ToLowerInvariant()
  if($actual -ne $expected){throw 'Backup manifest SHA-256 read-back verification failed.'}
  $manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
  $failures=@(foreach($file in $manifest.files){$item=Get-Item -LiteralPath (Join-Path $directory $file.file);$hash=(Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant();if($item.Length -ne $file.bytes -or $hash -ne $file.sha256){$file.file}})
  if($manifest.instanceId -ne '10442833085657937003' -or $manifest.tableCount -lt 44 -or $failures.Count){throw 'Backup completeness or file integrity check failed.'}
  Write-Output ('Verified '+$manifest.tableCount+' table files; manifest and all data-file hashes match. Backup remains outside the workspace.')
}finally{$start.EnvironmentVariables.Remove('GK_BACKUP_PASSWORD');$password=$null;$secure=$null;$process.Dispose()}
