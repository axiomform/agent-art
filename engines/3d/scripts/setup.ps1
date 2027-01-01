#Requires -Version 7.0
<#
.SYNOPSIS
Prepare Blender for this checkout and verify it with the embedded CLI.
.EXAMPLE
./scripts/agent-art.ps1 3d setup
.EXAMPLE
./scripts/agent-art.ps1 3d setup -BlenderPath 'D:/Tools/Blender/blender.exe'
#>
[CmdletBinding()]
param([string] $BlenderPath)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/runtime.ps1"
$cli = Join-Path $PSScriptRoot 'cli.ps1'

$runtime = Get-AgentArtRuntime $BlenderPath
if ($runtime.source -eq 'checkout' -and ![IO.File]::Exists($runtime.path)) {
    $runtime.path = & "$PSScriptRoot/blender.ps1" -Install
}
$probe = & $cli doctor -BlenderPath $runtime.path -Json | ConvertFrom-Json
if (!$probe.ok) { throw $probe.error }
if ($BlenderPath) {
    [void][IO.Directory]::CreateDirectory($AgentArtBuild)
    [IO.File]::WriteAllText($AgentArtBlenderConfig, $runtime.path)
}
Write-Host "Verified Blender $($probe.blender.version) at '$($runtime.path)' and built a test model."
