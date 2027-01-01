#Requires -Version 7.0
<#
.SYNOPSIS
Manage creative sessions, build recipes or view a finished model.
.EXAMPLE
./scripts/agent-art.ps1 3d doctor -Json
.EXAMPLE
./scripts/agent-art.ps1 3d session new CrystalSword -Brief 'A blue crystal sword' -Json
.EXAMPLE
./scripts/agent-art.ps1 3d inspect ./engines/3d/tests/build.py -Entry post
.EXAMPLE
./scripts/agent-art.ps1 3d export ./engines/3d/tests/build.py -Entry post -Format glb
.EXAMPLE
./scripts/agent-art.ps1 3d preview ./engines/3d/tests/build.py -Entry hinge -Glb -OutputDirectory ./Build/3d/Hinge
.EXAMPLE
./scripts/agent-art.ps1 3d view ./Build/3d/Hinge -Json
.EXAMPLE
./scripts/agent-art.ps1 3d view $sessionPath -Json
.EXAMPLE
./scripts/agent-art.ps1 3d view $sessionPath -Revision 1 -Json
.EXAMPLE
./scripts/agent-art.ps1 3d scene validate ./room.scene.json -Json
.EXAMPLE
./scripts/agent-art.ps1 3d scene apply ./room.scene.json -Patch ./Layout.patch.json -Json
.EXAMPLE
./scripts/agent-art.ps1 3d scene cameras ./room.scene.json -Json
.EXAMPLE
./scripts/agent-art.ps1 3d view ./room.scene.json -Camera entrance
.EXAMPLE
./scripts/agent-art.ps1 3d scene capture ./room.scene.json -AllCameras -OutputDirectory ./Build/3d/Before
.EXAMPLE
./scripts/agent-art.ps1 3d scene compare ./Build/3d/Before ./Build/3d/After -OutputDirectory ./Build/3d/Review
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('setup', 'doctor', 'inspect', 'export', 'preview', 'session', 'view', 'scene')]
    [string] $Command,
    [Parameter(Position = 1)]
    [string] $Target,
    [Parameter(Position = 2)]
    [string] $SessionPath,
    [Parameter(Position = 3)]
    [string] $First,
    [Parameter(Position = 4)]
    [string] $Second,
    [string] $Recipe,
    [string] $Entry = 'build',
    [string] $ImportRoot,
    [string] $OutputDirectory,
    [string] $Format,
    [switch] $Glb,
    [string] $Layout = 'standard',
    [string] $Size = '512',
    [string] $FrameFrom,
    [string] $Variant,
    [switch] $Clay,
    [string] $BlenderPath,
    [string] $Root,
    [string] $Brief,
    [string] $Message,
    [string] $Revision,
    [string] $Camera,
    [string] $Patch,
    [switch] $AllCameras,
    [string] $Width,
    [string] $Height,
    [string] $Background,
    [string] $Mode,
    [switch] $Reframe,
    [switch] $DefaultMaterial,
    [switch] $Backup,
    [switch] $Json,
    [Parameter(ValueFromRemainingArguments)]
    [string[]] $Unexpected
)

$ErrorActionPreference = 'Stop'
if ($Command -eq 'setup') {
    $PSBoundParameters.Remove('Command') | Out-Null
    & "$PSScriptRoot/setup.ps1" @PSBoundParameters
    exit 0
}
if ($Command -eq 'doctor') {
    & "$PSScriptRoot/doctor.ps1" $PSBoundParameters
    exit $LASTEXITCODE
}
if ($Command -in 'view','scene') {
    if ($Command -eq 'view') {
        $result = & "$PSScriptRoot/viewer/command.ps1" $PSBoundParameters
        if ($result.ok -and $Camera) {
            # Keep the fragment out of the shared listener receipt and HTTP requests.
            $result.url += '#camera=' + [uri]::EscapeDataString($Camera)
        }
    } else {
        $result = & "$PSScriptRoot/viewer/inspect.ps1" $PSBoundParameters
    }
    if ($Json) { ConvertTo-Json -InputObject $result -Depth 8 -Compress }
    elseif (!$result.ok) { "Error [$($result.code)] $($result.error)" }
    elseif ($Command -eq 'view') { $result.url }
    elseif ($result.command -eq 'capture') {
        "$($result.captures.Count) views ($($result.status)) - $($result.contact_sheet)"
    }
    elseif ($result.command -eq 'compare') { $result.report }
    elseif ($result.command -eq 'apply') {
        "Updated $($result.changed_count) nodes in $($result.scene_path)"
    }
    elseif ($result.command -eq 'cameras') {
        if (!$result.cameras.Count) { 'No named cameras.' }
        foreach ($item in $result.cameras) {
            $mark = if ($item.id.Equals($result.default_camera)) { '*' } else { ' ' }
            "$mark $($item.id)  $($item.name)".TrimEnd()
        }
    } else {
        "$($result.name) ($($result.status)) - $($result.asset_count) assets, $($result.node_count) nodes, $($result.camera_count) cameras"
    }
    if (!$result.ok) { exit 1 }
    exit 0
}
if ($Command -eq 'session') {
    $result = & "$PSScriptRoot/sessions/command.ps1" $Target.ToLowerInvariant() $PSBoundParameters
    if ($Json) {
        ConvertTo-Json -InputObject $result -Depth 50 -Compress
    } else {
        & "$PSScriptRoot/sessions/display.ps1" $result
    }
    if (!$result.ok) { exit 1 }
    exit 0
}

if ($Unexpected) { throw "Unexpected arguments: $Unexpected." }
foreach ($parameter in 'SessionPath','First','Second','Root','Brief','Message','Revision','Camera','AllCameras',
    'Width','Height','Background','Mode','Reframe','DefaultMaterial','Backup','Patch','Json') {
    if ($PSBoundParameters.ContainsKey($parameter)) { throw "Unexpected parameter '$parameter' for $Command." }
}
if ($Target -and !$Recipe) { $Recipe = $Target }
elseif (!$Recipe -or $Target) { throw 'Specify one recipe.' }
if ($Format -and $Format -ne 'glb') { throw 'Expected -Format glb.' }
if ($Layout -notin 'standard', 'overview' -or [int]$Size -lt 128 -or [int]$Size -gt 2048) {
    throw 'Expected standard or overview and a view size between 128 and 2048.'
}
$arguments = @(
    $Command.ToLowerInvariant()
    (Resolve-Path -LiteralPath $Recipe).Path
    '--entry', $Entry
)
if ($Format) {
    $arguments += '--format', $Format.ToLowerInvariant()
}
if ($Glb) {
    $arguments += '--glb'
}
if ($PSBoundParameters.ContainsKey('Layout')) {
    $arguments += '--layout', $Layout.ToLowerInvariant()
}
if ($PSBoundParameters.ContainsKey('Size')) {
    $arguments += '--size', [int]$Size
}
if ($ImportRoot) {
    $arguments += '--import-root', (Resolve-Path -LiteralPath $ImportRoot).Path
}
if ($OutputDirectory) {
    $arguments += '--output', $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
}
if ($FrameFrom) {
    $arguments += '--frame-from', (Resolve-Path -LiteralPath $FrameFrom).Path
}
if ($Variant) {
    $arguments += '--variant', $Variant
}
if ($Clay) {
    $arguments += '--clay'
}
& (Join-Path $PSScriptRoot 'blender.ps1') -BlenderPath $BlenderPath `
    -Script (Join-Path $PSScriptRoot 'cli.py') -ScriptArgs $arguments
exit 0
