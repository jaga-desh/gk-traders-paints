$ErrorActionPreference = 'Stop'
$securePassword = Read-Host 'Existing live MariaDB administrator password (masked input; do not paste into chat)' -AsSecureString
$bstr = [IntPtr]::Zero
$plainPassword = $null
$encodedPassword = $null
$passwordBytes = $null
$process = $null
try {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    $passwordBytes = [Text.Encoding]::UTF8.GetBytes($plainPassword)
    $encodedPassword = [Convert]::ToBase64String($passwordBytes)
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = 'node.exe'
    $start.ArgumentList.Add('backend/scripts/read-live-account-grants.js')
    $start.WorkingDirectory = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $process = [Diagnostics.Process]::new()
    $process.StartInfo = $start
    if (-not $process.Start()) { throw 'Could not start the read-only inventory process.' }
    $stdoutTask = $process.StandardOutput.ReadToEndAsync()
    $stderrTask = $process.StandardError.ReadToEndAsync()
    $process.StandardInput.WriteLine($encodedPassword)
    $process.StandardInput.Close()
    $process.WaitForExit()
    $stdout = $stdoutTask.GetAwaiter().GetResult()
    $stderr = $stderrTask.GetAwaiter().GetResult()
    if ($process.ExitCode -ne 0) {
        if ($stderr) { Write-Error ($stderr -replace '(?i)(password|using password)[^\r\n]*', 'password details redacted') }
        throw "Read-only inventory failed with exit code $($process.ExitCode). No database changes were requested."
    }
    Write-Output $stdout.Trim()
}
finally {
    if ($passwordBytes) { [Array]::Clear($passwordBytes, 0, $passwordBytes.Length) }
    $plainPassword = $null
    $encodedPassword = $null
    $passwordBytes = $null
    if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    if ($securePassword) { $securePassword.Dispose() }
    if ($process) { $process.Dispose() }
}
