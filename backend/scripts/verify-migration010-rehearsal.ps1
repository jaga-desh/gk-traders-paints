param([switch]$SelfTest,[switch]$DiagnosticOnly)
$ErrorActionPreference='Stop'
$secure=if($SelfTest){ConvertTo-SecureString -String ('test#:@/%?&+\ '+[char]0xFC) -AsPlainText -Force}else{Read-Host 'Enter recovery-instance root password (masked; read-only Migration 010 verification)' -AsSecureString}
if($secure.Length -eq 0){throw 'A private recovery password is required.'}
$ptr=[IntPtr]::Zero
$password=$null
$process=$null
$start=$null
try{
  $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  $password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $start=New-Object Diagnostics.ProcessStartInfo
  $start.FileName=(Get-Command node.exe -ErrorAction Stop).Source
  $start.Arguments=if($SelfTest){'backend/scripts/diagnose-recovery-connection.js --self-test'}elseif($DiagnosticOnly){'backend/scripts/diagnose-recovery-connection.js'}else{'backend/scripts/master-recovery-verification.js'}
  $start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
  $start.UseShellExecute=$false
  $start.CreateNoWindow=$true
  $start.RedirectStandardOutput=$true
  $start.RedirectStandardError=$true
  $start.EnvironmentVariables['GK_RECOVERY_DIAG_PASSWORD']=$password
  $process=New-Object Diagnostics.Process
  $process.StartInfo=$start
  if(!$process.Start()){throw 'Read-only post-migration verifier did not start.'}
  $out=$process.StandardOutput.ReadToEndAsync()
  $err=$process.StandardError.ReadToEndAsync()
  $process.WaitForExit()
  $stdout=$out.GetAwaiter().GetResult().Trim()
  $stderr=$err.GetAwaiter().GetResult().Trim()
  if($stdout){Write-Output $stdout}
  if($process.ExitCode -ne 0){
    if($stderr){Write-Output $stderr}
    throw 'Independent read-only Migration 010 verification stopped.'
  }
}finally{
  if($start){$start.EnvironmentVariables.Remove('GK_RECOVERY_DIAG_PASSWORD')}
  if($ptr -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
  $password=$null
  $secure=$null
  if($process){$process.Dispose()}
}
