#Requires -Version 7.0
# A single-engine check forwards that engine's own options, including -Capture.
param([string] $Engine, [switch] $Isolation, [switch] $All)

$ErrorActionPreference = 'Stop'
if ([int][bool]$Engine + [int]$Isolation.IsPresent + [int]$All.IsPresent -ne 1) {
    throw 'Select -Engine 2d, -Engine 3d, -Isolation or -All.'
}
if ($Engine) {
    if ($Engine -cnotin '2d', '3d') { throw "Unknown engine '$Engine'." }
    & "$PSScriptRoot/../engines/$Engine/scripts/verify.ps1" @args
    if (!$?) { throw "$Engine verification failed." }
    exit 0
}
if ($args.Count) { throw "Unexpected verification options $args." }
foreach ($name in '2d','3d') {
    if ($All) {
        & "$PSCommandPath" -Engine $name
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
    } else {
        & "$PSScriptRoot/../engines/$name/tests/test_setup.ps1"
    }
}
& "$PSScriptRoot/../tests/test_dispatch.ps1"
& "$PSScriptRoot/../tests/test_isolation.ps1"
exit 0
