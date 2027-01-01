#Requires -Version 7.0
# Build independent GLBs so multiple seats can share the same chair.
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath("$PSScriptRoot/../../../..")
$output = Join-Path $root 'Build/3d/Dining'
foreach ($asset in 'Room', 'Table', 'Chair', 'Lamp') {
    & "$root/scripts/agent-art.ps1" 3d export "$PSScriptRoot/dining.py" -Entry $asset.ToLowerInvariant() `
        -OutputDirectory (Join-Path $output $asset)
    if ($LASTEXITCODE) { throw "Failed to build $asset." }
}
Copy-Item -LiteralPath "$PSScriptRoot/dining.scene.json" -Destination $output
Write-Output "View with ./scripts/agent-art.ps1 3d view Build/3d/Dining/dining.scene.json"
