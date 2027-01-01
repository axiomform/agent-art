#Requires -Version 7.0
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/runtime.ps1"
Invoke-Drawing doctor @() $false
if ($LASTEXITCODE) { throw '2D doctor failed.' }
& $Python -I -B -X utf8 "$EngineRoot/tests/test_geometry.py"
if ($LASTEXITCODE) { throw '2D geometry checks failed.' }
& $Python -I -B -X utf8 "$EngineRoot/tests/test_rendering.py"
if ($LASTEXITCODE) { throw '2D rendering checks failed.' }
& $Python -I -B -X utf8 "$EngineRoot/tests/test_compositing.py"
if ($LASTEXITCODE) { throw '2D compositing checks failed.' }
& $Python -I -B -X utf8 "$EngineRoot/tests/test_drawing.py" "$PSHOME/pwsh.exe"
if ($LASTEXITCODE) { throw '2D drawing checks failed.' }
& "$EngineRoot/tests/test_setup.ps1"
