#Requires -Version 7.0
# Build independent GLBs so multiple seats can share the same chair.
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath("$PSScriptRoot/../..")
$output = Join-Path $root 'Build/Dining'
foreach ($asset in 'Room', 'Table', 'Chair', 'Lamp') {
    & "$root/scripts/agent-art.ps1" export "$PSScriptRoot/dining.py" -Entry $asset.ToLowerInvariant() `
        -OutputDirectory (Join-Path $output $asset)
    if ($LASTEXITCODE) { throw "Failed to build $asset." }
}
Copy-Item -LiteralPath "$PSScriptRoot/dining.scene.json" -Destination $output
Write-Output "View with: ./scripts/agent-art.ps1 view Build/Dining/dining.scene.json"
