param([switch]$SelfTest)
$ErrorActionPreference='Stop'
$secure=if($SelfTest){ConvertTo-SecureString -String ('test#:@/%?&+\ '+[char]0xFC) -AsPlainText -Force}else{Read-Host 'Enter existing production TiDB administrator password (masked; read-only inventory)' -AsSecureString}
if($secure.Length -eq 0){throw 'A private production administrator password is required.'}
$ptr=[IntPtr]::Zero;$password=$null;$start=$null;$process=$null
try{
  $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  $password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $start=New-Object Diagnostics.ProcessStartInfo
  $start.FileName=(Get-Command node.exe -ErrorAction Stop).Source
  $start.Arguments=if($SelfTest){'backend/scripts/verify-production-admin-readonly.js --self-test'}else{'backend/scripts/verify-production-admin-readonly.js'}
  $start.WorkingDirectory=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
  $start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
  $start.EnvironmentVariables['GK_PRODUCTION_ADMIN_PASSWORD']=$password
  $process=New-Object Diagnostics.Process;$process.StartInfo=$start
  if(!$process.Start()){throw 'Production administrator read-only inventory did not start.'}
  $out=$process.StandardOutput.ReadToEndAsync();$err=$process.StandardError.ReadToEndAsync();$process.WaitForExit()
  $stdout=$out.GetAwaiter().GetResult().Trim();$stderr=$err.GetAwaiter().GetResult().Trim()
  if($stdout){Write-Output $stdout};if($stderr){Write-Output $stderr}
  if($process.ExitCode -ne 0){throw 'Production administrator read-only inventory stopped; see sanitized result above.'}
}finally{
  if($start){$start.EnvironmentVariables.Remove('GK_PRODUCTION_ADMIN_PASSWORD')}
  if($ptr -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
  $password=$null;$secure=$null;if($process){$process.Dispose()}
}
