param([switch]$SelfTest)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$workspace=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$credentialStore=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore'
function New-PrivatePassword {
    $bytes=New-Object byte[] 32
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try{$rng.GetBytes($bytes);return [BitConverter]::ToString($bytes).Replace('-','')}
    finally{[Array]::Clear($bytes,0,$bytes.Length);$rng.Dispose()}
}
function Invoke-GuardedNode([string]$script,[hashtable]$values){
    $start=New-Object Diagnostics.ProcessStartInfo
    $start.FileName=(Get-Command node.exe).Source
    $start.Arguments=$script
    $start.WorkingDirectory=$workspace
    $start.UseShellExecute=$false
    $start.CreateNoWindow=$true
    $start.RedirectStandardOutput=$true
    $start.RedirectStandardError=$true
    foreach($key in $values.Keys){$start.EnvironmentVariables[$key]=[string]$values[$key]}
    $process=New-Object Diagnostics.Process
    $process.StartInfo=$start
    try{
        if(!$process.Start()){throw 'Could not launch the guarded Node process.'}
        $outTask=$process.StandardOutput.ReadToEndAsync()
        $errTask=$process.StandardError.ReadToEndAsync()
        $process.WaitForExit()
        $out=$outTask.GetAwaiter().GetResult().Trim()
        $err=$errTask.GetAwaiter().GetResult().Trim()
        if($out){Write-Host $out}
        if($err){Write-Host $err}
        if($process.ExitCode -ne 0){throw ('Isolated TiDB stage stopped: '+$script)}
    }finally{$process.Dispose();$start.EnvironmentVariables.Remove('GK_DIAG_PASSWORD')}
}
if($SelfTest){
    $first=New-PrivatePassword;$second=New-PrivatePassword
    if($first -notmatch '^[0-9A-F]{64}$' -or $second -notmatch '^[0-9A-F]{64}$' -or $first -eq $second){throw 'Private password generation failed.'}
    $first=$null;$second=$null
    Write-Host 'Windows PowerShell 5.1 setup self-test passed; no cloud connection attempted.'
    return
}
foreach($name in @('gk-tidb-migration-20261220.dpapi','gk-tidb-test-20261220.dpapi')){
    if(Test-Path -LiteralPath (Join-Path $credentialStore $name)){throw 'A protected test profile exists; inspect partial state before continuing.'}
}
$hostName=(Read-Host 'Paste the verified TiDB Cloud Connect hostname').Trim()
$rootUser=(Read-Host 'Paste the verified cluster-prefixed root username').Trim()
if($hostName -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$' -or $rootUser -notmatch '^[-A-Za-z0-9]+\.root$'){
    throw 'The Connect-panel host or root username has an unexpected format.'
}
$secure=Read-Host 'Enter the verified TiDB root password (masked)' -AsSecureString
if($secure.Length -eq 0){throw 'A root password is required.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$rootPassword=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$prefix=$rootUser.Substring(0,$rootUser.Length-5)
$migrationUser=$prefix+'.gk_mig_20261220'
$testUser=$prefix+'.gk_test_20261220'
$migrationPassword=New-PrivatePassword
$testPassword=New-PrivatePassword
$adminEnv=@{GK_DIAG_HOST=$hostName;GK_DIAG_USER=$rootUser;GK_DIAG_PASSWORD=$rootPassword;
    GK_TIDB_MIGRATION_USER=$migrationUser;GK_TIDB_MIGRATION_PASSWORD=$migrationPassword;
    GK_TIDB_TEST_USER=$testUser;GK_TIDB_TEST_PASSWORD=$testPassword}
try{
    Invoke-GuardedNode 'backend/scripts/create-isolated-tidb-test.js' $adminEnv
    foreach($item in @(@{Name='gk-tidb-migration-20261220.dpapi';User=$migrationUser;Password=$migrationPassword},
                        @{Name='gk-tidb-test-20261220.dpapi';User=$testUser;Password=$testPassword})){
        $json=@{DB_HOST=$hostName;DB_PORT='4000';DB_NAME='gk_test_tidb_20261220';DB_USER=$item.User;DB_PASSWORD=$item.Password;DB_TLS=$true} | ConvertTo-Json -Compress
        $bytes=[Text.Encoding]::UTF8.GetBytes($json)
        try{$encrypted=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)}
        finally{[Array]::Clear($bytes,0,$bytes.Length)}
        [IO.File]::WriteAllBytes((Join-Path $credentialStore $item.Name),$encrypted)
    }
    $migrationEnv=@{DB_HOST=$hostName;DB_PORT='4000';DB_NAME='gk_test_tidb_20261220';DB_USER=$migrationUser;
        DB_PASSWORD=$migrationPassword;DB_TLS='true';NODE_ENV='test'}
    Invoke-GuardedNode 'backend/scripts/tidb-baseline.js --initialize-test' $migrationEnv
    Invoke-GuardedNode 'backend/scripts/apply-tidb-migration-010.js' $migrationEnv
}finally{
    $adminEnv.Clear();$rootPassword=$null;$migrationPassword=$null;$testPassword=$null;$secure=$null
}
