$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$path=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-test.dpapi'
if(!(Test-Path -LiteralPath $path)){throw 'Protected isolated TiDB test profile is not available.'}
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$settings=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json}finally{[Array]::Clear($bytes,0,$bytes.Length)}
if($settings.DB_NAME -ne 'gk_test_tidb_20261219' -or !$settings.DB_USER.EndsWith('.gk_test') -or !$settings.DB_PASSWORD -or !$settings.DB_TLS -or $settings.DB_PORT -ne '4000' -or $settings.DB_HOST -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$'){
    throw 'Refusing a non-test, non-TLS or unexpected TiDB target.'
}
$keys=@('DB_INTEGRATION_ACK','DB_INTEGRATION_NAME','DB_INTEGRATION_USER','DB_INTEGRATION_PASSWORD','DB_INTEGRATION_HOST','DB_INTEGRATION_PORT','DB_INTEGRATION_TLS','GK_TIDB_INTEGRATION_PROFILE')
try{
    $env:DB_INTEGRATION_ACK='I_CONFIRM_ISOLATED_TEST_DATABASE'
    $env:DB_INTEGRATION_NAME=$settings.DB_NAME
    $env:DB_INTEGRATION_USER=$settings.DB_USER
    $env:DB_INTEGRATION_PASSWORD=$settings.DB_PASSWORD
    $env:DB_INTEGRATION_HOST=$settings.DB_HOST
    $env:DB_INTEGRATION_PORT=[string]$settings.DB_PORT
    $env:DB_INTEGRATION_TLS=[string]$settings.DB_TLS
    $env:GK_TIDB_INTEGRATION_PROFILE='true'
    npm.cmd run db:test
    if($LASTEXITCODE -ne 0){throw "TiDB isolated integration suite exited with code $LASTEXITCODE."}
}finally{
    foreach($key in $keys){[Environment]::SetEnvironmentVariable($key,$null,'Process')}
    $settings=$null
}
