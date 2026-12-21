$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$path=Join-Path $env:LOCALAPPDATA 'GKTradersPaints\CredentialStore\gk-tidb-migrate.dpapi'
if(!(Test-Path -LiteralPath $path)){throw 'Protected setup profile is unavailable.'}
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$settings=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json}finally{[Array]::Clear($bytes,0,$bytes.Length)}
if($settings.DB_NAME -ne 'gk_traders_paints' -or !$settings.DB_USER.EndsWith('.gksetup') -or !$settings.DB_PASSWORD -or !$settings.DB_TLS -or $settings.DB_PORT -ne '4000' -or $settings.DB_HOST -notmatch '^[a-z0-9.-]+\.tidbcloud\.com$'){
    throw 'Protected profile does not match the guarded read-only setup-account target.'
}
$keys=@('DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_TLS','NODE_ENV')
$previous=@{}
foreach($key in $keys){$previous[$key]=[Environment]::GetEnvironmentVariable($key,'Process')}
try{
    $env:DB_HOST=$settings.DB_HOST
    $env:DB_PORT=[string]$settings.DB_PORT
    $env:DB_NAME=$settings.DB_NAME
    $env:DB_USER=$settings.DB_USER
    $env:DB_PASSWORD=$settings.DB_PASSWORD
    $env:DB_TLS='true'
    $env:NODE_ENV='test'
    & (Get-Command node.exe).Source 'backend/scripts/inspect-tidb-setup-grants.js'
    if($LASTEXITCODE -ne 0){throw 'Read-only TiDB setup-account inspection failed.'}
}finally{
    foreach($key in $keys){[Environment]::SetEnvironmentVariable($key,$previous[$key],'Process')}
    $settings=$null
}
