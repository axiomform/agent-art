#Requires -Version 7.0
# Build two recipes with the same stem and incompatible agentart packages.
$ErrorActionPreference = 'Stop'
$checkout = (Resolve-Path "$PSScriptRoot/..").Path
$id = "AgentArt-Parallel-$([guid]::NewGuid().ToString('N'))"
$temp = Join-Path ([IO.Path]::GetTempPath()) $id
try {
    [void][IO.Directory]::CreateDirectory($temp)
    $recipes = @{
        '2d' = 'engines/2d/examples/crystal.py'
        '3d' = 'engines/3d/scripts/sessions/model.py'
    }
    foreach ($engine in $recipes.Keys) {
        $dir = [IO.Directory]::CreateDirectory("$temp/$engine").FullName
        Copy-Item -LiteralPath (Join-Path $checkout $recipes[$engine]) -Destination "$dir/$id.py"
        # A sibling package must not displace the engine selected by the launcher.
        [IO.File]::WriteAllText("$dir/agentart.py", "raise RuntimeError('Loaded recipe package first')")
    }
    $completed = @('2d','3d' | ForEach-Object -Parallel {
        $ErrorActionPreference = 'Stop'
        $null = & "$using:checkout/scripts/agent-art.ps1" $_ export "$using:temp/$_/$using:id.py"
        if ($LASTEXITCODE) { throw "Concurrent $_ export failed." }
        $_
    })
    if ($completed.Count -ne 2) { throw 'Both exports must finish.' }
    $files = @{ '2d' = 'Drawing.png'; '3d' = 'Model.glb' }
    foreach ($engine in $files.Keys) {
        $dir = "$checkout/Build/$engine/Export/$id"
        $report = Get-Content -LiteralPath "$dir/Report.json" -Raw | ConvertFrom-Json -AsHashtable
        if ($report.name -cne $id -or $files[$engine] -cnotin $report.artifacts.Values -or
            !(Test-Path -LiteralPath "$dir/$($files[$engine])" -PathType Leaf)) {
            throw "Incorrect $engine output in '$dir'."
        }
    }
    Write-Host 'Verified concurrent exports with identical names, independent packages and separate reports.'
} finally {
    foreach ($parent in [IO.Path]::GetTempPath(), "$checkout/Build/2d/Export", "$checkout/Build/3d/Export") {
        $directory = [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetFullPath($parent))
        $target = [IO.Path]::GetFullPath((Join-Path $directory $id))
        if ([IO.Directory]::Exists($target) -and [IO.Path]::GetDirectoryName($target) -eq $directory -and
            [IO.Path]::GetFileName($target) -match '^AgentArt-Parallel-[a-f0-9]{32}$') {
            Remove-Item -LiteralPath $target -Recurse -Force
        }
    }
}
