[CmdletBinding(DefaultParameterSetName='Check')]
param(
    [Parameter(ParameterSetName='Reset')][switch]$ApproveFreshLocalRootReset,
    [Parameter(ParameterSetName='Transfer')][switch]$TestPrivateTransfer
)
$ErrorActionPreference='Stop'
$workspace=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$node=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
function Invoke-PrivateCloneRunner([string]$Mode,[Security.SecureString]$First,[Security.SecureString]$Second) {
    $child=[Diagnostics.ProcessStartInfo]::new()
    $child.FileName=$node
    $child.Arguments='backend/scripts/fresh-clone-admin.js '+$Mode
    $child.WorkingDirectory=$workspace
    $child.UseShellExecute=$false
    $child.CreateNoWindow=$true
    $child.RedirectStandardInput=$true
    $session=[Diagnostics.Process]::Start($child)
    try {
        foreach ($secret in @($First,$Second)) {
            $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
            $bytes=$null
            try {
                $bytes=[byte[]]::new($secret.Length*2)
                [Runtime.InteropServices.Marshal]::Copy($ptr,$bytes,0,$bytes.Length)
                $length=[BitConverter]::GetBytes([int]$bytes.Length)
                $session.StandardInput.BaseStream.Write($length,0,4)
                $session.StandardInput.BaseStream.Write($bytes,0,$bytes.Length)
            } finally {
                if ($null -ne $bytes) { [Array]::Clear($bytes,0,$bytes.Length) }
                [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
            }
        }
        $session.StandardInput.Close()
        $session.WaitForExit()
        if ($session.ExitCode -ne 0) { throw 'Fresh-copy operation stopped. Review the reported stage before any further action.' }
    } finally { $session.Dispose() }
}
if (!$TestPrivateTransfer) {
    & $node (Join-Path $PSScriptRoot 'fresh-clone-admin.js') check
    if($LASTEXITCODE -ne 0){throw 'Fresh-copy preflight failed. No password was requested.'}
    if (!$ApproveFreshLocalRootReset) { return }
}
$firstInput=$null
$secondInput=$null
try {
    if ($TestPrivateTransfer) {
        $sample=[guid]::NewGuid().ToString('N')+[char]0x03A9+[char]0x0027+[char]0x005C+[char]0x0024+[char]0x0020
        $firstInput=ConvertTo-SecureString -String $sample -AsPlainText -Force
        $secondInput=$firstInput.Copy()
        Invoke-PrivateCloneRunner 'transfer-test' $firstInput $secondInput
    } else {
        Write-Host 'One-time change to root@localhost on the fresh disposable copy at 127.0.0.1:43324 only.'
        Write-Host 'Use a unique password of 16 to 128 characters with uppercase, lowercase, a digit and a symbol.'
        $firstInput=Read-Host 'New private clone password' -AsSecureString
        $secondInput=Read-Host 'Confirm new private clone password' -AsSecureString
        Invoke-PrivateCloneRunner 'approved-local-reset' $firstInput $secondInput
    }
} finally {
    if ($firstInput) { $firstInput.Dispose() }
    if ($secondInput) { $secondInput.Dispose() }
}
