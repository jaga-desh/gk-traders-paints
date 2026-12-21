param([switch]$SelfTest)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$workspace=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$node=(Get-Command node.exe).Source
function Invoke-PrivateDiagnostic([string]$hostName,[string]$accountName,[Security.SecureString]$secure,[bool]$selfTestMode){
    $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try{$plain=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
    $start=New-Object Diagnostics.ProcessStartInfo
    $start.FileName=$node
    $start.Arguments=if($selfTestMode){'backend/scripts/diagnose-tidb-root-independent.js --self-test'}else{'backend/scripts/diagnose-tidb-root-independent.js'}
    $start.WorkingDirectory=$workspace
    $start.UseShellExecute=$false
    $start.CreateNoWindow=$true
    $start.RedirectStandardOutput=$true
    $start.RedirectStandardError=$true
    $start.EnvironmentVariables['GK_DIAG_HOST']=$hostName
    $start.EnvironmentVariables['GK_DIAG_USER']=$accountName
    $start.EnvironmentVariables['GK_DIAG_PASSWORD']=$plain
    $process=New-Object Diagnostics.Process
    $process.StartInfo=$start
    try{
        if(!$process.Start()){throw 'Could not start the isolated diagnostic child process.'}
        $outputTask=$process.StandardOutput.ReadToEndAsync()
        $errorTask=$process.StandardError.ReadToEndAsync()
        $process.WaitForExit()
        $output=$outputTask.GetAwaiter().GetResult().Trim()
        $errorOutput=$errorTask.GetAwaiter().GetResult().Trim()
        if($output){Write-Output $output}
        if($errorOutput){Write-Output $errorOutput}
        if($process.ExitCode -ne 0){throw 'Independent TiDB diagnostic stopped without making cloud changes.'}
    }finally{
        $start.EnvironmentVariables.Remove('GK_DIAG_PASSWORD')
        $plain=$null
        $process.Dispose()
    }
}
if($SelfTest){
    $dummy='test#:@/%?&+\ '+[char]0xFC
    $secureDummy=ConvertTo-SecureString -String $dummy -AsPlainText -Force
    Invoke-PrivateDiagnostic 'example.tidbcloud.com' 'example.root' $secureDummy $true
    return
}
$hostName=(Read-Host 'Paste the exact TiDB Cloud Connect hostname (no URL or port)').Trim()
$accountName=(Read-Host 'Paste the exact cluster-prefixed root username from Connect').Trim()
if($hostName -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$' -or $accountName -notmatch '^[-A-Za-z0-9]+\.root$'){
    throw 'The Connect-panel host or root username has an unexpected format.'
}
$store=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-runtime.dpapi'
if(Test-Path -LiteralPath $store){
    $bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($store),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
    try{$profile=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json}finally{[Array]::Clear($bytes,0,$bytes.Length)}
    $prefix=$profile.DB_USER -replace '\.gk_app$',''
    Write-Host ('Connect hostname matches existing runtime profile: '+[bool]($hostName -eq $profile.DB_HOST))
    Write-Host ('Connect cluster prefix matches existing runtime profile: '+[bool]($accountName -eq ($prefix+'.root')))
    $profile=$null
}
$secure=Read-Host 'Enter the current TiDB root password (masked, one attempt)' -AsSecureString
if($secure.Length -eq 0){throw 'A password is required.'}
Invoke-PrivateDiagnostic $hostName $accountName $secure $false
