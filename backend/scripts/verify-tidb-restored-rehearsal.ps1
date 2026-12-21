$ErrorActionPreference='Stop'
$secure=Read-Host 'Enter recovery-instance root password (masked; independent read-only verification)' -AsSecureString
if($secure.Length -eq 0){throw 'A private recovery password is required.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$start=New-Object Diagnostics.ProcessStartInfo;$start.FileName=(Get-Command node.exe).Source;$start.Arguments='backend/scripts/verify-tidb-restored-rehearsal.js'
$start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path;$start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
$start.EnvironmentVariables['GK_RESTORE_HOST']='gateway01.ap-southeast-1.prod.aws.tidbcloud.com';$start.EnvironmentVariables['GK_RESTORE_USER']='2ruqCp8ub6sfqC2.root';$start.EnvironmentVariables['GK_RESTORE_PASSWORD']=$password
$process=New-Object Diagnostics.Process;$process.StartInfo=$start
try{if(!$process.Start()){throw 'Read-only post-restore verifier did not start.'};$out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync();$process.WaitForExit();$stdout=$out.GetAwaiter().GetResult().Trim();$stderr=$err.GetAwaiter().GetResult().Trim();if($stdout){Write-Output $stdout};if($stderr){Write-Output $stderr};if($process.ExitCode -ne 0){throw 'Independent read-only restoration verification stopped.'}}
finally{$start.EnvironmentVariables.Remove('GK_RESTORE_PASSWORD');$password=$null;$secure=$null;$process.Dispose()}
