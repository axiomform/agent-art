#Requires -Version 7.0
# Leave named arguments unbound so the selected engine owns its parameter types.
param([string] $Engine)

$ErrorActionPreference = 'Stop'
if ($Engine -cnotin '2d', '3d') {
    throw 'Expected ./scripts/agent-art.ps1 <2d|3d> <command> [options].'
}
$cli = Join-Path $PSScriptRoot "../engines/$Engine/scripts/cli.ps1"
if (![IO.File]::Exists($cli)) { throw "Missing $Engine engine at '$cli'." }
& $cli @args
exit $LASTEXITCODE
