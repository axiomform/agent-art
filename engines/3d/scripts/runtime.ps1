# Each checkout owns its Blender selection. Host launchers can still supply their own tools directory.
$AgentArtBlenderVersion = '4.5.18'
$AgentArtBlenderName = "blender-$AgentArtBlenderVersion-windows-x64"
$AgentArtBuild = [IO.Path]::GetFullPath("$PSScriptRoot/../../../Build/3d")
$AgentArtBlenderConfig = Join-Path $AgentArtBuild 'BlenderPath.txt'

function Get-AgentArtRuntime([string] $Executable, [string] $Tools) {
    $source = 'explicit'
    if (!$Executable) {
        if ($Tools) {
            $source = 'install_directory'
        } elseif ([IO.File]::Exists($AgentArtBlenderConfig)) {
            $source = 'configured'
            $Executable = [IO.File]::ReadAllText($AgentArtBlenderConfig).Trim()
            if (![IO.Path]::IsPathFullyQualified($Executable)) {
                throw "Expected an absolute Blender executable in '$AgentArtBlenderConfig'. Run '$PSScriptRoot/setup.ps1' with -BlenderPath <file>."
            }
        } else {
            $source = 'checkout'
            $Tools = Join-Path $AgentArtBuild 'Tools/Blender'
        }
        if (!$Executable) { $Executable = Join-Path $Tools "$AgentArtBlenderName/blender.exe" }
    }
    [ordered]@{
        required = "$AgentArtBlenderVersion LTS"
        path = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Executable)
        source = $source
    }
}
