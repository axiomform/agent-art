#Requires -Version 7.0
$ErrorActionPreference = 'Stop'
$cli = Join-Path $PSScriptRoot '../scripts/agent-art.ps1'
foreach ($name in 'doctor', '../other', '') {
    try { & $cli $name }
    catch {
        if ($_.Exception.Message.StartsWith('Expected ./scripts/agent-art.ps1 ')) { continue }
        throw
    }
    throw "Accepted invalid engine '$name'."
}

# Verify argument and exit code forwarding without an installed engine.
$root = Join-Path ([IO.Path]::GetTempPath()) "AgentArt-Dispatch-$([guid]::NewGuid().ToString('N'))"
try {
    [void][IO.Directory]::CreateDirectory("$root/scripts")
    Copy-Item -LiteralPath $cli,"$PSScriptRoot/../scripts/setup.ps1" -Destination "$root/scripts"
    foreach ($name in '2d', '3d') {
        [void][IO.Directory]::CreateDirectory("$root/engines/$name/scripts")
        [IO.File]::WriteAllText("$root/engines/$name/scripts/cli.ps1", @'
[CmdletBinding()]
param([Parameter(Position=0)][string]$Command, [string]$Label, [switch]$Custom)
if (!$Custom -or $Label -cne "模型 'B'") { throw 'Argument forwarding failed.' }
"$(Split-Path (Split-Path $PSScriptRoot) -Leaf)/$Command"
exit 17
'@)
        $output = & "$root/scripts/agent-art.ps1" $name draw -Label "模型 'B'" -Custom
        if ($LASTEXITCODE -ne 17 -or $output -cne "$name/draw") { throw "Lost $name command or exit code." }
        $output = & "$root/scripts/setup.ps1" -Engine $name -Label "模型 'B'" -Custom
        if ($LASTEXITCODE -ne 17 -or $output -cne "$name/setup") { throw "Lost $name setup options or exit code." }
    }
    Write-Host 'Verified explicit engine selection, named arguments, output and exit codes.'
} finally {
    if ([IO.Directory]::Exists($root) -and [IO.Path]::GetDirectoryName($root) -eq
        [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetTempPath()) -and
        [IO.Path]::GetFileName($root) -match '^AgentArt-Dispatch-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $root -Recurse -Force
    }
}
exit 0
