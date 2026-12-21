param([switch]$SelfTest)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
function New-PrivatePassword {
    $randomBytes=New-Object byte[] 32
    $generator=[Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $generator.GetBytes($randomBytes)
        return [BitConverter]::ToString($randomBytes).Replace('-','')
    } finally {
        [Array]::Clear($randomBytes,0,$randomBytes.Length)
        $generator.Dispose()
    }
}
if($SelfTest){
    $first=New-PrivatePassword
    $second=New-PrivatePassword
    if($first -notmatch '^[0-9A-F]{64}$' -or $second -notmatch '^[0-9A-F]{64}$' -or $first -eq $second){
        throw 'Windows PowerShell 5.1 password generation self-test failed.'
    }
    $first=$null;$second=$null
    Write-Host 'Windows PowerShell password generation self-test passed; no cloud connection attempted.'
    return
}
$workspace=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$store=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore'
$runtimePath=Join-Path $store 'gk-tidb-runtime.dpapi'
if(!(Test-Path -LiteralPath $runtimePath)){throw 'The protected TiDB runtime endpoint profile is unavailable.'}
$protected=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($runtimePath),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$runtime=[Text.Encoding]::UTF8.GetString($protected)|ConvertFrom-Json}finally{[Array]::Clear($protected,0,$protected.Length)}
if($runtime.DB_NAME -ne 'gk_traders_paints' -or !$runtime.DB_USER.EndsWith('.gk_app') -or [int]$runtime.DB_PORT -ne 4000 -or
   $runtime.DB_HOST -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$' -or $runtime.DB_TLS -ne $true -or !$runtime.DB_PASSWORD){
    throw 'The protected TiDB endpoint did not match the reviewed cluster profile.'
}
$prefix=$runtime.DB_USER.Substring(0,$runtime.DB_USER.Length-7)
$adminUser=$prefix+'.root'
$migrationUser=$prefix+'.gk_mig_20261220'
$testUser=$prefix+'.gk_test_20261220'
foreach($name in @('gk-tidb-migration-20261220.dpapi','gk-tidb-test-20261220.dpapi')){
    if(Test-Path -LiteralPath (Join-Path $store $name)){throw 'An isolated test profile already exists; manual review required.'}
}
Write-Host 'Target: existing verified TiDB Cloud cluster, port 4000; new schema gk_test_tidb_20261220.'
Write-Host 'Administrator identity:' $adminUser
$secure=Read-Host 'Enter the existing TiDB administrator password (masked)' -AsSecureString
if($secure.Length -eq 0){throw 'An administrator password is required.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$adminPassword=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$migrationPassword=New-PrivatePassword
$testPassword=New-PrivatePassword
$names=@('GK_TIDB_ADMIN_USER','GK_TIDB_ADMIN_PASSWORD','GK_TIDB_MIGRATION_USER','GK_TIDB_MIGRATION_PASSWORD','GK_TIDB_TEST_USER','GK_TIDB_TEST_PASSWORD','DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_TLS','NODE_ENV')
$prior=@{}
foreach($name in $names){$prior[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
try{
    $env:GK_TIDB_ADMIN_USER=$adminUser
    $env:GK_TIDB_ADMIN_PASSWORD=$adminPassword
    $env:GK_TIDB_MIGRATION_USER=$migrationUser
    $env:GK_TIDB_MIGRATION_PASSWORD=$migrationPassword
    $env:GK_TIDB_TEST_USER=$testUser
    $env:GK_TIDB_TEST_PASSWORD=$testPassword
    $env:DB_HOST=$runtime.DB_HOST
    $env:DB_PORT='4000'
    $env:DB_NAME='gk_traders_paints'
    $env:DB_USER=$runtime.DB_USER
    $env:DB_PASSWORD=$runtime.DB_PASSWORD
    $env:DB_TLS='true'
    $env:NODE_ENV='test'
    Push-Location $workspace
    try{
        node.exe backend/scripts/create-isolated-tidb-test.js
        if($LASTEXITCODE -ne 0){throw 'Isolated TiDB schema and account setup stopped. Do not retry until the partial state is reviewed.'}
        foreach($profile in @(@{Name='gk-tidb-migration-20261220.dpapi';User=$migrationUser;Password=$migrationPassword},
                             @{Name='gk-tidb-test-20261220.dpapi';User=$testUser;Password=$testPassword})){
            $json=@{DB_HOST=$runtime.DB_HOST;DB_PORT='4000';DB_NAME='gk_test_tidb_20261220';DB_USER=$profile.User;DB_PASSWORD=$profile.Password;DB_TLS=$true} | ConvertTo-Json -Compress
            $bytes=[Text.Encoding]::UTF8.GetBytes($json)
            try{$encrypted=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)}finally{[Array]::Clear($bytes,0,$bytes.Length)}
            $destination=Join-Path $store $profile.Name
            if(Test-Path -LiteralPath $destination){throw 'A protected test profile already exists; manual review required.'}
            [IO.File]::WriteAllBytes($destination,$encrypted)
        }
        $env:DB_NAME='gk_test_tidb_20261220'
        $env:DB_USER=$migrationUser
        $env:DB_PASSWORD=$migrationPassword
        node.exe backend/scripts/tidb-baseline.js --initialize-test
        if($LASTEXITCODE -ne 0){throw 'Isolated TiDB baseline stopped. Review before retry.'}
        node.exe backend/scripts/apply-tidb-migration-010.js
        if($LASTEXITCODE -ne 0){throw 'Isolated TiDB Migration 010 rehearsal stopped. Review before retry.'}
    }finally{Pop-Location}
}finally{
    foreach($name in $names){[Environment]::SetEnvironmentVariable($name,$prior[$name],'Process')}
    $adminPassword=$null;$migrationPassword=$null;$testPassword=$null;$secure=$null;$runtime=$null
}
