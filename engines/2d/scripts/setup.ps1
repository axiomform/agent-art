#Requires -Version 7.0
param([string] $PythonPath = 'python', [switch] $Json)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/runtime.ps1"

function Test-DrawingWheelCache($Cache, $Requirements) {
    if (!(Test-Path -LiteralPath $Cache -PathType Container)) { return $false }
    # One pinned wheel and SHA-256 per line. Check even when the venv is up to date.
    foreach ($line in Get-Content -LiteralPath $Requirements) {
        $pin, $hash = $line -split '\s+--hash=sha256:'
        $wheel = $pin.Replace('-', '_').Replace('==', '-')
        $files = Get-ChildItem -LiteralPath $Cache -Filter "$wheel-*.whl" -File
        if (!$files -or $hash -notin ($files | Get-FileHash).Hash) { return $false }
    }
    return $true
}

try {
    $check = @'
import sys, sysconfig
supported = (sys.implementation.name == 'cpython' and sys.version_info[:2] == (3, 13)
             and sysconfig.get_platform() == 'win-amd64')
print(sys._base_executable if supported else '')
'@
    $base = & $PythonPath -I -B -c $check
    if ($LASTEXITCODE -or !$base) { throw 'Expected CPython 3.13 for Windows x64. Use -PythonPath to select it.' }
    if (Test-Path -LiteralPath $Python -PathType Leaf) {
        $selected = & $Python -I -B -c 'import sys; print(sys._base_executable)'
        if ($LASTEXITCODE -or $selected -ne $base) {
            throw "The environment at '$Python' uses '$selected'. Expected '$base'."
        }
    } else {
        & $base -I -B -m venv "$BuildRoot/venv"
        if ($LASTEXITCODE) { throw "Cannot create the 2D environment with '$base'." }
    }
    $requirements = Join-Path $EngineRoot 'requirements.lock'
    $cache = Join-Path $BuildRoot "Cache/$((Get-FileHash -LiteralPath $requirements).Hash)"
    $pip = '-I','-X','utf8','-m','pip','--isolated','--disable-pip-version-check','--no-cache-dir','--quiet'
    $lock = '--only-binary=:all:','--require-hashes','-r',$requirements
    if (!(Test-DrawingWheelCache $cache $requirements)) {
        & $Python @pip download @lock --dest $cache
        if ($LASTEXITCODE) { throw "Failed to populate the locked 2D wheel cache at '$cache'." }
    }
    & $Python @pip install @lock --no-index --find-links $cache
    if ($LASTEXITCODE) { throw "Cannot install the locked 2D dependencies from '$cache'." }
} catch {
    if (!$Json) { throw }
    Stop-Drawing setup setup_failed $_.Exception.Message $Json
}
Invoke-Drawing setup @() $Json.IsPresent
exit $LASTEXITCODE
