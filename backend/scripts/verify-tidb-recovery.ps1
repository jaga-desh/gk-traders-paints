param([switch]$SelfTest)
$ErrorActionPreference='Stop'
$workspace=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$node=(Get-Command node.exe).Source
$expectedHost='gateway01.ap-southeast-1.prod.aws.tidbcloud.com'
$expectedUser='2ruqCp8ub6sfqC2.root'
function Invoke-RecoveryVerifier([string]$hostName,[string]$userName,[Security.SecureString]$secure,[bool]$selfTestMode){
    $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try{$password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)}
    $start=New-Object Diagnostics.ProcessStartInfo
    $start.FileName=$node
    $start.Arguments=if($selfTestMode){'backend/scripts/verify-tidb-recovery.js --self-test'}else{'backend/scripts/verify-tidb-recovery.js'}
    $start.WorkingDirectory=$workspace
    $start.UseShellExecute=$false
    $start.CreateNoWindow=$true
    $start.RedirectStandardOutput=$true
    $start.RedirectStandardError=$true
    $start.EnvironmentVariables['GK_RECOVERY_HOST']=$hostName
    $start.EnvironmentVariables['GK_RECOVERY_USER']=$userName
    $start.EnvironmentVariables['GK_RECOVERY_PASSWORD']=$password
    $process=New-Object Diagnostics.Process
    $process.StartInfo=$start
    try{
        if(!$process.Start()){throw 'Could not start the guarded recovery verifier.'}
        $outTask=$process.StandardOutput.ReadToEndAsync()
        $errTask=$process.StandardError.ReadToEndAsync()
        $process.WaitForExit()
        $output=$outTask.GetAwaiter().GetResult().Trim()
        $errors=$errTask.GetAwaiter().GetResult().Trim()
        if($output){Write-Output $output}
        if($errors){Write-Output $errors}
        if($process.ExitCode -ne 0){throw 'Recovery verification stopped; no database writes were attempted.'}
    }finally{$start.EnvironmentVariables.Remove('GK_RECOVERY_PASSWORD');$password=$null;$process.Dispose()}
}
if($SelfTest){
    if($expectedHost -ne 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com' -or $expectedUser -ne '2ruqCp8ub6sfqC2.root') {throw 'Recovery target constants failed.'}
    $dummy='diagnostic#:@/%?&+\\ '+[char]0xFC
    $secureDummy=ConvertTo-SecureString -String $dummy -AsPlainText -Force
    Invoke-RecoveryVerifier $expectedHost $expectedUser $secureDummy $true
    return
}
Write-Host 'Target: gk-restore-test-20261220 (read-only metadata verification; no default database).'
$secure=Read-Host 'Enter the recovery-instance root password (masked)' -AsSecureString
if($secure.Length -eq 0){throw 'A private recovery password is required.'}
Invoke-RecoveryVerifier $expectedHost $expectedUser $secure $false
