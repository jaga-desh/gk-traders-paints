$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$profilePath=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-runtime.dpapi'
if(!(Test-Path -LiteralPath $profilePath)){throw 'Protected production runtime profile is unavailable.'}
$secret=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($profilePath),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$profile=[Text.Encoding]::UTF8.GetString($secret)|ConvertFrom-Json}finally{[Array]::Clear($secret,0,$secret.Length)}
if($profile.DB_NAME -ne 'gk_traders_paints' -or !$profile.DB_USER.EndsWith('.gk_app') -or !$profile.DB_PASSWORD -or
   $profile.DB_TLS -ne $true -or [int]$profile.DB_PORT -ne 4000 -or $profile.DB_HOST -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$' -or
   !$profile.DB_USER.StartsWith('2suzMtMcdCXCuYG.')){
    throw 'Protected profile does not identify the restricted production TiDB runtime target.'
}
$stamp=Get-Date -Format 'yyyyMMdd-HHmmss'
$directory=Join-Path 'D:\TiDB_Backups_2026_12_20' ('gk_traders_paints-readonly-'+$stamp)
if(Test-Path -LiteralPath $directory){throw 'The timestamped backup destination already exists.'}
New-Item -ItemType Directory -Path $directory -Force | Out-Null
$acl=New-Object Security.AccessControl.DirectorySecurity
$acl.SetAccessRuleProtection($true,$false)
$current=[Security.Principal.WindowsIdentity]::GetCurrent().User
foreach($sid in @($current,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'))){
    $rule=New-Object Security.AccessControl.FileSystemAccessRule($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
    $acl.AddAccessRule($rule)
}
Set-Acl -LiteralPath $directory -AclObject $acl
$start=New-Object Diagnostics.ProcessStartInfo
$start.FileName=(Get-Command node.exe).Source
$start.Arguments='backend/scripts/export-tidb-readonly-backup.js'
$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$start.UseShellExecute=$false
$start.CreateNoWindow=$true
$start.RedirectStandardOutput=$true
$start.RedirectStandardError=$true
$start.EnvironmentVariables['GK_BACKUP_HOST']=$profile.DB_HOST
$start.EnvironmentVariables['GK_BACKUP_USER']=$profile.DB_USER
$start.EnvironmentVariables['GK_BACKUP_PASSWORD']=$profile.DB_PASSWORD
$start.EnvironmentVariables['GK_BACKUP_DIRECTORY']=$directory
$process=New-Object Diagnostics.Process
$process.StartInfo=$start
try{
    if(!$process.Start()){throw 'Could not start the read-only TiDB export.'}
    $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
    $process.WaitForExit();$out=$outTask.GetAwaiter().GetResult().Trim();$err=$errTask.GetAwaiter().GetResult().Trim()
    if($out){Write-Output $out};if($err){Write-Output $err}
    if($process.ExitCode -ne 0){throw 'Read-only production backup stopped. Review the sanitized result and preserve the partial protected folder.'}
}finally{
    $start.EnvironmentVariables.Remove('GK_BACKUP_PASSWORD')
    $profile=$null
    $process.Dispose()
}
