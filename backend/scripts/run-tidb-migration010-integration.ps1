param([switch]$InspectFixtures,[switch]$CleanupKnownFixtures,[switch]$OwnerOnly,[switch]$TempOnly,[switch]$FeatureOnly,[switch]$CatalogueOnly)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$profilePath=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-test-20261220.dpapi'
if(!(Test-Path -LiteralPath $profilePath)){throw 'The approved, protected TiDB test profile is unavailable.'}
$protected=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($profilePath),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$settings=[Text.Encoding]::UTF8.GetString($protected)|ConvertFrom-Json}finally{[Array]::Clear($protected,0,$protected.Length)}
if($settings.DB_NAME -ne 'gk_test_tidb_20261220' -or !$settings.DB_USER.EndsWith('.gk_test_20261220') -or !$settings.DB_PASSWORD -or
   $settings.DB_TLS -ne $true -or [int]$settings.DB_PORT -ne 4000 -or $settings.DB_HOST -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$'){
    throw 'Refusing a non-test or non-TLS TiDB integration target.'
}
$names=@('DB_INTEGRATION_ACK','DB_INTEGRATION_NAME','DB_INTEGRATION_USER','DB_INTEGRATION_PASSWORD','DB_INTEGRATION_HOST','DB_INTEGRATION_PORT','DB_INTEGRATION_TLS','GK_TIDB_INTEGRATION_PROFILE','GK_VERIFIED_TIDB_TEST','GK_VERIFIED_TIDB_SCHEMA')
$prior=@{}
foreach($name in $names){$prior[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
try{
    $env:DB_INTEGRATION_ACK='I_CONFIRM_ISOLATED_TEST_DATABASE'
    $env:DB_INTEGRATION_NAME=$settings.DB_NAME
    $env:DB_INTEGRATION_USER=$settings.DB_USER
    $env:DB_INTEGRATION_PASSWORD=$settings.DB_PASSWORD
    $env:DB_INTEGRATION_HOST=$settings.DB_HOST
    $env:DB_INTEGRATION_PORT='4000'
    $env:DB_INTEGRATION_TLS='true'
    $env:GK_TIDB_INTEGRATION_PROFILE='true'
    if($InspectFixtures -or $CleanupKnownFixtures){
        $env:DB_HOST=$settings.DB_HOST;$env:DB_PORT='4000';$env:DB_NAME=$settings.DB_NAME
        $env:DB_USER=$settings.DB_USER;$env:DB_PASSWORD=$settings.DB_PASSWORD;$env:DB_TLS='true';$env:NODE_ENV='test'
        if($CleanupKnownFixtures){node.exe backend/scripts/cleanup-tidb-owner-fixtures.js}
        else{node.exe backend/scripts/inspect-tidb-test-fixtures.js}
        if($LASTEXITCODE -ne 0){throw 'Guarded fixture inventory or cleanup failed.'}
        return
    }
    if($OwnerOnly){npm.cmd run db:test -- tests/integration/first-owner.test.js}
    elseif($TempOnly){npm.cmd run db:test -- tests/integration/product-temporary-tables.test.js}
    elseif($FeatureOnly){npm.cmd run db:test -- tests/integration/tidb-feature-workflows.test.js}
    elseif($CatalogueOnly){npm.cmd run db:test -- tests/integration/product-catalogue.test.js}
    else{npm.cmd run db:test}
    if($LASTEXITCODE -ne 0){throw "Guarded TiDB integration suite exited with code $LASTEXITCODE."}
}finally{
    foreach($name in $names){[Environment]::SetEnvironmentVariable($name,$prior[$name],'Process')}
    $settings=$null
    $prior=$null
}
