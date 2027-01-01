#Requires -Version 7.0
param([string] $BlenderPath)

$ErrorActionPreference = 'Stop'
$engine = (Resolve-Path "$PSScriptRoot/..").Path
$checkout = (Resolve-Path "$engine/../..").Path
$exe = & "$engine/scripts/blender.ps1" -BlenderPath $BlenderPath
$temp = Join-Path ([IO.Path]::GetTempPath()) "AgentArt-Setup-$([guid]::NewGuid().ToString('N'))"
$oldPath = $env:PATH
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$oldHome = $HOME
$oldCodexHome = $env:CODEX_HOME

function Test-SetupFailure([scriptblock] $Action, $Expected) {
    try { & $Action } catch {
        if ($_.Exception.Message.Contains($Expected)) { return }
        throw
    }
    throw "Expected setup failure containing '$Expected'."
}

try {
    # Ship only the 3D engine with the public CLI and skill.
    $project = Join-Path $temp "构建 'A'"
    $repo = [IO.Directory]::CreateDirectory("$project/Tools/agent-art").FullName
    $bin = [IO.Directory]::CreateDirectory("$temp/Other Tools").FullName
    [IO.File]::WriteAllText("$bin/agent-art.ps1", "throw 'Used the wrong copy of agent-art.'")
    $expectedPath = "$bin$([IO.Path]::PathSeparator)$oldPath"
    $env:PATH = $expectedPath
    $profileDir = [IO.Directory]::CreateDirectory("$temp/User").FullName
    Set-Variable -Name HOME -Value $profileDir -Force
    $env:CODEX_HOME = Join-Path $profileDir 'Test Codex'
    Copy-Item -LiteralPath "$checkout/scripts","$checkout/.agents" -Destination $repo -Recurse
    $embedded = [IO.Directory]::CreateDirectory("$repo/engines/3d").FullName
    Copy-Item -LiteralPath "$engine/scripts","$engine/src" -Destination $embedded -Recurse
    $viewer = [IO.Directory]::CreateDirectory("$embedded/viewer").FullName
    Copy-Item -LiteralPath "$engine/viewer/index.html","$engine/viewer/style.css","$engine/viewer/dist" -Destination $viewer -Recurse
    $cli = Join-Path $repo 'scripts/agent-art.ps1'
    $skill = Join-Path $repo '.agents/skills/agent-art'
    $config = Join-Path $repo 'Build/3d/BlenderPath.txt'
    $missing = & $cli 3d doctor -Json | ConvertFrom-Json
    if (!$LASTEXITCODE -or $missing.ok -or $missing.code -ne 'blender_unavailable' -or
        $missing.blender.source -ne 'checkout') { throw 'Missing runtime was not diagnosed.' }

    & $cli 3d setup -BlenderPath $exe
    if ($LASTEXITCODE -or [IO.File]::ReadAllText($config) -ne $exe) { throw 'Setup did not save the selected Blender.' }
    & $cli 3d setup
    if ($LASTEXITCODE) { throw 'Repeated 3D setup failed.' }
    if ($env:PATH -cne $expectedPath -or [Environment]::GetEnvironmentVariable('Path', 'User') -cne $userPath -or
        [IO.Directory]::GetFileSystemEntries($profileDir).Length) { throw 'Setup changed the user environment.' }
    Test-SetupFailure { & "$embedded/scripts/setup.ps1" -BlenderPath (Get-Process -Id $PID).Path } 'Expected Blender'
    if ([IO.File]::ReadAllText($config) -ne $exe) { throw 'Bad runtime replaced working configuration.' }
    Test-SetupFailure { & "$embedded/scripts/blender.ps1" -InstallDirectory $temp } 'Missing Blender'

    $instructions = Get-Content -LiteralPath "$skill/SKILL.md" -Raw
    if ($instructions -cnotmatch '(?m)^name: agent-art\r?$' -or
        [IO.File]::ReadAllText("$skill/agents/openai.yaml") -cnotmatch '\$agent-art\b') {
        throw 'The embedded skill name and invocation must match the CLI.'
    }
    foreach ($link in [regex]::Matches($instructions, '\]\((references/3d/[^)]+)\)')) {
        if (![IO.File]::Exists((Join-Path $skill $link.Groups[1].Value))) { throw "Broken skill link $link." }
    }
    Push-Location -LiteralPath $project
    try {
        $doctor = & pwsh -NoProfile -File ./Tools/agent-art/scripts/agent-art.ps1 3d doctor -Json | ConvertFrom-Json
        if ($LASTEXITCODE -or !$doctor.ok -or $doctor.engine -cne '3d' -or
            $doctor.agentart.repository -ne $repo -or $doctor.agentart.engine_root -ne $embedded -or
            $doctor.agentart.entry -ne $cli -or $doctor.agentart.skill -ne (Join-Path $skill 'SKILL.md') -or
            [IO.File]::ReadAllText($doctor.agentart.skill) -cne $instructions -or
            $doctor.blender.source -ne 'configured' -or $doctor.blender.path -ne $exe -or
            !$doctor.capabilities.glb -or !$doctor.capabilities.rendering -or
            !$doctor.capabilities.inspection -or !$doctor.capabilities.sessions) { throw 'Incomplete doctor probe.' }
        $wrong = & $cli 3d doctor -BlenderPath './missing.exe' -Json | ConvertFrom-Json
        if (!$LASTEXITCODE -or $wrong.ok -or $wrong.blender.source -ne 'explicit') { throw 'Ignored explicit override.' }
        $status = & $cli 3d session status './未知 模型' -Json | ConvertFrom-Json
        if (!$LASTEXITCODE -or $status.code -ne 'not_found') { throw 'Lost session exit code.' }
        $output = Join-Path $repo 'Build/3d/Export/build-post'
        Copy-Item -LiteralPath "$engine/tests/build.py" -Destination $temp
        $null = & $cli 3d export "$temp/build.py" -Entry post
        if ($LASTEXITCODE -or (Test-Path -LiteralPath "$repo/Build/2d")) { throw '3D export isolation failed.' }
        $preview = & $cli 3d view $output -Json | ConvertFrom-Json
        if ($LASTEXITCODE -or !$preview.ok) { throw "Viewer launch failed: $($preview.error)" }
        try {
            $meta = Invoke-RestMethod -Uri "$($preview.url)model.json" -NoProxy -TimeoutSec 5
            if ($meta.preview -or $meta.triangles -ne 32) { throw 'Incorrect export-only preview.' }
        } finally { Stop-Process -Id $preview.process_id }
        if ([IO.Directory]::GetFileSystemEntries($project).Length -ne 1) { throw 'Files leaked into the host root.' }
    } finally { Pop-Location }
    Write-Host 'Verified embedded setup, user isolation, Blender selection and host calls to the checkout CLI.'
} finally {
    Set-Variable -Name HOME -Value $oldHome -Force
    $env:CODEX_HOME = $oldCodexHome
    $env:PATH = $oldPath
    if ([IO.Directory]::Exists($temp) -and [IO.Path]::GetDirectoryName($temp) -eq
        [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetTempPath()) -and
        [IO.Path]::GetFileName($temp) -match '^AgentArt-Setup-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $temp -Force -Recurse
    }
}
