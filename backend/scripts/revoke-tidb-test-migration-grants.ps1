param([switch]$SelfTest)
$ErrorActionPreference='Stop'
if($SelfTest){
    if(!(Test-Path -LiteralPath (Join-Path $PSScriptRoot 'revoke-tidb-test-migration-grants.js'))){throw 'Guarded Node script is missing.'}
    Write-Host 'Windows PowerShell 5.1 launcher self-test passed; no cloud connection attempted.'
    return
}
$hostName=(Read-Host 'Paste the verified TiDB Cloud Connect hostname').Trim()
$rootUser=(Read-Host 'Paste the verified cluster-prefixed root username').Trim()
if($hostName -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$' -or $rootUser -notmatch '^[-A-Za-z0-9]+\.root$'){
    throw 'The Connect-panel host or root username has an unexpected format.'
}
$secure=Read-Host 'Enter the existing TiDB root password (masked)' -AsSecureString
if($secure.Length -eq 0){throw 'A root password is required.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$privatePassword=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$start=New-Object Diagnostics.ProcessStartInfo
$start.FileName=(Get-Command node.exe).Source
$start.Arguments='backend/scripts/revoke-tidb-test-migration-grants.js'
$start.WorkingDirectory=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$start.UseShellExecute=$false
$start.CreateNoWindow=$true
$start.RedirectStandardOutput=$true
$start.RedirectStandardError=$true
$start.EnvironmentVariables['GK_DIAG_HOST']=$hostName
$start.EnvironmentVariables['GK_DIAG_USER']=$rootUser
$start.EnvironmentVariables['GK_DIAG_PASSWORD']=$privatePassword
$process=New-Object Diagnostics.Process
$process.StartInfo=$start
try{
    if(!$process.Start()){throw 'Could not launch the guarded Node process.'}
    $output=$process.StandardOutput.ReadToEndAsync()
    $errors=$process.StandardError.ReadToEndAsync()
    $process.WaitForExit()
    $out=$output.GetAwaiter().GetResult().Trim()
    $err=$errors.GetAwaiter().GetResult().Trim()
    if($out){Write-Host $out}
    if($err){Write-Host $err}
    if($process.ExitCode -ne 0){throw 'Isolated test migration privilege cleanup stopped.'}
}finally{
    $start.EnvironmentVariables.Remove('GK_DIAG_PASSWORD')
    $privatePassword=$null
    $secure=$null
    $process.Dispose()
}
