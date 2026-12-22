param([Parameter(Mandatory)][ValidateSet('Package','Sign','Verify')][string]$Phase)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_REPOSITORY -ne 'aheinen1971-cmd/rosavio' -or $env:GITHUB_REF -ne 'refs/heads/beta/windows' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Only use the hosted Windows Beta job'
}
function Invoke-Verified([scriptblock]$Command) {
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE)" }
}
function Install-TestBeta([string]$Setup) {
    if (Test-Path -LiteralPath $install) { throw 'Unexpected installation directory' }
    $process = Start-Process -FilePath $Setup -ArgumentList '/S' -Wait -PassThru
    if ($process.ExitCode -ne 0 -or !(Test-Path "$install/rosaviobeta.exe")) { throw 'Beta setup failed' }
    foreach ($folder in @([Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('DesktopDirectory'))) {
        $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut("$folder\Rosavio Beta.lnk")
        if ($shortcut.TargetPath -ne "$install\rosaviobeta.exe") { throw 'Incorrect Beta shortcut' }
    }
}

$source = (Get-Content D:/rv/build-state.json -Raw | ConvertFrom-Json).source
$project = (Get-Location).Path.Replace('\','/')
$out = 'D:/rv/beta-out'
$python = 'C:/mozilla-build/python3/python3.exe'
$install = Join-Path $env:LOCALAPPDATA 'Programs\Rosavio Beta'
$cert = "$project/certificates/rosavio-update.der"
$mar = "$out/rosavio-beta-win64.mar"
if ($Phase -eq 'Package') {
    $compiler = "${env:ProgramFiles(x86)}\NSIS\makensis.exe"
    if (!(Test-Path $compiler)) { $compiler = (Get-Command makensis.exe -ErrorAction Stop).Source }
    Invoke-Verified { & $python beta/installer.py $compiler }
    Copy-Item upstream.json $out
    Install-TestBeta "$out/Rosavio-Beta-Setup.exe"
    Invoke-Verified { node beta/check.cjs }
    $remove = Start-Process -FilePath "$install/RemoveBeta.exe" -ArgumentList '/S' -Wait -PassThru
    if ($remove.ExitCode -ne 0 -or (Test-Path "$install/rosaviobeta.exe")) { throw 'Uninstall failed' }
    if (Test-Path "$install/distribution") { [IO.Directory]::Delete("$install/distribution") }
    if (Test-Path $install) { [IO.Directory]::Delete($install) }
    $env:MOZILLABUILD = 'C:\mozilla-build\'
    $env:CHERE_INVOKING = '1'
    $env:MOZBUILD_STATE_PATH = 'D:/rv/state'
    $env:ROSAVIO_SOURCE = $source
    $env:ROSAVIO_PROJECT = $project
    $env:ROSAVIO_PYTHON = $python
    Invoke-Verified { & 'C:/mozilla-build/msys2/usr/bin/bash.exe' -lc 'bash "$ROSAVIO_PROJECT/beta/package.sh"' }
} elseif ($Phase -eq 'Sign') {
    if (!$env:ROSAVIO_UPDATE_KEY -or !$env:ROSAVIO_SIGNING_PASSWORD) { throw 'Missing release credentials' }
    $key = Join-Path $env:RUNNER_TEMP ("beta-" + [guid]::NewGuid().ToString() + ".pem")
    try {
        [IO.File]::WriteAllText($key, $env:ROSAVIO_UPDATE_KEY)
        Remove-Item Env:ROSAVIO_UPDATE_KEY
        Invoke-Verified { & $python scripts/sign-mar.py --beta D:/rv/beta.unsigned.mar $mar $key $cert }
    } finally {
        Remove-Item Env:ROSAVIO_SIGNING_PASSWORD -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $key -ErrorAction SilentlyContinue
    }
} else {
    Invoke-Verified { & "$source/obj-rose/dist/bin/signmar.exe" -D $cert -v $mar }
    Invoke-Verified { & $python beta/release.py feed }
    if ((Get-Content D:/rv/previous.json -Raw).Trim() -ne 'null') {
        Install-TestBeta 'D:/rv/Rosavio-Beta-Setup.exe'
        Invoke-Verified { node beta/check.cjs --upgrade }
    } else {
        'First Beta. No previous Beta exists for an upgrade test.' | Out-File $env:GITHUB_STEP_SUMMARY -Append
    }
    Invoke-Verified { & $python beta/release.py tested }
}
