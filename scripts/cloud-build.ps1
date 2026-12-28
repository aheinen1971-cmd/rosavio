param([switch]$Force, [switch]$Beta, [ValidateSet('Build','Package')][string]$Phase='Build')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
function Invoke-Checked([scriptblock]$Command) {
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "Build command failed with exit code $LASTEXITCODE" }
}
function Expand-SourceArchive([string]$Archive, [string]$Destination) {
    $rosavio7Zip=(Get-Command 7z.exe -ErrorAction Stop).Source
    $rosavioExtractor=Start-Process -FilePath $rosavio7Zip -ArgumentList @('x',$Archive,"-o$Destination",'-y','-bd','-bso0') -PassThru -NoNewWindow
    if (-not $rosavioExtractor.WaitForExit(900000)) {
        Stop-Process -Id $rosavioExtractor.Id -Force
        throw "Source extraction exceeded 15 minutes: $Archive"
    }
    if ($rosavioExtractor.ExitCode -ne 0) { throw "7-Zip source extraction failed: $Archive (exit $($rosavioExtractor.ExitCode))" }
}
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:GITHUB_REPOSITORY -ne 'aheinen1971-cmd/rosavio') { throw 'Run only on the Rosavio GitHub runner' }
if ($Beta -and ($Phase -ne 'Build' -or -not $Force -or $env:GITHUB_REF -ne 'refs/heads/beta/windows')) { throw 'Invalid Beta target' }
$rosavioProject = (Get-Location).Path.Replace('\','/')
$rosavioRoot = 'D:/rv'
if ($Phase -eq 'Build') {
Write-Output 'Phase: check official Firefox release and previous Rosavio release'
$rosavioVersions = Invoke-RestMethod 'https://product-details.mozilla.org/1.0/firefox_versions.json' -TimeoutSec 60
$rosavioVersion = $rosavioVersions.LATEST_FIREFOX_VERSION
if ($rosavioVersion -notmatch '^\d+\.\d+(\.\d+)?$') { throw 'Invalid stable version' }
if ($Beta) {
    # Revalidate the exact source version after runner assignment and before any download.
    Invoke-Checked { python "$rosavioProject/beta/stable_first.py" --require $rosavioVersion }
    $rosavioVersion = $rosavioVersions.LATEST_FIREFOX_RELEASED_DEVEL_VERSION
    if ($rosavioVersion -cnotmatch '^([0-9]+\.[0-9]+)b[1-9][0-9]*$') { throw 'Invalid Firefox Beta' }
    $betaAppVersion = $Matches[1]
    if ($env:GITHUB_EVENT_NAME -eq 'workflow_dispatch' -and $env:ROSAVIO_BETA_EXPECTED -ne $rosavioVersion) {
        throw 'Firefox Beta changed after the reservation'
    }
    $rosavioPublished = $null
    Remove-Item Env:GH_TOKEN -ErrorAction SilentlyContinue
} else {
if (-not $env:GH_TOKEN) { throw 'Scoped GitHub token required for release metadata' }
try {
    $rosavioPublishedJson = gh api repos/aheinen1971-cmd/rosavio/releases/latest
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read authenticated GitHub release metadata' }
    $rosavioPublished = $rosavioPublishedJson | ConvertFrom-Json
    if (-not $rosavioPublished.tag_name) { throw 'GitHub release metadata has no tag' }
} finally {
    # The credential is needed only for metadata, never by build tools or browsers.
    Remove-Item Env:GH_TOKEN -ErrorAction SilentlyContinue
}
$rosavioFeedResponse = Invoke-WebRequest 'https://github.com/aheinen1971-cmd/rosavio/releases/latest/download/rosavio-win64-update.xml' -TimeoutSec 60
$rosavioFeedText = if ($rosavioFeedResponse.Content -is [byte[]]) { [Text.Encoding]::UTF8.GetString($rosavioFeedResponse.Content) } else { $rosavioFeedResponse.Content }
[xml]$rosavioFeed = $rosavioFeedText
$rosavioPreviousVersion = [string]$rosavioFeed.updates.update.appVersion
if (-not $Force -and [version]$rosavioVersion -le [version]$rosavioPreviousVersion) {
    'No new stable Firefox version.' | Out-File $env:GITHUB_STEP_SUMMARY -Append
    'built=false' | Out-File $env:GITHUB_OUTPUT -Append
    exit 0
}
}
$rosavioRoot = 'D:/rv'
New-Item -ItemType Directory -Path $rosavioRoot -Force | Out-Null
if ((Get-PSDrive D).Free -lt 40GB) { throw 'Not enough disk space for Firefox' }
$rosavioBase = "https://archive.mozilla.org/pub/firefox/releases/$rosavioVersion"
$rosavioManifest = (Invoke-WebRequest "$rosavioBase/SHA512SUMS" -TimeoutSec 60).Content
if ($rosavioManifest -is [byte[]]) { $rosavioManifest = [Text.Encoding]::UTF8.GetString($rosavioManifest) }
$rosavioSourceName = "source/firefox-$rosavioVersion.source.tar.xz"
$rosavioMatch = [regex]::Match($rosavioManifest, '(?m)^([a-fA-F0-9]{128})\s+\*?' + [regex]::Escape($rosavioSourceName) + '\r?$')
if (-not $rosavioMatch.Success) { throw 'Source SHA-512 missing from official Mozilla manifest' }
$rosavioArchive = "$rosavioRoot/source.tar.xz"
Write-Output "Phase: download Firefox $rosavioVersion source (15 minute limit per attempt)"
Invoke-Checked { curl.exe --fail --location --retry 2 --connect-timeout 30 --max-time 900 --output $rosavioArchive "$rosavioBase/$rosavioSourceName" }
Write-Output 'Phase: verify SHA-512 and extract source'
if ((Get-FileHash $rosavioArchive -Algorithm SHA512).Hash -ne $rosavioMatch.Groups[1].Value) { throw 'Mozilla source checksum mismatch' }
Write-Output 'Phase: decompress XZ using 7-Zip (15 minute limit)'
Expand-SourceArchive $rosavioArchive $rosavioRoot
Write-Output 'Phase: extract TAR using 7-Zip (15 minute limit)'
Expand-SourceArchive "$rosavioRoot/source.tar" $rosavioRoot
$displayVersion = $rosavioVersion
if ($Beta) { $rosavioVersion = $betaAppVersion }
$rosavioSource = "$rosavioRoot/firefox-$rosavioVersion"
if (-not (Test-Path "$rosavioSource/mach")) { throw 'Unexpected Mozilla archive layout' }
$rosavioInstaller = "$rosavioRoot/mozillabuild.exe"
Write-Output 'Phase: download and verify MozillaBuild installer'
Invoke-Checked { curl.exe --fail --location --retry 2 --connect-timeout 30 --max-time 300 --output $rosavioInstaller 'https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-4.2.1.exe' }
if ((Get-AuthenticodeSignature $rosavioInstaller).Status -ne 'Valid') { throw 'MozillaBuild installer signature invalid' }
Write-Output 'Phase: install MozillaBuild (10 minute limit)'
$rosavioSetup = Start-Process -FilePath $rosavioInstaller -ArgumentList '/S' -PassThru -WindowStyle Hidden
if (-not $rosavioSetup.WaitForExit(600000)) { Stop-Process -Id $rosavioSetup.Id -Force; throw 'MozillaBuild installer timed out' }
if ($rosavioSetup.ExitCode -ne 0) { throw 'MozillaBuild installation failed' }
$env:MOZILLABUILD = 'C:\mozilla-build\'
$env:CHERE_INVOKING = '1'
$env:MOZBUILD_STATE_PATH = "$rosavioRoot/state"
$env:MOZ_BUILD_DATE = [DateTime]::UtcNow.ToString('yyyyMMddHHmmss')
$env:MOZCONFIG = "$rosavioSource/mozconfig"
$env:MOZ_NOSPAM = '1'
$env:MACH_HIDE_DEV_DRIVE_SUGGESTION = '1'
$env:PYTHONUNBUFFERED = '1'
$env:ROSAVIO_SOURCE = $rosavioSource
$env:ROSAVIO_PROJECT = $rosavioProject
$rosavioPython = 'C:/mozilla-build/python3/python3.exe'
Invoke-Checked { & $rosavioPython -m pip install -r "$rosavioProject/requirements.txt" }
$rosavioConfig = Get-Content "$rosavioProject/rosavio.config.json" -Raw | ConvertFrom-Json
if ($Beta -and (Get-Content "$rosavioSource/browser/config/version_display.txt" -Raw).Trim() -cne $displayVersion) { throw 'Beta display version mismatch' }
$rosavioConfig.upstreamVersion = $rosavioVersion
$rosavioConfig.hosting.repository = 'aheinen1971-cmd/rosavio'
$rosavioConfig | ConvertTo-Json -Depth 8 | Set-Content "$rosavioProject/rosavio.config.json" -Encoding utf8NoBOM
@{version=$displayVersion;run=$env:GITHUB_RUN_ID;url="$rosavioBase/$rosavioSourceName";sha512=$rosavioMatch.Groups[1].Value;verified=$true} | ConvertTo-Json | Set-Content "$rosavioProject/upstream.json" -Encoding utf8NoBOM
Invoke-Checked { & $rosavioPython "$rosavioProject/scripts/build-video-finder.py" }
Invoke-Checked { & $rosavioPython "$rosavioProject/scripts/prepare-source.py" $rosavioSource --github-repo aheinen1971-cmd/rosavio }
if ($Beta) { Invoke-Checked { & $rosavioPython "$rosavioProject/beta/prepare.py" $rosavioSource } }
$rosavioMozconfig = [IO.File]::ReadAllText("$rosavioSource/mozconfig").Replace('MOZ_MAKE_FLAGS=-j8','MOZ_MAKE_FLAGS=-j3')
$rosavioMozconfig += "ac_add_options --disable-debug-symbols`nac_add_options --enable-bootstrap`n"
[IO.File]::WriteAllText("$rosavioSource/mozconfig",$rosavioMozconfig,[Text.UTF8Encoding]::new($false))
Invoke-Checked { git -C $rosavioSource init --quiet }
Write-Output 'Phase: index source files for Mozilla toolchain resource hashing'
Invoke-Checked { git -C $rosavioSource -c core.autocrlf=false -c core.longpaths=true add --all }
Invoke-Checked { git -C $rosavioSource -c user.name=Rosavio -c user.email=build@rosavio.invalid commit -m 'Verified Mozilla source archive with Rosavio overlay' --quiet }
$rosavioL10nRevision = (Get-Content "$rosavioSource/browser/locales/l10n-changesets.json" -Raw | ConvertFrom-Json).de.revision
Invoke-Checked { git clone --filter=blob:none --no-checkout https://github.com/mozilla-l10n/firefox-l10n "$rosavioRoot/l10n" }
Invoke-Checked { git -C "$rosavioRoot/l10n" sparse-checkout set de fr es-ES nl it pt-PT pl cs da sv-SE nb-NO fi tr uk el ja ko ar he }
Invoke-Checked { git -C "$rosavioRoot/l10n" checkout --detach $rosavioL10nRevision }
Invoke-Checked { & $rosavioPython "$rosavioProject/scripts/prepare-german.py" $rosavioSource "$rosavioRoot/l10n" }
Invoke-Checked { & $rosavioPython "$rosavioProject/scripts/prepare-multilocale.py" $rosavioSource "$rosavioRoot/l10n" }
if ($Beta) { Invoke-Checked { & $rosavioPython "$rosavioProject/beta/prepare.py" --locales "$rosavioRoot/l10n" } }
$rosavioBash = 'C:/mozilla-build/msys2/usr/bin/bash.exe'
$checkpoint = "$rosavioProject/scripts/build_checkpoint.py"
$checkpointArgs = @($rosavioSource, $rosavioVersion, $rosavioMatch.Groups[1].Value, "rosaviobeta", "1", "baseline-$($rosavioPublished.tag_name)")
$restored = & $rosavioPython $checkpoint restore @checkpointArgs
if ($LASTEXITCODE) { throw 'Checkpoint reader failed' }
if ($restored -match '^[0-9]{14}$') {
    $env:MOZ_BUILD_DATE = $restored
} else {
    Write-Output 'Phase: bootstrap compiler and build dependencies'
    Invoke-Checked { rustup update stable --no-self-update }
    Invoke-Checked { rustup default stable }
    $env:RUSTC=(Get-Command rustc.exe -ErrorAction Stop).Source.Replace('\','/')
    $env:CARGO=(Get-Command cargo.exe -ErrorAction Stop).Source.Replace('\','/')
    Invoke-Checked { & $rosavioBash -lc 'cd "$ROSAVIO_SOURCE" && ./mach --no-interactive bootstrap --application-choice browser --no-system-changes' }
    Write-Output 'Phase: configure with explicit Mozilla toolchain bootstrap'
    Invoke-Checked { & $rosavioBash -lc 'cd "$ROSAVIO_SOURCE" && ./mach --no-interactive configure' }
    Write-Output 'Phase: compile native Rosavio'
    Invoke-Checked { & $rosavioBash -lc 'cd "$ROSAVIO_SOURCE" && ./mach --no-interactive build' }
    Invoke-Checked { & $rosavioBash -lc 'cd "$ROSAVIO_SOURCE" && ./mach --no-interactive package && ./mach --no-interactive package-multi-locale --locales de fr es-ES nl it pt-PT pl cs da sv-SE nb-NO fi tr uk el ja ko ar he' }
    Invoke-Checked { & $rosavioPython $checkpoint save @checkpointArgs }
}
@{version=$rosavioVersion;displayVersion=$displayVersion;source=$rosavioSource;previous=$rosavioPublished;buildID=$env:MOZ_BUILD_DATE} | ConvertTo-Json -Depth 20 | Set-Content "$rosavioRoot/build-state.json" -Encoding utf8NoBOM
'built=true' | Out-File $env:GITHUB_OUTPUT -Append
exit 0
}
$rosavioState = Get-Content "$rosavioRoot/build-state.json" -Raw | ConvertFrom-Json
$rosavioVersion = $rosavioState.version
$rosavioSource = $rosavioState.source
$rosavioPublished = $rosavioState.previous
$env:MOZILLABUILD = 'C:\mozilla-build\'
$env:CHERE_INVOKING = '1'
$env:MOZBUILD_STATE_PATH = "$rosavioRoot/state"
$env:ROSAVIO_SOURCE = $rosavioSource
$env:ROSAVIO_PROJECT = $rosavioProject
$rosavioBash = 'C:/mozilla-build/msys2/usr/bin/bash.exe'
$rosavioPython = 'C:/mozilla-build/python3/python3.exe'
$rosavioReleaseDir = "$rosavioRoot/release"
New-Item -ItemType Directory -Path $rosavioReleaseDir -Force | Out-Null
$rosavioPackage = "$rosavioSource/obj-rose/dist/rosavio"
$env:ROSAVIO_PACKAGE_DIR = $rosavioPackage
$env:ROSAVIO_LOCALE = 'de'
$env:ROSAVIO_EXPECT_LOCALE = 'de'
$env:ROSAVIO_PYTHON = $rosavioPython
$env:ROSAVIO_NODE = (Get-Command node).Source.Replace('\','/')
$env:ROSAVIO_RELEASE_DIR = $rosavioReleaseDir
Invoke-Checked { & $rosavioPython "$rosavioProject/scripts/verify-video-finder-package.py" "$rosavioPackage" }
# UI probes restart the same installation repeatedly. Keep live updates away
# from this disposable copy. The signed package and update tests use the original.
$uiPackage = "$rosavioRoot/ui-$($rosavioState.buildID)"
if (Test-Path -LiteralPath $uiPackage) { throw 'UI directory already exists' }
Copy-Item -LiteralPath $rosavioPackage -Destination $uiPackage -Recurse
$policyFile = Join-Path $uiPackage 'distribution/policies.json'
New-Item -ItemType Directory -Force -Path (Split-Path $policyFile) | Out-Null
$policyDoc = if (Test-Path -LiteralPath $policyFile) {
    Get-Content -Raw -LiteralPath $policyFile | ConvertFrom-Json -AsHashtable
} else { @{ policies = @{} } }
$policyDoc.policies['DisableAppUpdate'] = $true
$policyDoc | ConvertTo-Json -Depth 100 | Set-Content -LiteralPath $policyFile -Encoding utf8NoBOM
$env:ROSAVIO_UI_EXPECTED_BUILD = [string]$rosavioState.buildID
if ($env:ROSAVIO_UI_EXPECTED_BUILD -notmatch '^[0-9]{14}$') { throw 'Missing expected Windows build' }
try {
    Invoke-Checked { node "$rosavioProject/scripts/check-locales.cjs" "$uiPackage/rosavio.exe" "$rosavioReleaseDir/locale-check" --rosavio-pages --workspace }
    Invoke-Checked { node "$rosavioProject/scripts/check-extensions.cjs" "$uiPackage/rosavio.exe" "$rosavioReleaseDir/extensions-check" }
    Invoke-Checked { node "$rosavioProject/scripts/check-translations.cjs" "$uiPackage/rosavio.exe" "$rosavioReleaseDir/translations-check" }
    Invoke-Checked { node "$rosavioProject/scripts/check-browser-pages.cjs" "$uiPackage/rosavio.exe" "$rosavioReleaseDir/browser-pages-check" }
    Invoke-Checked { node "$rosavioProject/scripts/check-workspace.cjs" "$uiPackage/rosavio.exe" "$rosavioReleaseDir/workspace-check" }
} finally {
    Remove-Item Env:ROSAVIO_UI_EXPECTED_BUILD
}
if ((Get-Content -LiteralPath "$rosavioPackage/application.ini") -notcontains "BuildID=$($rosavioState.buildID)") { throw 'Original Windows build changed' }
Invoke-Checked { node --test "$rosavioProject/tests/workspace-security.test.cjs" }
Invoke-Checked { node --test "$rosavioProject/tests/*.test.mjs" }
Invoke-Checked { & $rosavioPython "$rosavioProject/tests/test_signing.py" }
if (-not $env:ROSAVIO_UPDATE_KEY -or -not $env:ROSAVIO_SIGNING_PASSWORD) { throw 'Signing secrets missing' }
$rosavioKeyPath = "$rosavioRoot/update-key.pem"
[IO.File]::WriteAllText($rosavioKeyPath,$env:ROSAVIO_UPDATE_KEY)
Remove-Item Env:ROSAVIO_UPDATE_KEY
$env:ROSAVIO_KEY_PATH = $rosavioKeyPath
try {
    Invoke-Checked { & $rosavioBash -lc 'bash "$ROSAVIO_PROJECT/scripts/package-update.sh" "$ROSAVIO_SOURCE" "$ROSAVIO_RELEASE_DIR" "$ROSAVIO_KEY_PATH"' }
} finally {
    Remove-Item -LiteralPath $rosavioKeyPath -ErrorAction SilentlyContinue
    Remove-Item Env:ROSAVIO_SIGNING_PASSWORD -ErrorAction SilentlyContinue
}
$rosavioTag = "v$rosavioVersion-rosavio.$env:GITHUB_RUN_ID"
Invoke-Checked { node "$rosavioProject/scripts/write-github-feed.mjs" aheinen1971-cmd/rosavio $rosavioTag $rosavioReleaseDir }
$rosavioInstallerOutput = @(Get-ChildItem "$rosavioSource/obj-rose/dist" -Filter '*.win64.installer.exe')
if ($rosavioInstallerOutput.Count -ne 1) { throw 'Expected exactly one German installer' }
Copy-Item $rosavioInstallerOutput[0].FullName "$rosavioReleaseDir/Rosavio-Setup-Deutsch.exe"
Invoke-Checked { tar -a -cf "$rosavioReleaseDir/Rosavio-Deutsch-Windows.zip" -C (Split-Path $rosavioPackage -Parent) rosavio }
$rosavioPreviousZip = @($rosavioPublished.assets | Where-Object name -eq 'Rosavio-Deutsch-Windows.zip')
if ($rosavioPreviousZip.Count -ne 1) { throw 'Previous release package missing' }
Invoke-WebRequest $rosavioPreviousZip[0].browser_download_url -OutFile "$rosavioRoot/previous.zip"
Invoke-Checked { tar -xf "$rosavioRoot/previous.zip" -C $rosavioRoot }
$env:ROSAVIO_PREVIOUS_BINARY = "$rosavioRoot/rosavio/rosavio.exe"
Invoke-Checked { node "$rosavioProject/scripts/cloud-update-test.cjs" }
$rosavioSourceExport="$rosavioRoot/source-project"
New-Item -ItemType Directory -Path $rosavioSourceExport -Force | Out-Null
$rosavioTrackedFiles=@(git -C $rosavioProject ls-files)
if ($LASTEXITCODE -ne 0) { throw 'Cannot enumerate public project sources' }
foreach($rosavioTrackedFile in $rosavioTrackedFiles) {
    if($rosavioTrackedFile -match '(^|/)(\.\.|\.git)(/|$)' -or [IO.Path]::IsPathRooted($rosavioTrackedFile)) { throw 'Unsafe source export path' }
    $rosavioExportFile=Join-Path $rosavioSourceExport $rosavioTrackedFile
    New-Item -ItemType Directory -Path (Split-Path $rosavioExportFile -Parent) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $rosavioProject $rosavioTrackedFile) -Destination $rosavioExportFile
}
@{locale='de';repository='https://github.com/mozilla-l10n/firefox-l10n';revision=(Get-Content "$rosavioSource/browser/locales/l10n-changesets.json" -Raw | ConvertFrom-Json).de.revision;upstreamVersion=$rosavioVersion;branding='Rosavio';packaging='native-single-locale-repack'} | ConvertTo-Json | Set-Content "$rosavioSourceExport/localization.json" -Encoding utf8NoBOM
Invoke-Checked { tar -a -cf "$rosavioReleaseDir/Rosavio-Browser-Quellprojekt.zip" -C $rosavioSourceExport . }
Get-ChildItem $rosavioReleaseDir -File | Where-Object Extension -in '.exe','.zip','.mar' | Where-Object Name -notlike '*.unsigned.mar' | ForEach-Object { $rosavioHash=Get-FileHash $_.FullName -Algorithm SHA256; "$($rosavioHash.Hash.ToLower())  $($_.Name)" } | Set-Content "$rosavioReleaseDir/Rosavio-SHA256SUMS.txt"
"built=true`ntag=$rosavioTag`nreleaseDir=$rosavioReleaseDir" | Out-File $env:GITHUB_OUTPUT -Append
'Native build, signing, German startup and local update tests passed.' | Out-File $env:GITHUB_STEP_SUMMARY -Append



