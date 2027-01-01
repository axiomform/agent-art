#Requires -Version 7.0
# Exercise public commands in copies missing the other engine.
$ErrorActionPreference = 'Stop'
$checkout = (Resolve-Path "$PSScriptRoot/../../..").Path
$base = & "$checkout/Build/2d/venv/Scripts/python.exe" -I -B -c 'import sys; print(sys._base_executable)'
if ($LASTEXITCODE -or !$base) { throw 'Run 2d setup before testing isolation.' }
$root = Join-Path ([IO.Path]::GetTempPath()) "AgentArt-Isolation-$([guid]::NewGuid().ToString('N'))"
try {
    $repo = [IO.Directory]::CreateDirectory("$root/嵌入 Tools/agent-art").FullName
    [void][IO.Directory]::CreateDirectory("$repo/engines")
    [void][IO.Directory]::CreateDirectory("$repo/Build/2d/Cache")
    Copy-Item -LiteralPath "$checkout/scripts","$checkout/.agents" -Destination $repo -Recurse
    Copy-Item -LiteralPath "$checkout/engines/2d" -Destination "$repo/engines" -Recurse
    $lock = "$repo/engines/2d/requirements.lock"
    $key = (Get-FileHash -LiteralPath $lock).Hash
    $source = "$checkout/Build/2d/Cache/$key"
    $cache = "$repo/Build/2d/Cache/$key"
    Copy-Item -LiteralPath $source -Destination $cache -Recurse
    $cli = Join-Path $repo 'scripts/agent-art.ps1'
    $missing = & $cli 2d doctor -Json | ConvertFrom-Json
    if (!$LASTEXITCODE -or $missing.ok -or $missing.code -ne 'python_unavailable') {
        throw 'A clean 2D copy unexpectedly found an environment.'
    }
    # Disable package indexes inside just this venv, including during its first install.
    [void][IO.Directory]::CreateDirectory("$repo/Build/2d/venv")
    $config = "$repo/Build/2d/venv/pip.ini"
    Set-Content -LiteralPath $config -Value "[global]`nno-index = true"
    $setup = & "$repo/scripts/setup.ps1" -Engine 2d -PythonPath $base -Json | ConvertFrom-Json
    if ($LASTEXITCODE -or !$setup.ok) { throw "Isolated 2D setup failed. $($setup.error)" }
    $again = & $cli 2d setup -PythonPath $setup.python.path -Json | ConvertFrom-Json
    if ($LASTEXITCODE -or !$again.ok -or $again.python.path -ne $setup.python.path) {
        throw 'Repeated 2D setup from the active environment changed the selected interpreter.'
    }
    # Supply a local wheel source only for downloads. Installed packages must not mask
    # an incomplete or corrupt wheel cache.
    Add-Content -LiteralPath $config -Value "[download]`nfind-links = $(([uri]$source).AbsoluteUri)"
    $wheel = Get-ChildItem -LiteralPath $cache -Filter 'pybind11-*.whl' -File
    $expected = (Get-FileHash -LiteralPath $wheel.FullName).Hash
    foreach ($fault in 'missing', 'corrupt') {
        if ($fault -eq 'missing') {
            Remove-Item -LiteralPath $wheel.FullName
        } else {
            Set-Content -LiteralPath $wheel.FullName -Value 'broken'
        }
        $repair = & $cli 2d setup -PythonPath $base -Json | ConvertFrom-Json
        if ($LASTEXITCODE -or !$repair.ok -or (Get-FileHash -LiteralPath $wheel.FullName).Hash -ne $expected) {
            throw "Setup failed to repair the $fault wheel. $($repair.error)"
        }
    }
    $probe = & $cli 2d doctor -Json | ConvertFrom-Json
    if ($LASTEXITCODE -or !$probe.ok -or $probe.engine -cne '2d' -or
        $probe.agentart.repository -ne $repo -or $probe.agentart.entry -ne $cli -or
        $probe.agentart.engine_root -ne (Join-Path $repo 'engines/2d') -or
        $probe.python.path -ne (Join-Path $repo 'Build/2d/venv/Scripts/python.exe')) {
        throw 'The 2D probe used the wrong checkout or runtime.'
    }
    if ($probe.pillow -ne $probe.dependencies.pillow -or $probe.renderer.backend -ne 'skia' -or
        $probe.renderer.device -ne 'cpu' -or $probe.renderer.sampling -ne 4 -or
        $probe.renderer.pixel_format -ne 'rgba_f16') { throw 'Incorrect 2D renderer details.' }
    foreach ($line in Get-Content -LiteralPath $lock) {
        $package, $version = ($line -split ' ')[0] -split '=='
        if ($probe.dependencies.$package -ne $version) { throw "Incorrect $package version." }
    }
    $example = Join-Path $repo 'engines/2d/examples/crystal.py'
    $preview = & $cli 2d preview $example -Size 48 -Json | ConvertFrom-Json
    if ($LASTEXITCODE -or !$preview.ok -or ![IO.File]::Exists($preview.artifacts.preview) -or
        $preview.artifacts.drawing -ne (Join-Path $repo 'Build/2d/Preview/crystal/Drawing.png')) {
        throw "Isolated preview failed. $($preview.error)"
    }
    $export = & $cli 2d export $example -Size 48 -OutputDirectory "$root/交付 48" -Json | ConvertFrom-Json
    if ($LASTEXITCODE -or !$export.ok -or
        (Get-FileHash -LiteralPath $export.artifacts.drawing).Hash -ne
        (Get-FileHash -LiteralPath $preview.artifacts.drawing).Hash) { throw 'The 2D export differs from its preview.' }
    if (Test-Path -LiteralPath "$repo/Build/3d") { throw '2D wrote to the 3D build directory.' }
    $mismatch = (Get-Content -LiteralPath $lock -Raw) -replace 'pybind11==\S+', 'pybind11==0.0'
    Set-Content -LiteralPath $lock -Value $mismatch
    $stale = & $cli 2d doctor -Json | ConvertFrom-Json
    if (!$LASTEXITCODE -or $stale.ok -or $stale.code -ne 'probe_failed' -or $stale.error -notmatch 'pybind11') {
        throw 'Doctor did not report an outdated dependency.'
    }
    Write-Host 'Verified offline 2D installation, cache repair, doctor, preview and export without the 3D engine.'
} finally {
    if ([IO.Directory]::Exists($root) -and [IO.Path]::GetDirectoryName($root) -eq
        [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetTempPath()) -and
        [IO.Path]::GetFileName($root) -match '^AgentArt-Isolation-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $root -Recurse -Force
    }
}
